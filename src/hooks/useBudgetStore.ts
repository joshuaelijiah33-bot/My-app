import { useCallback, useEffect, useMemo, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  cloudAcknowledgeAlert,
  cloudCreateExpense,
  cloudCreatePlannedPurchase,
  cloudDeleteExpense,
  cloudDeletePlannedPurchase,
  cloudUpdateChallenge,
  cloudUpdateHouseholdPoints,
  cloudUpdateHouseholdSettings,
  cloudUpdatePlannedStatus,
  cloudUpdateReward,
  cloudUpsertAlert,
  cloudUpsertBudget,
  cloudUpsertGoal,
  ensureUserHousehold,
  loadHouseholdSnapshot,
  seedCloudHouseholdSample,
} from '../lib/firestoreSync';
import { buildSeedState, getCurrentMonthKey, getTodayDateString } from '../data/seedData';
import {
  BudgetAlert,
  BudgetStateSnapshot,
  CategoryBudget,
  Expense,
  NextMonthRecommendation,
  PlannedPurchase,
  PurchasePriority,
  SavingsGoal,
} from '../types/budget';
import {
  computeEarnedBadges,
  computeMonthlySummary,
  detectBudgetAlerts,
  formatCurrency,
  generateNextMonthBudgetPlan,
  getNextMonthKey,
} from '../utils/budgetEngine';

const LOCAL_STORAGE_KEY = 'budgetbloom_workspace_inr_v1';
const TIME_STORAGE_KEY = 'budgetbloom_selected_time_v1';

function getCurrentTimeString(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function readLocalTime(): string {
  try {
    const raw = window.localStorage.getItem(TIME_STORAGE_KEY);
    if (raw && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw)) {
      return raw;
    }
  } catch {
    // Fallback to current clock time
  }
  return getCurrentTimeString();
}

function readLocalState(): BudgetStateSnapshot {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BudgetStateSnapshot;
      if (parsed && parsed.household && Array.isArray(parsed.expenses)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed state if localStorage is unavailable or malformed
  }
  return buildSeedState('demo-family');
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useBudgetStore() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<BudgetStateSnapshot>(() => readLocalState());
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [activeMonthKey, setActiveMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [activeTime, setActiveTime] = useState<string>(() => readLocalTime());
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [lastDeletedExpense, setLastDeletedExpense] = useState<Expense | null>(null);

  const todayDate = getTodayDateString();
  const currentDay = Number(todayDate.slice(8, 10)) || 10;

  const dismissNotice = useCallback(() => {
    setStatusNotice(null);
    setLastDeletedExpense(null);
  }, []);

  const showNotice = useCallback((msg: string, opts?: { preserveUndo?: boolean }) => {
    if (!opts?.preserveUndo) {
      setLastDeletedExpense(null);
    }
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => {
        if (prev === msg) {
          setLastDeletedExpense(null);
          return null;
        }
        return prev;
      });
    }, 5200);
  }, []);

  // Persist local mode edits automatically
  useEffect(() => {
    if (!user) {
      try {
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore quota errors in restricted sandboxes
      }
    }
  }, [state, user]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TIME_STORAGE_KEY, activeTime);
    } catch {
      // Ignore storage errors in restricted sandboxes
    }
  }, [activeTime]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setState(readLocalState());
        setCloudError(null);
        return;
      }

      setLoadingCloud(true);
      setCloudError(null);
      try {
        const hhId = await ensureUserHousehold({
          uid: nextUser.uid,
          displayName: nextUser.displayName || 'Family Organizer',
          email: nextUser.email || '',
        });
        const snapshot = await loadHouseholdSnapshot(nextUser.uid, hhId);
        setState(snapshot);
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Unable to sync household workspace.');
      } finally {
        setLoadingCloud(false);
      }
    });
    return unsub;
  }, []);

  const summary = useMemo(
    () => computeMonthlySummary(state.expenses, state.budgets, state.household, activeMonthKey, currentDay),
    [state.expenses, state.budgets, state.household, activeMonthKey, currentDay],
  );

  const nextMonthPlan = useMemo(
    () =>
      generateNextMonthBudgetPlan(
        state.expenses,
        state.budgets,
        state.household.monthlyIncome,
        state.household.savingsTargetPct,
        activeMonthKey,
      ),
    [state.expenses, state.budgets, state.household.monthlyIncome, state.household.savingsTargetPct, activeMonthKey],
  );

  const badges = useMemo(
    () =>
      computeEarnedBadges(
        state.household,
        state.expenses,
        state.plannedPurchases,
        state.savingsGoals,
        state.challenges,
      ),
    [state.household, state.expenses, state.plannedPurchases, state.savingsGoals, state.challenges],
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showNotice('Signed in with Google. Syncing family workspace.');
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    }
  }, [showNotice]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    showNotice('Signed out. Switched to local workspace.');
  }, [showNotice]);

  const loadSampleIntoCloud = useCallback(async () => {
    if (!user) return;
    setLoadingCloud(true);
    try {
      await seedCloudHouseholdSample(user.uid, state.household.id);
      const snapshot = await loadHouseholdSnapshot(user.uid, state.household.id);
      setState(snapshot);
      showNotice('Loaded sample family budgets and goals.');
    } finally {
      setLoadingCloud(false);
    }
  }, [user, state.household.id, showNotice]);

  const resetDemoWorkspace = useCallback(() => {
    if (user) return;
    const fresh = buildSeedState('demo-family');
    setState(fresh);
    setActiveMonthKey(getCurrentMonthKey());
    showNotice('Restored sample family data.');
  }, [user, showNotice]);

  const addExpense = useCallback(
    async (input: {
      title: string;
      amount: number;
      category: string;
      priority: PurchasePriority;
      memberName: string;
      date: string;
      notes: string;
    }) => {
      const ownerId = user ? user.uid : state.household.ownerId;
      const monthKey = input.date.slice(0, 7);
      const newExpense: Expense = {
        id: makeId('exp'),
        ownerId,
        title: input.title.trim(),
        amount: input.amount,
        category: input.category,
        priority: input.priority,
        memberName: input.memberName,
        date: input.date,
        monthKey,
        notes: input.notes.trim(),
      };

      const pointsEarned = input.priority === 'NEED' || input.priority === 'BUY' ? 15 : 5;
      const nextExpenses = [newExpense, ...state.expenses];
      const nextSummary = computeMonthlySummary(nextExpenses, state.budgets, state.household, monthKey, currentDay);
      const triggeredAlerts = detectBudgetAlerts(nextSummary, state.alerts, ownerId, todayDate);
      const nextPoints = state.household.points + pointsEarned;

      setState((prev) => ({
        ...prev,
        expenses: [newExpense, ...prev.expenses],
        alerts: [...triggeredAlerts, ...prev.alerts],
        household: {
          ...prev.household,
          points: prev.household.points + pointsEarned,
        },
      }));

      if (user) {
        await cloudCreateExpense(state.household.id, user.uid, newExpense);
        await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
        for (const alert of triggeredAlerts) {
          await cloudUpsertAlert(state.household.id, user.uid, alert);
        }
      }

      if (triggeredAlerts.length > 0) {
        showNotice(`Logged expense (+${pointsEarned} pts). New alert: ${triggeredAlerts[0].title}`);
      } else {
        showNotice(`Expense logged. Earned +${pointsEarned} smart-spending pts.`);
      }
    },
    [user, state.household, state.expenses, state.budgets, state.alerts, currentDay, todayDate, showNotice],
  );

  const editExpense = useCallback(
    async (
      expenseId: string,
      input: {
        title: string;
        amount: number;
        category: string;
        priority: PurchasePriority;
        memberName: string;
        date: string;
        notes: string;
      },
    ) => {
      let updated: Expense | null = null;
      const monthKey = input.date.slice(0, 7);
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => {
          if (e.id !== expenseId) return e;
          updated = {
            ...e,
            title: input.title.trim(),
            amount: input.amount,
            category: input.category,
            priority: input.priority,
            memberName: input.memberName,
            date: input.date,
            monthKey,
            notes: input.notes.trim(),
          };
          return updated;
        }),
      }));
      if (user && updated) {
        await cloudCreateExpense(state.household.id, user.uid, updated);
      }
      showNotice(`Updated "${input.title.trim()}".`);
    },
    [user, state.household.id, showNotice],
  );

  const replaceFullState = useCallback(
    (snapshot: BudgetStateSnapshot) => {
      if (user) {
        showNotice('Sign out to restore a full local backup file.');
        return;
      }
      setState(snapshot);
      showNotice('Backup restored successfully.');
    },
    [user, showNotice],
  );

  const clearLocalWorkspace = useCallback(() => {
    if (user) return;
    const ownerId = 'demo-family';
    setState({
      household: {
        id: `hh-${ownerId}`,
        name: 'My Family',
        ownerId,
        monthlyIncome: 0,
        savingsTargetPct: 20,
        points: 0,
        streakDays: 0,
      },
      members: [
        {
          id: 'mem-1',
          ownerId,
          name: 'You',
          role: 'parent',
          avatarKey: 'maya',
          monthlyAllowance: 0,
        },
      ],
      budgets: [],
      expenses: [],
      plannedPurchases: [],
      savingsGoals: [],
      challenges: [],
      rewards: [],
      alerts: [],
    });
    showNotice('All local financial records cleared.');
  }, [user, showNotice]);

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      const removed = state.expenses.find((e) => e.id === expenseId) || null;
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      if (user) {
        await cloudDeleteExpense(state.household.id, expenseId);
      }
      setLastDeletedExpense(removed);
      showNotice(removed ? `Removed "${removed.title}".` : 'Expense removed.', { preserveUndo: true });
    },
    [user, state.household.id, state.expenses, showNotice],
  );

  const undoDeleteExpense = useCallback(async () => {
    if (!lastDeletedExpense) return;
    const restored = lastDeletedExpense;
    setLastDeletedExpense(null);
    setState((prev) => ({
      ...prev,
      expenses: [restored, ...prev.expenses.filter((e) => e.id !== restored.id)],
    }));
    if (user) {
      await cloudCreateExpense(state.household.id, user.uid, restored);
    }
    showNotice(`Restored "${restored.title}".`);
  }, [lastDeletedExpense, user, state.household.id, showNotice]);

  const addPlannedPurchase = useCallback(
    async (input: {
      title: string;
      estimatedCost: number;
      category: string;
      priority: PurchasePriority;
      memberName: string;
      targetDate: string;
      notes: string;
    }) => {
      const ownerId = user ? user.uid : state.household.ownerId;
      const item: PlannedPurchase = {
        id: makeId('plan'),
        ownerId,
        title: input.title.trim(),
        estimatedCost: input.estimatedCost,
        category: input.category,
        priority: input.priority,
        memberName: input.memberName,
        targetDate: input.targetDate,
        status: 'planned',
        notes: input.notes.trim(),
      };

      const nextPoints = state.household.points + 10;
      setState((prev) => ({
        ...prev,
        plannedPurchases: [item, ...prev.plannedPurchases],
        household: { ...prev.household, points: prev.household.points + 10 },
      }));

      if (user) {
        await cloudCreatePlannedPurchase(state.household.id, user.uid, item);
        await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
      }
      showNotice(`Added to Daily Planner (+10 pts for planning ahead).`);
    },
    [user, state.household, showNotice],
  );

  const markPlannedPurchased = useCallback(
    async (purchase: PlannedPurchase) => {
      if (purchase.status === 'purchased') return;
      const ownerId = user ? user.uid : state.household.ownerId;
      const expDate = todayDate;
      const monthKey = expDate.slice(0, 7);
      const newExpense: Expense = {
        id: makeId('exp'),
        ownerId,
        title: purchase.title,
        amount: purchase.estimatedCost,
        category: purchase.category,
        priority: purchase.priority,
        memberName: purchase.memberName,
        date: expDate,
        monthKey,
        notes: purchase.notes ? `Planned: ${purchase.notes}` : 'Approved from Purchase Planner',
      };

      const bonusPoints = purchase.priority === 'BUY' || purchase.priority === 'NEED' ? 25 : 15;
      const nextExpenses = [newExpense, ...state.expenses];
      const nextSummary = computeMonthlySummary(nextExpenses, state.budgets, state.household, monthKey, currentDay);
      const triggeredAlerts = detectBudgetAlerts(nextSummary, state.alerts, ownerId, todayDate);
      const nextPoints = state.household.points + bonusPoints;

      setState((prev) => ({
        ...prev,
        plannedPurchases: prev.plannedPurchases.map((p) =>
          p.id === purchase.id ? { ...p, status: 'purchased' } : p,
        ),
        expenses: [newExpense, ...prev.expenses],
        alerts: [...triggeredAlerts, ...prev.alerts],
        household: { ...prev.household, points: prev.household.points + bonusPoints },
      }));

      if (user) {
        await cloudUpdatePlannedStatus(state.household.id, purchase.id, 'purchased');
        await cloudCreateExpense(state.household.id, user.uid, newExpense);
        await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
        for (const alert of triggeredAlerts) {
          await cloudUpsertAlert(state.household.id, user.uid, alert);
        }
      }
      showNotice(`Purchased & logged! Earned +${bonusPoints} planner pts.`);
    },
    [user, state.household, state.expenses, state.budgets, state.alerts, currentDay, todayDate, showNotice],
  );

  const awardPoints = useCallback(
    async (delta: number, message?: string) => {
      if (!Number.isFinite(delta) || delta === 0) return;
      const nextPoints = Math.max(0, state.household.points + Math.round(delta));
      setState((prev) => ({
        ...prev,
        household: { ...prev.household, points: Math.max(0, prev.household.points + Math.round(delta)) },
      }));
      if (user) {
        try {
          await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
        } catch {
          // Keep optimistic local update even if offline
        }
      }
      if (message) {
        showNotice(message);
      }
    },
    [user, state.household.id, state.household.points, state.household.streakDays, showNotice],
  );

  const toggleDeferPlanned = useCallback(
    async (purchase: PlannedPurchase) => {
      if (purchase.status === 'purchased') return;
      const nextStatus: PlannedPurchase['status'] = purchase.status === 'deferred' ? 'planned' : 'deferred';
      const bonus = nextStatus === 'deferred' && (purchase.priority === 'WANT' || purchase.priority === 'LUXURY') ? 20 : 0;
      const nextPoints = state.household.points + bonus;
      setState((prev) => ({
        ...prev,
        plannedPurchases: prev.plannedPurchases.map((p) =>
          p.id === purchase.id ? { ...p, status: nextStatus } : p,
        ),
        household: bonus > 0 ? { ...prev.household, points: prev.household.points + bonus } : prev.household,
      }));
      if (user) {
        await cloudUpdatePlannedStatus(state.household.id, purchase.id, nextStatus);
        if (bonus > 0) {
          await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
        }
      }
      showNotice(
        nextStatus === 'deferred'
          ? bonus > 0
            ? `Purchase deferred! Earned +${bonus} pts for avoiding unnecessary spending.`
            : 'Purchase deferred to save money.'
          : 'Moved back to planned.',
      );
    },
    [user, state.household.id, state.household.points, state.household.streakDays, showNotice],
  );

  const deletePlannedPurchase = useCallback(
    async (purchaseId: string) => {
      setState((prev) => ({
        ...prev,
        plannedPurchases: prev.plannedPurchases.filter((p) => p.id !== purchaseId),
      }));
      if (user) {
        await cloudDeletePlannedPurchase(state.household.id, purchaseId);
      }
      showNotice('Planned item removed.');
    },
    [user, state.household.id, showNotice],
  );

  const updateCategoryBudget = useCallback(
    async (budgetId: string, monthlyLimit: number, alertThresholdPct: number) => {
      let updatedItem: CategoryBudget | null = null;
      setState((prev) => ({
        ...prev,
        budgets: prev.budgets.map((b) => {
          if (b.id !== budgetId) return b;
          updatedItem = { ...b, monthlyLimit, alertThresholdPct };
          return updatedItem;
        }),
      }));
      if (user && updatedItem) {
        await cloudUpsertBudget(state.household.id, user.uid, updatedItem);
      }
      showNotice('Monthly category budget updated.');
    },
    [user, state.household.id, showNotice],
  );

  const applyNextMonthPlan = useCallback(
    async (recommendations: NextMonthRecommendation[]) => {
      const ownerId = user ? user.uid : state.household.ownerId;
      const nextMonth = getNextMonthKey(activeMonthKey);

      const newBudgets: CategoryBudget[] = recommendations.map((rec) => {
        const slug = rec.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return {
          id: `b-${slug}-${nextMonth}`,
          ownerId,
          monthKey: nextMonth,
          category: rec.category,
          monthlyLimit: rec.recommendedLimit,
          alertThresholdPct: rec.alertThresholdPct,
          isFixed: rec.isFixed,
        };
      });

      const nextPoints = state.household.points + 50;
      setState((prev) => {
        const filtered = prev.budgets.filter((b) => b.monthKey !== nextMonth);
        return {
          ...prev,
          budgets: [...filtered, ...newBudgets],
          household: { ...prev.household, points: prev.household.points + 50 },
        };
      });

      if (user) {
        for (const b of newBudgets) {
          await cloudUpsertBudget(state.household.id, user.uid, b);
        }
        await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
      }
      showNotice(`Applied auto-generated budget plan for ${nextMonth} (+50 pts).`);
    },
    [user, state.household, activeMonthKey, showNotice],
  );

  const acknowledgeAlert = useCallback(
    async (alertId: string) => {
      setState((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
      }));
      if (user) {
        await cloudAcknowledgeAlert(state.household.id, alertId);
      }
    },
    [user, state.household.id],
  );

  const contributeToGoal = useCallback(
    async (goalId: string, amount: number) => {
      if (amount <= 0) return;
      let updatedGoal: SavingsGoal | null = null;
      const pointsEarned = 20;
      const nextPoints = state.household.points + pointsEarned;

      setState((prev) => ({
        ...prev,
        savingsGoals: prev.savingsGoals.map((g) => {
          if (g.id !== goalId) return g;
          updatedGoal = { ...g, currentAmount: Math.round((g.currentAmount + amount) * 100) / 100 };
          return updatedGoal;
        }),
        household: { ...prev.household, points: prev.household.points + pointsEarned },
      }));

      if (user && updatedGoal) {
        await cloudUpsertGoal(state.household.id, user.uid, updatedGoal);
        await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
      }
      showNotice(`Added ${formatCurrency(amount)} toward savings goal (+${pointsEarned} pts).`);
    },
    [user, state.household, showNotice],
  );

  const createSavingsGoal = useCallback(
    async (input: { title: string; targetAmount: number; targetDate: string; category: string }) => {
      const ownerId = user ? user.uid : state.household.ownerId;
      const goal: SavingsGoal = {
        id: makeId('goal'),
        ownerId,
        title: input.title.trim(),
        targetAmount: input.targetAmount,
        currentAmount: 0,
        targetDate: input.targetDate,
        category: input.category,
      };
      setState((prev) => ({
        ...prev,
        savingsGoals: [...prev.savingsGoals, goal],
      }));
      if (user) {
        await cloudUpsertGoal(state.household.id, user.uid, goal);
      }
      showNotice('New family savings goal created.');
    },
    [user, state.household.id, state.household.ownerId, showNotice],
  );

  const checkInChallenge = useCallback(
    async (challengeId: string) => {
      const target = state.challenges.find((c) => c.id === challengeId);
      if (!target || target.status === 'completed') return;

      const nextCount = Math.min(target.targetCheckIns, target.completedCheckIns + 1);
      const isNowDone = nextCount >= target.targetCheckIns;
      const nextStatus: 'active' | 'completed' = isNowDone ? 'completed' : 'active';
      const bonus = isNowDone ? target.rewardPoints : 25;
      const nextPoints = state.household.points + bonus;
      const nextStreak = state.household.streakDays + 1;

      setState((prev) => ({
        ...prev,
        challenges: prev.challenges.map((c) =>
          c.id === challengeId ? { ...c, completedCheckIns: nextCount, status: nextStatus } : c,
        ),
        household: {
          ...prev.household,
          points: prev.household.points + bonus,
          streakDays: prev.household.streakDays + 1,
        },
      }));

      if (user) {
        await cloudUpdateChallenge(state.household.id, challengeId, nextCount, nextStatus);
        await cloudUpdateHouseholdPoints(state.household.id, nextPoints, nextStreak);
      }
      showNotice(
        isNowDone
          ? `Challenge completed! Unlocked +${bonus} bonus pts.`
          : `Challenge check-in logged (+${bonus} pts).`,
      );
    },
    [user, state.challenges, state.household, showNotice],
  );

  const redeemReward = useCallback(
    async (rewardId: string) => {
      const reward = state.rewards.find((r) => r.id === rewardId);
      if (!reward) return;
      if (state.household.points < reward.costPoints) {
        showNotice(`Need ${reward.costPoints - state.household.points} more points to redeem this reward.`);
        return;
      }

      const nextPoints = state.household.points - reward.costPoints;
      const nextCount = reward.redeemedCount + 1;

      setState((prev) => ({
        ...prev,
        rewards: prev.rewards.map((r) => (r.id === rewardId ? { ...r, redeemedCount: nextCount } : r)),
        household: { ...prev.household, points: nextPoints },
      }));

      if (user) {
        await cloudUpdateReward(state.household.id, rewardId, nextCount);
        await cloudUpdateHouseholdPoints(state.household.id, nextPoints, state.household.streakDays);
      }
      showNotice(`Redeemed "${reward.title}"! Enjoy your family reward.`);
    },
    [user, state.rewards, state.household, showNotice],
  );

  const updateHouseholdSettings = useCallback(
    async (name: string, monthlyIncome: number, savingsTargetPct: number) => {
      setState((prev) => ({
        ...prev,
        household: { ...prev.household, name, monthlyIncome, savingsTargetPct },
      }));
      if (user) {
        await cloudUpdateHouseholdSettings(state.household.id, name, monthlyIncome, savingsTargetPct);
      }
      showNotice('Household budget settings saved.');
    },
    [user, state.household.id, showNotice],
  );

  const availableMonths = useMemo(() => {
    const keys = new Set<string>([getCurrentMonthKey()]);
    for (const b of state.budgets) keys.add(b.monthKey);
    for (const e of state.expenses) keys.add(e.monthKey);
    return Array.from(keys).sort();
  }, [state.budgets, state.expenses]);

  return {
    authReady,
    user,
    loadingCloud,
    cloudError,
    state,
    summary,
    nextMonthPlan,
    badges,
    activeMonthKey,
    setActiveMonthKey,
    activeTime,
    setActiveTime,
    availableMonths,
    todayDate,
    statusNotice,
    canUndoDelete: !!lastDeletedExpense,
    dismissNotice,
    undoDeleteExpense,
    signInWithGoogle,
    signOutUser,
    loadSampleIntoCloud,
    resetDemoWorkspace,
    addExpense,
    editExpense,
    deleteExpense,
    replaceFullState,
    clearLocalWorkspace,
    addPlannedPurchase,
    markPlannedPurchased,
    toggleDeferPlanned,
    deletePlannedPurchase,
    updateCategoryBudget,
    applyNextMonthPlan,
    acknowledgeAlert,
    contributeToGoal,
    createSavingsGoal,
    checkInChallenge,
    redeemReward,
    updateHouseholdSettings,
    awardPoints,
  };
}
