import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  HeartPulse,
  Mic,
  MicOff,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Wrench,
  X,
} from 'lucide-react';
import { CATEGORIES, FamilyMember, PRIORITIES, PurchasePriority } from '../types/budget';
import { INCOME_CATEGORIES, IncomeEntry } from '../types/settings';
import {
  BillCategory,
  BillReminder,
  FamilyCalendarEvent,
  FamilyEventType,
  HealthReminder,
  HealthReminderType,
  HomeMaintenanceReminder,
  HomeMaintenanceType,
} from '../types/assistant';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { useVoiceInput } from '../hooks/useVoiceInput';
import {
  ParsedVoiceEntry,
  VoiceEntryKind,
  getSpeechRecognitionLocale,
  parseVoiceTranscript,
} from '../utils/voiceParser';

interface VoiceNoteModalProps {
  open: boolean;
  onClose: () => void;
  members: FamilyMember[];
  todayDate: string;
  monthKey: string;
  onAddExpense: (input: {
    title: string;
    amount: number;
    category: string;
    priority: PurchasePriority;
    memberName: string;
    date: string;
    notes: string;
  }) => Promise<void>;
  onAddIncome: (input: Omit<IncomeEntry, 'id' | 'monthKey'>) => void;
  onAddShoppingItem: (input: {
    name: string;
    quantity: string;
    category: string;
    estimatedPrice: number;
    notes: string;
    monthKey?: string;
    listType?: 'grocery' | 'household';
  }) => void;
  onAddPlanned: (input: {
    title: string;
    estimatedCost: number;
    category: string;
    priority: PurchasePriority;
    memberName: string;
    targetDate: string;
    notes: string;
  }) => Promise<void>;
  onAddBill: (input: Omit<BillReminder, 'id' | 'paidForMonth'>) => void;
  onAddEvent: (input: Omit<FamilyCalendarEvent, 'id'>) => void;
  onAddHealth: (input: Omit<HealthReminder, 'id' | 'completedToday'>) => void;
  onAddMaintenance: (input: Omit<HomeMaintenanceReminder, 'id'>) => void;
}

const KIND_OPTIONS: Array<{
  id: VoiceEntryKind;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'expense', label: 'Expense', Icon: ArrowUpRight },
  { id: 'income', label: 'Income', Icon: ArrowDownLeft },
  { id: 'shopping', label: 'Shopping', Icon: ShoppingBag },
  { id: 'planned', label: 'To Buy', Icon: ShoppingCart },
  { id: 'bill', label: 'Bill', Icon: Receipt },
  { id: 'calendar', label: 'Event', Icon: Calendar },
  { id: 'health', label: 'Health', Icon: HeartPulse },
  { id: 'home', label: 'Home Task', Icon: Wrench },
];

const EXAMPLE_PHRASES = [
  'Spent 450 on groceries',
  'Petrol 500 need',
  'Salary 50000',
  'Add 2 kg rice 320 to shopping list',
  'Electricity bill 1800 tomorrow',
  'Doctor appointment tomorrow',
];

function inferHomeType(text: string): HomeMaintenanceType {
  const lower = text.toLowerCase();
  if (lower.includes('tank')) return 'Water tank cleaning';
  if (lower.includes('ac')) return 'AC servicing';
  if (lower.includes('car') || lower.includes('bike') || lower.includes('vehicle')) return 'Vehicle servicing';
  if (lower.includes('gas') || lower.includes('cylinder')) return 'Gas cylinder booking';
  if (lower.includes('filter') || lower.includes('ro')) return 'Water filter servicing';
  return 'Other';
}

function inferBillCategory(text: string): BillCategory {
  const lower = text.toLowerCase();
  if (lower.includes('electric') || lower.includes('power') || lower.includes('बिजली')) return 'Electricity';
  if (lower.includes('recharge') || lower.includes('mobile') || lower.includes('phone')) return 'Mobile Recharge';
  if (lower.includes('internet') || lower.includes('wifi') || lower.includes('broadband')) return 'Internet';
  if (lower.includes('rent') || lower.includes('किराया')) return 'Rent';
  if (lower.includes('insurance')) return 'Insurance';
  if (lower.includes('emi') || lower.includes('loan')) return 'Loan EMI';
  return 'Other';
}

export function VoiceNoteModal({
  open,
  onClose,
  members,
  todayDate,
  monthKey,
  onAddExpense,
  onAddIncome,
  onAddShoppingItem,
  onAddPlanned,
  onAddBill,
  onAddEvent,
  onAddHealth,
  onAddMaintenance,
}: VoiceNoteModalProps) {
  const { settings, t } = useAppSettings();
  const [rawText, setRawText] = useState('');
  const [parsed, setParsed] = useState<ParsedVoiceEntry | null>(null);
  const [memberName, setMemberName] = useState(members[0]?.name || 'Maya');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const voice = useVoiceInput({
    language: settings.language,
    onFinalTranscript: (spoken) => {
      setRawText(spoken);
      setParsed(parseVoiceTranscript(spoken, todayDate));
      setFormError(null);
    },
  });

  useEffect(() => {
    if (!open) {
      voice.stop();
      return;
    }
    setRawText('');
    setParsed(null);
    setFormError(null);
    setMemberName(members[0]?.name || 'Maya');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        voice.stop();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, voice]);

  if (!open) return null;

  const handleTextChange = (nextText: string) => {
    setRawText(nextText);
    setFormError(null);
    if (nextText.trim()) {
      setParsed(parseVoiceTranscript(nextText, todayDate, parsed?.kind));
    } else {
      setParsed(null);
    }
  };

  const applyExample = (phrase: string) => {
    setRawText(phrase);
    setParsed(parseVoiceTranscript(phrase, todayDate));
    setFormError(null);
  };

  const switchKind = (kind: VoiceEntryKind) => {
    setFormError(null);
    if (parsed) {
      setParsed({ ...parsed, kind });
    } else {
      setParsed(parseVoiceTranscript(rawText || '', todayDate, kind));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed || !parsed.title.trim()) {
      setFormError('Speak or type what you want to note first.');
      return;
    }

    const needsAmount =
      parsed.kind === 'expense' ||
      parsed.kind === 'income' ||
      parsed.kind === 'planned';

    if (needsAmount && (!Number.isFinite(parsed.amount) || parsed.amount <= 0)) {
      setFormError('Please say or enter an amount greater than 0.');
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const noteText = parsed.notes.trim() || `Voice note: "${parsed.rawTranscript || rawText.trim()}"`;

      if (parsed.kind === 'expense') {
        await onAddExpense({
          title: parsed.title.trim(),
          amount: parsed.amount,
          category: parsed.category,
          priority: parsed.priority,
          memberName,
          date: parsed.date,
          notes: noteText,
        });
      } else if (parsed.kind === 'income') {
        onAddIncome({
          title: parsed.title.trim(),
          amount: parsed.amount,
          category: parsed.incomeCategory,
          memberName,
          date: parsed.date,
          notes: noteText,
        });
      } else if (parsed.kind === 'shopping') {
        onAddShoppingItem({
          name: parsed.title.trim(),
          quantity: parsed.quantity || '1',
          category: parsed.category,
          estimatedPrice: parsed.amount > 0 ? parsed.amount : 100,
          notes: noteText,
          monthKey,
          listType: parsed.category === 'Home & Gear' ? 'household' : 'grocery',
        });
      } else if (parsed.kind === 'planned') {
        await onAddPlanned({
          title: parsed.title.trim(),
          estimatedCost: parsed.amount,
          category: parsed.category,
          priority: parsed.priority,
          memberName,
          targetDate: parsed.date,
          notes: noteText,
        });
      } else if (parsed.kind === 'bill') {
        onAddBill({
          title: parsed.title.trim(),
          category: inferBillCategory(parsed.title),
          amount: parsed.amount > 0 ? parsed.amount : 0,
          dueDate: parsed.date,
          frequency: 'monthly',
          notes: noteText,
        });
      } else if (parsed.kind === 'calendar') {
        const lower = parsed.title.toLowerCase();
        const eventType: FamilyEventType = lower.includes('birthday')
          ? 'Birthday'
          : lower.includes('anniversary')
          ? 'Anniversary'
          : lower.includes('school')
          ? 'School Event'
          : lower.includes('doctor') || lower.includes('appointment')
          ? 'Appointment'
          : 'Activity';
        onAddEvent({
          title: parsed.title.trim(),
          eventType,
          date: parsed.date,
          time: '09:00',
          memberName,
          notes: noteText,
        });
      } else if (parsed.kind === 'health') {
        const lower = parsed.title.toLowerCase();
        const reminderType: HealthReminderType =
          lower.includes('doctor') || lower.includes('appointment')
            ? 'Doctor Visit'
            : lower.includes('medicine') || lower.includes('tablet') || lower.includes('vitamin')
            ? 'Medicine'
            : 'Routine Check';
        onAddHealth({
          title: parsed.title.trim(),
          reminderType,
          memberName,
          scheduleTime: '08:00',
          frequency: 'Daily',
          nextDate: parsed.date,
          notes: noteText,
        });
      } else if (parsed.kind === 'home') {
        onAddMaintenance({
          title: parsed.title.trim(),
          serviceType: inferHomeType(parsed.title),
          lastDoneDate: todayDate,
          nextDueDate: parsed.date,
          intervalDays: 90,
          estimatedCost: parsed.amount > 0 ? parsed.amount : 0,
          notes: noteText,
        });
      }

      voice.stop();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const activeLocale = getSpeechRecognitionLocale(settings.language);
  const displayLive = voice.interimTranscript || rawText;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-note-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          voice.stop();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="voice-note-title" className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              {t('voiceNote')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Speak expenses, income, shopping items, bills, or reminders without typing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              voice.stop();
              onClose();
            }}
            aria-label={t('close')}
            className="min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Big Friendly Microphone Control */}
        <div className="flex flex-col items-center justify-center gap-3 py-4 px-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={voice.toggle}
            aria-pressed={voice.isListening}
            aria-label={voice.isListening ? t('stopListening') : t('tapToSpeak')}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg active:scale-95 ${
              voice.isListening
                ? 'bg-rose-600 text-white ring-8 ring-rose-500/20 animate-pulse'
                : 'bb-hero-card text-white hover:opacity-95'
            }`}
          >
            {voice.isListening ? (
              <MicOff className="w-8 h-8" aria-hidden="true" />
            ) : (
              <Mic className="w-8 h-8" aria-hidden="true" />
            )}
          </button>
          <div className="text-center space-y-0.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {voice.isListening ? t('listening') : t('tapToSpeak')}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Language: {activeLocale} · {voice.supported ? 'Mic ready' : 'Type below if mic is unavailable'}
            </p>
          </div>
          {voice.error && (
            <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400 text-center max-w-sm">
              {voice.error}
            </p>
          )}
        </div>

        {/* Live Transcript / Quick-Type Fallback */}
        <div className="space-y-2">
          <label htmlFor="voice-transcript-input" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            What you said (or type briefly)
          </label>
          <textarea
            id="voice-transcript-input"
            rows={2}
            value={displayLive}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder='Try: "Spent 450 on groceries" or "Salary 50000"'
            className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--bb-primary)]"
          />
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => applyExample(phrase)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>

        {/* Auto-Parsed Preview & Save Form */}
        {parsed && (
          <form onSubmit={handleSave} className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            {formError && (
              <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
                {formError}
              </p>
            )}

            {/* Entry Type Switcher */}
            <div className="grid grid-cols-4 gap-1.5">
              {KIND_OPTIONS.map(({ id, label, Icon }) => {
                const active = parsed.kind === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchKind(id)}
                    aria-pressed={active}
                    className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bb-btn-primary border-transparent'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="truncate max-w-full">{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label htmlFor="voice-title" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Title
                </label>
                <input
                  id="voice-title"
                  type="text"
                  value={parsed.title}
                  onChange={(e) => setParsed({ ...parsed, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>

              {(parsed.kind === 'expense' ||
                parsed.kind === 'income' ||
                parsed.kind === 'shopping' ||
                parsed.kind === 'planned' ||
                parsed.kind === 'bill') && (
                <div className="sm:col-span-5">
                  <label htmlFor="voice-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount ({settings.currency})
                  </label>
                  <input
                    id="voice-amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={parsed.amount || ''}
                    onChange={(e) => setParsed({ ...parsed, amount: Number(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {parsed.kind === 'income' ? (
                <div>
                  <label htmlFor="voice-inc-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    id="voice-inc-cat"
                    value={parsed.incomeCategory}
                    onChange={(e) =>
                      setParsed({ ...parsed, incomeCategory: e.target.value as IncomeEntry['category'] })
                    }
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  >
                    {INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="voice-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    id="voice-cat"
                    value={parsed.category}
                    onChange={(e) => setParsed({ ...parsed, category: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="voice-date" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Date
                </label>
                <input
                  id="voice-date"
                  type="date"
                  value={parsed.date}
                  onChange={(e) => setParsed({ ...parsed, date: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>

              {(parsed.kind === 'expense' || parsed.kind === 'planned') ? (
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="voice-priority" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Priority
                  </label>
                  <select
                    id="voice-priority"
                    value={parsed.priority}
                    onChange={(e) => setParsed({ ...parsed, priority: e.target.value as PurchasePriority })}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              ) : parsed.kind === 'shopping' ? (
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="voice-qty" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Quantity
                  </label>
                  <input
                    id="voice-qty"
                    type="text"
                    value={parsed.quantity}
                    onChange={(e) => setParsed({ ...parsed, quantity: e.target.value })}
                    placeholder="1 pack"
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </div>
              ) : (
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="voice-member" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Member
                  </label>
                  <select
                    id="voice-member"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.name}>{m.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {parsed.kind === 'health' && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
                Reminder only — BudgetBloom schedules reminders and does not provide medical advice.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  voice.stop();
                  onClose();
                }}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-semibold bb-btn-primary rounded-xl disabled:opacity-60"
              >
                {saving ? 'Saving...' : `${t('save')} ${KIND_OPTIONS.find((k) => k.id === parsed.kind)?.label ?? ''}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
