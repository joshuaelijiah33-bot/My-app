import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCheckInStreak,
  computeDebtPlan,
  computeEmergencyFundStats,
  computeNoSpendStats,
  estimatePayoffMonths,
  evaluatePurchaseChecklist,
  subscriptionMonthlyEquivalent,
  summarizeSubscriptions,
} from './featuresEngine.ts';

test('subscription helpers normalize quarterly/yearly billing and find 7-day renewals', () => {
  assert.equal(subscriptionMonthlyEquivalent({ amount: 1200, billingCycle: 'yearly' }), 100);
  assert.equal(subscriptionMonthlyEquivalent({ amount: 900, billingCycle: 'quarterly' }), 300);
  assert.equal(subscriptionMonthlyEquivalent({ amount: 499, billingCycle: 'monthly' }), 499);

  const summary = summarizeSubscriptions(
    [
      { id: '1', name: 'Stream', amount: 499, billingCycle: 'monthly', category: 'Entertainment', nextBillingDate: '2026-12-28', active: true, notes: '' },
      { id: '2', name: 'Cloud', amount: 1200, billingCycle: 'yearly', category: 'Cloud & Apps', nextBillingDate: '2027-02-10', active: true, notes: '' },
      { id: '3', name: 'Paused', amount: 300, billingCycle: 'monthly', category: 'Music & Media', nextBillingDate: '2026-12-27', active: false, notes: '' },
    ],
    '2026-12-26',
  );
  assert.equal(summary.activeCount, 2);
  assert.equal(summary.pausedCount, 1);
  assert.equal(summary.monthlyTotal, 599);
  assert.equal(summary.yearlyTotal, 7188);
  assert.equal(summary.upcomingRenewals7d.length, 1);
  assert.equal(summary.upcomingRenewals7d[0].name, 'Stream');
});

test('computeCheckInStreak calculates current and longest streaks accurately', () => {
  const stats = computeCheckInStreak(
    [
      { id: 'a', date: '2026-12-20', mood: 'on_track', note: '', dailySpend: 200 },
      { id: 'b', date: '2026-12-21', mood: 'no_spend', note: '', dailySpend: 0 },
      { id: 'c', date: '2026-12-22', mood: 'mindful', note: '', dailySpend: 100 },
      { id: 'd', date: '2026-12-25', mood: 'on_track', note: '', dailySpend: 150 },
      { id: 'e', date: '2026-12-26', mood: 'no_spend', note: '', dailySpend: 0 },
    ],
    '2026-12-26',
  );
  assert.equal(stats.checkedInToday, true);
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.longestStreak, 3);
  assert.equal(stats.totalCheckIns, 5);
});

test('computeNoSpendStats counts no-spend days, streak, savings, and completion', () => {
  const res = computeNoSpendStats(
    {
      id: 'ns1',
      title: '7-Day No Spend',
      startDate: '2026-12-24',
      targetDays: 3,
      dailySavingsEstimate: 250,
      loggedDays: {
        '2026-12-24': 'no_spend',
        '2026-12-25': 'no_spend',
        '2026-12-26': 'no_spend',
      },
      active: true,
    },
    '2026-12-26',
  );
  assert.equal(res.noSpendCount, 3);
  assert.equal(res.streak, 3);
  assert.equal(res.estimatedSaved, 750);
  assert.equal(res.completed, true);
  assert.equal(res.progressPct, 100);
});

test('computeEmergencyFundStats computes target, runway months, shortfall, and ETA', () => {
  const stats = computeEmergencyFundStats({
    monthlyEssentials: 40000,
    targetMonths: 6,
    currentBalance: 100000,
    monthlyContribution: 10000,
    lastUpdated: '2026-12-26',
  });
  assert.equal(stats.targetAmount, 240000);
  assert.equal(stats.shortfall, 140000);
  assert.equal(stats.monthsCovered, 2.5);
  assert.equal(stats.pctFunded, 42);
  assert.equal(stats.monthsToGoal, 14);
});

test('computeDebtPlan orders debts by avalanche (highest APR) or snowball (lowest balance)', () => {
  const debts = [
    { id: 'd1', name: 'Card', debtType: 'Credit Card' as const, balance: 25000, originalBalance: 40000, apr: 36, minPayment: 1500, dueDay: 10, notes: '' },
    { id: 'd2', name: 'Phone EMI', debtType: 'Personal Loan' as const, balance: 8000, originalBalance: 18000, apr: 12, minPayment: 1000, dueDay: 5, notes: '' },
  ];
  const avalanche = computeDebtPlan(debts, 'avalanche');
  const snowball = computeDebtPlan(debts, 'snowball');
  assert.equal(avalanche.topFocusDebt?.name, 'Card');
  assert.equal(snowball.topFocusDebt?.name, 'Phone EMI');
  assert.equal(avalanche.totalBalance, 33000);
  assert.equal(estimatePayoffMonths(10000, 0, 2500), 4);
  assert.equal(estimatePayoffMonths(10000, 36, 100), null);
});

test('evaluatePurchaseChecklist returns buy, wait, and skip verdicts accurately', () => {
  const ready = evaluatePurchaseChecklist(
    {
      needWithinWeek: true,
      fitsMonthlyBudget: true,
      comparedCheaperOption: true,
      waited24Hours: true,
      checkedPriceHistory: false,
    },
    1200,
    5000,
  );
  assert.equal(ready.verdict, 'buy');
  assert.equal(ready.score, 80);

  const over = evaluatePurchaseChecklist(
    {
      needWithinWeek: true,
      fitsMonthlyBudget: true,
      comparedCheaperOption: true,
      waited24Hours: true,
      checkedPriceHistory: true,
    },
    8000,
    5000,
  );
  assert.equal(over.verdict, 'skip');

  const wait = evaluatePurchaseChecklist(
    {
      needWithinWeek: false,
      fitsMonthlyBudget: true,
      comparedCheaperOption: true,
      waited24Hours: false,
      checkedPriceHistory: false,
    },
    1200,
    5000,
  );
  assert.equal(wait.verdict, 'wait');
});
