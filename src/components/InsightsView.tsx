import React, { useMemo, useState } from 'react';
import { Download, Lightbulb, Printer, Search, Trash2 } from 'lucide-react';
import { CATEGORIES, Expense, FamilyMember, HouseholdConfig, PRIORITIES, PurchasePriority } from '../types/budget';
import { PriceMemoryItem } from '../types/assistant';
import {
  MonthlySummary,
  formatCurrency,
  formatMonthLabel,
  getDailyCumulativeSeries,
} from '../utils/budgetEngine';
import {
  computeFamilyMoneyReport,
  computePeriodTotals,
  generateSmartMoneySuggestions,
} from '../utils/assistantEngine';
import { PriorityLabel } from './PriorityLabel';

interface InsightsViewProps {
  household: HouseholdConfig;
  expenses: Expense[];
  members: FamilyMember[];
  summary: MonthlySummary;
  todayDate: string;
  priceMemory: PriceMemoryItem[];
  onOpenPriority: (priority: PurchasePriority, mode?: 'planned' | 'purchased') => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

export function InsightsView({
  household,
  expenses,
  members,
  summary,
  todayDate,
  priceMemory,
  onOpenPriority,
  onDeleteExpense,
}: InsightsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PurchasePriority>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [memberFilter, setMemberFilter] = useState<string>('ALL');

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.monthKey === summary.monthKey),
    [expenses, summary.monthKey],
  );

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthExpenses.filter((e) => {
      if (priorityFilter !== 'ALL' && e.priority !== priorityFilter) return false;
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      if (memberFilter !== 'ALL' && e.memberName !== memberFilter) return false;
      if (q && !e.title.toLowerCase().includes(q) && !e.notes.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [monthExpenses, searchQuery, priorityFilter, categoryFilter, memberFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    priorityFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    memberFilter !== 'ALL';

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses],
  );

  function clearAllFilters() {
    setSearchQuery('');
    setPriorityFilter('ALL');
    setCategoryFilter('ALL');
    setMemberFilter('ALL');
  }

  const series = useMemo(
    () => getDailyCumulativeSeries(expenses, summary.monthKey, summary.totalBudgeted, summary.daysElapsed),
    [expenses, summary.monthKey, summary.totalBudgeted, summary.daysElapsed],
  );

  const maxChartVal = useMemo(() => {
    const maxActual = Math.max(100, ...series.map((s) => s.actualCumulative));
    const maxIdeal = Math.max(100, ...series.map((s) => s.idealCumulative));
    return Math.max(maxActual, maxIdeal) * 1.1;
  }, [series]);

  const essentialsTotal = summary.priorityTotals.BUY + summary.priorityTotals.NEED;
  const discretionaryTotal = summary.priorityTotals.WANT + summary.priorityTotals.LUXURY;
  const essentialsPct =
    summary.totalSpent > 0 ? Math.round((essentialsTotal / summary.totalSpent) * 100) : 0;

  const topCategory = useMemo(() => {
    return [...summary.categoryBreakdown].sort((a, b) => b.spent - a.spent)[0];
  }, [summary.categoryBreakdown]);

  const periodTotals = useMemo(
    () => computePeriodTotals(expenses, todayDate, summary.monthKey),
    [expenses, todayDate, summary.monthKey],
  );

  const moneyReport = useMemo(
    () => computeFamilyMoneyReport(summary, household, expenses, summary.monthKey),
    [summary, household, expenses],
  );

  const suggestions = useMemo(
    () => generateSmartMoneySuggestions(expenses, summary, priceMemory, summary.monthKey),
    [expenses, summary, priceMemory],
  );

  function exportCsv() {
    const header = ['Date', 'Title', 'Amount', 'Category', 'Priority', 'Member', 'Notes'];
    const rows = filteredExpenses.map((e) => [
      e.date,
      `"${e.title.replace(/"/g, '""')}"`,
      e.amount.toFixed(2),
      `"${e.category}"`,
      e.priority,
      `"${e.memberName}"`,
      `"${e.notes.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `budgetbloom-${summary.monthKey}-expenses.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // SVG chart coordinates
  const svgW = 560;
  const svgH = 200;
  const padL = 68;
  const padR = 28;
  const padT = 16;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (idx: number) =>
    series.length <= 1 ? padL : padL + (idx / (series.length - 1)) * plotW;
  const toY = (val: number) => padT + plotH - (val / maxChartVal) * plotH;

  const actualPoints = series.map((s, i) => `${toX(i).toFixed(1)},${toY(s.actualCumulative).toFixed(1)}`).join(' ');
  const idealPoints = series.map((s, i) => `${toX(i).toFixed(1)},${toY(s.idealCumulative).toFixed(1)}`).join(' ');

  return (
    <div className="space-y-8">
      {/* Daily Expense Diary Summary & Family Money Report */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Family Money Report ({formatMonthLabel(summary.monthKey)})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Calculated from your actual recorded income and expenses.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 print:hidden"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Report
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Family Income</p>
              <p className="text-base font-mono font-semibold tabular-nums text-slate-900">
                {formatCurrency(moneyReport.totalIncome)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Expenses</p>
              <p className="text-base font-mono font-semibold tabular-nums text-slate-900">
                {formatCurrency(moneyReport.totalExpenses)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Savings</p>
              <p className="text-base font-mono font-semibold tabular-nums text-teal-700">
                {formatCurrency(moneyReport.totalSavings)}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">{moneyReport.savingsRatePct}% rate</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Highest Category</p>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {moneyReport.highestCategory ? moneyReport.highestCategory.category : '—'}
              </p>
              {moneyReport.highestCategory && (
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {formatCurrency(moneyReport.highestCategory.spent)} ({moneyReport.highestCategory.pctOfTotal}%)
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">Areas Where Your Family Can Save</h3>
            {moneyReport.areasToSave.length === 0 ? (
              <p className="text-xs text-slate-500">
                No overspending hotspots detected yet in {formatMonthLabel(summary.monthKey)}.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {moneyReport.areasToSave.map((area) => (
                  <div key={area.category} className="py-2 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{area.category}</p>
                      <p className="text-slate-600">{area.reason}</p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-teal-700 whitespace-nowrap shrink-0">
                      Save ~{formatCurrency(area.potentialMonthlySaving)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-slate-900">Smart Money Suggestions</h2>
          </div>
          <p className="text-xs text-slate-500 -mt-2">
            Grounded strictly in your recorded expenses and saved price history.
          </p>

          <div className="space-y-2.5">
            {suggestions.map((sug) => (
              <div
                key={sug.id}
                className={`p-3 rounded-lg border space-y-1 ${
                  sug.tone === 'warning'
                    ? 'bg-amber-50/70 border-amber-200'
                    : sug.tone === 'positive'
                    ? 'bg-teal-50/70 border-teal-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">{sug.title}</p>
                  <span className="text-[11px] font-mono font-semibold tabular-nums text-slate-700 whitespace-nowrap">
                    {sug.metricLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{sug.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Daily / Weekly / Monthly Expense Diary Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Today ({todayDate})</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {formatCurrency(periodTotals.dailyTotal)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">{periodTotals.dailyCount} diary {periodTotals.dailyCount === 1 ? 'entry' : 'entries'}</p>
          </div>
          <div className="sm:border-l sm:border-slate-100 sm:pl-4">
            <p className="text-xs text-slate-500">Weekly Total (Last 7 Days)</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-slate-900">
              {formatCurrency(periodTotals.weeklyTotal)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">{periodTotals.weeklyCount} diary {periodTotals.weeklyCount === 1 ? 'entry' : 'entries'}</p>
          </div>
          <div className="sm:border-l sm:border-slate-100 sm:pl-4">
            <p className="text-xs text-slate-500">Monthly Total ({formatMonthLabel(summary.monthKey)})</p>
            <p className="text-xl font-mono font-semibold tabular-nums text-teal-700">
              {formatCurrency(periodTotals.monthlyTotal)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">{periodTotals.monthlyCount} diary {periodTotals.monthlyCount === 1 ? 'entry' : 'entries'}</p>
          </div>
        </div>
        {periodTotals.categoryTotals.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">Category-Wise Expenses</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {periodTotals.categoryTotals.map((cat) => (
                <div key={cat.category} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5">
                  <p className="text-xs font-medium text-slate-700 truncate">{cat.category}</p>
                  <p className="text-sm font-mono font-semibold tabular-nums text-slate-900">
                    {formatCurrency(cat.total)}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">{cat.count} {cat.count === 1 ? 'entry' : 'entries'} · {cat.pct}%</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Spending Insights Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Cumulative Spending Pace</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Actual month-to-date spend vs. steady daily budget target ({formatMonthLabel(summary.monthKey)}).
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-teal-700 inline-block" aria-hidden="true" />
                Actual
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-slate-400 inline-block" aria-hidden="true" />
                Ideal Pace
              </span>
            </div>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label="Cumulative spending pace chart"
              className="w-full h-52"
            >
              {[0, 0.5, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                const labelVal = Math.round(maxChartVal * t);
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                    <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11.5" fill="#64748B">
                      ₹{labelVal.toLocaleString('en-IN')}
                    </text>
                  </g>
                );
              })}

              {series.length > 1 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    points={idealPoints}
                  />
                  <polyline
                    fill="none"
                    stroke="#0F766E"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={actualPoints}
                  />
                </>
              )}

              {series.map((pt, idx) =>
                idx === 0 || idx === series.length - 1 || idx === Math.floor(series.length / 2) ? (
                  <text
                    key={pt.day}
                    x={toX(idx)}
                    y={svgH - 8}
                    textAnchor={idx === series.length - 1 ? 'end' : idx === 0 ? 'start' : 'middle'}
                    fontSize="11.5"
                    fill="#64748B"
                  >
                    Day {pt.day}
                  </text>
                ) : null,
              )}
            </svg>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Smart Spending Insights</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                How your family balances essentials vs. discretionary choices.
              </p>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              {PRIORITIES.map((p) => {
                const val = summary.priorityTotals[p] || 0;
                const pct = summary.totalSpent > 0 ? Math.round((val / summary.totalSpent) * 100) : 0;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onOpenPriority(p, 'purchased')}
                    className="w-full text-left p-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <PriorityLabel priority={p} />
                      <span className="font-mono tabular-nums text-slate-700">
                        {formatCurrency(val)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          p === 'LUXURY'
                            ? 'bg-rose-600'
                            : p === 'WANT'
                            ? 'bg-amber-500'
                            : p === 'BUY'
                            ? 'bg-teal-600'
                            : 'bg-slate-700'
                        }`}
                        style={{ width: `${Math.max(2, pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-1 text-xs text-slate-600">
            <p className="font-semibold text-slate-900">
              {essentialsPct}% Essentials (BUY + NEED) · {100 - essentialsPct}% Discretionary (WANT + LUXURY)
            </p>
            <p className="leading-relaxed">
              {topCategory
                ? `Highest spend category: ${topCategory.category} at ${formatCurrency(topCategory.spent)}.`
                : 'Log expenses to surface category insights.'}{' '}
              Discretionary total is {formatCurrency(discretionaryTotal)}.
            </p>
          </div>
        </section>
      </div>

      {/* Full Searchable Family Expense Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Family Expense Ledger</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Showing {filteredExpenses.length} of {monthExpenses.length} entries in{' '}
              {formatMonthLabel(summary.monthKey)} · Total: {formatCurrency(filteredTotal)}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search expenses"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or notes..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | PurchasePriority)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by family member"
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">All Family Members</option>
            {members.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100 space-y-3 text-sm text-slate-500">
            <p>
              {hasActiveFilters
                ? 'No expenses match your active search or filters.'
                : `No expenses logged for ${formatMonthLabel(summary.monthKey)} yet.`}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {exp.date}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{exp.title}</p>
                      {exp.notes && <p className="text-xs text-slate-500">{exp.notes}</p>}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{exp.category}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <PriorityLabel priority={exp.priority} />
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{exp.memberName}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={`Delete ledger item "${exp.title}"`}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-md hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
