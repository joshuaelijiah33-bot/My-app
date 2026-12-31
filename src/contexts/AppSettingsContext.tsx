import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  IncomeEntry,
} from '../types/settings';
import { TranslationKey, translate } from '../i18n/translations';
import {
  formatCompactMoneyWithSettings,
  formatDateByPreference,
  formatMoneyWithSettings,
} from '../utils/settingsEngine';
import { getCurrentMonthKey, getTodayDateString } from '../data/seedData';

const SETTINGS_STORAGE_KEY = 'budgetbloom_settings_v1';
const INCOME_STORAGE_KEY = 'budgetbloom_incomes_v1';

function readStoredSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        ...DEFAULT_APP_SETTINGS,
        ...parsed,
        dashboardCards: {
          ...DEFAULT_APP_SETTINGS.dashboardCards,
          ...(parsed.dashboardCards || {}),
        },
        notifications: {
          ...DEFAULT_APP_SETTINGS.notifications,
          ...(parsed.notifications || {}),
        },
      };
    }
  } catch {
    // Ignore malformed storage
  }
  return DEFAULT_APP_SETTINGS;
}

function buildSeedIncomes(): IncomeEntry[] {
  const monthKey = getCurrentMonthKey();
  const today = getTodayDateString();
  return [
    {
      id: 'inc-seed-salary',
      title: 'Monthly Household Salary',
      amount: 105000,
      category: 'Salary',
      memberName: 'Maya',
      date: `${monthKey}-01`,
      monthKey,
      notes: 'Primary family salary deposit',
    },
    {
      id: 'inc-seed-freelance',
      title: 'Consulting & Weekend Project',
      amount: 15000,
      category: 'Freelance',
      memberName: 'Alex',
      date: today.slice(0, 7) === monthKey ? `${monthKey}-05` : `${monthKey}-05`,
      monthKey,
      notes: 'Additional side income',
    },
  ];
}

function readStoredIncomes(): IncomeEntry[] {
  try {
    const raw = window.localStorage.getItem(INCOME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as IncomeEntry[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage issues
  }
  return buildSeedIncomes();
}

interface AppSettingsContextValue {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  updateDashboardCard: (key: keyof AppSettings['dashboardCards'], value: boolean) => void;
  updateNotificationPref: (key: keyof AppSettings['notifications'], value: boolean) => void;
  resetSettings: () => void;
  t: (key: TranslationKey) => string;
  formatMoney: (amount: number) => string;
  formatCompactMoney: (amount: number) => string;
  formatDisplayDate: (isoDate: string) => string;
  isLocked: boolean;
  unlockApp: (pin: string) => boolean;
  lockApp: () => void;
  incomes: IncomeEntry[];
  addIncome: (input: Omit<IncomeEntry, 'id' | 'monthKey'>) => void;
  updateIncome: (id: string, input: Omit<IncomeEntry, 'id' | 'monthKey'>) => void;
  deleteIncome: (id: string) => void;
  replaceIncomes: (items: IncomeEntry[]) => void;
  resetIncomes: () => void;
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => readStoredSettings());
  const [incomes, setIncomes] = useState<IncomeEntry[]>(() => readStoredIncomes());
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const initial = readStoredSettings();
    return Boolean(initial.pinEnabled && initial.pinCode.length === 4);
  });

  // Persist settings
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Persist income entries
  useEffect(() => {
    try {
      window.localStorage.setItem(INCOME_STORAGE_KEY, JSON.stringify(incomes));
    } catch {
      // Ignore storage quota errors
    }
  }, [incomes]);

  // Apply theme mode, color theme, and font size onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.colorTheme);
    root.setAttribute('data-font-size', settings.fontSize);

    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const applyDark = () => {
      const useDark =
        settings.themeMode === 'dark' ||
        (settings.themeMode === 'system' && Boolean(media?.matches));
      root.classList.toggle('dark', useDark);
    };

    applyDark();
    if (settings.themeMode === 'system' && media) {
      media.addEventListener('change', applyDark);
      return () => media.removeEventListener('change', applyDark);
    }
    return undefined;
  }, [settings.themeMode, settings.colorTheme, settings.fontSize]);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const updateDashboardCard = useCallback(
    (key: keyof AppSettings['dashboardCards'], value: boolean) => {
      setSettings((prev) => ({
        ...prev,
        dashboardCards: { ...prev.dashboardCards, [key]: value },
      }));
    },
    [],
  );

  const updateNotificationPref = useCallback(
    (key: keyof AppSettings['notifications'], value: boolean) => {
      setSettings((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, [key]: value },
      }));
    },
    [],
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_APP_SETTINGS);
    setIsLocked(false);
  }, []);

  const unlockApp = useCallback(
    (pin: string) => {
      if (!settings.pinEnabled || !settings.pinCode || pin === settings.pinCode) {
        setIsLocked(false);
        return true;
      }
      return false;
    },
    [settings.pinEnabled, settings.pinCode],
  );

  const lockApp = useCallback(() => {
    if (settings.pinEnabled && settings.pinCode.length === 4) {
      setIsLocked(true);
    }
  }, [settings.pinEnabled, settings.pinCode]);

  const addIncome = useCallback((input: Omit<IncomeEntry, 'id' | 'monthKey'>) => {
    const id = `inc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: IncomeEntry = {
      ...input,
      id,
      title: input.title.trim(),
      notes: input.notes.trim(),
      monthKey: input.date.slice(0, 7),
    };
    setIncomes((prev) => [entry, ...prev]);
  }, []);

  const updateIncome = useCallback((id: string, input: Omit<IncomeEntry, 'id' | 'monthKey'>) => {
    setIncomes((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...input,
              title: input.title.trim(),
              notes: input.notes.trim(),
              monthKey: input.date.slice(0, 7),
            }
          : item,
      ),
    );
  }, []);

  const deleteIncome = useCallback((id: string) => {
    setIncomes((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const replaceIncomes = useCallback((items: IncomeEntry[]) => {
    setIncomes(items);
  }, []);

  const resetIncomes = useCallback(() => {
    setIncomes(buildSeedIncomes());
  }, []);

  const t = useCallback((key: TranslationKey) => translate(settings.language, key), [settings.language]);

  const formatMoney = useCallback(
    (amount: number) => formatMoneyWithSettings(amount, settings.currency, settings.hideAmounts),
    [settings.currency, settings.hideAmounts],
  );

  const formatCompactMoney = useCallback(
    (amount: number) =>
      formatCompactMoneyWithSettings(amount, settings.currency, settings.hideAmounts),
    [settings.currency, settings.hideAmounts],
  );

  const formatDisplayDate = useCallback(
    (isoDate: string) => formatDateByPreference(isoDate, settings.dateFormat),
    [settings.dateFormat],
  );

  const value = useMemo<AppSettingsContextValue>(
    () => ({
      settings,
      updateSettings,
      updateDashboardCard,
      updateNotificationPref,
      resetSettings,
      t,
      formatMoney,
      formatCompactMoney,
      formatDisplayDate,
      isLocked,
      unlockApp,
      lockApp,
      incomes,
      addIncome,
      updateIncome,
      deleteIncome,
      replaceIncomes,
      resetIncomes,
    }),
    [
      settings,
      updateSettings,
      updateDashboardCard,
      updateNotificationPref,
      resetSettings,
      t,
      formatMoney,
      formatCompactMoney,
      formatDisplayDate,
      isLocked,
      unlockApp,
      lockApp,
      incomes,
      addIncome,
      updateIncome,
      deleteIncome,
      replaceIncomes,
      resetIncomes,
    ],
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings() {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error('useAppSettings must be used inside AppSettingsProvider');
  }
  return ctx;
}
