import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Mic,
  Pencil,
  Plus,
  Printer,
  Share2,
  Trash2,
} from 'lucide-react';
import { DebtItem, EmergencyFundState, NoSpendChallenge } from '../types/features';
import { MonthlyAIReportCard } from './MonthlyAIReportCard';
import {
  BadgeStatus,
  CategoryBudget,
  Expense,
  FamilyMember,
  FamilyReward,
  HouseholdConfig,
  NextMonthRecommendation,
  PurchasePriority,
  SavingsChallenge,
  SavingsGoal,
} from '../types/budget';
import { PriceMemoryItem } from '../types/assistant';
import { IncomeEntry } from '../types/settings';
import { AutoNextMonthPlan, MonthlySummary, formatMonthLabel } from '../utils/budgetEngine';
import { buildTransactionsCsv, computeYearlyBreakdown } from '../utils/settingsEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { BudgetsView } from './BudgetsView';
import { SavingsRewardsView } from './SavingsRewardsView';
import { InsightsView } from './InsightsView';
import { PriorityLabel } from './PriorityLabel';

export type MoneySubTab = 'transactions' | 'budget' | 'savings' | 'reports';

interface MoneyHubViewProps {
  initialSubTab?: MoneySubTab;
  household: HouseholdConfig;
  budgets: CategoryBudget[];
  expenses: Expense[];
  members: FamilyMember[];
  summary: MonthlySummary;
  nextMonthPlan: AutoNextMonthPlan;
  goals: SavingsGoal[];
  challenges: SavingsChallenge[];
  rewards: FamilyReward[];
  badges: BadgeStatus[];
  todayDate: string;
  priceMemory: PriceMemoryItem[];
  dailyChallenges: Array<{
    id: string;
    title: string;
    description: string;
    rewardPoints: number;
    targetCheckIns: number;
    completedCheckIns: number;
    status: 'active' | 'completed';
  }>;
  completedLessonIds: string[];
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onOpenAddIncome: () => void;
  onEditIncome: (income: IncomeEntry) => void;
  onUpdateBudget: (budgetId: string, monthlyLimit: number, alertThresholdPct: number) => Promise<void>;
  onApplyNextMonthPlan: (recommendations: NextMonthRecommendation[]) => Promise<void>;
  onUpdateHouseholdSettings: (name: string, monthlyIncome: number, savingsTargetPct: number) => Promise<void>;
  onContributeGoal: (goalId: string, amount: number) => Promise<void>;
  onCreateGoal: (input: { title: string; targetAmount: number; targetDate: string; category: string }) => Promise<void>;
  onCheckInChallenge: (challengeId: string) => Promise<void>;
  onRedeemReward: (rewardId: string) => Promise<void>;
  onCheckInDailyChallenge: (id: string) => void;
  onAddDailyChallenge: (input: { title: string; description: string; rewardPoints: number; targetCheckIns: number }) => void;
  onCompleteLesson: (lessonId: string) => void;
  onOpenPriority: (priority: PurchasePriority, mode?: 'planned' | 'purchased') => void;
  onOpenShareReport: () => void;
  onOpenVoiceNote: () => void;
  onOpenAskAI: () => void;
  onOpenExcel?: () => void;
  aiSnapshot: Record<string, unknown>;
  noSpendChallenge: NoSpendChallenge;
  onLogNoSpendDay: (date: string, status: 'no_spend' | 'spent') => void;
  onStartNewNoSpend: (input: { title: string; targetDays: number; dailySavingsEstimate: number }) => void;
  emergencyFund: EmergencyFundState;
  debts: DebtItem[];
  onUpdateEmergencyFund: (patch: Partial<EmergencyFundState>) => void;
  onDepositEmergency: (amount: number) => void;
  onAddDebt: (input: Omit<DebtItem, 'id'>) => void;
  onRecordDebtPayment: (id: string, amount: number) => void;
  onDeleteDebt: (id: string) => void;
}

export function MoneyHubView({
  initialSubTab = 'transactions',
  household,
  budgets,
  expenses,
  members,
  summary,
  nextMonthPlan,
  goals,
  challenges,
  rewards,
  badges,
  todayDate,
  priceMemory,
  dailyChallenges,
  completedLessonIds,
  onEditExpense,
  onDeleteExpense,
  onOpenAddIncome,
  onEditIncome,
  onUpdateBudget,
  onApplyNextMonthPlan,
  onUpdateHouseholdSettings,
  onContributeGoal,
  onCreateGoal,
  onCheckInChallenge,
  onRedeemReward,
  onCheckInDailyChallenge,
  onAddDailyChallenge,
  onCompleteLesson,
  onOpenPriority,
  onOpenShareReport,
  onOpenVoiceNote,
  onOpenAskAI,
  onOpenExcel,
  aiSnapshot,
  noSpendChallenge,
  onLogNoSpendDay,
  onStartNewNoSpend,
  emergencyFund,
  debts,
  onUpdateEmergencyFund,
  onDepositEmergency,
  onAddDebt,
  onRecordDebtPayment,
  onDeleteDebt,
}: MoneyHubViewProps) {
  const { t, formatMoney, formatDisplayDate, incomes, deleteIncome } = useAppSettings();
  const [subTab, setSubTab] = useState<MoneySubTab>(initialSubTab);
  const [txFilter, setTxFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [confirmDelete, setConfirmDelete] = useState<{ type: 'expense' | 'income'; id: string; title: string } | null>(null);

  const monthIncomes = useMemo(
    () => incomes.filter((i) => i.monthKey === summary.monthKey),
    [incomes, summary.monthKey],
  );
  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.monthKey === summary.monthKey),
    [expenses, summary.monthKey],
  );

  const totalMonthIncome =
    monthIncomes.length > 0
      ? monthIncomes.reduce((s, i) => s + i.amount, 0)
      : household.monthlyIncome;

  const activeYear = summary.monthKey.slice(0, 4);
  const yearly = useMemo(
    () => computeYearlyBreakdown(expenses, incomes, household.monthlyIncome, activeYear),
    [expenses, incomes, household.monthlyIncome, activeYear],
  );

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(expenses, incomes);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `budgetbloom-transactions-${summary.monthKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.type === 'expense') {
      await onDeleteExpense(confirmDelete.id);
    } else {
      deleteIncome(confirmDelete.id);
    }
    setConfirmDelete(null);
  };

  const tabs: Array<{ id: MoneySubTab; label: string }> = [
    { id: 'transactions', label: t('tabTransactions') },
    { id: 'budget', label: t('tabBudget') },
    { id: 'savings', label: t('tabSavings') },
    { id: 'reports', label: t('tabReports') },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Sub-Tab Strip */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t('moneyTitle')}
        </h2>
        <button
          type="button"
          onClick={onOpenAddIncome}
          className="px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-full bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {t('addIncome')}
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`flex-1 shrink-0 py-2 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap ${
              subTab === item.id
                ? 'bb-btn-primary'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {subTab === 'transactions' && (
        <div className="space-y-5">
          {/* Income vs Expenses Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('monthlyIncome')}</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatMoney(totalMonthIncome)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {monthIncomes.length > 0 ? `${monthIncomes.length} recorded` : 'Using profile income'}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('totalExpenses')}</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {formatMoney(summary.totalSpent)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {monthExpenses.length} entries
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('totalSavings')}</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(Math.max(0, totalMonthIncome - summary.totalSpent))}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {formatMonthLabel(summary.monthKey)}
              </p>
            </div>
          </div>

          <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-full sm:w-auto overflow-x-auto">
                {(['all', 'expense', 'income'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTxFilter(f)}
                    className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                      txFilter === f
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span className="sm:hidden">
                      {f === 'all' ? 'All' : f === 'expense' ? 'Expenses' : 'Income'}
                    </span>
                    <span className="hidden sm:inline">
                      {f === 'all' ? t('allTransactions') : f === 'expense' ? t('expenseHistory') : t('incomeHistory')}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                <button
                  type="button"
                  onClick={onOpenVoiceNote}
                  className="px-3 py-1.5 text-xs font-semibold bb-btn-primary rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Voice Expense
                </button>
                <button
                  type="button"
                  onClick={() => onOpenExcel?.()}
                  className="px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl inline-flex items-center gap-1 whitespace-nowrap"
                >
                  📊 Excel
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('exportCsv')}
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {txFilter !== 'expense' &&
                monthIncomes.map((inc) => (
                  <div key={inc.id} className="py-3 flex items-start sm:items-center justify-between gap-2.5">
                    <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <span className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                        <ArrowDownLeft className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {inc.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {inc.category} · {inc.memberName} · {formatDisplayDate(inc.date)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-end sm:items-center gap-0.5 sm:gap-1.5 shrink-0">
                      <span className="text-sm font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        +{formatMoney(inc.amount)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEditIncome(inc)}
                          aria-label={`Edit income ${inc.title}`}
                          className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ type: 'income', id: inc.id, title: inc.title })}
                          aria-label={`Delete income ${inc.title}`}
                          className="p-1.5 sm:p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

              {txFilter !== 'income' &&
                monthExpenses.map((exp) => (
                  <div key={exp.id} className="py-3 flex items-start sm:items-center justify-between gap-2.5">
                    <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <span className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {exp.title}
                        </p>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                          <PriorityLabel priority={exp.priority} />
                          <span>·</span>
                          <span>{exp.category}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{formatDisplayDate(exp.date)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-end sm:items-center gap-0.5 sm:gap-1.5 shrink-0">
                      <span className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        -{formatMoney(exp.amount)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEditExpense(exp)}
                          aria-label={`Edit expense ${exp.title}`}
                          className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ type: 'expense', id: exp.id, title: exp.title })}
                          aria-label={`Delete expense ${exp.title}`}
                          className="p-1.5 sm:p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

              {((txFilter === 'all' && monthIncomes.length === 0 && monthExpenses.length === 0) ||
                (txFilter === 'income' && monthIncomes.length === 0) ||
                (txFilter === 'expense' && monthExpenses.length === 0)) && (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {t('noExpensesYet')}
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {subTab === 'budget' && (
        <BudgetsView
          household={household}
          budgets={budgets}
          summary={summary}
          nextMonthPlan={nextMonthPlan}
          onUpdateBudget={onUpdateBudget}
          onApplyNextMonthPlan={onApplyNextMonthPlan}
          onUpdateHouseholdSettings={onUpdateHouseholdSettings}
        />
      )}

      {subTab === 'savings' && (
        <SavingsRewardsView
          household={household}
          goals={goals}
          challenges={challenges}
          rewards={rewards}
          badges={badges}
          onContributeGoal={onContributeGoal}
          onCreateGoal={onCreateGoal}
          onCheckInChallenge={onCheckInChallenge}
          onRedeemReward={onRedeemReward}
          dailyChallenges={dailyChallenges}
          completedLessonIds={completedLessonIds}
          onCheckInDailyChallenge={onCheckInDailyChallenge}
          onAddDailyChallenge={onAddDailyChallenge}
          onCompleteLesson={onCompleteLesson}
          todayDate={todayDate}
          noSpendChallenge={noSpendChallenge}
          onLogNoSpendDay={onLogNoSpendDay}
          onStartNewNoSpend={onStartNewNoSpend}
          emergencyFund={emergencyFund}
          debts={debts}
          onUpdateEmergencyFund={onUpdateEmergencyFund}
          onDepositEmergency={onDepositEmergency}
          onAddDebt={onAddDebt}
          onRecordDebtPayment={onRecordDebtPayment}
          onDeleteDebt={onDeleteDebt}
        />
      )}

      {subTab === 'reports' && (
        <div className="space-y-6">
          <MonthlyAIReportCard
            monthLabel={formatMonthLabel(summary.monthKey)}
            snapshot={aiSnapshot}
            onOpenAskAI={onOpenAskAI}
          />
          {/* Yearly Analytics + Income vs Expenses + Export Toolbar */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {t('yearlyExpenses')} & {t('incomeVsExpense')} ({activeYear})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total recorded income vs spending across {activeYear}.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap no-print">
                <button
                  type="button"
                  onClick={() => onOpenExcel?.()}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"
                >
                  📊 Excel
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('exportCsv')}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {t('printPdf')}
                </button>
                <button
                  type="button"
                  onClick={onOpenShareReport}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bb-btn-primary inline-flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {t('share')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950">
              <div>
                <p className="text-xs text-slate-500">Income ({activeYear})</p>
                <p className="text-base sm:text-lg font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatMoney(yearly.totalIncome)}
                </p>
              </div>
              <div className="border-l border-slate-200 dark:border-slate-800 pl-3">
                <p className="text-xs text-slate-500">Expenses ({activeYear})</p>
                <p className="text-base sm:text-lg font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {formatMoney(yearly.totalExpenses)}
                </p>
              </div>
              <div className="border-l border-slate-200 dark:border-slate-800 pl-3">
                <p className="text-xs text-slate-500">Net Savings</p>
                <p className="text-base sm:text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoney(yearly.netSavings)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-36 pt-3">
              {yearly.months.map((m) => {
                const maxVal = Math.max(1, ...yearly.months.map((x) => Math.max(x.income, x.expenses)));
                const expH = Math.round((m.expenses / maxVal) * 100);
                const incH = Math.round((m.income / maxVal) * 100);
                return (
                  <div key={m.monthKey} className="flex flex-col items-center gap-1 h-full justify-end">
                    <div className="w-full flex items-end justify-center gap-0.5 flex-1">
                      <div
                        className="w-2 bg-emerald-500/80 rounded-t-sm"
                        style={{ height: `${Math.max(m.income > 0 ? 4 : 0, incH)}%` }}
                        title={`${m.label} Income: ${formatMoney(m.income)}`}
                      />
                      <div
                        className="w-2 bg-rose-500/80 rounded-t-sm"
                        style={{ height: `${Math.max(m.expenses > 0 ? 4 : 0, expH)}%` }}
                        title={`${m.label} Expenses: ${formatMoney(m.expenses)}`}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500">{m.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/80" aria-hidden="true" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500/80" aria-hidden="true" />
                Expenses
              </span>
            </div>
          </section>

          <InsightsView
            household={household}
            expenses={expenses}
            members={members}
            summary={summary}
            todayDate={todayDate}
            priceMemory={priceMemory}
            onOpenPriority={onOpenPriority}
            onDeleteExpense={onDeleteExpense}
          />
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('confirmDeleteTitle')}
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t('confirmDeleteTitle')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t('confirmDeleteMsg')} <strong>{confirmDelete.title}</strong>
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl"
              >
                {t('delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
