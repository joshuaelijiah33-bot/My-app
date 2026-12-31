import {
  DailyCheckIn,
  DebtItem,
  EmergencyFundState,
  NoSpendChallenge,
  PurchaseChecklistChecks,
  SubscriptionItem,
} from '../types/features';
import { addDaysToDate, getDaysUntilDate } from './assistantEngine';

export function subscriptionMonthlyEquivalent(sub: Pick<SubscriptionItem, 'amount' | 'billingCycle'>): number {
  const amt = Math.max(0, Number(sub.amount) || 0);
  if (sub.billingCycle === 'yearly') return Math.round((amt / 12) * 100) / 100;
  if (sub.billingCycle === 'quarterly') return Math.round((amt / 3) * 100) / 100;
  return Math.round(amt * 100) / 100;
}

export function summarizeSubscriptions(subs: SubscriptionItem[], todayDate: string) {
  const activeSubs = subs.filter((s) => s.active);
  const monthlyTotal = Math.round(
    activeSubs.reduce((sum, s) => sum + subscriptionMonthlyEquivalent(s), 0) * 100,
  ) / 100;
  const yearlyTotal = Math.round(monthlyTotal * 12 * 100) / 100;
  const upcomingRenewals7d = activeSubs
    .filter((s) => {
      const days = getDaysUntilDate(s.nextBillingDate, todayDate);
      return days >= 0 && days <= 7;
    })
    .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate));
  const pausedCount = subs.length - activeSubs.length;

  return {
    activeCount: activeSubs.length,
    pausedCount,
    monthlyTotal,
    yearlyTotal,
    upcomingRenewals7d,
  };
}

export function computeCheckInStreak(checkIns: DailyCheckIn[], todayDate: string): {
  currentStreak: number;
  longestStreak: number;
  checkedInToday: boolean;
  totalCheckIns: number;
} {
  const uniqueDates = Array.from(new Set(checkIns.map((c) => c.date))).sort();
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, checkedInToday: false, totalCheckIns: 0 };
  }

  const dateSet = new Set(uniqueDates);
  const checkedInToday = dateSet.has(todayDate);

  // Current streak counts backwards from today if checked in today, or yesterday otherwise
  let cursor = checkedInToday ? todayDate : addDaysToDate(todayDate, -1);
  let currentStreak = 0;
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDate(cursor, -1);
  }

  // Longest streak
  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prevPlusOne = addDaysToDate(uniqueDates[i - 1], 1);
    if (uniqueDates[i] === prevPlusOne) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  return {
    currentStreak,
    longestStreak,
    checkedInToday,
    totalCheckIns: uniqueDates.length,
  };
}

export function computeNoSpendStats(challenge: NoSpendChallenge, todayDate: string) {
  const days: Array<{ date: string; dayNumber: number; status: 'no_spend' | 'spent' | 'unlogged' | 'upcoming' }> = [];
  let noSpendCount = 0;
  let spentCount = 0;

  for (let i = 0; i < Math.max(1, challenge.targetDays); i++) {
    const date = addDaysToDate(challenge.startDate, i);
    const logged = challenge.loggedDays[date];
    if (logged === 'no_spend') noSpendCount += 1;
    if (logged === 'spent') spentCount += 1;
    const status = logged
      ? logged
      : date > todayDate
        ? 'upcoming'
        : 'unlogged';
    days.push({ date, dayNumber: i + 1, status });
  }

  // Active streak from most recent logged no-spend day walking back
  let streak = 0;
  let cursor = challenge.loggedDays[todayDate] === 'no_spend' ? todayDate : addDaysToDate(todayDate, -1);
  while (challenge.loggedDays[cursor] === 'no_spend') {
    streak += 1;
    cursor = addDaysToDate(cursor, -1);
  }

  const estimatedSaved = Math.round(noSpendCount * Math.max(0, challenge.dailySavingsEstimate));
  const progressPct = Math.min(100, Math.round((noSpendCount / Math.max(1, challenge.targetDays)) * 100));

  return {
    days,
    noSpendCount,
    spentCount,
    streak,
    estimatedSaved,
    progressPct,
    completed: noSpendCount >= challenge.targetDays,
  };
}

export function computeEmergencyFundStats(fund: EmergencyFundState) {
  const essentials = Math.max(0, Number(fund.monthlyEssentials) || 0);
  const targetMonths = Math.max(1, Math.round(Number(fund.targetMonths) || 6));
  const current = Math.max(0, Number(fund.currentBalance) || 0);
  const monthlyContrib = Math.max(0, Number(fund.monthlyContribution) || 0);

  const targetAmount = Math.round(essentials * targetMonths);
  const shortfall = Math.max(0, targetAmount - current);
  const monthsCovered = essentials > 0 ? Math.round((current / essentials) * 10) / 10 : 0;
  const pctFunded = targetAmount > 0 ? Math.min(100, Math.round((current / targetAmount) * 100)) : 0;
  const monthsToGoal =
    shortfall === 0 ? 0 : monthlyContrib > 0 ? Math.ceil(shortfall / monthlyContrib) : null;

  return {
    targetAmount,
    shortfall,
    monthsCovered,
    pctFunded,
    monthsToGoal,
  };
}

export function estimatePayoffMonths(balance: number, apr: number, monthlyPayment: number): number | null {
  if (balance <= 0) return 0;
  if (monthlyPayment <= 0) return null;
  const monthlyRate = Math.max(0, apr) / 100 / 12;
  if (monthlyRate === 0) return Math.ceil(balance / monthlyPayment);
  const firstMonthInterest = balance * monthlyRate;
  if (monthlyPayment <= firstMonthInterest) return null;

  let remaining = balance;
  let months = 0;
  while (remaining > 0.01 && months < 600) {
    remaining = remaining * (1 + monthlyRate) - monthlyPayment;
    months += 1;
  }
  return months;
}

export function computeDebtPlan(debts: DebtItem[], strategy: 'avalanche' | 'snowball') {
  const activeDebts = debts.filter((d) => d.balance > 0);
  const totalBalance = Math.round(activeDebts.reduce((s, d) => s + d.balance, 0) * 100) / 100;
  const totalOriginal = Math.round(activeDebts.reduce((s, d) => s + Math.max(d.originalBalance, d.balance), 0) * 100) / 100;
  const totalMinPayment = Math.round(activeDebts.reduce((s, d) => s + d.minPayment, 0) * 100) / 100;
  const weightedApr =
    totalBalance > 0
      ? Math.round(
          (activeDebts.reduce((s, d) => s + d.balance * d.apr, 0) / totalBalance) * 10,
        ) / 10
      : 0;
  const paidOffPct =
    totalOriginal > 0 ? Math.min(100, Math.round(((totalOriginal - totalBalance) / totalOriginal) * 100)) : 0;

  const prioritized = [...activeDebts].sort((a, b) =>
    strategy === 'avalanche' ? b.apr - a.apr || a.balance - b.balance : a.balance - b.balance || b.apr - a.apr,
  );

  return {
    activeCount: activeDebts.length,
    totalBalance,
    totalMinPayment,
    weightedApr,
    paidOffPct,
    prioritized,
    topFocusDebt: prioritized[0] || null,
  };
}

export function evaluatePurchaseChecklist(
  checks: PurchaseChecklistChecks,
  estimatedCost: number,
  remainingBudget: number,
): {
  score: number;
  checkedCount: number;
  verdict: 'buy' | 'wait' | 'skip';
  title: string;
  advice: string;
} {
  const values = [
    checks.needWithinWeek,
    checks.fitsMonthlyBudget,
    checks.comparedCheaperOption,
    checks.waited24Hours,
    checks.checkedPriceHistory,
  ];
  const checkedCount = values.filter(Boolean).length;
  const overBudget = estimatedCost > 0 && estimatedCost > remainingBudget;

  let score = checkedCount * 20;
  if (overBudget) score = Math.max(0, score - 25);

  if (overBudget) {
    return {
      score,
      checkedCount,
      verdict: 'skip',
      title: 'Over this month’s remaining budget',
      advice: `This costs more than your remaining budget. Consider deferring it to next month or picking a lower-cost alternative.`,
    };
  }
  if (score >= 80 && checks.needWithinWeek && checks.fitsMonthlyBudget) {
    return {
      score,
      checkedCount,
      verdict: 'buy',
      title: 'Thoughtful & Ready to Buy',
      advice: 'You verified timing, budget fit, and alternatives. Go ahead with confidence.',
    };
  }
  if (score >= 40) {
    return {
      score,
      checkedCount,
      verdict: 'wait',
      title: 'Pause 24 Hours Before Buying',
      advice: 'A few checks are still open. Give it a day or compare prices once more before committing.',
    };
  }
  return {
    score,
    checkedCount,
    verdict: 'skip',
    title: 'Better to Skip for Now',
    advice: 'Save this money toward your emergency fund or priority family goals instead.',
  };
}
