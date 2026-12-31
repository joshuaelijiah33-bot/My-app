import { useCallback, useEffect, useState } from 'react';
import {
  AssistantStateSnapshot,
  BillReminder,
  FamilyCalendarEvent,
  HealthReminder,
  HomeMaintenanceReminder,
  ShoppingListItem,
} from '../types/assistant';
import { buildAssistantSeedState } from '../data/assistantSeed';
import { getCurrentMonthKey, getTodayDateString } from '../data/seedData';
import {
  addDaysToDate,
  advanceDateByFrequency,
  upsertPriceMemory,
} from '../utils/assistantEngine';

const ASSISTANT_STORAGE_KEY = 'budgetbloom_assistant_v1';

function readAssistantState(): AssistantStateSnapshot {
  try {
    const raw = window.localStorage.getItem(ASSISTANT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AssistantStateSnapshot;
      if (parsed && Array.isArray(parsed.shoppingItems) && Array.isArray(parsed.bills)) {
        return parsed;
      }
    }
  } catch {
    // Fallback cleanly to initial seed data
  }
  return buildAssistantSeedState();
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useFamilyAssistantStore(options?: {
  onAwardPoints?: (delta: number, message: string) => void;
}) {
  const [data, setData] = useState<AssistantStateSnapshot>(() => readAssistantState());
  const onAwardPoints = options?.onAwardPoints;

  useEffect(() => {
    try {
      window.localStorage.setItem(ASSISTANT_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota issues in restricted browsers
    }
  }, [data]);

  // --- Shopping List & Price Memory ---
  const setShoppingBudgetCap = useCallback((cap: number) => {
    if (!Number.isFinite(cap) || cap < 0) return;
    setData((prev) => ({ ...prev, shoppingBudgetCap: Math.round(cap) }));
  }, []);

  const addShoppingItem = useCallback(
    (input: {
      name: string;
      quantity: string;
      category: string;
      estimatedPrice: number;
      notes: string;
      monthKey?: string;
      listType?: 'grocery' | 'household';
    }) => {
      const item: ShoppingListItem = {
        id: makeId('shop'),
        name: input.name.trim(),
        quantity: input.quantity.trim() || '1 unit',
        category: input.category.trim() || (input.listType === 'household' ? 'Home & Gear' : 'Groceries'),
        estimatedPrice: Math.round(input.estimatedPrice * 100) / 100,
        actualPrice: null,
        purchased: false,
        monthKey: input.monthKey || getCurrentMonthKey(),
        notes: input.notes.trim(),
        listType: input.listType || 'grocery',
      };
      setData((prev) => ({ ...prev, shoppingItems: [item, ...prev.shoppingItems] }));
      onAwardPoints?.(5, `Added "${item.name}" to Smart Shopping List (+5 pts).`);
    },
    [onAwardPoints],
  );

  const toggleShoppingItemPurchased = useCallback(
    (itemId: string, actualPrice?: number) => {
      const today = getTodayDateString();
      setData((prev) => {
        const target = prev.shoppingItems.find((i) => i.id === itemId);
        if (!target) return prev;
        const nextPurchased = !target.purchased;
        const paidPrice =
          nextPurchased && actualPrice !== undefined && Number.isFinite(actualPrice) && actualPrice > 0
            ? Math.round(actualPrice * 100) / 100
            : nextPurchased
              ? target.estimatedPrice
              : null;

        const nextItems = prev.shoppingItems.map((i) =>
          i.id === itemId ? { ...i, purchased: nextPurchased, actualPrice: paidPrice } : i,
        );

        const nextPriceMemory =
          nextPurchased && paidPrice !== null
            ? upsertPriceMemory(prev.priceMemory, {
                itemName: target.name,
                price: paidPrice,
                date: today,
                unit: target.quantity,
                category: target.category,
              })
            : prev.priceMemory;

        return { ...prev, shoppingItems: nextItems, priceMemory: nextPriceMemory };
      });
    },
    [],
  );

  const updateShoppingActualPrice = useCallback((itemId: string, actualPrice: number) => {
    if (!Number.isFinite(actualPrice) || actualPrice <= 0) return;
    const today = getTodayDateString();
    setData((prev) => {
      const target = prev.shoppingItems.find((i) => i.id === itemId);
      if (!target) return prev;
      const rounded = Math.round(actualPrice * 100) / 100;
      const nextItems = prev.shoppingItems.map((i) =>
        i.id === itemId ? { ...i, actualPrice: rounded, purchased: true } : i,
      );
      const nextPriceMemory = upsertPriceMemory(prev.priceMemory, {
        itemName: target.name,
        price: rounded,
        date: today,
        unit: target.quantity,
        category: target.category,
      });
      return { ...prev, shoppingItems: nextItems, priceMemory: nextPriceMemory };
    });
  }, []);

  const deleteShoppingItem = useCallback((itemId: string) => {
    setData((prev) => ({
      ...prev,
      shoppingItems: prev.shoppingItems.filter((i) => i.id !== itemId),
    }));
  }, []);

  const recordPriceMemory = useCallback(
    (input: { itemName: string; price: number; unit: string; category: string; date?: string }) => {
      const today = input.date || getTodayDateString();
      setData((prev) => ({
        ...prev,
        priceMemory: upsertPriceMemory(prev.priceMemory, {
          itemName: input.itemName,
          price: input.price,
          date: today,
          unit: input.unit,
          category: input.category,
        }),
      }));
      onAwardPoints?.(5, `Saved price update for "${input.itemName.trim()}" (+5 pts).`);
    },
    [onAwardPoints],
  );

  const deletePriceMemory = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      priceMemory: prev.priceMemory.filter((p) => p.id !== id),
    }));
  }, []);

  // --- Bill Reminders ---
  const addBillReminder = useCallback((input: Omit<BillReminder, 'id' | 'paidForMonth'>) => {
    const bill: BillReminder = { ...input, id: makeId('bill'), paidForMonth: false };
    setData((prev) => ({ ...prev, bills: [...prev.bills, bill] }));
  }, []);

  const toggleBillPaid = useCallback(
    (billId: string) => {
      setData((prev) => {
        const target = prev.bills.find((b) => b.id === billId);
        if (!target) return prev;
        const markingPaid = !target.paidForMonth;
        const nextDue =
          markingPaid && target.frequency !== 'once'
            ? advanceDateByFrequency(target.dueDate, target.frequency)
            : target.dueDate;
        return {
          ...prev,
          bills: prev.bills.map((b) =>
            b.id === billId
              ? { ...b, paidForMonth: markingPaid, dueDate: nextDue }
              : b,
          ),
        };
      });
      onAwardPoints?.(10, 'Bill marked paid on time (+10 pts).');
    },
    [onAwardPoints],
  );

  const deleteBillReminder = useCallback((billId: string) => {
    setData((prev) => ({ ...prev, bills: prev.bills.filter((b) => b.id !== billId) }));
  }, []);

  // --- Family Calendar ---
  const addCalendarEvent = useCallback((input: Omit<FamilyCalendarEvent, 'id'>) => {
    const ev: FamilyCalendarEvent = { ...input, id: makeId('ev') };
    setData((prev) => ({ ...prev, calendarEvents: [...prev.calendarEvents, ev] }));
  }, []);

  const deleteCalendarEvent = useCallback((eventId: string) => {
    setData((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== eventId),
    }));
  }, []);

  // --- Health & Medicine Reminders ---
  const addHealthReminder = useCallback((input: Omit<HealthReminder, 'id' | 'completedToday'>) => {
    const rem: HealthReminder = { ...input, id: makeId('hlth'), completedToday: false };
    setData((prev) => ({ ...prev, healthReminders: [...prev.healthReminders, rem] }));
  }, []);

  const toggleHealthReminder = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      healthReminders: prev.healthReminders.map((r) =>
        r.id === id ? { ...r, completedToday: !r.completedToday } : r,
      ),
    }));
  }, []);

  const deleteHealthReminder = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      healthReminders: prev.healthReminders.filter((r) => r.id !== id),
    }));
  }, []);

  // --- Home Maintenance ---
  const addHomeMaintenance = useCallback((input: Omit<HomeMaintenanceReminder, 'id'>) => {
    const item: HomeMaintenanceReminder = { ...input, id: makeId('maint') };
    setData((prev) => ({ ...prev, homeMaintenance: [...prev.homeMaintenance, item] }));
  }, []);

  const markMaintenanceDone = useCallback(
    (id: string) => {
      const today = getTodayDateString();
      setData((prev) => ({
        ...prev,
        homeMaintenance: prev.homeMaintenance.map((m) =>
          m.id === id
            ? {
                ...m,
                lastDoneDate: today,
                nextDueDate: addDaysToDate(today, Math.max(7, m.intervalDays)),
              }
            : m,
        ),
      }));
      onAwardPoints?.(10, 'Home maintenance completed & next date scheduled (+10 pts).');
    },
    [onAwardPoints],
  );

  const deleteHomeMaintenance = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      homeMaintenance: prev.homeMaintenance.filter((m) => m.id !== id),
    }));
  }, []);

  // --- Financial Learning Corner ---
  const markLessonCompleted = useCallback(
    (lessonId: string) => {
      setData((prev) => {
        if (prev.completedLessonIds.includes(lessonId)) return prev;
        return { ...prev, completedLessonIds: [...prev.completedLessonIds, lessonId] };
      });
      onAwardPoints?.(10, 'Lesson completed in Financial Learning Corner (+10 pts).');
    },
    [onAwardPoints],
  );

  // --- Daily Savings Challenges ---
  const checkInDailyChallenge = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.customDailyChallenges.find((c) => c.id === id);
        if (!target || target.status === 'completed') return prev;
        const nextCount = Math.min(target.targetCheckIns, target.completedCheckIns + 1);
        const done = nextCount >= target.targetCheckIns;
        if (done) {
          onAwardPoints?.(target.rewardPoints, `Completed "${target.title}" (+${target.rewardPoints} pts)!`);
        } else {
          onAwardPoints?.(15, `Checked in on "${target.title}" (+15 pts).`);
        }
        return {
          ...prev,
          customDailyChallenges: prev.customDailyChallenges.map((c) =>
            c.id === id
              ? { ...c, completedCheckIns: nextCount, status: done ? 'completed' : 'active' }
              : c,
          ),
        };
      });
    },
    [onAwardPoints],
  );

  const addDailyChallenge = useCallback(
    (input: { title: string; description: string; rewardPoints: number; targetCheckIns: number }) => {
      setData((prev) => ({
        ...prev,
        customDailyChallenges: [
          {
            id: makeId('dchal'),
            title: input.title.trim(),
            description: input.description.trim(),
            rewardPoints: Math.max(10, Math.round(input.rewardPoints)),
            targetCheckIns: Math.max(1, Math.round(input.targetCheckIns)),
            completedCheckIns: 0,
            status: 'active',
          },
          ...prev.customDailyChallenges,
        ],
      }));
    },
    [],
  );

  const resetAssistantData = useCallback(() => {
    setData(buildAssistantSeedState());
  }, []);

  const replaceAssistantData = useCallback((next: AssistantStateSnapshot) => {
    setData(next);
  }, []);

  const clearAssistantData = useCallback(() => {
    setData({
      shoppingBudgetCap: 0,
      shoppingItems: [],
      priceMemory: [],
      bills: [],
      calendarEvents: [],
      healthReminders: [],
      homeMaintenance: [],
      completedLessonIds: [],
      customDailyChallenges: [],
    });
  }, []);

  return {
    assistant: data,
    setShoppingBudgetCap,
    addShoppingItem,
    toggleShoppingItemPurchased,
    updateShoppingActualPrice,
    deleteShoppingItem,
    recordPriceMemory,
    deletePriceMemory,
    addBillReminder,
    toggleBillPaid,
    deleteBillReminder,
    addCalendarEvent,
    deleteCalendarEvent,
    addHealthReminder,
    toggleHealthReminder,
    deleteHealthReminder,
    addHomeMaintenance,
    markMaintenanceDone,
    deleteHomeMaintenance,
    markLessonCompleted,
    checkInDailyChallenge,
    addDailyChallenge,
    resetAssistantData,
    replaceAssistantData,
    clearAssistantData,
  };
}
