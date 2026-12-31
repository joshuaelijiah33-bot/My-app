import {
  BLUEPRINT_LIMITS,
  BadgeStatus,
  BudgetAlert,
  CategoryBudget,
  Expense,
  HouseholdConfig,
  NextMonthRecommendation,
  PlannedPurchase,
  PurchasePriority,
  SavingsChallenge,
  SavingsGoal,
} from '../types/budget';

export function getMonthKeyFromDate(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getNextMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (month === 12) {
    return `${year + 1}-01`;
  }
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  return new Date(year, month, 0).getDate();
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatCompactCurrency(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    const val = Math.round((abs / 10000000) * 10) / 10;
    return `${sign}₹${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}Cr`;
  }
  if (abs >= 100000) {
    const val = Math.round((abs / 100000) * 10) / 10;
    return `${sign}₹${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (abs >= 10000) {
    const val = Math.round((abs / 1000) * 10) / 10;
    return `${sign}₹${val.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return formatCurrency(amount);
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_OPTIONS: ReadonlyArray<{ value: string; label: string; short: string }> =
  MONTH_NAMES.map((label, idx) => ({
    value: String(idx + 1).padStart(2, '0'),
    label,
    short: label.slice(0, 3),
  }));

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  if (!yearStr || Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return monthKey;
  }
  return `${MONTH_NAMES[monthIdx]} ${yearStr}`;
}

export function parseMonthKey(monthKey: string): { year: number; month: string } {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  const safeYear = Number.isInteger(year) && year >= 1900 && year <= 2100 ? year : new Date().getFullYear();
  const safeMonth =
    Number.isInteger(monthNum) && monthNum >= 1 && monthNum <= 12
      ? String(monthNum).padStart(2, '0')
      : String(new Date().getMonth() + 1).padStart(2, '0');
  return { year: safeYear, month: safeMonth };
}

export function composeMonthKey(year: number, month: string): string | null {
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return null;
  const monthNum = Number(month);
  if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) return null;
  return `${String(year).padStart(4, '0')}-${String(monthNum).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const total = year * 12 + (Number(month) - 1) + deltaMonths;
  const nextYear = Math.max(1900, Math.min(2100, Math.floor(total / 12)));
  const nextMonthIdx = ((total % 12) + 12) % 12;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonthIdx + 1).padStart(2, '0')}`;
}

export function buildYearOptions(centerYear: number, yearsBefore = 40, yearsAfter = 40): number[] {
  const start = Math.max(1900, centerYear - yearsBefore);
  const end = Math.min(2100, centerYear + yearsAfter);
  const years: number[] = [];
  for (let y = start; y <= end; y++) {
    years.push(y);
  }
  return years;
}

export function formatTimeLabel(time24: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time24.trim());
  if (!match) return time24;
  const hours24 = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours24 < 0 || hours24 > 23 || minutes < 0 || minutes > 59) return time24;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export function parseTimeInput(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;

  // Matches 24-hour ("14:30", "9:05", "0930") or 12-hour ("2:30 PM", "9am", "12:15 am")
  const match = /^(\d{1,2})(?::?(\d{2}))?\s*(AM|PM)?$/.exec(cleaned);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = match[2] !== undefined ? Number(match[2]) : 0;
  const meridiem = match[3];

  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) return null;

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'AM') {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
  } else if (hours < 0 || hours > 23) {
    return null;
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function buildTimeOptions(stepMinutes = 30): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [];
  const step = Math.max(5, stepMinutes);
  for (let totalMin = 0; totalMin < 24 * 60; totalMin += step) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    options.push({ value, label: formatTimeLabel(value) });
  }
  return options;
}

export interface MonthlySummary {
  monthKey: string;
  totalBudgeted: number;
  totalSpent: number;
  remainingBudget: number;
  spentPct: number;
  daysElapsed: number;
  daysRemaining: number;
  safeDailySpend: number;
  projectedMonthEndSpend: number;
  expectedSavings: number;
  savingsRatePct: number;
  priorityTotals: Record<PurchasePriority, number>;
  categoryBreakdown: Array<{
    category: string;
    budgetLimit: number;
    spent: number;
    remaining: number;
    pctUsed: number;
    alertThresholdPct: number;
    isFixed: boolean;
    status: 'on-track' | 'warning' | 'over';
  }>;
}

export function computeMonthlySummary(
  expenses: Expense[],
  budgets: CategoryBudget[],
  household: HouseholdConfig,
  monthKey: string,
  currentDayOfMonth = 10,
): MonthlySummary {
  const monthExpenses = expenses.filter((e) => e.monthKey === monthKey);
  const monthBudgets = budgets.filter((b) => b.monthKey === monthKey);

  const daysInMonth = getDaysInMonth(monthKey);
  const daysElapsed = Math.max(1, Math.min(daysInMonth, currentDayOfMonth));
  const daysRemaining = Math.max(1, daysInMonth - daysElapsed + 1);

  const priorityTotals: Record<PurchasePriority, number> = {
    BUY: 0,
    NEED: 0,
    WANT: 0,
    LUXURY: 0,
  };

  const spentByCategory = new Map<string, number>();
  let totalSpent = 0;

  for (const exp of monthExpenses) {
    totalSpent += exp.amount;
    priorityTotals[exp.priority] = (priorityTotals[exp.priority] || 0) + exp.amount;
    spentByCategory.set(exp.category, (spentByCategory.get(exp.category) || 0) + exp.amount);
  }

  let totalBudgeted = 0;
  const categoryBreakdown = monthBudgets.map((b) => {
    totalBudgeted += b.monthlyLimit;
    const spent = spentByCategory.get(b.category) || 0;
    const remaining = b.monthlyLimit - spent;
    const pctUsed = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : spent > 0 ? 100 : 0;
    let status: 'on-track' | 'warning' | 'over' = 'on-track';
    if (spent > b.monthlyLimit) {
      status = 'over';
    } else if (pctUsed >= b.alertThresholdPct) {
      status = 'warning';
    }
    return {
      category: b.category,
      budgetLimit: b.monthlyLimit,
      spent,
      remaining,
      pctUsed,
      alertThresholdPct: b.alertThresholdPct,
      isFixed: b.isFixed,
      status,
    };
  });

  // Include any unbudgeted category that has spending
  for (const [cat, spent] of spentByCategory.entries()) {
    if (!monthBudgets.some((b) => b.category === cat)) {
      categoryBreakdown.push({
        category: cat,
        budgetLimit: 0,
        spent,
        remaining: -spent,
        pctUsed: 100,
        alertThresholdPct: 80,
        isFixed: false,
        status: 'over',
      });
    }
  }

  const remainingBudget = totalBudgeted - totalSpent;
  const spentPct = totalBudgeted > 0 ? Math.round((totalSpent / totalBudgeted) * 100) : 0;
  const safeDailySpend = remainingBudget > 0 ? Math.round((remainingBudget / daysRemaining) * 100) / 100 : 0;
  const projectedMonthEndSpend = Math.round((totalSpent / daysElapsed) * daysInMonth);
  const expectedSavings = Math.max(0, household.monthlyIncome - totalSpent);
  const savingsRatePct =
    household.monthlyIncome > 0 ? Math.round(((household.monthlyIncome - totalSpent) / household.monthlyIncome) * 100) : 0;

  return {
    monthKey,
    totalBudgeted,
    totalSpent,
    remainingBudget,
    spentPct,
    daysElapsed,
    daysRemaining,
    safeDailySpend,
    projectedMonthEndSpend,
    expectedSavings,
    savingsRatePct,
    priorityTotals,
    categoryBreakdown,
  };
}

export interface PurchaseGuidance {
  verdict: 'safe' | 'caution' | 'stretch';
  headline: string;
  detail: string;
  pointsAwardedOnPlan: number;
}

export function evaluatePurchaseDecision(
  item: Pick<PlannedPurchase, 'estimatedCost' | 'priority' | 'category'>,
  categoryRemaining: number,
  safeDailySpend: number,
  monthlyRemaining: number,
): PurchaseGuidance {
  const { estimatedCost, priority, category } = item;

  if (estimatedCost > monthlyRemaining) {
    return {
      verdict: 'stretch',
      headline: 'Exceeds monthly remaining budget',
      detail: `This ${priority.toLowerCase()} item exceeds your total remaining monthly budget by ${formatCurrency(estimatedCost - monthlyRemaining)}. Consider deferring to next month.`,
      pointsAwardedOnPlan: priority === 'NEED' || priority === 'BUY' ? 10 : 5,
    };
  }

  if (estimatedCost > categoryRemaining) {
    return {
      verdict: 'caution',
      headline: `Over ${category} cap`,
      detail: `${category} has ${formatCurrency(Math.max(0, categoryRemaining))} left. Approve only if shifting funds from another category.`,
      pointsAwardedOnPlan: 15,
    };
  }

  if (priority === 'LUXURY' && estimatedCost > safeDailySpend * 2) {
    return {
      verdict: 'caution',
      headline: 'High-impact luxury purchase',
      detail: `Fits inside ${category}, but equals more than 2 days of safe-to-spend (${formatCurrency(safeDailySpend)}/day).`,
      pointsAwardedOnPlan: 20,
    };
  }

  return {
    verdict: 'safe',
    headline: 'Fits comfortably within budget',
    detail: `Leaves ${formatCurrency(categoryRemaining - estimatedCost)} remaining in ${category} this month.`,
    pointsAwardedOnPlan: priority === 'NEED' || priority === 'BUY' ? 30 : 20,
  };
}

export function detectBudgetAlerts(
  summary: MonthlySummary,
  existingAlerts: BudgetAlert[],
  ownerId: string,
  todayDate: string,
): BudgetAlert[] {
  const newAlerts: BudgetAlert[] = [];

  const milestones: Array<{ pct: number; severity: BudgetAlert['severity']; label: string; phrase: (cat: string) => string }> = [
    { pct: 100, severity: 'critical', label: '100% Reached', phrase: (cat) => `Your ${cat} budget is finished! Pause non-essential buys in this category.` },
    { pct: 90, severity: 'critical', label: '90% Almost Finished', phrase: (cat) => `Your ${cat} budget is almost finished!` },
    { pct: 75, severity: 'warning', label: '75% Used', phrase: (cat) => `Your ${cat} budget reached 75% — slow down spending to finish on track.` },
    { pct: 50, severity: 'info', label: '50% Halfway', phrase: (cat) => `Your ${cat} budget is halfway used (50%).` },
  ];

  for (const cat of summary.categoryBreakdown) {
    if (cat.budgetLimit <= 0) continue;
    const hit = milestones.find((m) => cat.pctUsed >= m.pct);
    if (!hit) continue;

    const slug = cat.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const alertId = `alert-${hit.pct}-${slug}-${summary.monthKey}`;
    const alreadyExists = existingAlerts.some(
      (a) =>
        a.id === alertId ||
        (a.category === cat.category && a.title.includes(`${hit.pct}%`)) ||
        (hit.pct === 100 && a.category === cat.category && a.severity === 'critical' && a.title.includes('Exceeded')),
    );
    if (!alreadyExists) {
      const remainingText =
        cat.remaining >= 0
          ? `${formatCurrency(cat.remaining)} left`
          : `over by ${formatCurrency(Math.abs(cat.remaining))}`;
      newAlerts.push({
        id: alertId,
        ownerId,
        severity: hit.severity,
        title: `${cat.category}: ${hit.label}`,
        message: `${hit.phrase(cat.category)} Spent ${formatCurrency(cat.spent)} of ${formatCurrency(cat.budgetLimit)} (${remainingText}).`,
        category: cat.category,
        acknowledged: false,
        createdDate: todayDate,
      });
    }
  }

  const luxuryShare = summary.totalSpent > 0 ? summary.priorityTotals.LUXURY / summary.totalSpent : 0;
  if (luxuryShare > 0.22 && summary.priorityTotals.LUXURY > 5000) {
    const exists = existingAlerts.some((a) => a.category === 'Discretionary' && a.title.includes('Luxury'));
    if (!exists) {
      newAlerts.push({
        id: `alert-luxury-${summary.monthKey}`,
        ownerId,
        severity: 'warning',
        title: 'Luxury Spending Above 22%',
        message: `LUXURY purchases total ${formatCurrency(summary.priorityTotals.LUXURY)} (${Math.round(luxuryShare * 100)}% of spend).`,
        category: 'Discretionary',
        acknowledged: false,
        createdDate: todayDate,
      });
    }
  }

  return newAlerts;
}

export interface AutoNextMonthPlan {
  currentMonthKey: string;
  nextMonthKey: string;
  targetSpendCap: number;
  totalCurrentBudget: number;
  totalRecommendedBudget: number;
  projectedMonthlySavings: number;
  recommendations: NextMonthRecommendation[];
}

export function generateNextMonthBudgetPlan(
  expenses: Expense[],
  currentBudgets: CategoryBudget[],
  monthlyIncome: number,
  savingsTargetPct: number,
  currentMonthKey: string,
): AutoNextMonthPlan {
  const nextMonthKey = getNextMonthKey(currentMonthKey);
  const monthExpenses = expenses.filter((e) => e.monthKey === currentMonthKey);
  const monthBudgets = currentBudgets.filter((b) => b.monthKey === currentMonthKey);

  const spentMap = new Map<string, number>();
  const luxuryMap = new Map<string, number>();
  for (const exp of monthExpenses) {
    spentMap.set(exp.category, (spentMap.get(exp.category) || 0) + exp.amount);
    if (exp.priority === 'LUXURY') {
      luxuryMap.set(exp.category, (luxuryMap.get(exp.category) || 0) + exp.amount);
    }
  }

  const targetSpendCap = Math.max(0, Math.round(monthlyIncome * (1 - savingsTargetPct / 100)));

  const recommendations: NextMonthRecommendation[] = monthBudgets.map((b) => {
    const actualSpent = spentMap.get(b.category) || 0;
    const luxurySpent = luxuryMap.get(b.category) || 0;
    let recommendedLimit = b.monthlyLimit;
    let reason = 'Matches current pace and target.';

    if (b.isFixed) {
      if (actualSpent > b.monthlyLimit * 1.05) {
        recommendedLimit = Math.round(actualSpent / 100) * 100;
        reason = 'Adjusted fixed bill estimate to match recent actuals.';
      } else {
        reason = 'Fixed essential kept stable.';
      }
    } else if (actualSpent > b.monthlyLimit) {
      if (luxurySpent > actualSpent * 0.35) {
        // Trim excess luxury rather than inflating budget endlessly
        recommendedLimit = Math.round((b.monthlyLimit * 1.05) / 100) * 100;
        reason = 'Slightly raised cap by 5%; trim luxury items to stay on track.';
      } else {
        recommendedLimit = Math.round((actualSpent * 1.05) / 100) * 100;
        reason = 'Raised to cover recurring essential demand (+5% buffer).';
      }
    } else if (actualSpent < b.monthlyLimit * 0.65 && b.monthlyLimit >= 1000) {
      const trimmed = Math.max(Math.round((actualSpent * 1.2) / 100) * 100, Math.round((b.monthlyLimit * 0.85) / 100) * 100);
      recommendedLimit = Math.min(b.monthlyLimit, Math.max(500, trimmed));
      reason = 'Trimmed unused slack to boost family savings.';
    } else {
      reason = 'Healthy utilization; maintained for next month.';
    }

    return {
      category: b.category,
      currentLimit: b.monthlyLimit,
      actualSpent,
      recommendedLimit,
      delta: recommendedLimit - b.monthlyLimit,
      isFixed: b.isFixed,
      alertThresholdPct: b.alertThresholdPct,
      reason,
    };
  });

  // Scale flexible budgets gently if total exceeds targetSpendCap
  let totalRecommended = recommendations.reduce((sum, r) => sum + r.recommendedLimit, 0);
  if (targetSpendCap > 0 && totalRecommended > targetSpendCap) {
    const fixedTotal = recommendations.filter((r) => r.isFixed).reduce((s, r) => s + r.recommendedLimit, 0);
    const flexTotal = totalRecommended - fixedTotal;
    const availableForFlex = Math.max(0, targetSpendCap - fixedTotal);
    if (flexTotal > 0 && availableForFlex < flexTotal) {
      const ratio = availableForFlex / flexTotal;
      for (const rec of recommendations) {
        if (!rec.isFixed) {
          rec.recommendedLimit = Math.max(500, Math.round((rec.recommendedLimit * ratio) / 100) * 100);
          rec.delta = rec.recommendedLimit - rec.currentLimit;
          rec.reason = `Balanced to preserve ${savingsTargetPct}% savings goal.`;
        }
      }
      totalRecommended = recommendations.reduce((sum, r) => sum + r.recommendedLimit, 0);
    }
  }

  const totalCurrentBudget = monthBudgets.reduce((sum, b) => sum + b.monthlyLimit, 0);
  const projectedMonthlySavings = Math.max(0, monthlyIncome - totalRecommended);

  return {
    currentMonthKey,
    nextMonthKey,
    targetSpendCap,
    totalCurrentBudget,
    totalRecommendedBudget: totalRecommended,
    projectedMonthlySavings,
    recommendations,
  };
}

export function computeEarnedBadges(
  household: HouseholdConfig,
  expenses: Expense[],
  plannedPurchases: PlannedPurchase[],
  savingsGoals: SavingsGoal[],
  challenges: SavingsChallenge[],
): BadgeStatus[] {
  const completedChallenges = challenges.filter((c) => c.status === 'completed').length;
  const fundedGoals = savingsGoals.filter((g) => g.currentAmount >= g.targetAmount * 0.5).length;
  const smartPlannedPurchased = plannedPurchases.filter(
    (p) => p.status === 'purchased' && (p.priority === 'BUY' || p.priority === 'NEED'),
  ).length;
  const totalSaved = savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);

  return [
    {
      id: 'badge-first-bloom',
      name: 'First Bloom',
      criteria: 'Log 5 family expenses with priority tags',
      earned: expenses.length >= 5,
      progressLabel: `${Math.min(5, expenses.length)}/5 logged`,
    },
    {
      id: 'badge-smart-planner',
      name: 'Smart Planner',
      criteria: 'Complete 2 NEED or BUY planned purchases',
      earned: smartPlannedPurchased >= 2,
      progressLabel: `${Math.min(2, smartPlannedPurchased)}/2 completed`,
    },
    {
      id: 'badge-streak-keeper',
      name: '7-Day Streak',
      criteria: 'Maintain a 7-day family budget check-in streak',
      earned: household.streakDays >= 7,
      progressLabel: `${Math.min(7, household.streakDays)}/7 days`,
    },
    {
      id: 'badge-challenge-champ',
      name: 'Challenge Champion',
      criteria: 'Finish at least 1 family savings challenge',
      earned: completedChallenges >= 1,
      progressLabel: `${Math.min(1, completedChallenges)}/1 finished`,
    },
    {
      id: 'badge-goal-builder',
      name: 'Goal Builder',
      criteria: 'Reach 50% on a family savings goal',
      earned: fundedGoals >= 1,
      progressLabel: `${Math.min(1, fundedGoals)}/1 halfway`,
    },
    {
      id: 'badge-nest-egg',
      name: 'Family Nest Egg',
      criteria: 'Save ₹1,00,000+ across active family goals',
      earned: totalSaved >= 100000,
      progressLabel: `${formatCurrency(Math.min(100000, totalSaved))}/₹1,00,000`,
    },
  ];
}

export function getMemberSpendingBreakdown(
  expenses: Expense[],
  monthKey: string,
): Array<{ memberName: string; total: number; count: number }> {
  const map = new Map<string, { total: number; count: number }>();
  for (const exp of expenses) {
    if (exp.monthKey !== monthKey) continue;
    const prev = map.get(exp.memberName) || { total: 0, count: 0 };
    map.set(exp.memberName, { total: prev.total + exp.amount, count: prev.count + 1 });
  }
  return Array.from(map.entries())
    .map(([memberName, stats]) => ({ memberName, ...stats }))
    .sort((a, b) => b.total - a.total);
}

export function getDailyCumulativeSeries(
  expenses: Expense[],
  monthKey: string,
  totalBudgeted: number,
  daysElapsed: number,
): Array<{ day: number; actualCumulative: number; idealCumulative: number }> {
  const daysInMonth = getDaysInMonth(monthKey);
  const dailySpend = new Map<number, number>();
  for (const exp of expenses) {
    if (exp.monthKey !== monthKey) continue;
    const day = Number(exp.date.slice(8, 10));
    if (day >= 1 && day <= daysInMonth) {
      dailySpend.set(day, (dailySpend.get(day) || 0) + exp.amount);
    }
  }

  let running = 0;
  const series: Array<{ day: number; actualCumulative: number; idealCumulative: number }> = [];
  const cap = Math.max(daysElapsed, 1);
  for (let d = 1; d <= cap; d++) {
    running += dailySpend.get(d) || 0;
    series.push({
      day: d,
      actualCumulative: Math.round(running),
      idealCumulative: Math.round((totalBudgeted / daysInMonth) * d),
    });
  }
  return series;
}

export function validateExpenseInput(input: {
  title: string;
  amount: string | number;
  category: string;
  priority: PurchasePriority;
  memberName: string;
  date: string;
  notes: string;
}): { valid: true; amount: number } | { valid: false; error: string } {
  const title = input.title.trim();
  if (!title) return { valid: false, error: 'Please enter an expense title.' };
  if (title.length > BLUEPRINT_LIMITS.titleMax) {
    return { valid: false, error: `Title must be ${BLUEPRINT_LIMITS.titleMax} characters or fewer.` };
  }
  const amount = typeof input.amount === 'number' ? input.amount : Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
    return { valid: false, error: 'Please enter a valid positive amount.' };
  }
  if (!input.category.trim() || input.category.length > BLUEPRINT_LIMITS.categoryMax) {
    return { valid: false, error: 'Please choose a valid category.' };
  }
  if (!input.memberName.trim() || input.memberName.length > BLUEPRINT_LIMITS.memberNameMax) {
    return { valid: false, error: 'Please choose a family member.' };
  }
  if (!BLUEPRINT_LIMITS.datePattern.test(input.date)) {
    return { valid: false, error: 'Please provide a valid date (YYYY-MM-DD).' };
  }
  if (input.notes.length > BLUEPRINT_LIMITS.notesMax) {
    return { valid: false, error: `Notes must be ${BLUEPRINT_LIMITS.notesMax} characters or fewer.` };
  }
  return { valid: true, amount: Math.round(amount * 100) / 100 };
}

export function validatePlannedPurchaseInput(input: {
  title: string;
  estimatedCost: string | number;
  category: string;
  priority: PurchasePriority;
  memberName: string;
  targetDate: string;
  notes: string;
}): { valid: true; estimatedCost: number } | { valid: false; error: string } {
  const res = validateExpenseInput({
    title: input.title,
    amount: input.estimatedCost,
    category: input.category,
    priority: input.priority,
    memberName: input.memberName,
    date: input.targetDate,
    notes: input.notes,
  });
  if (!res.valid) return res;
  return { valid: true, estimatedCost: res.amount };
}
