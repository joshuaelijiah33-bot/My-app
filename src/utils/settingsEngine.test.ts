import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTransactionsCsv,
  computeYearlyBreakdown,
  formatCompactMoneyWithSettings,
  formatDateByPreference,
  formatLiveClockTime,
  formatLiveDateLabel,
  formatMoneyWithSettings,
  formatTime24WithSettings,
  getDueReminderStatus,
  validatePinCode,
} from './settingsEngine.ts';
import { advanceDateByFrequency } from './assistantEngine.ts';
import type { Expense } from '../types/budget.ts';
import type { IncomeEntry } from '../types/settings.ts';

test('formatMoneyWithSettings respects currency and privacy masking', () => {
  const inr = formatMoneyWithSettings(12500, 'INR', false);
  assert.ok(inr.includes('₹'));
  assert.ok(inr.includes('12,500'));

  const usd = formatMoneyWithSettings(1250.5, 'USD', false);
  assert.ok(usd.includes('$'));
  assert.ok(usd.includes('1,250.5'));

  const maskedInr = formatMoneyWithSettings(99999, 'INR', true);
  assert.equal(maskedInr, '₹••••');

  const maskedEur = formatMoneyWithSettings(500, 'EUR', true);
  assert.equal(maskedEur, '€••••');
});

test('formatCompactMoneyWithSettings formats lakhs, thousands, millions, and masks', () => {
  assert.equal(formatCompactMoneyWithSettings(150000, 'INR', false), '₹1.5L');
  assert.equal(formatCompactMoneyWithSettings(12500, 'INR', false), '₹12.5K');
  assert.equal(formatCompactMoneyWithSettings(1200000, 'USD', false), '$1.2M');
  assert.equal(formatCompactMoneyWithSettings(25000, 'USD', false), '$25K');
  assert.equal(formatCompactMoneyWithSettings(50000, 'GBP', true), '£•••');
  assert.equal(formatCompactMoneyWithSettings(-15000, 'INR', false), '-₹15K');
});

test('formatDateByPreference handles DD/MM/YYYY, MM/DD/YYYY, and YYYY-MM-DD', () => {
  assert.equal(formatDateByPreference('2026-12-21', 'DD/MM/YYYY'), '21/12/2026');
  assert.equal(formatDateByPreference('2026-12-21', 'MM/DD/YYYY'), '12/21/2026');
  assert.equal(formatDateByPreference('2026-12-21', 'YYYY-MM-DD'), '2026-12-21');
  assert.equal(formatDateByPreference('invalid', 'DD/MM/YYYY'), 'invalid');
});

test('computeYearlyBreakdown aggregates recorded incomes/expenses and falls back only on active months', () => {
  const expenses: Expense[] = [
    {
      id: 'e1',
      ownerId: 'owner-1',
      title: 'Groceries',
      category: 'Groceries',
      priority: 'NEED',
      amount: 4000,
      date: '2026-01-10',
      monthKey: '2026-01',
      memberName: 'Parent',
      notes: '',
    },
    {
      id: 'e2',
      ownerId: 'owner-1',
      title: 'Rent',
      category: 'Housing & Utilities',
      priority: 'NEED',
      amount: 15000,
      date: '2026-02-01',
      monthKey: '2026-02',
      memberName: 'Parent',
      notes: '',
    },
    {
      id: 'e3',
      ownerId: 'owner-1',
      title: 'Old year',
      category: 'Groceries',
      priority: 'NEED',
      amount: 9999,
      date: '2025-12-30',
      monthKey: '2025-12',
      memberName: 'Parent',
      notes: '',
    },
  ];
  const incomes: IncomeEntry[] = [
    {
      id: 'i1',
      title: 'Salary',
      category: 'Salary',
      amount: 50000,
      date: '2026-01-01',
      monthKey: '2026-01',
      memberName: 'Parent',
      notes: '',
    },
  ];

  const report = computeYearlyBreakdown(expenses, incomes, 45000, '2026');
  assert.equal(report.year, '2026');
  assert.equal(report.months.length, 12);
  assert.equal(report.totalExpenses, 19000);
  assert.equal(report.totalIncome, 95000); // Jan recorded 50k + Feb fallback 45k
  assert.equal(report.netSavings, 76000);
  assert.equal(report.months[0].income, 50000);
  assert.equal(report.months[0].expenses, 4000);
  assert.equal(report.months[1].income, 45000);
  assert.equal(report.months[2].income, 0);
});

test('buildTransactionsCsv escapes quotes and includes income and expense rows', () => {
  const expenses: Expense[] = [
    {
      id: 'e1',
      ownerId: 'owner-1',
      title: 'Fresh "Organic" Milk',
      category: 'Groceries',
      priority: 'NEED',
      amount: 65,
      date: '2026-12-01',
      monthKey: '2026-12',
      memberName: 'Kirti',
      notes: 'Daily, pack',
    },
  ];
  const incomes: IncomeEntry[] = [
    {
      id: 'i1',
      title: 'Bonus',
      category: 'Bonus',
      amount: 5000,
      date: '2026-12-02',
      monthKey: '2026-12',
      memberName: 'Kirti',
      notes: 'Year end',
    },
  ];

  const csv = buildTransactionsCsv(expenses, incomes);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'Type,Date,Title,Category,Priority,Member,Amount,Notes');
  assert.ok(lines[1].includes('"Income"'));
  assert.ok(lines[2].includes('"Fresh ""Organic"" Milk"'));
});

test('getDueReminderStatus classifies overdue, today, tomorrow, soon, and upcoming', () => {
  assert.equal(getDueReminderStatus(-2), 'overdue');
  assert.equal(getDueReminderStatus(0), 'today');
  assert.equal(getDueReminderStatus(1), 'tomorrow');
  assert.equal(getDueReminderStatus(5), 'soon');
  assert.equal(getDueReminderStatus(12), 'upcoming');
});

test('validatePinCode accepts strictly 4 numeric digits', () => {
  assert.equal(validatePinCode('1234'), true);
  assert.equal(validatePinCode('0000'), true);
  assert.equal(validatePinCode('123'), false);
  assert.equal(validatePinCode('12345'), false);
  assert.equal(validatePinCode('12a4'), false);
  assert.equal(validatePinCode(''), false);
});

test('advanceDateByFrequency supports weekly recurrence across month boundaries', () => {
  assert.equal(advanceDateByFrequency('2026-12-28', 'weekly'), '2027-01-04');
  assert.equal(advanceDateByFrequency('2026-12-01', 'weekly'), '2026-12-08');
  assert.equal(advanceDateByFrequency('2026-12-01', 'monthly'), '2027-01-01');
});

test('formatLiveClockTime handles 12h, 24h, midnight, noon, and optional seconds', () => {
  const morning = new Date(2026, 11, 29, 0, 5, 9);
  assert.equal(formatLiveClockTime(morning, '12h', false), '12:05 AM');
  assert.equal(formatLiveClockTime(morning, '12h', true), '12:05:09 AM');
  assert.equal(formatLiveClockTime(morning, '24h', false), '00:05');
  assert.equal(formatLiveClockTime(morning, '24h', true), '00:05:09');

  const noon = new Date(2026, 11, 29, 12, 30, 45);
  assert.equal(formatLiveClockTime(noon, '12h', false), '12:30 PM');
  assert.equal(formatLiveClockTime(noon, '24h', true), '12:30:45');

  const evening = new Date(2026, 11, 29, 21, 56, 7);
  assert.equal(formatLiveClockTime(evening, '12h', false), '9:56 PM');
  assert.equal(formatLiveClockTime(evening, '12h', true), '9:56:07 PM');
  assert.equal(formatLiveClockTime(evening, '24h', false), '21:56');
});

test('formatTime24WithSettings converts HH:MM strings accurately', () => {
  assert.equal(formatTime24WithSettings('09:05', '12h'), '9:05 AM');
  assert.equal(formatTime24WithSettings('21:45', '12h'), '9:45 PM');
  assert.equal(formatTime24WithSettings('21:45', '24h'), '21:45');
  assert.equal(formatTime24WithSettings('invalid', '12h'), 'invalid');
});

test('formatLiveDateLabel prepends weekday and formats according to preference', () => {
  const date = new Date(2026, 11, 29, 10, 0, 0); // Tuesday Dec 29, 2026
  assert.equal(formatLiveDateLabel(date, 'DD/MM/YYYY'), 'Tue, 29/12/2026');
  assert.equal(formatLiveDateLabel(date, 'MM/DD/YYYY'), 'Tue, 12/29/2026');
  assert.equal(formatLiveDateLabel(date, 'YYYY-MM-DD'), 'Tue, 2026-12-29');
});
