import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { FamilyMember } from '../types/budget';
import { INCOME_CATEGORIES, IncomeEntry } from '../types/settings';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { parseVoiceTranscript } from '../utils/voiceParser';
import { VoiceMicButton } from './VoiceMicButton';

interface AddIncomeModalProps {
  open: boolean;
  onClose: () => void;
  members: FamilyMember[];
  defaultDate: string;
  editingIncome?: IncomeEntry | null;
  onSave: (input: Omit<IncomeEntry, 'id' | 'monthKey'>, existingId?: string) => void;
}

export function AddIncomeModal({
  open,
  onClose,
  members,
  defaultDate,
  editingIncome,
  onSave,
}: AddIncomeModalProps) {
  const { t, settings } = useAppSettings();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<IncomeEntry['category']>('Salary');
  const [memberName, setMemberName] = useState(members[0]?.name || 'Maya');
  const [date, setDate] = useState(defaultDate);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingIncome) {
      setTitle(editingIncome.title);
      setAmount(String(editingIncome.amount));
      setCategory(editingIncome.category);
      setMemberName(editingIncome.memberName);
      setDate(editingIncome.date);
      setNotes(editingIncome.notes);
    } else {
      setTitle('');
      setAmount('');
      setCategory('Salary');
      setMemberName(members[0]?.name || 'Maya');
      setDate(defaultDate);
      setNotes('');
    }
    setError(null);
  }, [open, editingIncome, defaultDate, members]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim()) {
      setError('Please enter an income title.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0 || num > 100000000) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
      setError('Please choose a valid date.');
      return;
    }
    onSave(
      {
        title: title.trim(),
        amount: Math.round(num * 100) / 100,
        category,
        memberName,
        date,
        notes: notes.trim(),
      },
      editingIncome?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-income-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 id="add-income-title" className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {editingIncome ? `${t('edit')} Income` : t('addIncome')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record salary, business, freelance, or bonus earnings.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="income-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Source Title
            </label>
            <div className="flex items-center gap-2">
              <input
                id="income-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Monthly Salary"
                className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
              <VoiceMicButton
                label="Speak income details"
                onError={(msg) => setError(msg)}
                onTranscript={(spoken) => {
                  const p = parseVoiceTranscript(spoken, date, 'income');
                  setTitle(p.title);
                  if (p.amount > 0) setAmount(String(p.amount));
                  setCategory(p.incomeCategory);
                  setError(null);
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="income-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Amount ({settings.currency})
              </label>
              <input
                id="income-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="50000"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="income-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                id="income-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="income-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="income-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as IncomeEntry['category'])}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              >
                {INCOME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="income-member" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Family Member
              </label>
              <select
                id="income-member"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.name}>{m.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="income-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notes (optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="income-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note"
                className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
              <VoiceMicButton
                label="Dictate income note"
                onError={(msg) => setError(msg)}
                onTranscript={(spoken) => setNotes((prev) => (prev ? `${prev} ${spoken}` : spoken))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold bb-btn-primary rounded-xl"
            >
              {t('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
