import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  Calendar,
  CalendarDays,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  PiggyBank,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react';
import { CheckInMood, DailyCheckIn } from '../types/features';
import { DailyCheckInCard } from './DailyCheckInCard';
import {
  BudgetAlert,
  Expense,
  HouseholdConfig,
  NavTab,
  PRIORITIES,
  PlannedPurchase,
  PurchasePriority,
} from '../types/budget';
import { MonthlySummary } from '../utils/budgetEngine';
import {
  SmartMoneySuggestion,
  computePeriodTotals,
  getPreviousMonthKey,
} from '../utils/assistantEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { MoneySubTab } from './MoneyHubView';
import { AlertSeverityTag, PriorityLabel } from './PriorityLabel';
import {
  CategoryBudgetRow,
  CategoryDetailModal,
  getCategoryVisual,
} from './CategoryDetailModal';

interface OverviewViewProps {
  household: HouseholdConfig;
  summary: MonthlySummary;
  expenses: Expense[];
  plannedPurchases: PlannedPurchase[];
  alerts: BudgetAlert[];
  todayDate: string;
  upcomingBillsCount: number;
  upcomingEventsCount: number;
  upcomingHomeCount: number;
  topSuggestion?: SmartMoneySuggestion;
  onNavigate: (tab: NavTab, moneySubTab?: MoneySubTab) => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onDeleteExpense: (expenseId: string) => void;
  onOpenPriority: (priority: PurchasePriority, mode?: 'planned' | 'purchased') => void;
  onOpenLogModal: (defaultCategory?: string) => void;
  onOpenAddIncome: () => void;
  dailyCheckIns: DailyCheckIn[];
  onSaveCheckIn: (input: { date: string; mood: CheckInMood; note: string; dailySpend: number }) => void;
  onOpenAskAI: () => void;
}

export function OverviewView({
  household,
  summary,
  expenses,
  plannedPurchases,
  alerts,
  todayDate,
  upcomingBillsCount,
  upcomingEventsCount,
  upcomingHomeCount,
  topSuggestion,
  onNavigate,
  onAcknowledgeAlert,
  onDeleteExpense,
  onOpenPriority,
  onOpenLogModal,
  onOpenAddIncome,
  dailyCheckIns,
  onSaveCheckIn,
  onOpenAskAI,
}: OverviewViewProps) {
  const { settings, updateSettings, t, formatMoney, formatCompactMoney, formatDisplayDate, incomes } =
    useAppSettings();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showAllBudgets, setShowAllBudgets] = useState(false);

  const cards = settings.dashboardCards;
  const isCompact = settings.dashboardLayout === 'compact';

  const unackAlerts = alerts.filter((a) => !a.acknowledged);
  const periodTotals = useMemo(
    () => computePeriodTotals(expenses, todayDate, summary.monthKey),
    [expenses, todayDate, summary.monthKey],
  );
  const recentExpenses = expenses
    .filter((e) => e.monthKey === summary.monthKey)
    .slice(0, isCompact ? 4 : 6);

  const monthIncomesTotal = useMemo(() => {
    const mIncs = incomes.filter((i) => i.monthKey === summary.monthKey);
    return mIncs.length > 0 ? mIncs.reduce((s, i) => s + i.amount, 0) : household.monthlyIncome;
  }, [incomes, summary.monthKey, household.monthlyIncome]);

  const sortedCategories = useMemo(
    () => [...summary.categoryBreakdown].sort((a, b) => b.pctUsed - a.pctUsed),
    [summary.categoryBreakdown],
  );
  const visibleCategories = showAllBudgets
    ? sortedCategories
    : sortedCategories.slice(0, isCompact ? 3 : 4);
  const activeCategoryRow: CategoryBudgetRow | null = selectedCategory
    ? sortedCategories.find((c) => c.category === selectedCategory) || null
    : null;

  const prevMonthStats = useMemo(() => {
    const prevKey = getPreviousMonthKey(summary.monthKey);
    const prevExpenses = expenses.filter((e) => e.monthKey === prevKey);
    if (prevExpenses.length === 0) return null;
    const prevSpent = prevExpenses.reduce((sum, e) => sum + e.amount, 0);
    if (prevSpent <= 0) return null;
    const pctDiff = Math.round(((summary.totalSpent - prevSpent) / prevSpent) * 100);
    return { prevSpent, pctDiff };
  }, [expenses, summary.monthKey, summary.totalSpent]);

  const dailyAverage = Math.round(summary.totalSpent / Math.max(1, summary.daysElapsed));
  const heroProgressWidth = Math.min(100, Math.max(summary.spentPct > 0 ? 4 : 0, summary.spentPct));

  const quickActions: Array<{
    id: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    tint: string;
    onClick: () => void;
  }> = [
    {
      id: 'add-income',
      label: t('addIncome'),
      Icon: Wallet,
      tint: 'bg-emerald-600 text-white hover:bg-emerald-700',
      onClick: onOpenAddIncome,
    },
    {
      id: 'shopping',
      label: t('shopping'),
      Icon: ShoppingBag,
      tint: 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100',
      onClick: () => onNavigate('shop'),
    },
    {
      id: 'savings',
      label: t('savings'),
      Icon: PiggyBank,
      tint: 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100',
      onClick: () => onNavigate('money', 'savings'),
    },
    {
      id: 'planner',
      label: t('planner'),
      Icon: CalendarDays,
      tint: 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100',
      onClick: () => onNavigate('planner'),
    },
  ];

  return (
    <div className={isCompact ? 'space-y-4' : 'space-y-6'}>
      {/* Dashboard Title Row + Privacy Toggle */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t('dashboard')} <span aria-hidden="true">✨</span>
        </h2>
        <button
          type="button"
          onClick={() => updateSettings({ hideAmounts: !settings.hideAmounts })}
          aria-label={settings.hideAmounts ? 'Show amounts' : 'Hide amounts'}
          className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
        >
          {settings.hideAmounts ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{settings.hideAmounts ? 'Show' : 'Hide'}</span>
        </button>
      </div>

      {/* Top Fold: Theme Hero Card + Summary Tiles + Tappable Budget Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`${cards.budgetUsage ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-4`}>
          <button
            type="button"
            onClick={() => onNavigate('money', 'budget')}
            aria-label="Open Monthly Budget breakdown"
            className="w-full text-left rounded-3xl bb-hero-card text-white p-6 shadow-[0_14px_30px_-10px_rgba(34,56,47,0.38)] active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <p className="text-sm font-medium text-white/80">{t('thisMonth')}</p>
                <p className="font-display text-4xl sm:text-5xl font-bold tracking-tight tabular-nums leading-none">
                  {formatMoney(summary.remainingBudget)}
                </p>
                <p className="text-[11px] text-white/75 tabular-nums pt-0.5">
                  {t('monthlyBudget')}: {formatMoney(summary.totalBudgeted)}
                </p>
              </div>
              <div className="text-right shrink-0 space-y-1.5">
                <p className="text-sm font-medium text-white/80">{t('remaining')}</p>
                {prevMonthStats ? (
                  <>
                    <div className="inline-flex items-center justify-end gap-1 rounded-lg bg-white/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-200">
                      {prevMonthStats.pctDiff >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5 text-emerald-200" aria-hidden="true" />
                      )}
                      <span>
                        {prevMonthStats.pctDiff >= 0 ? '+' : ''}
                        {prevMonthStats.pctDiff}%
                      </span>
                    </div>
                    <p className="text-[11px] text-white/70">{t('spendVsLastMonth')}</p>
                  </>
                ) : (
                  <p className="text-xs text-white/80 tabular-nums">
                    {summary.spentPct}% {t('ofCap')}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-white/85 font-medium">{t('budgetUsage')}</span>
                <span className="font-semibold font-mono tabular-nums text-white">
                  {summary.spentPct}%
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    summary.spentPct >= 100
                      ? 'bg-rose-300'
                      : summary.spentPct >= 80
                      ? 'bg-amber-300'
                      : 'bg-emerald-300'
                  }`}
                  style={{ width: `${heroProgressWidth}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-white/75 pt-1 tabular-nums">
                <span>{t('totalSavings')}: {formatMoney(Math.max(0, monthIncomesTotal - summary.totalSpent))}</span>
                <span>{summary.daysRemaining}d left</span>
              </div>
            </div>
          </button>

          {cards.summaryTiles && (
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onNavigate('money', 'transactions')}
                className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.05)] border border-slate-200/70 dark:border-slate-800 active:scale-[0.98] transition-all space-y-2"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                    {formatCompactMoney(monthIncomesTotal)}
                  </p>
                  <p className="text-[11px] leading-tight text-slate-500 dark:text-slate-400 font-medium">
                    <span className="sm:hidden">Income</span>
                    <span className="hidden sm:inline">{t('monthlyIncome')}</span>
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('money', 'transactions')}
                className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.05)] border border-slate-200/70 dark:border-slate-800 active:scale-[0.98] transition-all space-y-2"
              >
                <div className="w-8 h-8 rounded-full bg-rose-500 text-white flex items-center justify-center">
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                    {formatCompactMoney(summary.totalSpent)}
                  </p>
                  <p className="text-[11px] leading-tight text-slate-500 dark:text-slate-400 font-medium">
                    <span className="sm:hidden">Expenses</span>
                    <span className="hidden sm:inline">{t('totalExpenses')}</span>
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('money', 'reports')}
                className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.05)] border border-slate-200/70 dark:border-slate-800 active:scale-[0.98] transition-all space-y-2"
              >
                <div className="w-8 h-8 rounded-full bg-sky-500 text-white flex items-center justify-center">
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                    {formatCompactMoney(dailyAverage)}
                  </p>
                  <p className="text-[11px] leading-tight text-slate-500 dark:text-slate-400 font-medium">
                    {t('dailyAvg')}
                  </p>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Tappable Budget Usage Card */}
        {cards.budgetUsage && (
          <section aria-label="Budget Usage" className="lg:col-span-7 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                📊 {t('budgetUsage')}
              </h3>
              <div className="flex items-center gap-3">
                {sortedCategories.length > (isCompact ? 3 : 4) && (
                  <button
                    type="button"
                    onClick={() => setShowAllBudgets((prev) => !prev)}
                    className="text-xs font-semibold bb-text-primary hover:underline whitespace-nowrap"
                  >
                    {showAllBudgets ? 'Less' : `${t('viewAll')} ${sortedCategories.length}`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('money', 'budget')}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  {t('editCaps')}
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-3xl p-2.5 sm:p-3 border border-slate-200/70 dark:border-slate-800 shadow-[0_2px_14px_rgba(15,23,42,0.05)] divide-y divide-slate-100 dark:divide-slate-800">
              {visibleCategories.map((cat) => {
                const { Icon, iconClass, bgClass } = getCategoryVisual(cat.category);
                const barWidth = Math.min(100, Math.max(cat.pctUsed > 0 ? 3 : 0, cat.pctUsed));
                const barColor =
                  cat.status === 'over'
                    ? 'bg-rose-500'
                    : cat.pctUsed >= 70
                    ? 'bg-amber-400'
                    : 'bg-emerald-500';
                const pctColor =
                  cat.status === 'over'
                    ? 'text-rose-600 dark:text-rose-400'
                    : cat.pctUsed >= 70
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400';

                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => setSelectedCategory(cat.category)}
                    className="w-full py-3 px-3 text-left group hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-2xl transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${bgClass}`}>
                          <Icon className={`w-4 h-4 ${iconClass}`} aria-hidden="true" />
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {cat.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatMoney(cat.spent)} / {formatMoney(cat.budgetLimit)}
                        </span>
                        <span className={`text-sm font-semibold font-mono tabular-nums ${pctColor}`}>
                          {cat.pctUsed}%
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" aria-hidden="true" />
                      </div>
                    </div>
                    <div className="relative h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${barWidth}%` }} />
                      {[50, 75, 90].map((tick) => (
                        <span key={tick} aria-hidden="true" className="absolute top-0 bottom-0 w-px bg-white/80 dark:bg-slate-900/80" style={{ left: `${tick}%` }} />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Quick Actions Strip: Add Expense, Add Income, Shopping, Savings, Planner */}
      <section aria-label={t('quickActions')} className="space-y-2">
        <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase px-1">
          ⚡ {t('quickActions')}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {quickActions.map(({ id, label, Icon, tint, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              className={`min-h-[48px] px-3.5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-95 whitespace-nowrap ${tint}`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Smart Money-Saving Tips + Ask AI */}
      {cards.smartTips && (
        <section aria-label={t('smartInsights')} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              💡 {t('smartInsights')}
            </h3>
            <button
              type="button"
              onClick={onOpenAskAI}
              className="text-xs font-semibold bb-text-primary hover:underline inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Ask BudgetBloom AI
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {topSuggestion && (
              <button
                type="button"
                onClick={() => onNavigate('money', 'reports')}
                className="lg:col-span-8 w-full text-left bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)] flex items-center gap-3.5 active:scale-[0.99] transition-all"
              >
                <span className="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-500 flex items-center justify-center shrink-0">
                  <Utensils className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {topSuggestion.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {topSuggestion.detail}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-300 shrink-0" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAskAI}
              className={`${topSuggestion ? 'lg:col-span-4' : 'lg:col-span-12'} text-left rounded-2xl bb-soft-bg border border-slate-200/80 dark:border-slate-700 hover:border-[var(--bb-primary)] p-4 flex items-center gap-3 transition-colors`}
            >
              <span className="w-10 h-10 rounded-full bb-btn-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Ask BudgetBloom AI</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Questions on budget, savings &amp; debt</p>
              </div>
            </button>
          </div>
        </section>
      )}

      {/* Daily Money Check-in */}
      <DailyCheckInCard
        checkIns={dailyCheckIns}
        todayDate={todayDate}
        todaySpend={periodTotals.dailyTotal}
        onSaveCheckIn={onSaveCheckIn}
      />

      {/* Daily Summary + Upcoming Bills & Reminders */}
      {(cards.dailyDiary || cards.upcomingReminders) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {cards.dailyDiary && (
            <div className={`${cards.upcomingReminders ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
              <div className="grid grid-cols-3 gap-4 flex-1">
                <div>
                  <p className="text-xs text-slate-500">{t('today')}</p>
                  <p className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(periodTotals.dailyTotal)}
                  </p>
                </div>
                <div className="border-l border-slate-100 dark:border-slate-800 pl-4">
                  <p className="text-xs text-slate-500">{t('last7Days')}</p>
                  <p className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(periodTotals.weeklyTotal)}
                  </p>
                </div>
                <div className="border-l border-slate-100 dark:border-slate-800 pl-4">
                  <p className="text-xs text-slate-500">{t('thisMonth')}</p>
                  <p className="text-xl font-mono font-bold tabular-nums bb-text-primary">
                    {formatMoney(periodTotals.monthlyTotal)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('money', 'reports')}
                className="text-xs font-semibold bb-text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                {t('dailySummary')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {cards.upcomingReminders && (
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className={`${cards.dailyDiary ? 'lg:col-span-5' : 'lg:col-span-12'} text-left bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-[var(--bb-primary)] rounded-2xl p-5 flex items-center justify-between gap-4 transition-colors`}
            >
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold bb-text-primary">
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('upcomingReminders')}</span>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {upcomingBillsCount} {upcomingBillsCount === 1 ? 'bill' : 'bills'} · {upcomingEventsCount}{' '}
                  {upcomingEventsCount === 1 ? 'event' : 'events'} · {upcomingHomeCount} home{' '}
                  {upcomingHomeCount === 1 ? 'task' : 'tasks'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            </button>
          )}
        </section>
      )}

      {/* Quick-Tap BUY / NEED / WANT / LUXURY */}
      {cards.quickTiers && (
        <section aria-label={t('quickAddTiers')} className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 px-1">
            🛍️ {t('quickAddTiers')}
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {PRIORITIES.map((p) => {
              const toBuyCount = plannedPurchases.filter(
                (item) => item.status === 'planned' && item.priority === p,
              ).length;
              const boughtItems = expenses.filter(
                (exp) => exp.monthKey === summary.monthKey && exp.priority === p,
              );
              const spent = summary.priorityTotals[p] || 0;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onOpenPriority(p, 'planned')}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-[var(--bb-primary)] rounded-2xl p-4 space-y-2 transition-all active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <PriorityLabel priority={p} />
                    <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
                  </div>
                  <p className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(spent)}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {toBuyCount} to buy · {boughtItems.length} bought
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Alerts + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {unackAlerts.length > 0 && (
          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              🚨 {t('purchaseAlerts')}
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {unackAlerts.slice(0, 3).map((alert) => (
                <div key={alert.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <AlertSeverityTag severity={alert.severity} />
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{alert.title}</p>
                    <p className="text-xs text-slate-500">{alert.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(alert.id)}
                    aria-label={`Acknowledge ${alert.title}`}
                    className="p-2 text-xs font-medium text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-200 rounded-xl shrink-0"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {cards.recentTransactions && (
          <section
            className={`${
              unackAlerts.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
            } bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-5 space-y-3`}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                🧾 {t('recentTransactions')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('money', 'transactions')}
                className="text-xs font-semibold bb-text-primary hover:underline inline-flex items-center gap-1"
              >
                {t('viewAll')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentExpenses.length === 0 ? (
              <p className="py-6 text-sm text-slate-500 text-center">{t('noExpensesYet')}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentExpenses.map((exp) => (
                  <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {exp.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                        <PriorityLabel priority={exp.priority} />
                        <span>·</span>
                        <span>{exp.category}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{formatDisplayDate(exp.date)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMoney(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={`Delete expense "${exp.title}"`}
                        className="p-2 text-slate-400 hover:text-rose-600 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      <CategoryDetailModal
        row={activeCategoryRow}
        monthKey={summary.monthKey}
        expenses={expenses}
        onClose={() => setSelectedCategory(null)}
        onLogForCategory={(cat) => onOpenLogModal(cat)}
        onEditBudgets={() => onNavigate('money', 'budget')}
        onDeleteExpense={onDeleteExpense}
      />
    </div>
  );
}
