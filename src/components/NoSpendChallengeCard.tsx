import React, { useMemo, useState } from 'react';
import { Check, Flame, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { NoSpendChallenge } from '../types/features';
import { computeNoSpendStats } from '../utils/featuresEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';

interface NoSpendChallengeCardProps {
  challenge: NoSpendChallenge;
  todayDate: string;
  onLogDay: (date: string, status: 'no_spend' | 'spent') => void;
  onStartNew: (input: { title: string; targetDays: number; dailySavingsEstimate: number }) => void;
}

export function NoSpendChallengeCard({
  challenge,
  todayDate,
  onLogDay,
  onStartNew,
}: NoSpendChallengeCardProps) {
  const { formatMoney } = useAppSettings();
  const [configuring, setConfiguring] = useState(false);
  const [titleDraft, setTitleDraft] = useState(challenge.title);
  const [daysDraft, setDaysDraft] = useState(String(challenge.targetDays));
  const [estDraft, setEstDraft] = useState(String(challenge.dailySavingsEstimate));

  const stats = useMemo(
    () => computeNoSpendStats(challenge, todayDate),
    [challenge, todayDate],
  );

  const todayStatus = challenge.loggedDays[todayDate];

  const handleRestart = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNew({
      title: titleDraft.trim() || `${daysDraft}-Day No-Spend Challenge`,
      targetDays: Number(daysDraft) || 7,
      dailySavingsEstimate: Number(estDraft) || 250,
    });
    setConfiguring(false);
  };

  return (
    <section
      aria-label="No-Spend Challenge"
      className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold bb-text-primary">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>No-Spend Challenge</span>
            </span>
            {stats.streak > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[11px] font-semibold tabular-nums">
                <Flame className="w-3 h-3" aria-hidden="true" />
                {stats.streak}d streak
              </span>
            )}
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{challenge.title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.noSpendCount}/{challenge.targetDays} clean days · Est. saved{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {formatMoney(stats.estimatedSaved)}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfiguring((prev) => !prev)}
          className="self-start sm:self-auto px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[var(--bb-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New Challenge
        </button>
      </div>

      {/* Progress Bar */}
      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all"
          style={{ width: `${stats.progressPct}%` }}
        />
      </div>

      {configuring ? (
        <form onSubmit={handleRestart} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <input
            type="text"
            aria-label="Challenge name"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="Challenge name"
            className="sm:col-span-2 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
          />
          <select
            aria-label="Challenge length"
            value={daysDraft}
            onChange={(e) => setDaysDraft(e.target.value)}
            className="px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
          >
            <option value="3">3 days</option>
            <option value="7">7 days</option>
            <option value="14">14 days</option>
            <option value="30">30 days</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min="10"
              aria-label="Estimated daily savings"
              value={estDraft}
              onChange={(e) => setEstDraft(e.target.value)}
              placeholder="₹/day"
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
            <button
              type="submit"
              className="px-3 py-2 text-xs font-semibold bb-btn-primary rounded-xl whitespace-nowrap"
            >
              Start
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {stats.days.slice(0, 14).map((d) => {
              const isToday = d.date === todayDate;
              const style =
                d.status === 'no_spend'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : d.status === 'spent'
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                    : isToday
                      ? 'bg-white dark:bg-slate-900 border-[var(--bb-primary)] ring-1 ring-[var(--bb-primary)]/40 text-slate-900 dark:text-slate-100'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500';
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => onLogDay(d.date, d.status === 'no_spend' ? 'spent' : 'no_spend')}
                  title={`${d.date}: tap to mark No-Spend or Spent`}
                  className={`rounded-xl border py-2.5 px-1.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${style}`}
                >
                  <span className="text-[10px] opacity-80">D{d.dayNumber}</span>
                  {d.status === 'no_spend' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : d.status === 'spent' ? (
                    <X className="w-3.5 h-3.5" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-current opacity-40" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {stats.completed
                ? 'Challenge completed! Start a fresh round anytime.'
                : 'Skip non-essential buys today (groceries & bills don’t count).'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onLogDay(todayDate, 'no_spend')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full inline-flex items-center gap-1 ${
                  todayStatus === 'no_spend'
                    ? 'bg-emerald-600 text-white'
                    : 'bb-btn-primary'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {todayStatus === 'no_spend' ? 'Today Logged' : 'Mark No-Spend Today'}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
