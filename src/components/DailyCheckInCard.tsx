import React, { useMemo, useState } from 'react';
import { Check, Flame, ShieldCheck, Sparkles, TrendingDown, AlertCircle } from 'lucide-react';
import { CheckInMood, DailyCheckIn } from '../types/features';
import { computeCheckInStreak } from '../utils/featuresEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { VoiceMicButton } from './VoiceMicButton';

interface DailyCheckInCardProps {
  checkIns: DailyCheckIn[];
  todayDate: string;
  todaySpend: number;
  onSaveCheckIn: (input: { date: string; mood: CheckInMood; note: string; dailySpend: number }) => void;
}

const MOODS: Array<{
  id: CheckInMood;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}> = [
  { id: 'no_spend', label: 'No Spend', Icon: ShieldCheck, activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { id: 'on_track', label: 'On Track', Icon: Check, activeClass: 'bb-btn-primary border-[var(--bb-primary)]' },
  { id: 'mindful', label: 'Mindful', Icon: Sparkles, activeClass: 'bg-sky-600 text-white border-sky-600' },
  { id: 'overspent', label: 'Overspent', Icon: AlertCircle, activeClass: 'bg-amber-600 text-white border-amber-600' },
];

export function DailyCheckInCard({
  checkIns,
  todayDate,
  todaySpend,
  onSaveCheckIn,
}: DailyCheckInCardProps) {
  const { formatMoney } = useAppSettings();
  const todayEntry = useMemo(
    () => checkIns.find((c) => c.date === todayDate) || null,
    [checkIns, todayDate],
  );
  const streak = useMemo(
    () => computeCheckInStreak(checkIns, todayDate),
    [checkIns, todayDate],
  );

  const [mood, setMood] = useState<CheckInMood>(todayEntry?.mood || (todaySpend === 0 ? 'no_spend' : 'on_track'));
  const [note, setNote] = useState(todayEntry?.note || '');
  const [editing, setEditing] = useState(!todayEntry);
  const [justSaved, setJustSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCheckIn({ date: todayDate, mood, note, dailySpend: todaySpend });
    setEditing(false);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2200);
  };

  return (
    <section
      aria-label="Daily Money Check-in"
      className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Daily Money Check-in
            </h3>
            {streak.currentStreak > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[11px] font-semibold tabular-nums">
                <Flame className="w-3 h-3" aria-hidden="true" />
                {streak.currentStreak}d streak
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            Today&apos;s recorded spend: <strong className="text-slate-800 dark:text-slate-200">{formatMoney(todaySpend)}</strong>
          </p>
        </div>

        {!editing && todayEntry && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs font-semibold bb-text-primary hover:underline whitespace-nowrap shrink-0"
          >
            Edit
          </button>
        )}
      </div>

      {!editing && todayEntry ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bb-soft-bg px-3.5 py-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 bb-text-primary" aria-hidden="true" />
              <span>
                Checked in: {MOODS.find((m) => m.id === todayEntry.mood)?.label || 'On Track'}
              </span>
            </p>
            {todayEntry.note && (
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{todayEntry.note}</p>
            )}
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
            {justSaved ? 'Saved!' : 'Done today'}
          </span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MOODS.map(({ id, label, Icon, activeClass }) => {
              const selected = mood === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMood(id)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    selected
                      ? activeClass
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[var(--bb-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                aria-label="Daily check-in reflection"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Quick note (e.g., cooked at home, skipped takeout)"
                className="w-full h-10 pl-3 pr-10 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
                <VoiceMicButton
                  size="sm"
                  onTranscript={(text) => setNote((prev) => (prev ? `${prev} ${text}` : text))}
                  label="Speak check-in note"
                />
              </div>
            </div>
            <button
              type="submit"
              className="h-10 px-4 text-xs sm:text-sm font-semibold bb-btn-primary rounded-xl whitespace-nowrap shrink-0"
            >
              Check In
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
