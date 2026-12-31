import React, { useMemo, useState } from 'react';
import { CalendarClock, Pause, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { SUBSCRIPTION_CATEGORIES, SubscriptionCycle, SubscriptionItem } from '../types/features';
import { subscriptionMonthlyEquivalent, summarizeSubscriptions } from '../utils/featuresEngine';
import { getDaysUntilDate } from '../utils/assistantEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';

interface SubscriptionTrackerSectionProps {
  subscriptions: SubscriptionItem[];
  todayDate: string;
  onAdd: (input: Omit<SubscriptionItem, 'id'>) => void;
  onToggleActive: (id: string) => void;
  onDelete: (id: string) => void;
}

export function SubscriptionTrackerSection({
  subscriptions,
  todayDate,
  onAdd,
  onToggleActive,
  onDelete,
}: SubscriptionTrackerSectionProps) {
  const { formatMoney, formatDisplayDate } = useAppSettings();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cycle, setCycle] = useState<SubscriptionCycle>('monthly');
  const [category, setCategory] = useState<string>(SUBSCRIPTION_CATEGORIES[0]);
  const [nextDate, setNextDate] = useState(todayDate);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(
    () => summarizeSubscriptions(subscriptions, todayDate),
    [subscriptions, todayDate],
  );

  const sortedSubs = useMemo(
    () =>
      [...subscriptions].sort(
        (a, b) => Number(b.active) - Number(a.active) || a.nextBillingDate.localeCompare(b.nextBillingDate),
      ),
    [subscriptions],
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!name.trim()) {
      setError('Enter a subscription name.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid positive amount.');
      return;
    }
    setError(null);
    onAdd({
      name: name.trim(),
      amount: Math.round(num * 100) / 100,
      billingCycle: cycle,
      category,
      nextBillingDate: nextDate,
      active: true,
      notes: notes.trim(),
    });
    setName('');
    setAmount('');
    setNotes('');
  };

  return (
    <div className="space-y-5">
      {/* Compact Subscription Summary Row */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5">
          <p className="text-[11px] sm:text-xs text-slate-500">Monthly</p>
          <p className="text-lg sm:text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatMoney(summary.monthlyTotal)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">{summary.activeCount} active</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5">
          <p className="text-[11px] sm:text-xs text-slate-500">Yearly Est.</p>
          <p className="text-lg sm:text-2xl font-mono font-bold tabular-nums bb-text-primary">
            {formatMoney(summary.yearlyTotal)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">{summary.pausedCount} paused</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5">
          <p className="text-[11px] sm:text-xs text-slate-500">Due in 7d</p>
          <p className="text-lg sm:text-2xl font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {summary.upcomingRenewals7d.length}
          </p>
          <p className="text-[11px] text-slate-500">renewals</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Add Subscription</h3>
          <form onSubmit={handleAdd} className="space-y-3">
            {error && <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>}
            <div>
              <label htmlFor="sub-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Service Name
              </label>
              <input
                id="sub-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Streaming, Cloud Storage"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sub-amt" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Amount
                </label>
                <input
                  id="sub-amt"
                  type="number"
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="499"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="sub-cycle" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Billing Cycle
                </label>
                <select
                  id="sub-cycle"
                  value={cycle}
                  onChange={(e) => setCycle(e.target.value as SubscriptionCycle)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sub-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  id="sub-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
                >
                  {SUBSCRIPTION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sub-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Next Renewal
                </label>
                <input
                  id="sub-date"
                  type="date"
                  value={nextDate}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>
            <input
              type="text"
              aria-label="Subscription note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note (e.g., family plan)"
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold bb-btn-primary rounded-xl inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Save Subscription
            </button>
          </form>
        </section>

        <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Repeat className="w-4 h-4 bb-text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recurring Subscriptions</h3>
          </div>

          {sortedSubs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No subscriptions tracked yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedSubs.map((sub) => {
                const days = getDaysUntilDate(sub.nextBillingDate, todayDate);
                const monthlyEq = subscriptionMonthlyEquivalent(sub);
                const renewingSoon = sub.active && days >= 0 && days <= 7;
                return (
                  <div
                    key={sub.id}
                    className={`py-3.5 flex items-start sm:items-center justify-between gap-3 ${!sub.active ? 'opacity-60' : ''}`}
                  >
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {sub.name}
                        </p>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                          {sub.billingCycle}
                        </span>
                        {!sub.active && (
                          <span className="text-[11px] font-medium text-slate-500">Paused</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span>{sub.category}</span>
                        <span>·</span>
                        <span className={`inline-flex items-center gap-1 font-mono tabular-nums ${renewingSoon ? 'text-amber-700 dark:text-amber-400 font-semibold' : ''}`}>
                          <CalendarClock className="w-3 h-3" aria-hidden="true" />
                          {formatDisplayDate(sub.nextBillingDate)}
                          {sub.active && (days === 0 ? ' (Today)' : days > 0 ? ` (${days}d)` : ' (Past due)')}
                        </span>
                      </p>
                      {sub.notes && <p className="text-xs text-slate-500">{sub.notes}</p>}
                    </div>

                    <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-2 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatMoney(sub.amount)}
                        </p>
                        {sub.billingCycle !== 'monthly' && (
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            {formatMoney(monthlyEq)}/mo
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleActive(sub.id)}
                          aria-label={sub.active ? `Pause ${sub.name}` : `Resume ${sub.name}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {sub.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(sub.id)}
                          aria-label={`Delete ${sub.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
