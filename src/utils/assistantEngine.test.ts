import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceDateByFrequency,
  computeFamilyMoneyReport,
  computePeriodTotals,
  computeShoppingSummary,
  evaluateFourQuestions,
  generateSmartMoneySuggestions,
  getDaysUntilDate,
  getPreviousMonthKey,
  getPriceDelta,
  upsertPriceMemory,
} from './assistantEngine';
import { Expense, HouseholdConfig } from '../types/budget';
import { PriceMemoryItem, ShoppingListItem } from '../types/assistant';
import { computeMonthlySummary } from './budgetEngine';

const sampleHousehold: HouseholdConfig = {
  id: 'hh-1',
  name: 'Test Family',
  ownerId: 'u1',
  monthlyIncome: 100000,
  savingsTargetPct: 20,
  points: 200,
  streakDays: 5,
};

test('getPreviousMonthKey wraps across January -> December', () => {
  assert.equal(getPreviousMonthKey('2026-01'), '2025-12');
  assert.equal(getPreviousMonthKey('2026-12'), '2026-11');
});

test('date helpers compute countdowns and recurrences accurately', () => {
  assert.equal(getDaysUntilDate('2026-12-22', '2026-12-19'), 3);
  assert.equal(getDaysUntilDate('2026-12-18', '2026-12-19'), -1);
  assert.equal(advanceDateByFrequency('2026-12-15', 'monthly'), '2027-01-15');
  assert.equal(advanceDateByFrequency('2026-12-15', 'quarterly'), '2027-03-15');
  assert.equal(advanceDateByFrequency('2026-12-15', 'yearly'), '2027-12-15');
});

test('computePeriodTotals computes daily, weekly, monthly, and category breakdowns', () => {
  const expenses: Expense[] = [
    { id: '1', ownerId: 'u', title: 'Milk', amount: 65, category: 'Groceries', priority: 'BUY', memberName: 'Maya', date: '2026-12-19', monthKey: '2026-12', notes: '' },
    { id: '2', ownerId: 'u', title: 'Petrol', amount: 500, category: 'Transport', priority: 'NEED', memberName: 'Alex', date: '2026-12-15', monthKey: '2026-12', notes: '' },
    { id: '3', ownerId: 'u', title: 'Rent', amount: 20000, category: 'Housing & Utilities', priority: 'NEED', memberName: 'Maya', date: '2026-12-01', monthKey: '2026-12', notes: '' },
  ];

  const totals = computePeriodTotals(expenses, '2026-12-19', '2026-12');
  assert.equal(totals.dailyTotal, 65);
  assert.equal(totals.dailyCount, 1);
  assert.equal(totals.weeklyTotal, 565);
  assert.equal(totals.weeklyCount, 2);
  assert.equal(totals.monthlyTotal, 20565);
  assert.equal(totals.monthlyCount, 3);
  assert.equal(totals.categoryTotals[0].category, 'Housing & Utilities');
});

test('evaluateFourQuestions returns clear buy, compare, postpone, and skip verdicts', () => {
  assert.equal(
    evaluateFourQuestions(
      { reallyNeed: true, canAfford: true, cheaperAlternative: false, canPostpone: false },
      'NEED',
    ).verdict,
    'buy',
  );
  assert.equal(
    evaluateFourQuestions(
      { reallyNeed: true, canAfford: true, cheaperAlternative: true, canPostpone: false },
      'BUY',
    ).verdict,
    'compare',
  );
  assert.equal(
    evaluateFourQuestions(
      { reallyNeed: false, canAfford: true, cheaperAlternative: false, canPostpone: true },
      'WANT',
    ).verdict,
    'postpone',
  );
  assert.equal(
    evaluateFourQuestions(
      { reallyNeed: true, canAfford: false, cheaperAlternative: false, canPostpone: false },
      'LUXURY',
    ).verdict,
    'skip',
  );
});

test('computeShoppingSummary compares estimated vs actual spend accurately', () => {
  const items: ShoppingListItem[] = [
    { id: 's1', name: 'Milk', quantity: '1L', category: 'Groceries', estimatedPrice: 60, actualPrice: 65, purchased: true, monthKey: '2026-12', notes: '' },
    { id: 's2', name: 'Rice', quantity: '10kg', category: 'Groceries', estimatedPrice: 500, actualPrice: 540, purchased: true, monthKey: '2026-12', notes: '' },
    { id: 's3', name: 'Oil', quantity: '1L', category: 'Groceries', estimatedPrice: 160, actualPrice: null, purchased: false, monthKey: '2026-12', notes: '' },
  ];
  const summary = computeShoppingSummary(items, 700);
  assert.equal(summary.estimatedTotal, 720);
  assert.equal(summary.actualTotal, 605);
  assert.equal(summary.variance, 45);
  assert.equal(summary.remainingEstimate, 160);
  assert.equal(summary.overBudgetCap, true);
});

test('upsertPriceMemory tracks last price, new price, and percent jump', () => {
  const initial: PriceMemoryItem[] = [
    { id: 'pm-1', itemName: 'Milk', unit: '1 L', category: 'Groceries', lastPrice: 58, currentPrice: 60, lastUpdated: '2026-11-01', history: [{ date: '2026-11-01', price: 60 }] },
  ];
  const updated = upsertPriceMemory(initial, { itemName: 'milk', price: 65, date: '2026-12-19' });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].lastPrice, 60);
  assert.equal(updated[0].currentPrice, 65);
  const delta = getPriceDelta(updated[0]);
  assert.equal(delta.diff, 5);
  assert.equal(delta.pct, 8.3);
  assert.equal(delta.direction, 'up');

  const withNew = upsertPriceMemory(updated, { itemName: 'Sugar', price: 48, date: '2026-12-19', unit: '1 kg' });
  assert.equal(withNew.length, 2);
});

test('computeFamilyMoneyReport and generateSmartMoneySuggestions derive strictly from actual spending', () => {
  const budgets = [
    { id: 'b1', ownerId: 'u', monthKey: '2026-12', category: 'Dining Out', monthlyLimit: 5000, alertThresholdPct: 75, isFixed: false },
    { id: 'b2', ownerId: 'u', monthKey: '2026-12', category: 'Groceries', monthlyLimit: 10000, alertThresholdPct: 80, isFixed: false },
  ];
  const expenses: Expense[] = [
    { id: 'p1', ownerId: 'u', title: 'Nov Dinner', amount: 4000, category: 'Dining Out', priority: 'WANT', memberName: 'Maya', date: '2026-11-12', monthKey: '2026-11', notes: '' },
    { id: 'c1', ownerId: 'u', title: 'Dec Dinner', amount: 4800, category: 'Dining Out', priority: 'WANT', memberName: 'Maya', date: '2026-12-10', monthKey: '2026-12', notes: '' },
    { id: 'c2', ownerId: 'u', title: 'Groceries', amount: 6000, category: 'Groceries', priority: 'NEED', memberName: 'Alex', date: '2026-12-08', monthKey: '2026-12', notes: '' },
  ];
  const summary = computeMonthlySummary(expenses, budgets, sampleHousehold, '2026-12', 15);
  const report = computeFamilyMoneyReport(summary, sampleHousehold, expenses, '2026-12');
  assert.equal(report.totalExpenses, 10800);
  assert.equal(report.totalSavings, 89200);
  assert.equal(report.highestCategory?.category, 'Groceries');
  assert.ok(report.areasToSave.some((a) => a.category === 'Dining Out'));

  const suggestions = generateSmartMoneySuggestions(expenses, summary, [], '2026-12');
  assert.ok(suggestions.some((s) => s.title.includes('Dining Out') && s.title.includes('20%')));

  const emptySummary = computeMonthlySummary([], budgets, sampleHousehold, '2025-01', 10);
  const emptySuggestions = generateSmartMoneySuggestions([], emptySummary, [], '2025-01');
  assert.equal(emptySuggestions[0].id, 'sug-empty');
});
