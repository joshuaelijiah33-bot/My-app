import { useCallback, useEffect, useState } from 'react';
import {
  CheckInMood,
  DebtItem,
  EmergencyFundState,
  FeaturesStateSnapshot,
  SubscriptionItem,
} from '../types/features';
import { getTodayDateString } from '../data/seedData';
import { addDaysToDate } from '../utils/assistantEngine';

const FEATURES_STORAGE_KEY = 'budgetbloom_features_v1';

function buildSeedFeaturesState(): FeaturesStateSnapshot {
  const today = getTodayDateString();
  return {
    subscriptions: [
      {
        id: 'sub-ott',
        name: 'Family Streaming Plan',
        amount: 649,
        billingCycle: 'monthly',
        category: 'Entertainment',
        nextBillingDate: addDaysToDate(today, 3),
        active: true,
        notes: '4 screens UHD',
      },
      {
        id: 'sub-cloud',
        name: 'Cloud Photo Backup',
        amount: 130,
        billingCycle: 'monthly',
        category: 'Cloud & Apps',
        nextBillingDate: addDaysToDate(today, 11),
        active: true,
        notes: 'Shared family albums',
      },
      {
        id: 'sub-music',
        name: 'Music Streaming',
        amount: 1428,
        billingCycle: 'yearly',
        category: 'Music & Media',
        nextBillingDate: addDaysToDate(today, 55),
        active: true,
        notes: 'Annual plan saves ~20%',
      },
      {
        id: 'sub-gym',
        name: 'Fitness App Trial',
        amount: 399,
        billingCycle: 'monthly',
        category: 'Fitness & Health',
        nextBillingDate: addDaysToDate(today, 5),
        active: false,
        notes: 'Paused until next month',
      },
    ],
    dailyCheckIns: [
      {
        id: 'ci-prev-2',
        date: addDaysToDate(today, -2),
        mood: 'mindful',
        note: 'Cooked dinner at home instead of ordering in.',
        dailySpend: 380,
      },
      {
        id: 'ci-prev-1',
        date: addDaysToDate(today, -1),
        mood: 'no_spend',
        note: 'Stuck to groceries already in the pantry.',
        dailySpend: 0,
      },
    ],
    noSpendChallenge: {
      id: 'nsc-default',
      title: '7-Day No-Spend Reset',
      startDate: addDaysToDate(today, -2),
      targetDays: 7,
      dailySavingsEstimate: 250,
      loggedDays: {
        [addDaysToDate(today, -2)]: 'spent',
        [addDaysToDate(today, -1)]: 'no_spend',
      },
      active: true,
    },
    emergencyFund: {
      monthlyEssentials: 42000,
      targetMonths: 6,
      currentBalance: 110000,
      monthlyContribution: 12000,
      lastUpdated: today,
    },
    debts: [
      {
        id: 'debt-cc',
        name: 'Family Credit Card',
        debtType: 'Credit Card',
        balance: 18500,
        originalBalance: 35000,
        apr: 34,
        minPayment: 2500,
        dueDay: 12,
        notes: 'Clear before interest compounds',
      },
      {
        id: 'debt-bike',
        name: 'Two-Wheeler Loan',
        debtType: 'Auto Loan',
        balance: 44000,
        originalBalance: 72000,
        apr: 10.5,
        minPayment: 3200,
        dueDay: 5,
        notes: 'Auto-debit from main bank account',
      },
    ],
  };
}

function readFeaturesState(): FeaturesStateSnapshot {
  try {
    const raw = window.localStorage.getItem(FEATURES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FeaturesStateSnapshot;
      if (parsed && Array.isArray(parsed.subscriptions) && Array.isArray(parsed.debts)) {
        return parsed;
      }
    }
  } catch {
    // Fallback cleanly to initial seed
  }
  return buildSeedFeaturesState();
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useFeaturesStore(options?: {
  onAwardPoints?: (delta: number, message: string) => void;
}) {
  const [features, setFeatures] = useState<FeaturesStateSnapshot>(() => readFeaturesState());
  const onAwardPoints = options?.onAwardPoints;

  useEffect(() => {
    try {
      window.localStorage.setItem(FEATURES_STORAGE_KEY, JSON.stringify(features));
    } catch {
      // Ignore quota errors
    }
  }, [features]);

  // --- Subscriptions ---
  const addSubscription = useCallback(
    (input: Omit<SubscriptionItem, 'id'>) => {
      const item: SubscriptionItem = { ...input, id: makeId('sub') };
      setFeatures((prev) => ({ ...prev, subscriptions: [item, ...prev.subscriptions] }));
      onAwardPoints?.(5, `Added subscription "${item.name}" (+5 pts).`);
    },
    [onAwardPoints],
  );

  const toggleSubscriptionActive = useCallback((id: string) => {
    setFeatures((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) =>
        s.id === id ? { ...s, active: !s.active } : s,
      ),
    }));
  }, []);

  const deleteSubscription = useCallback((id: string) => {
    setFeatures((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.filter((s) => s.id !== id),
    }));
  }, []);

  // --- Daily Money Check-in ---
  const saveDailyCheckIn = useCallback(
    (input: { date: string; mood: CheckInMood; note: string; dailySpend: number }) => {
      let isNew = false;
      setFeatures((prev) => {
        const exists = prev.dailyCheckIns.find((c) => c.date === input.date);
        isNew = !exists;
        const nextEntry = {
          id: exists?.id || makeId('ci'),
          date: input.date,
          mood: input.mood,
          note: input.note.trim(),
          dailySpend: Math.max(0, Math.round(input.dailySpend * 100) / 100),
        };
        const nextList = exists
          ? prev.dailyCheckIns.map((c) => (c.date === input.date ? nextEntry : c))
          : [nextEntry, ...prev.dailyCheckIns];
        return {
          ...prev,
          dailyCheckIns: nextList.sort((a, b) => b.date.localeCompare(a.date)),
        };
      });
      if (isNew) {
        onAwardPoints?.(
          input.mood === 'no_spend' ? 25 : 15,
          input.mood === 'no_spend'
            ? 'Daily check-in saved — no-spend day logged (+25 pts)!'
            : 'Daily money check-in saved (+15 pts)!',
        );
      }
    },
    [onAwardPoints],
  );

  // --- No-Spend Challenge ---
  const logNoSpendDay = useCallback(
    (date: string, status: 'no_spend' | 'spent') => {
      let awarded = false;
      setFeatures((prev) => {
        if (prev.noSpendChallenge.loggedDays[date] === status) return prev;
        awarded = status === 'no_spend';
        return {
          ...prev,
          noSpendChallenge: {
            ...prev.noSpendChallenge,
            loggedDays: {
              ...prev.noSpendChallenge.loggedDays,
              [date]: status,
            },
          },
        };
      });
      if (awarded) {
        onAwardPoints?.(25, `No-spend day logged for ${date} (+25 pts)!`);
      }
    },
    [onAwardPoints],
  );

  const startNewNoSpendChallenge = useCallback(
    (input: { title: string; targetDays: number; dailySavingsEstimate: number }) => {
      const today = getTodayDateString();
      setFeatures((prev) => ({
        ...prev,
        noSpendChallenge: {
          id: makeId('nsc'),
          title: input.title.trim() || `${input.targetDays}-Day No-Spend Challenge`,
          startDate: today,
          targetDays: Math.max(1, Math.min(30, Math.round(input.targetDays))),
          dailySavingsEstimate: Math.max(0, Math.round(input.dailySavingsEstimate)),
          loggedDays: {},
          active: true,
        },
      }));
    },
    [],
  );

  // --- Emergency Fund ---
  const updateEmergencyFund = useCallback((patch: Partial<EmergencyFundState>) => {
    setFeatures((prev) => ({
      ...prev,
      emergencyFund: {
        ...prev.emergencyFund,
        ...patch,
        lastUpdated: getTodayDateString(),
      },
    }));
  }, []);

  const depositEmergencyFund = useCallback(
    (amount: number) => {
      if (!Number.isFinite(amount) || amount <= 0) return;
      setFeatures((prev) => ({
        ...prev,
        emergencyFund: {
          ...prev.emergencyFund,
          currentBalance: Math.round((prev.emergencyFund.currentBalance + amount) * 100) / 100,
          lastUpdated: getTodayDateString(),
        },
      }));
      onAwardPoints?.(20, `Added ₹${Math.round(amount)} to Emergency Fund (+20 pts)!`);
    },
    [onAwardPoints],
  );

  // --- Debt Tracker ---
  const addDebt = useCallback((input: Omit<DebtItem, 'id'>) => {
    const item: DebtItem = {
      ...input,
      id: makeId('debt'),
      originalBalance: Math.max(input.originalBalance, input.balance),
    };
    setFeatures((prev) => ({ ...prev, debts: [item, ...prev.debts] }));
  }, []);

  const recordDebtPayment = useCallback(
    (id: string, paymentAmount: number) => {
      if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) return;
      setFeatures((prev) => ({
        ...prev,
        debts: prev.debts.map((d) =>
          d.id === id
            ? { ...d, balance: Math.max(0, Math.round((d.balance - paymentAmount) * 100) / 100) }
            : d,
        ),
      }));
      onAwardPoints?.(20, `Recorded debt payment of ₹${Math.round(paymentAmount)} (+20 pts)!`);
    },
    [onAwardPoints],
  );

  const deleteDebt = useCallback((id: string) => {
    setFeatures((prev) => ({ ...prev, debts: prev.debts.filter((d) => d.id !== id) }));
  }, []);

  const resetFeaturesData = useCallback(() => {
    setFeatures(buildSeedFeaturesState());
  }, []);

  const replaceFeaturesData = useCallback((next: FeaturesStateSnapshot) => {
    setFeatures(next);
  }, []);

  return {
    features,
    addSubscription,
    toggleSubscriptionActive,
    deleteSubscription,
    saveDailyCheckIn,
    logNoSpendDay,
    startNewNoSpendChallenge,
    updateEmergencyFund,
    depositEmergencyFund,
    addDebt,
    recordDebtPayment,
    deleteDebt,
    resetFeaturesData,
    replaceFeaturesData,
  };
}
