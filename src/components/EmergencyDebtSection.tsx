import React, { useMemo, useState } from 'react';
import { CreditCard, Plus, Shield, Trash2, TrendingDown } from 'lucide-react';
import { DEBT_TYPES, DebtItem, DebtType, EmergencyFundState } from '../types/features';
import {
  computeDebtPlan,
  computeEmergencyFundStats,
  estimatePayoffMonths,
} from '../utils/featuresEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';

interface EmergencyDebtSectionProps {
  emergencyFund: EmergencyFundState;
  debts: DebtItem[];
  onUpdateEmergencyFund: (patch: Partial<EmergencyFundState>) => void;
  onDepositEmergency: (amount: number) => void;
  onAddDebt: (input: Omit<DebtItem, 'id'>) => void;
  onRecordDebtPayment: (id: string, amount: number) => void;
  onDeleteDebt: (id: string) => void;
}

export function EmergencyDebtSection({
  emergencyFund,
  debts,
  onUpdateEmergencyFund,
  onDepositEmergency,
  onAddDebt,
  onRecordDebtPayment,
  onDeleteDebt,
}: EmergencyDebtSectionProps) {
  const { formatMoney } = useAppSettings();
  const [strategy, setStrategy] = useState<'avalanche' | 'snowball'>('avalanche');
  const [depositDraft, setDepositDraft] = useState('2500');
  const [editingFund, setEditingFund] = useState(false);

  const [showAddDebt, setShowAddDebt] = useState(false);
  const [debtName, setDebtName] = useState('');
  const [debtType, setDebtType] = useState<DebtType>('Credit Card');
  const [debtBal, setDebtBal] = useState('');
  const [debtApr, setDebtApr] = useState('');
  const [debtMin, setDebtMin] = useState('');
  const [debtDueDay, setDebtDueDay] = useState('10');
  const [payInputs, setPayInputs] = useState<Record<string, string>>({});

  const fundStats = useMemo(
    () => computeEmergencyFundStats(emergencyFund),
    [emergencyFund],
  );
  const debtPlan = useMemo(
    () => computeDebtPlan(debts, strategy),
    [debts, strategy],
  );

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const bal = Number(debtBal);
    const min = Number(debtMin);
    if (!debtName.trim() || !Number.isFinite(bal) || bal <= 0) return;
    onAddDebt({
      name: debtName.trim(),
      debtType,
      balance: Math.round(bal * 100) / 100,
      originalBalance: Math.round(bal * 100) / 100,
      apr: Math.max(0, Number(debtApr) || 0),
      minPayment: Math.max(0, Number.isFinite(min) ? min : 0),
      dueDay: Math.min(31, Math.max(1, Number(debtDueDay) || 10)),
      notes: '',
    });
    setDebtName('');
    setDebtBal('');
    setDebtApr('');
    setDebtMin('');
    setShowAddDebt(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Emergency Fund Tracker */}
      <section
        aria-label="Emergency Fund Tracker"
        className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold bb-text-primary">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Emergency Fund</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatMoney(emergencyFund.currentBalance)}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {fundStats.monthsCovered} of {emergencyFund.targetMonths} months covered
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingFund((prev) => !prev)}
            className="text-xs font-semibold bb-text-primary hover:underline"
          >
            {editingFund ? 'Done' : 'Adjust Goal'}
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            <span>Target: {formatMoney(fundStats.targetAmount)}</span>
            <span className="font-mono font-bold bb-text-primary">{fundStats.pctFunded}%</span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${fundStats.pctFunded}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {fundStats.shortfall === 0
              ? 'Fully funded — awesome family safety net!'
              : `${formatMoney(fundStats.shortfall)} left${
                  fundStats.monthsToGoal ? ` · ~${fundStats.monthsToGoal} months at ${formatMoney(emergencyFund.monthlyContribution)}/mo` : ''
                }`}
          </p>
        </div>

        {editingFund && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Monthly Bills</label>
              <input
                type="number"
                min="1000"
                value={emergencyFund.monthlyEssentials}
                onChange={(e) => onUpdateEmergencyFund({ monthlyEssentials: Number(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Target Mos</label>
              <select
                value={emergencyFund.targetMonths}
                onChange={(e) => onUpdateEmergencyFund({ targetMonths: Number(e.target.value) || 6 })}
                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value={3}>3 mo</option>
                <option value={6}>6 mo</option>
                <option value={9}>9 mo</option>
                <option value={12}>12 mo</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Save / Mo</label>
              <input
                type="number"
                min="0"
                value={emergencyFund.monthlyContribution}
                onChange={(e) => onUpdateEmergencyFund({ monthlyContribution: Number(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <input
            type="number"
            min="1"
            aria-label="Emergency fund deposit amount"
            value={depositDraft}
            onChange={(e) => setDepositDraft(e.target.value)}
            className="w-28 h-9 px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
          />
          <button
            type="button"
            onClick={() => {
              const val = Number(depositDraft);
              if (Number.isFinite(val) && val > 0) onDepositEmergency(val);
            }}
            className="h-9 px-3.5 text-xs font-semibold bb-btn-primary rounded-xl inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Deposit
          </button>
        </div>
      </section>

      {/* Debt Tracker */}
      <section
        aria-label="Debt Tracker"
        className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Debt Tracker</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {formatMoney(debtPlan.totalBalance)} remaining
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Min monthly: {formatMoney(debtPlan.totalMinPayment)} · Avg APR {debtPlan.weightedApr}%
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setStrategy('avalanche')}
                className={`px-2.5 py-1 rounded-lg ${strategy === 'avalanche' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-500'}`}
              >
                Avalanche
              </button>
              <button
                type="button"
                onClick={() => setStrategy('snowball')}
                className={`px-2.5 py-1 rounded-lg ${strategy === 'snowball' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-500'}`}
              >
                Snowball
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowAddDebt((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-semibold bb-btn-primary rounded-xl inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Debt
            </button>
          </div>
        </div>

        {debtPlan.topFocusDebt && (
          <div className="p-3 rounded-2xl bb-soft-bg text-xs text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <TrendingDown className="w-4 h-4 bb-text-primary shrink-0" aria-hidden="true" />
            <span>
              <strong>Focus first ({strategy === 'avalanche' ? 'highest APR' : 'smallest balance'}):</strong>{' '}
              {debtPlan.topFocusDebt.name} ({debtPlan.topFocusDebt.apr}% APR)
            </span>
          </div>
        )}

        {showAddDebt && (
          <form onSubmit={handleAddDebt} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              value={debtName}
              onChange={(e) => setDebtName(e.target.value)}
              placeholder="Debt name"
              className="col-span-2 sm:col-span-1 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
            <select
              value={debtType}
              onChange={(e) => setDebtType(e.target.value as DebtType)}
              className="px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              {DEBT_TYPES.map((dt) => <option key={dt} value={dt}>{dt}</option>)}
            </select>
            <input
              type="number"
              required
              min="1"
              value={debtBal}
              onChange={(e) => setDebtBal(e.target.value)}
              placeholder="Balance (₹)"
              className="px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
            <input
              type="number"
              min="0"
              step="0.1"
              value={debtApr}
              onChange={(e) => setDebtApr(e.target.value)}
              placeholder="APR %"
              className="px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
            <input
              type="number"
              min="0"
              value={debtMin}
              onChange={(e) => setDebtMin(e.target.value)}
              placeholder="Min/mo (₹)"
              className="px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max="31"
                value={debtDueDay}
                onChange={(e) => setDebtDueDay(e.target.value)}
                placeholder="Day"
                className="w-16 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
              <button
                type="submit"
                className="flex-1 px-3 py-2 text-xs font-semibold bb-btn-primary rounded-xl"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {debtPlan.prioritized.length === 0 ? (
            <p className="py-6 text-center text-sm text-emerald-700 dark:text-emerald-400 font-medium">
              Debt-free! Keep growing your emergency fund.
            </p>
          ) : (
            debtPlan.prioritized.map((debt, idx) => {
              const pctPaid = debt.originalBalance > 0
                ? Math.min(100, Math.round(((debt.originalBalance - debt.balance) / debt.originalBalance) * 100))
                : 0;
              const eta = estimatePayoffMonths(debt.balance, debt.apr, debt.minPayment);
              return (
                <div key={debt.id} className="py-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono font-bold bb-text-primary">#{idx + 1}</span>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {debt.name}
                        </p>
                        <span className="text-[11px] text-slate-500">{debt.debtType}</span>
                      </div>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {debt.apr}% APR · Min {formatMoney(debt.minPayment)}/mo · Due day {debt.dueDay}
                        {eta !== null ? ` · ~${eta} mo left` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMoney(debt.balance)}
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {pctPaid}% paid
                      </p>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pctPaid}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        aria-label={`Payment for ${debt.name}`}
                        value={payInputs[debt.id] ?? String(debt.minPayment || 1000)}
                        onChange={(e) => setPayInputs((prev) => ({ ...prev, [debt.id]: e.target.value }))}
                        className="w-24 h-8 px-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Number(payInputs[debt.id] ?? debt.minPayment);
                          if (Number.isFinite(amt) && amt > 0) onRecordDebtPayment(debt.id, amt);
                        }}
                        className="h-8 px-3 text-xs font-semibold bb-btn-primary rounded-lg whitespace-nowrap"
                      >
                        Log Payment
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(debt.id)}
                      aria-label={`Delete ${debt.name}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
