import React, { useMemo, useState } from 'react';
import { Check, ClipboardCheck, ShieldAlert, PauseCircle, CheckCircle2 } from 'lucide-react';
import { PurchaseChecklistChecks } from '../types/features';
import { evaluatePurchaseChecklist } from '../utils/featuresEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { VoiceMicButton } from './VoiceMicButton';

interface SmartPurchaseChecklistCardProps {
  remainingBudget: number;
  onQueuePlanned?: (title: string, estimatedCost: number) => void;
}

const CHECK_ITEMS: Array<{ key: keyof PurchaseChecklistChecks; label: string; hint: string }> = [
  { key: 'needWithinWeek', label: 'Will I genuinely use this within 7 days?', hint: 'Avoid buying for hypothetical future moments.' },
  { key: 'fitsMonthlyBudget', label: 'Does it fit comfortably in this month’s budget?', hint: 'Leave room for bills and essentials.' },
  { key: 'comparedCheaperOption', label: 'Did I check a cheaper or reused option?', hint: 'Compare local stores, bundles, or alternatives.' },
  { key: 'waited24Hours', label: 'Have I waited at least 24 hours to decide?', hint: 'Cooling off removes impulse urge.' },
  { key: 'checkedPriceHistory', label: 'Did I check Price History before buying?', hint: 'Make sure the price isn’t temporarily spiked.' },
];

export function SmartPurchaseChecklistCard({
  remainingBudget,
  onQueuePlanned,
}: SmartPurchaseChecklistCardProps) {
  const { formatMoney } = useAppSettings();
  const [itemName, setItemName] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [checks, setChecks] = useState<PurchaseChecklistChecks>({
    needWithinWeek: false,
    fitsMonthlyBudget: true,
    comparedCheaperOption: false,
    waited24Hours: false,
    checkedPriceHistory: false,
  });
  const [queuedNotice, setQueuedNotice] = useState(false);

  const costNum = Number(estimatedCost) || 0;
  const result = useMemo(
    () => evaluatePurchaseChecklist(checks, costNum, remainingBudget),
    [checks, costNum, remainingBudget],
  );

  const toggle = (key: keyof PurchaseChecklistChecks) => {
    setChecks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const reset = () => {
    setItemName('');
    setEstimatedCost('');
    setChecks({
      needWithinWeek: false,
      fitsMonthlyBudget: costNum <= remainingBudget,
      comparedCheaperOption: false,
      waited24Hours: false,
      checkedPriceHistory: false,
    });
  };

  const verdictStyle =
    result.verdict === 'buy'
      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
      : result.verdict === 'wait'
        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200';

  const VerdictIcon =
    result.verdict === 'buy' ? CheckCircle2 : result.verdict === 'wait' ? PauseCircle : ShieldAlert;

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold bb-text-primary">
            <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Smart Purchase Checklist</span>
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            Run a 30-second check before you spend
          </h3>
        </div>
        <span className="text-sm font-mono font-bold tabular-nums bb-text-primary shrink-0">
          {result.score}/100
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 relative">
          <input
            type="text"
            aria-label="Item you plan to buy"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="What are you thinking of buying?"
            className="w-full h-10 pl-3 pr-10 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
            <VoiceMicButton
              size="sm"
              onTranscript={(text) => setItemName(text)}
              label="Speak item name"
            />
          </div>
        </div>
        <input
          type="number"
          min="0"
          aria-label="Estimated price"
          value={estimatedCost}
          onChange={(e) => setEstimatedCost(e.target.value)}
          placeholder="Price (₹)"
          className="h-10 px-3 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
        />
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
        {CHECK_ITEMS.map(({ key, label, hint }) => {
          const checked = checks[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className="w-full py-3 flex items-start gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg transition-colors"
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                  checked
                    ? 'bb-btn-primary border-[var(--bb-primary)]'
                    : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600'
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${verdictStyle}`}>
        <div className="flex items-start gap-2.5 min-w-0">
          <VerdictIcon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-bold">{result.title}</p>
            <p className="text-xs opacity-90">{result.advice}</p>
            <p className="text-[11px] opacity-80 mt-0.5 tabular-nums">
              Remaining monthly budget: {formatMoney(remainingBudget)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={reset}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
          >
            Reset
          </button>
          {onQueuePlanned && itemName.trim() && costNum > 0 && (
            <button
              type="button"
              onClick={() => {
                onQueuePlanned(itemName.trim(), costNum);
                setQueuedNotice(true);
                window.setTimeout(() => setQueuedNotice(false), 2000);
                reset();
              }}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bb-btn-primary whitespace-nowrap"
            >
              {queuedNotice ? 'Added!' : 'Save to Queue'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
