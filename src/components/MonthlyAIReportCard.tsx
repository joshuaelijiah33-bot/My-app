import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Lightbulb, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { MonthlyAIReport } from '../types/features';

interface MonthlyAIReportCardProps {
  monthLabel: string;
  snapshot: Record<string, unknown>;
  onOpenAskAI?: () => void;
}

export function MonthlyAIReportCard({
  monthLabel,
  snapshot,
  onOpenAskAI,
}: MonthlyAIReportCardProps) {
  const [report, setReport] = useState<MonthlyAIReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/monthly-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot }),
      });
      const data = (await res.json().catch(() => ({}))) as { report?: MonthlyAIReport; error?: string };
      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Could not generate AI report right now.');
      }
      setReport(data.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate report right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Monthly AI Money Report"
      className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold bb-text-primary">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Monthly AI Money Report · {monthLabel}</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {report ? report.headline : 'Get a personalized summary of this month'}
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onOpenAskAI && (
            <button
              type="button"
              onClick={onOpenAskAI}
              className="px-3.5 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[var(--bb-primary)]"
            >
              Ask AI
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateReport()}
            className="px-4 py-2 text-xs font-semibold rounded-full bb-btn-primary disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : report ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{loading ? 'Analyzing…' : report ? 'Refresh Report' : 'Generate AI Report'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-200">
          {error}
        </div>
      )}

      {!report && !loading && !error && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tap <strong>Generate AI Report</strong> to review your real spending, savings rate, subscriptions, emergency fund, and debt balance with clear next steps.
        </p>
      )}

      {report && (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4 rounded-2xl bb-soft-bg p-4">
            <div className="w-16 h-16 rounded-2xl bb-hero-card text-white flex flex-col items-center justify-center shrink-0">
              <span className="text-2xl font-display font-bold tabular-nums leading-none">
                {report.healthScore}
              </span>
              <span className="text-[10px] text-white/80 font-medium mt-0.5">/100</span>
            </div>
            <div className="min-w-0 space-y-1">
              <span className="text-xs font-semibold bb-text-primary">{report.healthLabel}</span>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{report.summary}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2 p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60">
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Highlights
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                {report.highlights.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>

            <div className="space-y-2 p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Watchlist
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                {report.warnings.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>

            <div className="space-y-2 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <p className="text-xs font-semibold bb-text-primary inline-flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                Next Savings Moves
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                {report.savingsMoves.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>

          {(report.subscriptionNote || report.debtNote) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {report.subscriptionNote && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-slate-100">Subscriptions: </strong>
                  {report.subscriptionNote}
                </div>
              )}
              {report.debtNote && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-slate-100">Emergency &amp; Debt: </strong>
                  {report.debtNote}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
