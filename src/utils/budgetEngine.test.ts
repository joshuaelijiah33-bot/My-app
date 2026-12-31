import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MONTH_OPTIONS,
  buildTimeOptions,
  buildYearOptions,
  composeMonthKey,
  computeEarnedBadges,
  computeMonthlySummary,
  detectBudgetAlerts,
  evaluatePurchaseDecision,
  formatCurrency,
  formatMonthLabel,
  formatTimeLabel,
  generateNextMonthBudgetPlan,
  getDailyCumulativeSeries,
  getNextMonthKey,
  parseMonthKey,
  parseTimeInput,
  shiftMonthKey,
  validateExpenseInput,
} from './budgetEngine';
import type {
  CategoryBudget,
  Expense,
  HouseholdConfig,
  PlannedPurchase,
  SavingsChallenge,
  SavingsGoal,
} from '../types/budget';

const household: HouseholdConfig = {
  id: 'hh-1',
  name: 'Rivera Family',
  ownerId: 'u1',
  monthlyIncome: 120000,
  savingsTargetPct: 20,
  points: 420,
  streakDays: 8,
};

const budgets: CategoryBudget[] = [
  { id: 'b1', ownerId: 'u1', monthKey: '2026-12', category: 'Groceries', monthlyLimit: 15000, alertThresholdPct: 80, isFixed: false },
  { id: 'b2', ownerId: 'u1', monthKey: '2026-12', category: 'Dining Out', monthlyLimit: 6000, alertThresholdPct: 80, isFixed: false },
  { id: 'b3', ownerId: 'u1', monthKey: '2026-12', category: 'Housing & Utilities', monthlyLimit: 32000, alertThresholdPct: 95, isFixed: true },
];

const expenses: Expense[] = [
  { id: 'e1', ownerId: 'u1', title: 'Weekly Groceries', amount: 3400, category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-02', monthKey: '2026-12', notes: '' },
  { id: 'e2', ownerId: 'u1', title: 'Bistro Dinner', amount: 5400, category: 'Dining Out', priority: 'LUXURY', memberName: 'Alex', date: '2026-12-05', monthKey: '2026-12', notes: '' },
  { id: 'e3', ownerId: 'u1', title: 'Monthly Rent', amount: 30000, category: 'Housing & Utilities', priority: 'NEED', memberName: 'Maya', date: '2026-12-01', monthKey: '2026-12', notes: '' },
  { id: 'e4', ownerId: 'u1', title: 'Street Snacks', amount: 1100, category: 'Dining Out', priority: 'WANT', memberName: 'Alex', date: '2026-12-08', monthKey: '2026-12', notes: '' },
  { id: 'e5', ownerId: 'u1', title: 'Fruit Market', amount: 1200, category: 'Groceries', priority: 'BUY', memberName: 'Maya', date: '2026-12-09', monthKey: '2026-12', notes: '' },
];

test('formatCurrency formats amounts in Indian Rupees (INR)', () => {
  assert.equal(formatCurrency(120000), '₹1,20,000');
  assert.equal(formatCurrency(450), '₹450');
});

test('formatMonthLabel converts YYYY-MM keys into human-friendly month labels', () => {
  assert.equal(formatMonthLabel('2026-12'), 'December 2026');
  assert.equal(formatMonthLabel('2027-01'), 'January 2027');
});

test('month and year helpers cover all 12 months, wide year ranges, and shifting', () => {
  assert.equal(MONTH_OPTIONS.length, 12);
  assert.equal(MONTH_OPTIONS[0].label, 'January');
  assert.equal(MONTH_OPTIONS[11].label, 'December');
  assert.deepEqual(parseMonthKey('2026-12'), { year: 2026, month: '12' });
  assert.equal(composeMonthKey(2035, '04'), '2035-04');
  assert.equal(composeMonthKey(1800, '04'), null);
  assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
  const years = buildYearOptions(2026, 40, 40);
  assert.equal(years[0], 1986);
  assert.equal(years[years.length - 1], 2066);
  assert.equal(years.length, 81);
});

test('time helpers parse 12-hour/24-hour writable input and generate selectable slots', () => {
  assert.equal(parseTimeInput('9:05'), '09:05');
  assert.equal(parseTimeInput('14:30'), '14:30');
  assert.equal(parseTimeInput('2:30 PM'), '14:30');
  assert.equal(parseTimeInput('12:00 am'), '00:00');
  assert.equal(parseTimeInput('12:15 pm'), '12:15');
  assert.equal(parseTimeInput('9pm'), '21:00');
  assert.equal(parseTimeInput('25:00'), null);
  assert.equal(formatTimeLabel('14:30'), '2:30 PM');
  assert.equal(formatTimeLabel('00:00'), '12:00 AM');
  assert.equal(buildTimeOptions(30).length, 48);
});

test('computeMonthlySummary aggregates totals, remaining budget, and category status', () => {
  const summary = computeMonthlySummary(expenses, budgets, household, '2026-12', 10);
  assert.equal(summary.totalBudgeted, 53000);
  assert.equal(summary.totalSpent, 41100);
  assert.equal(summary.remainingBudget, 11900);
  assert.equal(summary.priorityTotals.NEED, 33400);
  assert.equal(summary.priorityTotals.LUXURY, 5400);
  const dining = summary.categoryBreakdown.find((c) => c.category === 'Dining Out');
  assert.ok(dining);
  assert.equal(dining.spent, 6500);
  assert.equal(dining.status, 'over');
});

test('detectBudgetAlerts triggers critical alert for exceeded category and avoids duplicates', () => {
  const summary = computeMonthlySummary(expenses, budgets, household, '2026-12', 10);
  const alerts = detectBudgetAlerts(summary, [], 'u1', '2026-12-10');
  assert.ok(alerts.some((a) => a.category === 'Dining Out' && a.severity === 'critical'));
  const diningAlert = alerts.find((a) => a.category === 'Dining Out');
  assert.ok(diningAlert?.message.includes('₹'));
  const secondRun = detectBudgetAlerts(summary, alerts, 'u1', '2026-12-10');
  assert.equal(secondRun.length, 0);
});

test('detectBudgetAlerts fires distinct 50%, 75%, 90%, and 100% milestone alerts', () => {
  const capBudgets: CategoryBudget[] = [
    { id: 'mb1', ownerId: 'u1', monthKey: '2026-12', category: 'Groceries', monthlyLimit: 1000, alertThresholdPct: 80, isFixed: false },
  ];
  const at50 = detectBudgetAlerts(
    computeMonthlySummary([{ id: 'x1', ownerId: 'u1', title: 'A', amount: 500, category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-01', monthKey: '2026-12', notes: '' }], capBudgets, household, '2026-12', 10),
    [],
    'u1',
    '2026-12-01',
  );
  assert.ok(at50.some((a) => a.title.includes('50%')));

  const at75 = detectBudgetAlerts(
    computeMonthlySummary([{ id: 'x2', ownerId: 'u1', title: 'B', amount: 750, category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-02', monthKey: '2026-12', notes: '' }], capBudgets, household, '2026-12', 10),
    at50,
    'u1',
    '2026-12-02',
  );
  assert.ok(at75.some((a) => a.title.includes('75%')));

  const at90 = detectBudgetAlerts(
    computeMonthlySummary([{ id: 'x3', ownerId: 'u1', title: 'C', amount: 900, category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-03', monthKey: '2026-12', notes: '' }], capBudgets, household, '2026-12', 10),
    [...at50, ...at75],
    'u1',
    '2026-12-03',
  );
  assert.ok(at90.some((a) => a.title.includes('90%') && a.message.includes('almost finished')));

  const at100 = detectBudgetAlerts(
    computeMonthlySummary([{ id: 'x4', ownerId: 'u1', title: 'D', amount: 1050, category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-04', monthKey: '2026-12', notes: '' }], capBudgets, household, '2026-12', 10),
    [...at50, ...at75, ...at90],
    'u1',
    '2026-12-04',
  );
  assert.ok(at100.some((a) => a.title.includes('100%') && a.severity === 'critical'));
});

test('evaluatePurchaseDecision flags stretch, caution, and safe purchases accurately', () => {
  const stretch = evaluatePurchaseDecision({ estimatedCost: 15000, priority: 'LUXURY', category: 'Dining Out' }, 1000, 500, 11900);
  assert.equal(stretch.verdict, 'stretch');

  const caution = evaluatePurchaseDecision({ estimatedCost: 2200, priority: 'WANT', category: 'Dining Out' }, 1000, 500, 11900);
  assert.equal(caution.verdict, 'caution');

  const safe = evaluatePurchaseDecision({ estimatedCost: 850, priority: 'NEED', category: 'Groceries' }, 10400, 500, 11900);
  assert.equal(safe.verdict, 'safe');
});

test('generateNextMonthBudgetPlan adjusts over-budget and under-utilized categories while preserving savings', () => {
  const plan = generateNextMonthBudgetPlan(expenses, budgets, household.monthlyIncome, 20, '2026-12');
  assert.equal(plan.nextMonthKey, '2027-01');
  assert.equal(getNextMonthKey('2026-11'), '2026-12');
  const groceries = plan.recommendations.find((r) => r.category === 'Groceries');
  assert.ok(groceries);
  assert.ok(groceries.recommendedLimit <= groceries.currentLimit);
  assert.equal(groceries.recommendedLimit % 100, 0);
  assert.ok(plan.projectedMonthlySavings >= 0);
});

test('computeEarnedBadges unlocks badges from real state and tracks progress', () => {
  const planned: PlannedPurchase[] = [
    { id: 'p1', ownerId: 'u1', title: 'Shoes', estimatedCost: 1450, category: 'Kids & School', priority: 'NEED', memberName: 'Leo', targetDate: '2026-12-03', status: 'purchased', notes: '' },
    { id: 'p2', ownerId: 'u1', title: 'Detergent', estimatedCost: 680, category: 'Groceries', priority: 'BUY', memberName: 'Maya', targetDate: '2026-12-04', status: 'purchased', notes: '' },
  ];
  const goals: SavingsGoal[] = [
    { id: 'g1', ownerId: 'u1', title: 'Emergency Fund', targetAmount: 200000, currentAmount: 125000, targetDate: '2027-06-01', category: 'Security' },
  ];
  const challenges: SavingsChallenge[] = [
    { id: 'c1', ownerId: 'u1', title: 'No Takeout', description: 'Cook 5 dinners', rewardPoints: 100, targetCheckIns: 5, completedCheckIns: 5, status: 'completed' },
  ];
  const badges = computeEarnedBadges(household, expenses, planned, goals, challenges);
  assert.equal(badges.every((b) => b.earned), true);
});

test('validateExpenseInput rejects empty title and invalid amounts', () => {
  assert.equal(validateExpenseInput({ title: '   ', amount: '200', category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-10', notes: '' }).valid, false);
  assert.equal(validateExpenseInput({ title: 'Milk', amount: '-50', category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-10', notes: '' }).valid, false);
  const ok = validateExpenseInput({ title: 'Milk', amount: '64.5', category: 'Groceries', priority: 'NEED', memberName: 'Maya', date: '2026-12-10', notes: '' });
  assert.equal(ok.valid, true);
});

test('getDailyCumulativeSeries builds monotonic cumulative spend curve', () => {
  const series = getDailyCumulativeSeries(expenses, '2026-12', 53000, 10);
  assert.equal(series.length, 10);
  assert.equal(series[0].actualCumulative, 30000);
  assert.equal(series[9].actualCumulative, 41100);
});
