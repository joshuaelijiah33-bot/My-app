import {
  FourQuestionsAnswers,
  PriceMemoryItem,
  RecurrenceFrequency,
  ShoppingListItem,
} from '../types/assistant';
import { Expense, HouseholdConfig, PurchasePriority } from '../types/budget';
import { MonthlySummary, PurchaseGuidance, formatCurrency, formatMonthLabel } from './budgetEngine';

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (month <= 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

export function getDaysUntilDate(targetDate: string, todayDate: string): number {
  const t = new Date(`${targetDate}T00:00:00`);
  const n = new Date(`${todayDate}T00:00:00`);
  if (Number.isNaN(t.getTime()) || Number.isNaN(n.getTime())) return 0;
  return Math.round((t.getTime() - n.getTime()) / (1000 * 60 * 60 * 24));
}

export function addDaysToDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function advanceDateByFrequency(dateStr: string, frequency: RecurrenceFrequency): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  if (frequency === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else if (frequency === 'monthly') {
    d.setMonth(d.getMonth() + 1);
  } else if (frequency === 'quarterly') {
    d.setMonth(d.getMonth() + 3);
  } else if (frequency === 'yearly') {
    d.setFullYear(d.getFullYear() + 1);
  } else {
    return dateStr;
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface PeriodTotals {
  dailyTotal: number;
  dailyCount: number;
  weeklyTotal: number;
  weeklyCount: number;
  monthlyTotal: number;
  monthlyCount: number;
  categoryTotals: Array<{ category: string; total: number; count: number; pct: number }>;
}

export function computePeriodTotals(
  expenses: Expense[],
  referenceDate: string,
  monthKey: string,
): PeriodTotals {
  const monthExpenses = expenses.filter((e) => e.monthKey === monthKey);
  const ref = new Date(`${referenceDate}T00:00:00`);
  const weekStart = new Date(ref);
  weekStart.setDate(ref.getDate() - 6);

  let dailyTotal = 0;
  let dailyCount = 0;
  let weeklyTotal = 0;
  let weeklyCount = 0;
  let monthlyTotal = 0;

  const catMap = new Map<string, { total: number; count: number }>();

  for (const e of expenses) {
    if (e.date === referenceDate) {
      dailyTotal += e.amount;
      dailyCount += 1;
    }
    const expDate = new Date(`${e.date}T00:00:00`);
    if (!Number.isNaN(expDate.getTime()) && expDate >= weekStart && expDate <= ref) {
      weeklyTotal += e.amount;
      weeklyCount += 1;
    }
  }

  for (const e of monthExpenses) {
    monthlyTotal += e.amount;
    const prev = catMap.get(e.category) || { total: 0, count: 0 };
    catMap.set(e.category, { total: prev.total + e.amount, count: prev.count + 1 });
  }

  const categoryTotals = Array.from(catMap.entries())
    .map(([category, stats]) => ({
      category,
      total: Math.round(stats.total * 100) / 100,
      count: stats.count,
      pct: monthlyTotal > 0 ? Math.round((stats.total / monthlyTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    dailyTotal: Math.round(dailyTotal * 100) / 100,
    dailyCount,
    weeklyTotal: Math.round(weeklyTotal * 100) / 100,
    weeklyCount,
    monthlyTotal: Math.round(monthlyTotal * 100) / 100,
    monthlyCount: monthExpenses.length,
    categoryTotals,
  };
}

export interface FourQuestionsEvaluation {
  answeredCount: number;
  verdict: 'buy' | 'compare' | 'postpone' | 'skip';
  headline: string;
  advice: string;
}

export function evaluateFourQuestions(
  answers: FourQuestionsAnswers,
  priority: PurchasePriority,
  budgetGuidance?: PurchaseGuidance | null,
): FourQuestionsEvaluation {
  const answeredCount = [
    answers.reallyNeed,
    answers.canAfford,
    answers.cheaperAlternative,
    answers.canPostpone,
  ].filter((v) => v !== null).length;

  if (answers.canAfford === false || budgetGuidance?.verdict === 'stretch') {
    return {
      answeredCount,
      verdict: 'skip',
      headline: 'Hold off — stretches your budget',
      advice:
        'Since this cannot comfortably fit your current budget, postpone it or save toward it in a goal first (+20 pts if deferred).',
    };
  }

  if (answers.reallyNeed === false && answers.canPostpone === true) {
    return {
      answeredCount,
      verdict: 'postpone',
      headline: 'Wait 48 hours before buying',
      advice:
        'You noted this is not essential and can wait. Deferring it protects your monthly savings goal.',
    };
  }

  if (answers.cheaperAlternative === true) {
    return {
      answeredCount,
      verdict: 'compare',
      headline: 'Compare the cheaper alternative first',
      advice:
        'Since a lower-cost option exists, check Price Memory or pick the economical version to save money.',
    };
  }

  if (answers.reallyNeed === true && answers.canAfford === true && answers.canPostpone === false) {
    return {
      answeredCount,
      verdict: 'buy',
      headline: 'Thoughtful purchase — good to go',
      advice: `Passes your 4-question ${priority} check and fits your plan. Log the final price to update Price Memory.`,
    };
  }

  if (answers.canPostpone === true) {
    return {
      answeredCount,
      verdict: 'postpone',
      headline: 'Consider postponing this item',
      advice: 'If it can wait until next week or next month, your future self will thank you.',
    };
  }

  if (priority === 'LUXURY') {
    return {
      answeredCount,
      verdict: 'compare',
      headline: 'Double-check luxury impact',
      advice: 'Answer all 4 questions to confirm this big non-essential item fits your savings priorities.',
    };
  }

  return {
    answeredCount,
    verdict: answeredCount === 4 ? 'buy' : 'compare',
    headline: answeredCount === 4 ? 'Ready for your decision' : 'Answer all 4 questions before buying',
    advice:
      answeredCount === 4
        ? 'You reviewed need, affordability, alternatives, and timing.'
        : 'Take 10 seconds to check need, affordability, cheaper options, and timing.',
  };
}

export interface ShoppingSummary {
  totalItems: number;
  purchasedCount: number;
  estimatedTotal: number;
  actualTotal: number;
  remainingEstimate: number;
  variance: number; // actual - estimated for purchased items
  budgetCap: number;
  overBudgetCap: boolean;
}

export function computeShoppingSummary(items: ShoppingListItem[], budgetCap: number): ShoppingSummary {
  const estimatedTotal = items.reduce((sum, i) => sum + i.estimatedPrice, 0);
  const purchasedItems = items.filter((i) => i.purchased);
  const actualTotal = purchasedItems.reduce((sum, i) => sum + (i.actualPrice ?? i.estimatedPrice), 0);
  const estimatedForPurchased = purchasedItems.reduce((sum, i) => sum + i.estimatedPrice, 0);
  const remainingEstimate = items
    .filter((i) => !i.purchased)
    .reduce((sum, i) => sum + i.estimatedPrice, 0);

  return {
    totalItems: items.length,
    purchasedCount: purchasedItems.length,
    estimatedTotal: Math.round(estimatedTotal * 100) / 100,
    actualTotal: Math.round(actualTotal * 100) / 100,
    remainingEstimate: Math.round(remainingEstimate * 100) / 100,
    variance: Math.round((actualTotal - estimatedForPurchased) * 100) / 100,
    budgetCap,
    overBudgetCap: budgetCap > 0 && actualTotal + remainingEstimate > budgetCap,
  };
}

export function upsertPriceMemory(
  existing: PriceMemoryItem[],
  input: { itemName: string; price: number; date: string; unit?: string; category?: string },
): PriceMemoryItem[] {
  const cleanName = input.itemName.trim();
  if (!cleanName || !Number.isFinite(input.price) || input.price <= 0) return existing;

  const normalized = cleanName.toLowerCase();
  const idx = existing.findIndex((p) => p.itemName.toLowerCase() === normalized);

  if (idx >= 0) {
    const prev = existing[idx];
    const next: PriceMemoryItem = {
      ...prev,
      lastPrice: prev.currentPrice,
      currentPrice: Math.round(input.price * 100) / 100,
      lastUpdated: input.date,
      unit: input.unit?.trim() || prev.unit,
      category: input.category?.trim() || prev.category,
      history: [...prev.history.slice(-11), { date: input.date, price: Math.round(input.price * 100) / 100 }],
    };
    const copy = [...existing];
    copy[idx] = next;
    return copy;
  }

  const created: PriceMemoryItem = {
    id: `pm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    itemName: cleanName,
    unit: input.unit?.trim() || 'unit',
    category: input.category?.trim() || 'Groceries',
    lastPrice: Math.round(input.price * 100) / 100,
    currentPrice: Math.round(input.price * 100) / 100,
    lastUpdated: input.date,
    history: [{ date: input.date, price: Math.round(input.price * 100) / 100 }],
  };
  return [created, ...existing];
}

export function getPriceDelta(item: Pick<PriceMemoryItem, 'lastPrice' | 'currentPrice'>): {
  diff: number;
  pct: number;
  direction: 'up' | 'down' | 'same';
} {
  const diff = Math.round((item.currentPrice - item.lastPrice) * 100) / 100;
  const pct = item.lastPrice > 0 ? Math.round((diff / item.lastPrice) * 1000) / 10 : 0;
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
  return { diff, pct, direction };
}

export interface FamilyMoneyReport {
  monthKey: string;
  totalIncome: number;
  totalExpenses: number;
  totalSavings: number;
  savingsRatePct: number;
  highestCategory: { category: string; spent: number; pctOfTotal: number } | null;
  areasToSave: Array<{ category: string; currentSpent: number; potentialMonthlySaving: number; reason: string }>;
}

export function computeFamilyMoneyReport(
  summary: MonthlySummary,
  household: HouseholdConfig,
  expenses: Expense[],
  monthKey: string,
): FamilyMoneyReport {
  const monthExpenses = expenses.filter((e) => e.monthKey === monthKey);
  const totalExpenses = summary.totalSpent;
  const totalSavings = Math.max(0, household.monthlyIncome - totalExpenses);
  const savingsRatePct =
    household.monthlyIncome > 0 ? Math.round((totalSavings / household.monthlyIncome) * 100) : 0;

  const sortedCats = [...summary.categoryBreakdown]
    .filter((c) => c.spent > 0)
    .sort((a, b) => b.spent - a.spent);

  const highestCategory =
    sortedCats.length > 0
      ? {
          category: sortedCats[0].category,
          spent: sortedCats[0].spent,
          pctOfTotal: totalExpenses > 0 ? Math.round((sortedCats[0].spent / totalExpenses) * 100) : 0,
        }
      : null;

  const areasToSave: FamilyMoneyReport['areasToSave'] = [];

  for (const cat of sortedCats) {
    if (cat.isFixed) continue;
    const catDiscretionary = monthExpenses
      .filter((e) => e.category === cat.category && (e.priority === 'WANT' || e.priority === 'LUXURY'))
      .reduce((s, e) => s + e.amount, 0);

    if (cat.status === 'over' && cat.budgetLimit > 0) {
      areasToSave.push({
        category: cat.category,
        currentSpent: cat.spent,
        potentialMonthlySaving: Math.round(cat.spent - cat.budgetLimit),
        reason: `Exceeded your ${formatCurrency(cat.budgetLimit)} monthly cap (${cat.pctUsed}% used).`,
      });
    } else if (catDiscretionary > 0 && cat.spent > 0 && catDiscretionary / cat.spent >= 0.4) {
      areasToSave.push({
        category: cat.category,
        currentSpent: cat.spent,
        potentialMonthlySaving: Math.round(catDiscretionary * 0.3),
        reason: `${formatCurrency(catDiscretionary)} of ${cat.category} spend was tagged WANT or LUXURY.`,
      });
    } else if (cat.pctUsed >= 75 && cat.budgetLimit > 0) {
      areasToSave.push({
        category: cat.category,
        currentSpent: cat.spent,
        potentialMonthlySaving: Math.round(cat.spent * 0.15),
        reason: `Reached ${cat.pctUsed}% of your ${formatCurrency(cat.budgetLimit)} cap — trimming 15% creates breathing room.`,
      });
    }
  }

  return {
    monthKey,
    totalIncome: household.monthlyIncome,
    totalExpenses,
    totalSavings,
    savingsRatePct,
    highestCategory,
    areasToSave: areasToSave.slice(0, 4),
  };
}

export interface SmartMoneySuggestion {
  id: string;
  tone: 'warning' | 'positive' | 'tip';
  title: string;
  detail: string;
  metricLabel: string;
}

export function generateSmartMoneySuggestions(
  expenses: Expense[],
  summary: MonthlySummary,
  priceMemory: PriceMemoryItem[],
  monthKey: string,
): SmartMoneySuggestion[] {
  const suggestions: SmartMoneySuggestion[] = [];
  const monthExpenses = expenses.filter((e) => e.monthKey === monthKey);

  if (monthExpenses.length === 0) {
    return [
      {
        id: 'sug-empty',
        tone: 'tip',
        title: 'Log a few expenses to unlock tailored suggestions',
        detail: `No expenses are recorded for ${formatMonthLabel(monthKey)} yet. Suggestions always come from your actual spending, never guesswork.`,
        metricLabel: '0 entries',
      },
    ];
  }

  const prevMonthKey = getPreviousMonthKey(monthKey);
  const prevMonthExpenses = expenses.filter((e) => e.monthKey === prevMonthKey);

  // 1. Real month-over-month category comparison (only when previous month has recorded entries)
  if (prevMonthExpenses.length > 0) {
    const prevByCat = new Map<string, number>();
    for (const e of prevMonthExpenses) {
      prevByCat.set(e.category, (prevByCat.get(e.category) || 0) + e.amount);
    }
    const currByCat = new Map<string, number>();
    for (const e of monthExpenses) {
      currByCat.set(e.category, (currByCat.get(e.category) || 0) + e.amount);
    }

    for (const [cat, currAmt] of currByCat.entries()) {
      const prevAmt = prevByCat.get(cat) || 0;
      if (prevAmt <= 0 || cat === 'Housing & Utilities') continue;
      const pctChange = Math.round(((currAmt - prevAmt) / prevAmt) * 100);
      if (pctChange >= 15 && currAmt - prevAmt >= 300) {
        const actionHint =
          cat === 'Dining Out' || cat === 'Groceries'
            ? 'Try preparing meals at home twice more per week to ease this back down.'
            : `Review recent ${cat} entries and pause non-essential items for a few days.`;
        suggestions.push({
          id: `sug-mom-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          tone: 'warning',
          title: `Your ${cat} expenses increased by ${pctChange}% vs ${formatMonthLabel(prevMonthKey)}`,
          detail: `Recorded ${formatCurrency(currAmt)} this month compared to ${formatCurrency(prevAmt)} last month. ${actionHint}`,
          metricLabel: `+${pctChange}%`,
        });
      }
    }
  }

  // 2. Discretionary (WANT + LUXURY) share from actual recorded tags
  const luxurySpend = summary.priorityTotals.LUXURY || 0;
  const wantSpend = summary.priorityTotals.WANT || 0;
  const discretionarySpend = luxurySpend + wantSpend;
  if (summary.totalSpent > 0 && discretionarySpend / summary.totalSpent >= 0.2) {
    const pct = Math.round((discretionarySpend / summary.totalSpent) * 100);
    suggestions.push({
      id: 'sug-discretionary',
      tone: luxurySpend > wantSpend ? 'warning' : 'tip',
      title: `${pct}% of recorded spending is WANT + LUXURY`,
      detail: `You spent ${formatCurrency(discretionarySpend)} on discretionary items (${formatCurrency(wantSpend)} WANT, ${formatCurrency(luxurySpend)} LUXURY). Run the 4-question check before the next non-essential purchase.`,
      metricLabel: formatCurrency(discretionarySpend),
    });
  }

  // 3. Budget category approaching or exceeding limit
  const highCats = summary.categoryBreakdown
    .filter((c) => !c.isFixed && c.budgetLimit > 0 && c.pctUsed >= 75)
    .sort((a, b) => b.pctUsed - a.pctUsed);
  if (highCats.length > 0) {
    const top = highCats[0];
    suggestions.push({
      id: `sug-cap-${top.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      tone: top.pctUsed >= 100 ? 'warning' : 'tip',
      title: `${top.category} has reached ${top.pctUsed}% of its monthly cap`,
      detail:
        top.remaining >= 0
          ? `${formatCurrency(top.remaining)} left for the remaining ${summary.daysRemaining} days (${formatCurrency(Math.round(top.remaining / Math.max(1, summary.daysRemaining)))}/day).`
          : `Over cap by ${formatCurrency(Math.abs(top.remaining))}. Shift remaining flexible spending carefully.`,
      metricLabel: `${top.pctUsed}% used`,
    });
  }

  // 4. Price Memory inflation insights from saved price entries
  const biggestJump = [...priceMemory]
    .map((item) => ({ item, delta: getPriceDelta(item) }))
    .filter((entry) => entry.delta.direction === 'up' && entry.delta.pct >= 5)
    .sort((a, b) => b.delta.pct - a.delta.pct)[0];
  if (biggestJump) {
    suggestions.push({
      id: `sug-price-${biggestJump.item.id}`,
      tone: 'tip',
      title: `${biggestJump.item.itemName} price rose by ${biggestJump.delta.pct}%`,
      detail: `Moved from ${formatCurrency(biggestJump.item.lastPrice)} to ${formatCurrency(biggestJump.item.currentPrice)} per ${biggestJump.item.unit}. Consider comparing stores or buying in bulk.`,
      metricLabel: `+${biggestJump.delta.pct}%`,
    });
  }

  // 5. Positive reinforcement when savings rate is strong
  if (summary.savingsRatePct >= 25 && summary.totalSpent > 0) {
    suggestions.push({
      id: 'sug-savings-win',
      tone: 'positive',
      title: `On track to save ${summary.savingsRatePct}% of monthly income`,
      detail: `At your current recorded spend of ${formatCurrency(summary.totalSpent)}, you keep ${formatCurrency(summary.expectedSavings)} this month.`,
      metricLabel: `${summary.savingsRatePct}% saved`,
    });
  }

  return suggestions.slice(0, 4);
}
