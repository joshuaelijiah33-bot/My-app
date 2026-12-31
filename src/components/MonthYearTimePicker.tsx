import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import {
  MONTH_OPTIONS,
  buildTimeOptions,
  buildYearOptions,
  composeMonthKey,
  parseMonthKey,
  parseTimeInput,
  shiftMonthKey,
} from '../utils/budgetEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { useLiveClock } from '../hooks/useLiveClock';
import { formatLiveClockTime, formatLiveDateLabel, formatTime24WithSettings } from '../utils/settingsEngine';

interface MonthYearTimePickerProps {
  monthKey: string;
  onChangeMonthKey: (nextMonthKey: string) => void;
  time: string;
  onChangeTime: (nextTime24: string) => void;
  compact?: boolean;
}

function getCurrentMonthKeyLocal(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getCurrentTime24Local(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function MonthYearTimePicker({
  monthKey,
  onChangeMonthKey,
  time,
  onChangeTime,
  compact = false,
}: MonthYearTimePickerProps) {
  const { settings, updateSettings } = useAppSettings();
  const { now: liveNow, monthKey: liveMonthKey, time24: liveTime24 } = useLiveClock(true, 1000);
  const { year: activeYear, month: activeMonth } = useMemo(() => parseMonthKey(monthKey), [monthKey]);
  const currentYear = liveNow.getFullYear();
  const isCurrentMonth = monthKey === liveMonthKey;
  const isLive = settings.useRealTime;

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [yearDraft, setYearDraft] = useState(String(activeYear));
  const [yearError, setYearError] = useState<string | null>(null);
  const [yearOpen, setYearOpen] = useState(false);

  const [timeDraft, setTimeDraft] = useState(() =>
    formatTime24WithSettings(settings.useRealTime ? liveTime24 : time, settings.timeFormat),
  );
  const [timeFocused, setTimeFocused] = useState(false);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [timeOpen, setTimeOpen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const yearContainerRef = useRef<HTMLDivElement>(null);
  const yearListRef = useRef<HTMLDivElement>(null);
  const activeYearBtnRef = useRef<HTMLButtonElement>(null);

  const timeContainerRef = useRef<HTMLDivElement>(null);
  const timeListRef = useRef<HTMLDivElement>(null);
  const activeTimeBtnRef = useRef<HTMLButtonElement>(null);

  const yearOptions = useMemo(
    () => buildYearOptions(currentYear, 40, 40),
    [currentYear],
  );
  const timeOptions = useMemo(() => buildTimeOptions(30), []);

  // Keep year input synced when month/year changes externally (e.g., prev/next or Today)
  useEffect(() => {
    setYearDraft(String(activeYear));
    setYearError(null);
  }, [activeYear]);

  // Keep time input synced when not actively typing
  useEffect(() => {
    if (!timeFocused) {
      setTimeDraft(formatTime24WithSettings(isLive ? liveTime24 : time, settings.timeFormat));
      setTimeError(null);
    }
  }, [time, liveTime24, isLive, settings.timeFormat, timeFocused]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!yearOpen && !timeOpen && !popoverOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (yearOpen && yearContainerRef.current && !yearContainerRef.current.contains(target)) {
        setYearOpen(false);
      }
      if (timeOpen && timeContainerRef.current && !timeContainerRef.current.contains(target)) {
        setTimeOpen(false);
      }
      if (popoverOpen && rootRef.current && !rootRef.current.contains(target)) {
        setPopoverOpen(false);
        setYearOpen(false);
        setTimeOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (yearOpen || timeOpen) {
          setYearOpen(false);
          setTimeOpen(false);
        } else {
          setPopoverOpen(false);
        }
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [yearOpen, timeOpen, popoverOpen]);

  // Auto-scroll active year into view when dropdown opens
  useEffect(() => {
    if (!yearOpen || !activeYearBtnRef.current) return;
    activeYearBtnRef.current.scrollIntoView({ block: 'center' });
  }, [yearOpen, activeYear]);

  // Auto-scroll nearest time slot into view when dropdown opens
  useEffect(() => {
    if (!timeOpen || !activeTimeBtnRef.current) return;
    activeTimeBtnRef.current.scrollIntoView({ block: 'center' });
  }, [timeOpen, time]);

  // Find closest 30-min option for highlighting/scrolling
  const nearestTimeOptionValue = useMemo(() => {
    const match = /^(\d{2}):(\d{2})$/.exec(time);
    if (!match) return timeOptions[0]?.value ?? '09:00';
    const total = Number(match[1]) * 60 + Number(match[2]);
    const rounded = Math.round(total / 30) * 30;
    const clamped = Math.min(23 * 60 + 30, Math.max(0, rounded));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }, [time, timeOptions]);

  const commitYear = (raw: string, revertIfInvalid: boolean) => {
    const trimmed = raw.trim();
    if (!/^\d{4}$/.test(trimmed)) {
      if (revertIfInvalid) {
        setYearDraft(String(activeYear));
        setYearError(null);
      } else {
        setYearError('Enter year 1900–2100');
      }
      return;
    }
    const parsed = Number(trimmed);
    const nextKey = composeMonthKey(parsed, activeMonth);
    if (!nextKey) {
      if (revertIfInvalid) {
        setYearDraft(String(activeYear));
        setYearError(null);
      } else {
        setYearError('Year must be 1900–2100');
      }
      return;
    }
    setYearError(null);
    onChangeMonthKey(nextKey);
  };

  const handleYearInputChange = (val: string) => {
    const digitsOnly = val.replace(/\D/g, '').slice(0, 4);
    setYearDraft(digitsOnly);
    setYearError(null);
    if (digitsOnly.length === 4) {
      const nextKey = composeMonthKey(Number(digitsOnly), activeMonth);
      if (nextKey) {
        onChangeMonthKey(nextKey);
      } else {
        setYearError('Year must be 1900–2100');
      }
    }
  };

  const handleSelectYear = (year: number) => {
    const nextKey = composeMonthKey(year, activeMonth);
    if (nextKey) {
      onChangeMonthKey(nextKey);
      setYearDraft(String(year));
      setYearError(null);
    }
    setYearOpen(false);
  };

  const commitTime = (raw: string, revertIfInvalid: boolean) => {
    const parsed = parseTimeInput(raw);
    if (!parsed) {
      if (revertIfInvalid) {
        setTimeDraft(formatTime24WithSettings(isLive ? liveTime24 : time, settings.timeFormat));
        setTimeError(null);
      } else {
        setTimeError('Try 9:30 AM or 14:30');
      }
      return false;
    }
    setTimeError(null);
    updateSettings({ useRealTime: false });
    onChangeTime(parsed);
    setTimeDraft(formatTime24WithSettings(parsed, settings.timeFormat));
    return true;
  };

  const handleSelectTime = (value24: string) => {
    updateSettings({ useRealTime: false });
    onChangeTime(value24);
    setTimeDraft(formatTime24WithSettings(value24, settings.timeFormat));
    setTimeError(null);
    setTimeOpen(false);
  };

  const handleUseLiveNow = () => {
    updateSettings({ useRealTime: true });
    onChangeMonthKey(getCurrentMonthKeyLocal());
    const nowTime = getCurrentTime24Local();
    onChangeTime(nowTime);
    setTimeDraft(formatTime24WithSettings(nowTime, settings.timeFormat));
    setYearError(null);
    setTimeError(null);
    setYearOpen(false);
    setTimeOpen(false);
  };

  const handleJumpToday = () => {
    handleUseLiveNow();
  };

  const handleStepMonth = (delta: number) => {
    onChangeMonthKey(shiftMonthKey(monthKey, delta));
  };

  const handleSelectMonth = (nextMonth: string) => {
    const nextKey = composeMonthKey(activeYear, nextMonth);
    if (nextKey) {
      onChangeMonthKey(nextKey);
    }
  };

  const displayError = yearError || timeError;
  const shortMonthLabel =
    MONTH_OPTIONS.find((opt) => opt.value === activeMonth)?.label.slice(0, 3) || activeMonth;
  const shortTimeLabel = isLive
    ? formatLiveClockTime(liveNow, settings.timeFormat, settings.showSeconds)
    : formatTime24WithSettings(time, settings.timeFormat);

  const controlsContent = (
    <div className="flex flex-col items-start gap-1 max-w-full">
      <div className="flex flex-wrap items-center gap-1.5 max-w-full">
        {/* Month + Year Grouped Control */}
        <div
          className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg divide-x divide-slate-200 dark:divide-slate-700 max-w-full"
          role="group"
          aria-label="Month and year selector"
        >
          <button
            type="button"
            onClick={() => handleStepMonth(-1)}
            aria-label="Previous month"
            className="h-9 w-8 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-l-lg transition-colors shrink-0"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <label htmlFor="month-selector" className="sr-only">
            Month
          </label>
          <select
            id="month-selector"
            aria-label="Month"
            value={activeMonth}
            onChange={(e) => handleSelectMonth(e.target.value)}
            className="h-9 pl-2.5 pr-1.5 text-xs font-medium bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-slate-50 dark:focus:bg-slate-800 cursor-pointer"
          >
            {MONTH_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900">
                {opt.label}
              </option>
            ))}
          </select>

          {/* Writable + Selectable Year */}
          <div ref={yearContainerRef} className="relative flex items-center">
            <label htmlFor="year-input" className="sr-only">
              Year
            </label>
            <input
              id="year-input"
              aria-label="Year"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={yearDraft}
              onChange={(e) => handleYearInputChange(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={() => commitYear(yearDraft, true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitYear(yearDraft, false);
                  e.currentTarget.blur();
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setTimeOpen(false);
                  setYearOpen(true);
                }
              }}
              placeholder="YYYY"
              className={`h-9 w-14 pl-2 pr-0.5 text-xs font-medium tabular-nums bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-slate-50 dark:focus:bg-slate-800 ${
                yearError ? 'text-rose-700 dark:text-rose-400' : ''
              }`}
            />
            <button
              type="button"
              aria-label="Select year"
              aria-expanded={yearOpen}
              aria-haspopup="listbox"
              onClick={() => {
                setTimeOpen(false);
                setYearOpen((prev) => !prev);
              }}
              className="h-9 w-6 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${yearOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {yearOpen && (
              <div
                ref={yearListRef}
                role="listbox"
                aria-label="Years"
                className="absolute right-0 sm:left-0 top-full mt-1.5 z-40 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-2"
              >
                <div className="flex items-center justify-between px-1.5 pb-1.5 mb-1.5 border-b border-slate-100">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Years ({yearOptions[0]}–{yearOptions[yearOptions.length - 1]})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectYear(currentYear)}
                    className="text-[11px] font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
                  >
                    This Year
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto grid grid-cols-3 gap-1 pr-0.5">
                  {yearOptions.map((y) => {
                    const isSelected = y === activeYear;
                    return (
                      <button
                        key={y}
                        ref={isSelected ? activeYearBtnRef : undefined}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectYear(y)}
                        className={`py-1.5 px-1 text-xs font-medium tabular-nums rounded-md transition-colors ${
                          isSelected
                            ? 'bg-teal-700 text-white'
                            : y === currentYear
                              ? 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                              : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {y}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleStepMonth(1)}
            aria-label="Next month"
            className="h-9 w-8 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-r-lg transition-colors shrink-0"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Writable + Selectable Time Control */}
        <div
          ref={timeContainerRef}
          className={`relative inline-flex items-center bg-white dark:bg-slate-900 border rounded-lg ${
            timeError ? 'border-rose-400' : 'border-slate-300 dark:border-slate-700'
          }`}
        >
          <label htmlFor="time-input" className="sr-only">
            Time
          </label>
          <input
            id="time-input"
            aria-label="Time"
            type="text"
            value={timeDraft}
            onChange={(e) => {
              setTimeDraft(e.target.value);
              setTimeError(null);
            }}
            onFocus={(e) => {
              setTimeFocused(true);
              e.currentTarget.select();
            }}
            onBlur={() => {
              setTimeFocused(false);
              commitTime(timeDraft, true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const ok = commitTime(timeDraft, false);
                if (ok) {
                  setTimeFocused(false);
                  e.currentTarget.blur();
                }
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setYearOpen(false);
                setTimeOpen(true);
              }
            }}
            placeholder="9:30 AM"
            className="h-9 w-[5.5rem] pl-2.5 pr-1 text-xs font-medium tabular-nums bg-transparent text-slate-800 dark:text-slate-100 rounded-l-lg focus:outline-none focus:bg-slate-50 dark:focus:bg-slate-800"
          />
          <button
            type="button"
            aria-label="Select time"
            aria-expanded={timeOpen}
            aria-haspopup="listbox"
            onClick={() => {
              setYearOpen(false);
              setTimeOpen((prev) => !prev);
            }}
            className="h-9 w-8 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 border-l border-slate-200 dark:border-slate-700 rounded-r-lg transition-colors shrink-0"
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {timeOpen && (
            <div
              ref={timeListRef}
              role="listbox"
              aria-label="Time options"
              className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 z-40 w-44 bg-white border border-slate-200 rounded-xl shadow-lg p-2"
            >
              <div className="flex items-center justify-between px-1.5 pb-1.5 mb-1 border-b border-slate-100">
                <span className="text-[11px] font-semibold text-slate-500">🕒 Pick Time</span>
                <button
                  type="button"
                  onClick={handleUseLiveNow}
                  className="text-[11px] font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
                >
                  🟢 Live Now
                </button>
              </div>
              <div className="max-h-56 overflow-y-auto flex flex-col gap-0.5 pr-0.5">
                {timeOptions.map((opt) => {
                  const isExact = opt.value === time;
                  const isNearest = !timeOptions.some((t) => t.value === time) && opt.value === nearestTimeOptionValue;
                  return (
                    <button
                      key={opt.value}
                      ref={isExact || isNearest ? activeTimeBtnRef : undefined}
                      type="button"
                      role="option"
                      aria-selected={isExact}
                      onClick={() => handleSelectTime(opt.value)}
                      className={`w-full text-left py-1.5 px-2.5 text-xs font-medium tabular-nums rounded-md transition-colors ${
                        isExact
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Live clock sync / Today jump */}
        {(!isCurrentMonth || !isLive) && (
          <button
            type="button"
            onClick={handleJumpToday}
            className="h-9 px-2.5 text-xs font-medium text-teal-700 dark:text-teal-300 hover:text-teal-900 hover:bg-teal-50 dark:hover:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            🔄 Live Now
          </button>
        )}
      </div>

      {displayError && (
        <p role="alert" className="text-[11px] font-medium text-rose-700">
          {displayError}
        </p>
      )}
    </div>
  );

  if (!compact) {
    return controlsContent;
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          setPopoverOpen((prev) => !prev);
          setYearOpen(false);
          setTimeOpen(false);
        }}
        aria-expanded={popoverOpen}
        aria-label="Change month, year, and time"
        className="h-9 px-2.5 sm:px-3 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[var(--bb-primary)] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs transition-colors tabular-nums"
      >
        <Calendar className="w-3.5 h-3.5 bb-text-primary shrink-0" aria-hidden="true" />
        <span>
          {shortMonthLabel} {activeYear}
        </span>
        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
        <span className="text-slate-500 dark:text-slate-400 font-medium">{shortTimeLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform ${popoverOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Select month, year, and time"
          className="absolute right-0 top-full mt-2 z-40 w-[min(320px,calc(100vw-2rem))] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                <span>📅 Date & Time</span>
                {isLive && (
                  <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-full">
                    ● Live
                  </span>
                )}
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {formatLiveDateLabel(liveNow, settings.dateFormat)} · {formatLiveClockTime(liveNow, settings.timeFormat, true)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPopoverOpen(false);
                setYearOpen(false);
                setTimeOpen(false);
              }}
              aria-label="Close date and time picker"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {controlsContent}
        </div>
      )}
    </div>
  );
}
