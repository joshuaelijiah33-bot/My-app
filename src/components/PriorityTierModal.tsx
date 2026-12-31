import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, ShoppingCart, Trash2, X } from 'lucide-react';
import {
  CATEGORIES,
  Expense,
  FamilyMember,
  PRIORITIES,
  PlannedPurchase,
  PurchasePriority,
} from '../types/budget';
import {
  MonthlySummary,
  evaluatePurchaseDecision,
  formatCurrency,
  validateExpenseInput,
  validatePlannedPurchaseInput,
} from '../utils/budgetEngine';
import { FourQuestionsAnswers } from '../types/assistant';
import { PriorityLabel } from './PriorityLabel';
import { FourQuestionsPanel } from './FourQuestionsPanel';
import { parseVoiceTranscript } from '../utils/voiceParser';
import { VoiceMicButton } from './VoiceMicButton';

export type TierEntryMode = 'planned' | 'purchased';

interface PriorityTierModalProps {
  open: boolean;
  priority: PurchasePriority;
  initialMode?: TierEntryMode;
  onSelectPriority: (priority: PurchasePriority) => void;
  onClose: () => void;
  members: FamilyMember[];
  summary: MonthlySummary;
  plannedPurchases: PlannedPurchase[];
  expenses: Expense[];
  defaultDate: string;
  onAddPlanned: (input: {
    title: string;
    estimatedCost: number;
    category: string;
    priority: PurchasePriority;
    memberName: string;
    targetDate: string;
    notes: string;
  }) => Promise<void>;
  onAddExpense: (input: {
    title: string;
    amount: number;
    category: string;
    priority: PurchasePriority;
    memberName: string;
    date: string;
    notes: string;
  }) => Promise<void>;
  onMarkPurchased: (purchase: PlannedPurchase) => Promise<void>;
  onToggleDefer: (purchase: PlannedPurchase) => Promise<void>;
  onDeletePlanned: (purchaseId: string) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

const TIER_DETAILS: Record<
  PurchasePriority,
  {
    subtitle: string;
    placeholder: string;
    defaultCategory: string;
    accentBorder: string;
    accentBtn: string;
  }
> = {
  BUY: {
    subtitle: 'Everyday essentials & quick refills you need to pick up.',
    placeholder: 'e.g., Cooking oil, milk, detergent',
    defaultCategory: 'Groceries',
    accentBorder: 'border-teal-600',
    accentBtn: 'bg-teal-700 hover:bg-teal-800',
  },
  NEED: {
    subtitle: 'Important bills, school items, transport, or healthcare.',
    placeholder: 'e.g., Electricity bill, school kit',
    defaultCategory: 'Housing & Utilities',
    accentBorder: 'border-slate-700',
    accentBtn: 'bg-slate-900 hover:bg-slate-800',
  },
  WANT: {
    subtitle: 'Nice-to-have upgrades, dining out, or family fun.',
    placeholder: 'e.g., Weekend dinner, board game',
    defaultCategory: 'Dining Out',
    accentBorder: 'border-amber-600',
    accentBtn: 'bg-amber-600 hover:bg-amber-700',
  },
  LUXURY: {
    subtitle: 'Optional splurges — check your budget cushion before buying.',
    placeholder: 'e.g., Smartwatch, patio lights',
    defaultCategory: 'Home & Gear',
    accentBorder: 'border-rose-600',
    accentBtn: 'bg-rose-700 hover:bg-rose-800',
  },
};

export function PriorityTierModal({
  open,
  priority,
  initialMode = 'planned',
  onSelectPriority,
  onClose,
  members,
  summary,
  plannedPurchases,
  expenses,
  defaultDate,
  onAddPlanned,
  onAddExpense,
  onMarkPurchased,
  onToggleDefer,
  onDeletePlanned,
  onDeleteExpense,
}: PriorityTierModalProps) {
  const [mode, setMode] = useState<TierEntryMode>(initialMode);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(TIER_DETAILS[priority].defaultCategory);
  const [memberName, setMemberName] = useState<string>(members[0]?.name || 'Maya');
  const [date, setDate] = useState(defaultDate);
  const [notes, setNotes] = useState('');
  const [showFourCheck, setShowFourCheck] = useState(false);
  const [fourAnswers, setFourAnswers] = useState<FourQuestionsAnswers>({
    reallyNeed: null,
    canAfford: null,
    cheaperAlternative: null,
    canPostpone: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const titleRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setDate(defaultDate);
    setError(null);
    const timer = window.setTimeout(() => {
      titleRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open, initialMode, defaultDate]);

  useEffect(() => {
    if (!open) return;
    setCategory(TIER_DETAILS[priority].defaultCategory);
    setError(null);
  }, [priority, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const categoryRemainingMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of summary.categoryBreakdown) {
      map.set(row.category, row.remaining);
    }
    return map;
  }, [summary.categoryBreakdown]);

  const tierPlanned = useMemo(
    () => plannedPurchases.filter((p) => p.priority === priority && p.status !== 'purchased'),
    [plannedPurchases, priority],
  );

  const tierExpenses = useMemo(
    () => expenses.filter((e) => e.priority === priority && e.monthKey === summary.monthKey),
    [expenses, priority, summary.monthKey],
  );

  const tierPlannedTotal = useMemo(
    () => tierPlanned.filter((p) => p.status === 'planned').reduce((s, p) => s + p.estimatedCost, 0),
    [tierPlanned],
  );

  const tierSpentTotal = useMemo(
    () => tierExpenses.reduce((s, e) => s + e.amount, 0),
    [tierExpenses],
  );

  const draftCost = Number(amount) || 0;
  const catRemaining = categoryRemainingMap.get(category) ?? 0;

  const draftGuidance = useMemo(() => {
    if (draftCost <= 0) return null;
    return evaluatePurchaseDecision(
      { estimatedCost: draftCost, priority, category },
      catRemaining,
      summary.safeDailySpend,
      summary.remainingBudget,
    );
  }, [draftCost, priority, category, catRemaining, summary.safeDailySpend, summary.remainingBudget]);

  if (!open) return null;

  const meta = TIER_DETAILS[priority];
  const wouldExceed = draftCost > 0 && draftCost > catRemaining;

  function addQuickAmount(delta: number) {
    const cur = Number(amount) || 0;
    setAmount(String(Math.max(0, cur + delta)));
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'planned') {
        const check = validatePlannedPurchaseInput({
          title,
          estimatedCost: amount,
          category,
          priority,
          memberName,
          targetDate: date,
          notes,
        });
        if (!check.valid) {
          setError(check.error);
          return;
        }
        setError(null);
        await onAddPlanned({
          title,
          estimatedCost: check.estimatedCost,
          category,
          priority,
          memberName,
          targetDate: date,
          notes,
        });
      } else {
        const check = validateExpenseInput({
          title,
          amount,
          category,
          priority,
          memberName,
          date,
          notes,
        });
        if (!check.valid) {
          setError(check.error);
          return;
        }
        setError(null);
        await onAddExpense({
          title,
          amount: check.amount,
          category,
          priority,
          memberName,
          date,
          notes,
        });
      }
      setTitle('');
      setAmount('');
      setNotes('');
      titleRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tier-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] sm:max-h-[88vh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl shadow-xl">
        {/* Sticky Sheet Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs border-b border-slate-100 px-5 sm:px-6 pt-4 pb-3 space-y-3">
          <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto sm:hidden" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
                <h2 id="tier-modal-title" className="text-lg sm:text-xl font-semibold text-slate-900 whitespace-nowrap shrink-0">
                  {priority} Items
                </h2>
                <span aria-hidden="true" className="hidden sm:inline text-slate-300">·</span>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {tierPlanned.length} to buy ({formatCurrency(tierPlannedTotal)}) · {tierExpenses.length} bought ({formatCurrency(tierSpentTotal)})
                </span>
              </div>
              <p className="text-xs text-slate-500">{meta.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tier panel"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tier Switcher */}
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Switch purchase tier">
            {PRIORITIES.map((p) => {
              const active = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectPriority(p)}
                  className={`py-2 px-1 text-xs font-semibold rounded-md transition-colors flex items-center justify-center whitespace-nowrap ${
                    active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Direct Entry Form: About to Purchase vs Already Purchased */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                aria-pressed={mode === 'planned'}
                onClick={() => {
                  setMode('planned');
                  setError(null);
                }}
                className={`py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'planned'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                About to Purchase
              </button>
              <button
                type="button"
                aria-pressed={mode === 'purchased'}
                onClick={() => {
                  setMode('purchased');
                  setError(null);
                }}
                className={`py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'purchased'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Already Purchased
              </button>
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label htmlFor="tier-item-title" className="block text-xs font-medium text-slate-700 mb-1">
                  {mode === 'planned' ? 'What are you about to buy?' : 'What did you purchase?'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={titleRef}
                    id="tier-item-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={meta.placeholder}
                    className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <VoiceMicButton
                    label="Speak item details"
                    onError={(msg) => setError(msg)}
                    onTranscript={(spoken) => {
                      const p = parseVoiceTranscript(spoken, date, mode === 'planned' ? 'planned' : 'expense');
                      setTitle(p.title);
                      if (p.amount > 0) setAmount(String(p.amount));
                      setCategory(p.category);
                      setError(null);
                    }}
                  />
                </div>
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="tier-item-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  {mode === 'planned' ? 'Estimated Price (₹)' : 'Amount Paid (₹)'}
                </label>
                <input
                  id="tier-item-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="500"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-slate-500 mr-1">Quick add:</span>
              {[100, 500, 1000, 2000].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => addQuickAmount(inc)}
                  className="px-2.5 py-1 text-xs font-mono tabular-nums text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors"
                >
                  +₹{inc.toLocaleString('en-IN')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="tier-item-category" className="block text-xs font-medium text-slate-700 mb-1">
                  Category
                </label>
                <select
                  id="tier-item-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tier-item-member" className="block text-xs font-medium text-slate-700 mb-1">
                  Family Member
                </label>
                <select
                  id="tier-item-member"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tier-item-date" className="block text-xs font-medium text-slate-700 mb-1">
                  {mode === 'planned' ? 'Target Date' : 'Purchase Date'}
                </label>
                <input
                  id="tier-item-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tier-item-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Note (optional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="tier-item-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Store, brand, or reason"
                  className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <VoiceMicButton
                  label="Dictate note"
                  onError={(msg) => setError(msg)}
                  onTranscript={(spoken) => setNotes((prev) => (prev ? `${prev} ${spoken}` : spoken))}
                />
              </div>
            </div>

            {mode === 'planned' && draftGuidance ? (
              <div
                className={`p-3 rounded-lg border text-xs space-y-0.5 ${
                  draftGuidance.verdict === 'stretch'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : draftGuidance.verdict === 'caution'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-teal-50 border-teal-200 text-teal-900'
                }`}
              >
                <p className="font-semibold">{draftGuidance.headline}</p>
                <p className="opacity-90">{draftGuidance.detail}</p>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs gap-2">
                <span className="text-slate-600">{category} remaining this month</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    wouldExceed ? 'text-rose-700' : 'text-teal-700'
                  }`}
                >
                  {formatCurrency(catRemaining)}
                  {wouldExceed ? ' (Over cap)' : ''}
                </span>
              </div>
            )}

            {mode === 'planned' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowFourCheck((v) => !v)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-2"
                >
                  {showFourCheck ? 'Hide Four Things check' : 'Pause & ask Four Things Before Buying'}
                </button>
                {showFourCheck && (
                  <FourQuestionsPanel
                    answers={fourAnswers}
                    onChange={setFourAnswers}
                    priority={priority}
                    budgetGuidance={draftGuidance}
                    compact
                  />
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-2.5 px-4 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-60 ${meta.accentBtn}`}
            >
              {submitting
                ? 'Saving...'
                : mode === 'planned'
                ? `Add to ${priority} — About to Purchase`
                : `Save ${priority} — Already Purchased`}
            </button>
          </form>

          {/* Existing Items in This Tier */}
          <div className="border-t border-slate-200 pt-5 space-y-5">
            {/* About to Purchase List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  About to Purchase ({tierPlanned.length})
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Total queued: {formatCurrency(tierPlannedTotal)}
                </span>
              </div>

              {tierPlanned.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 border-t border-slate-100">
                  No upcoming {priority} items yet. Add one above before you shop.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {tierPlanned.map((item) => (
                    <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                          <PriorityLabel priority={item.priority} />
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.memberName}</span>
                          {item.status === 'deferred' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-amber-700">Deferred</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm font-medium text-slate-900">{item.title}</p>
                        {item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 mr-1">
                          {formatCurrency(item.estimatedCost)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleDefer(item)}
                          aria-label={item.status === 'deferred' ? `Reactivate "${item.title}"` : `Defer "${item.title}"`}
                          className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {item.status === 'deferred' ? 'Resume' : 'Defer'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onMarkPurchased(item)}
                          aria-label={`Mark "${item.title}" as purchased`}
                          className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                          Bought
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePlanned(item.id)}
                          aria-label={`Remove planned item "${item.title}"`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-md hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Already Purchased List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Purchased This Month ({tierExpenses.length})
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Total spent: {formatCurrency(tierSpentTotal)}
                </span>
              </div>

              {tierExpenses.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 border-t border-slate-100">
                  No {priority} purchases logged this month yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {tierExpenses.map((exp) => (
                    <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                          <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                          <span>{exp.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{exp.memberName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{exp.date}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-900 truncate">{exp.title}</p>
                        {exp.notes && <p className="text-xs text-slate-500 truncate">{exp.notes}</p>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-mono font-semibold tabular-nums text-slate-900">
                          {formatCurrency(exp.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(exp.id)}
                          aria-label={`Delete expense "${exp.title}"`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-md hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
