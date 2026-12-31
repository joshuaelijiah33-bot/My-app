import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES, Expense, FamilyMember, PRIORITIES, PurchasePriority } from '../types/budget';
import { formatCurrency, validateExpenseInput } from '../utils/budgetEngine';
import { parseVoiceTranscript } from '../utils/voiceParser';
import { VoiceMicButton } from './VoiceMicButton';

interface LogExpenseModalProps {
  open: boolean;
  onClose: () => void;
  members: FamilyMember[];
  defaultDate: string;
  defaultCategory?: string;
  editingExpense?: Expense | null;
  categoryRemainingMap: Map<string, number>;
  onSubmit: (input: {
    title: string;
    amount: number;
    category: string;
    priority: PurchasePriority;
    memberName: string;
    date: string;
    notes: string;
  }) => Promise<void>;
  onUpdate?: (
    expenseId: string,
    input: {
      title: string;
      amount: number;
      category: string;
      priority: PurchasePriority;
      memberName: string;
      date: string;
      notes: string;
    },
  ) => Promise<void>;
}

const QUICK_PRESETS: Array<{
  title: string;
  amount: number;
  category: string;
  priority: PurchasePriority;
}> = [
  { title: 'Groceries', amount: 450, category: 'Groceries', priority: 'BUY' },
  { title: 'Vegetables', amount: 250, category: 'Groceries', priority: 'NEED' },
  { title: 'Petrol', amount: 500, category: 'Transport', priority: 'NEED' },
  { title: 'Travel', amount: 150, category: 'Transport', priority: 'NEED' },
  { title: 'Medicines', amount: 300, category: 'Health & Care', priority: 'NEED' },
  { title: 'Food', amount: 280, category: 'Dining Out', priority: 'WANT' },
];

const PRIORITY_HINTS: Record<PurchasePriority, string> = {
  BUY: 'Immediate household staple · earns +15 smart-spending pts',
  NEED: 'Essential bill, groceries, school, or health · earns +15 pts',
  WANT: 'Nice-to-have outing or convenience · earns +5 pts',
  LUXURY: 'Optional splurge tracked against luxury limit · earns +5 pts',
};

export function LogExpenseModal({
  open,
  onClose,
  members,
  defaultDate,
  defaultCategory,
  editingExpense,
  categoryRemainingMap,
  onSubmit,
  onUpdate,
}: LogExpenseModalProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [priority, setPriority] = useState<PurchasePriority>('NEED');
  const [memberName, setMemberName] = useState<string>(members[0]?.name || 'Maya');
  const [date, setDate] = useState(defaultDate);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmount(String(editingExpense.amount));
      setCategory(editingExpense.category);
      setPriority(editingExpense.priority);
      setMemberName(editingExpense.memberName);
      setDate(editingExpense.date);
      setNotes(editingExpense.notes);
    } else {
      setDate(defaultDate);
      if (!members.some((m) => m.name === memberName) && members[0]?.name) {
        setMemberName(members[0].name);
      }
      if (defaultCategory && CATEGORIES.includes(defaultCategory as (typeof CATEGORIES)[number])) {
        setCategory(defaultCategory);
      }
    }
    setError(null);
    const timer = window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open, editingExpense, defaultDate, defaultCategory, members, memberName]);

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

  if (!open) return null;

  const remainingForCat = categoryRemainingMap.get(category) ?? 0;
  const parsedAmount = Number(amount) || 0;
  const wouldExceed = parsedAmount > 0 && parsedAmount > remainingForCat;

  function applyPreset(preset: (typeof QUICK_PRESETS)[number]) {
    setTitle(preset.title);
    setAmount(String(preset.amount));
    setCategory(preset.category);
    setPriority(preset.priority);
    setError(null);
  }

  function addQuickAmount(delta: number) {
    const current = Number(amount) || 0;
    setAmount(String(Math.max(0, current + delta)));
    setError(null);
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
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
    setSubmitting(true);
    try {
      const payload = {
        title,
        amount: check.amount,
        category,
        priority,
        memberName,
        date,
        notes,
      };
      if (editingExpense && onUpdate) {
        await onUpdate(editingExpense.id, payload);
      } else {
        await onSubmit(payload);
      }
      setTitle('');
      setAmount('');
      setNotes('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-expense-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-lg p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="log-expense-title" className="text-xl font-semibold text-slate-900">
              {editingExpense ? 'Edit Family Expense' : 'Log Family Expense'}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Tap a quick preset or fill in details to log in seconds.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expense dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* One-Tap Quick Fill Presets */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-500">Quick Fill</span>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 border border-slate-200 hover:border-teal-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {preset.title} · ₹{preset.amount}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="expense-title" className="block text-sm font-medium text-slate-700 mb-1">
              Purchase or Bill Title
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={titleInputRef}
                id="expense-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Weekly groceries"
                className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
              <VoiceMicButton
                label="Speak expense details"
                onError={(msg) => setError(msg)}
                onTranscript={(spoken) => {
                  const p = parseVoiceTranscript(spoken, date, 'expense');
                  setTitle(p.title);
                  if (p.amount > 0) setAmount(String(p.amount));
                  setCategory(p.category);
                  setPriority(p.priority);
                  setError(null);
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="expense-amount" className="block text-sm font-medium text-slate-700">
                Amount (₹)
              </label>
              <input
                id="expense-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="450"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
              <div className="flex items-center gap-1.5">
                {[100, 500, 1000].map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => addQuickAmount(inc)}
                    className="px-2 py-1 text-xs font-mono tabular-nums text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors"
                  >
                    +₹{inc.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="expense-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                Date
              </label>
              <input
                id="expense-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="expense-category" className="block text-sm font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                id="expense-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="expense-member" className="block text-sm font-medium text-slate-700 mb-1">
                Family Member
              </label>
              <select
                id="expense-member"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-slate-700">Purchase Priority</span>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  aria-pressed={priority === p}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    priority === p
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">{PRIORITY_HINTS[priority]}</p>
          </div>

          <div>
            <label htmlFor="expense-notes" className="block text-sm font-medium text-slate-700 mb-1">
              Notes (optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="expense-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any context for the family ledger"
                className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <VoiceMicButton
                label="Dictate note"
                onError={(msg) => setError(msg)}
                onTranscript={(spoken) => setNotes((prev) => (prev ? `${prev} ${spoken}` : spoken))}
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs gap-2">
            <span className="text-slate-600">{category} remaining before entry</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                wouldExceed ? 'text-rose-700' : 'text-teal-700'
              }`}
            >
              {formatCurrency(remainingForCat)}
              {wouldExceed ? ' (Will trigger alert)' : ''}
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
