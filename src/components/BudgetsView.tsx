import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { CategoryBudget, HouseholdConfig, NextMonthRecommendation } from '../types/budget';
import { AutoNextMonthPlan, MonthlySummary, formatCurrency, formatMonthLabel } from '../utils/budgetEngine';

interface BudgetsViewProps {
  household: HouseholdConfig;
  budgets: CategoryBudget[];
  summary: MonthlySummary;
  nextMonthPlan: AutoNextMonthPlan;
  onUpdateBudget: (budgetId: string, monthlyLimit: number, alertThresholdPct: number) => Promise<void>;
  onApplyNextMonthPlan: (recommendations: NextMonthRecommendation[]) => Promise<void>;
  onUpdateHouseholdSettings: (name: string, monthlyIncome: number, savingsTargetPct: number) => Promise<void>;
}

export function BudgetsView({
  household,
  budgets,
  summary,
  nextMonthPlan,
  onUpdateBudget,
  onApplyNextMonthPlan,
  onUpdateHouseholdSettings,
}: BudgetsViewProps) {
  const monthBudgets = budgets.filter((b) => b.monthKey === summary.monthKey);
  const nextMonthExisting = budgets.filter((b) => b.monthKey === nextMonthPlan.nextMonthKey);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [thresholdInput, setThresholdInput] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [hhName, setHhName] = useState(household.name);
  const [incomeInput, setIncomeInput] = useState(String(household.monthlyIncome));
  const [savingsPctInput, setSavingsPctInput] = useState(String(household.savingsTargetPct));
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [applyingPlan, setApplyingPlan] = useState(false);

  useEffect(() => {
    setHhName(household.name);
    setIncomeInput(String(household.monthlyIncome));
    setSavingsPctInput(String(household.savingsTargetPct));
  }, [household.name, household.monthlyIncome, household.savingsTargetPct]);

  function startEdit(b: CategoryBudget) {
    setEditingId(b.id);
    setLimitInput(String(b.monthlyLimit));
    setThresholdInput(String(b.alertThresholdPct));
    setEditError(null);
  }

  async function saveEdit(budgetId: string) {
    const nextLimit = Number(limitInput);
    const nextThreshold = Number(thresholdInput);
    if (!Number.isFinite(nextLimit) || nextLimit < 0 || nextLimit > 1000000) {
      setEditError('Monthly limit must be between ₹0 and ₹10,00,000.');
      return;
    }
    if (!Number.isFinite(nextThreshold) || nextThreshold < 10 || nextThreshold > 100) {
      setEditError('Alert threshold must be between 10% and 100%.');
      return;
    }
    setEditError(null);
    await onUpdateBudget(budgetId, Math.round(nextLimit), Math.round(nextThreshold));
    setEditingId(null);
  }

  async function handleSaveHousehold(e: React.FormEvent) {
    e.preventDefault();
    const income = Number(incomeInput);
    const pct = Number(savingsPctInput);
    if (!hhName.trim()) {
      setSettingsError('Household name cannot be empty.');
      return;
    }
    if (!Number.isFinite(income) || income < 0) {
      setSettingsError('Monthly income must be 0 or higher.');
      return;
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 90) {
      setSettingsError('Savings target must be between 0% and 90%.');
      return;
    }
    setSettingsError(null);
    await onUpdateHouseholdSettings(hhName.trim(), Math.round(income), Math.round(pct));
  }

  async function handleApplyNextMonth() {
    setApplyingPlan(true);
    try {
      await onApplyNextMonthPlan(nextMonthPlan.recommendations);
    } finally {
      setApplyingPlan(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Household Income & Savings Target */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-1 max-w-md">
            <h2 className="text-lg font-semibold text-slate-900">Household Income & Savings Goal</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              BudgetBloom uses your monthly income and target savings rate to calibrate alerts and automatically build next month’s category caps.
            </p>
          </div>

          <form onSubmit={handleSaveHousehold} className="grid grid-cols-1 sm:grid-cols-4 gap-3 flex-1 max-w-2xl">
            <div>
              <label htmlFor="hh-name" className="block text-xs font-medium text-slate-600 mb-1">
                Household Name
              </label>
              <input
                id="hh-name"
                type="text"
                value={hhName}
                onChange={(e) => setHhName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="hh-income" className="block text-xs font-medium text-slate-600 mb-1">
                Monthly Income (₹)
              </label>
              <input
                id="hh-income"
                type="number"
                min="0"
                value={incomeInput}
                onChange={(e) => setIncomeInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label htmlFor="hh-savings-pct" className="block text-xs font-medium text-slate-600 mb-1">
                Savings Target (%)
              </label>
              <input
                id="hh-savings-pct"
                type="number"
                min="0"
                max="90"
                value={savingsPctInput}
                onChange={(e) => setSavingsPctInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Update Target
              </button>
            </div>
          </form>
        </div>
        {settingsError && (
          <p role="alert" className="mt-3 text-xs text-rose-700 font-medium">
            {settingsError}
          </p>
        )}
      </section>

      {/* Current Month Category Budgets Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Active Monthly Budgets ({formatMonthLabel(summary.monthKey)})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit any category limit or alert threshold percentage to customize warnings.
            </p>
          </div>
          <span className="text-sm font-mono font-semibold tabular-nums text-slate-800">
            Total Cap: {formatCurrency(summary.totalBudgeted)}
          </span>
        </div>

        {editError && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
            {editError}
          </div>
        )}

        <div className="overflow-x-auto border-t border-slate-100">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Spent</th>
                <th className="py-3 px-4 text-right">Monthly Limit</th>
                <th className="py-3 px-4 text-right">Alert At</th>
                <th className="py-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {monthBudgets.map((b) => {
                const breakdown = summary.categoryBreakdown.find((c) => c.category === b.category);
                const isEditing = editingId === b.id;

                return (
                  <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-4 font-medium text-slate-900">{b.category}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {b.isFixed ? 'Fixed Essential' : 'Flexible'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(breakdown?.spent || 0)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          aria-label={`Monthly limit for ${b.category}`}
                          value={limitInput}
                          onChange={(e) => setLimitInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void saveEdit(b.id);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                              setEditError(null);
                            }
                          }}
                          className="w-24 px-2 py-1 text-right text-sm border border-teal-600 rounded bg-white"
                        />
                      ) : (
                        <span className="font-semibold text-slate-900">{formatCurrency(b.monthlyLimit)}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {isEditing ? (
                        <input
                          type="number"
                          min="10"
                          max="100"
                          aria-label={`Alert threshold percentage for ${b.category}`}
                          value={thresholdInput}
                          onChange={(e) => setThresholdInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void saveEdit(b.id);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                              setEditError(null);
                            }
                          }}
                          className="w-16 px-2 py-1 text-right text-sm border border-teal-600 rounded bg-white"
                        />
                      ) : (
                        `${b.alertThresholdPct}%`
                      )}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(b.id)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-teal-700 rounded hover:bg-teal-800"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(b)}
                          aria-label={`Edit budget for ${b.category}`}
                          className="px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded transition-colors"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Automatic Next-Month Budget Planner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Automatic Next-Month Budget Planner</span>
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Recommended Plan for {formatMonthLabel(nextMonthPlan.nextMonthKey)}
            </h2>
            <p className="text-xs text-slate-500">
              Rebalances category caps from your {formatMonthLabel(summary.monthKey)} actuals while protecting your{' '}
              {household.savingsTargetPct}% savings goal.
            </p>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <div className="text-right">
              <p className="text-xs text-slate-500">Projected Monthly Savings</p>
              <p className="text-lg font-mono font-semibold tabular-nums text-teal-700">
                {formatCurrency(nextMonthPlan.projectedMonthlySavings)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplyNextMonth}
              disabled={applyingPlan}
              className="px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {nextMonthExisting.length > 0 ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Update {formatMonthLabel(nextMonthPlan.nextMonthKey)} Plan
                </>
              ) : (
                <>
                  Apply Plan to {formatMonthLabel(nextMonthPlan.nextMonthKey)}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border-t border-slate-100">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 px-4 text-right">Current Cap</th>
                <th className="py-3 px-4 text-right">Actual Spent</th>
                <th className="py-3 px-4 text-right">Recommended</th>
                <th className="py-3 px-4 text-right">Change</th>
                <th className="py-3 pl-4">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {nextMonthPlan.recommendations.map((rec) => (
                <tr key={rec.category}>
                  <td className="py-3 pr-4 font-medium text-slate-900">{rec.category}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {formatCurrency(rec.currentLimit)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatCurrency(rec.actualSpent)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {formatCurrency(rec.recommendedLimit)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold ${
                      rec.delta > 0 ? 'text-amber-700' : rec.delta < 0 ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  >
                    {rec.delta > 0 ? `+${formatCurrency(rec.delta)}` : formatCurrency(rec.delta)}
                  </td>
                  <td className="py-3 pl-4 text-xs text-slate-600">{rec.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
