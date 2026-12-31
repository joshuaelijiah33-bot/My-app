import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Printer,
  Share2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { ShoppingListItem } from '../types/assistant';
import { HouseholdConfig, SavingsGoal } from '../types/budget';
import { MonthlySummary, formatMonthLabel } from '../utils/budgetEngine';
import { formatMoneyWithSettings } from '../utils/settingsEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';

export type ShareTopic = 'app' | 'report' | 'savings' | 'shopping' | 'budget';

interface ShareSheetModalProps {
  open: boolean;
  initialTopic?: ShareTopic;
  onClose: () => void;
  household: HouseholdConfig;
  summary: MonthlySummary;
  goals: SavingsGoal[];
  shoppingItems: ShoppingListItem[];
}

export function ShareSheetModal({
  open,
  initialTopic = 'app',
  onClose,
  household,
  summary,
  goals,
  shoppingItems,
}: ShareSheetModalProps) {
  const { settings, t } = useAppSettings();
  const [topic, setTopic] = useState<ShareTopic>(initialTopic);
  const [confirmedFinancial, setConfirmedFinancial] = useState(false);
  const [copied, setCopied] = useState(false);

  const money = (v: number) => formatMoneyWithSettings(v, settings.currency, false);
  const isFinancialTopic = topic === 'report' || topic === 'savings' || topic === 'budget';

  const shareText = useMemo(() => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    if (topic === 'app') {
      return `BudgetBloom — ${t('tagline')}\nTrack family income, expenses, smart shopping, bills, and savings in one clean app.\n${appUrl}`;
    }
    if (topic === 'shopping') {
      const pending = shoppingItems.filter((i) => !i.purchased);
      const lines = pending.map((i) => `☐ ${i.name} (${i.quantity}) — est. ${money(i.estimatedPrice)}`);
      return `BudgetBloom Shopping List (${formatMonthLabel(summary.monthKey)}):\n${
        lines.length > 0 ? lines.join('\n') : 'All items checked off!'
      }`;
    }
    if (topic === 'savings') {
      const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
      const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
      const goalLines = goals.map(
        (g) => `• ${g.title}: ${money(g.currentAmount)} / ${money(g.targetAmount)}`,
      );
      return `BudgetBloom Savings Progress (${household.name}):\nTotal Saved: ${money(totalSaved)} / ${money(totalTarget)}\n${goalLines.join('\n')}`;
    }
    if (topic === 'budget') {
      const cats = summary.categoryBreakdown
        .slice(0, 6)
        .map((c) => `• ${c.category}: ${money(c.spent)} / ${money(c.budgetLimit)} (${c.pctUsed}%)`);
      return `BudgetBloom Family Budget (${formatMonthLabel(summary.monthKey)}):\nTotal Cap: ${money(summary.totalBudgeted)}\nRemaining: ${money(summary.remainingBudget)}\n${cats.join('\n')}`;
    }
    return `BudgetBloom Monthly Report (${formatMonthLabel(summary.monthKey)} — ${household.name}):\nIncome: ${money(household.monthlyIncome)}\nExpenses: ${money(summary.totalSpent)}\nRemaining Budget: ${money(summary.remainingBudget)}\nProjected Savings: ${money(summary.expectedSavings)} (${summary.savingsRatePct}%)`;
  }, [topic, shoppingItems, goals, household, summary, settings.currency, t]);

  if (!open) return null;

  const canShare = !isFinancialTopic || confirmedFinancial;

  const handleCopy = async () => {
    if (!canShare) return;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (!canShare) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'BudgetBloom',
          text: shareText,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopy();
    }
  };

  const handleWhatsApp = () => {
    if (!canShare) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSms = () => {
    if (!canShare) return;
    window.location.href = `sms:?body=${encodeURIComponent(shareText)}`;
  };

  const topics: Array<{ id: ShareTopic; label: string }> = [
    { id: 'app', label: 'App Link' },
    { id: 'shopping', label: 'Shopping List' },
    { id: 'report', label: 'Monthly Report' },
    { id: 'savings', label: 'Savings Progress' },
    { id: 'budget', label: 'Family Budget' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share BudgetBloom"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {t('shareBudgetBloom')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('sharePreviewWarning')}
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

        <div className="flex flex-wrap gap-1.5">
          {topics.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTopic(item.id);
                setConfirmedFinancial(false);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                topic === item.id
                  ? 'bb-btn-primary'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Preview</p>
          <pre className="whitespace-pre-wrap text-xs font-mono leading-relaxed p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 max-h-48 overflow-y-auto">
            {shareText}
          </pre>
        </div>

        {isFinancialTopic && (
          <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedFinancial}
              onChange={(e) => setConfirmedFinancial(e.target.checked)}
              className="mt-0.5 rounded accent-[var(--bb-primary)]"
            />
            <span className="text-xs text-amber-900 dark:text-amber-200 inline-flex items-start gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              {t('shareConfirmCheckbox')}
            </span>
          </label>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            disabled={!canShare}
            onClick={handleNativeShare}
            className="min-h-[44px] px-3 py-2 text-xs font-semibold bb-btn-primary rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <Share2 className="w-4 h-4" />
            {t('share')}
          </button>
          <button
            type="button"
            disabled={!canShare}
            onClick={handleWhatsApp}
            className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </button>
          <button
            type="button"
            disabled={!canShare}
            onClick={handleSms}
            className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <Smartphone className="w-4 h-4" />
            SMS
          </button>
          <button
            type="button"
            disabled={!canShare}
            onClick={handleCopy}
            className="min-h-[44px] px-3 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {topic === 'report' && (
          <button
            type="button"
            onClick={() => {
              onClose();
              window.setTimeout(() => window.print(), 100);
            }}
            className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            {t('printPdf')}
          </button>
        )}
      </div>
    </div>
  );
}
