import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  BudgetAlert,
  BudgetStateSnapshot,
  CategoryBudget,
  Expense,
  FamilyMember,
  FamilyReward,
  HouseholdConfig,
  PlannedPurchase,
  SavingsChallenge,
  SavingsGoal,
} from '../types/budget';
import { buildSeedState } from '../data/seedData';

function householdIdForUser(uid: string): string {
  return `hh-${uid}`;
}

export async function ensureUserHousehold(params: {
  uid: string;
  displayName: string;
  email: string;
}): Promise<string> {
  const { uid, displayName, email } = params;
  const userPath = `users/${uid}`;
  let householdId = householdIdForUser(uid);

  let userExists = false;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      userExists = true;
      const data = userSnap.data();
      if (typeof data.householdId === 'string' && data.householdId.length > 0) {
        householdId = data.householdId;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const safeDisplayName = (displayName || '').trim() || 'Family Admin';
  const safeEmail = (email || '').trim().length >= 3 ? (email || '').trim() : 'member@budgetbloom.app';

  if (!userExists) {
    try {
      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName: safeDisplayName.slice(0, 80),
        email: safeEmail.slice(0, 160),
        householdId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }

  const hhPath = `households/${householdId}`;
  let hhExists = false;
  try {
    const hhSnap = await getDoc(doc(db, 'households', householdId));
    hhExists = hhSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, hhPath);
  }

  if (!hhExists) {
    const firstName = safeDisplayName.split(/\s+/)[0] || 'Our';
    try {
      await setDoc(doc(db, 'households', householdId), {
        id: householdId,
        name: `${firstName} Family`.slice(0, 80),
        ownerId: uid,
        monthlyIncome: 100000,
        savingsTargetPct: 20,
        points: 100,
        streakDays: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, hhPath);
    }
  }

  return householdId;
}

export async function loadHouseholdSnapshot(
  uid: string,
  householdId: string,
): Promise<BudgetStateSnapshot> {
  const hhPath = `households/${householdId}`;
  let household: HouseholdConfig;

  try {
    const hhSnap = await getDoc(doc(db, 'households', householdId));
    if (!hhSnap.exists()) {
      throw new Error('Household workspace not found.');
    }
    const d = hhSnap.data();
    household = {
      id: householdId,
      name: String(d.name),
      ownerId: String(d.ownerId),
      monthlyIncome: Number(d.monthlyIncome),
      savingsTargetPct: Number(d.savingsTargetPct),
      points: Number(d.points),
      streakDays: Number(d.streakDays),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, hhPath);
  }

  async function fetchSub<T>(subName: string, mapper: (id: string, data: Record<string, unknown>) => T): Promise<T[]> {
    const colPath = `households/${householdId}/${subName}`;
    try {
      const q = query(collection(db, colPath), where('ownerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((docItem) => mapper(docItem.id, docItem.data() as Record<string, unknown>));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  }

  const [members, budgets, expenses, plannedPurchases, savingsGoals, challenges, rewards, alerts] =
    await Promise.all([
      fetchSub<FamilyMember>('members', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        name: String(d.name),
        role: d.role === 'child' ? 'child' : 'parent',
        avatarKey: String(d.avatarKey || ''),
        monthlyAllowance: Number(d.monthlyAllowance || 0),
      })),
      fetchSub<CategoryBudget>('budgets', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        monthKey: String(d.monthKey),
        category: String(d.category),
        monthlyLimit: Number(d.monthlyLimit),
        alertThresholdPct: Number(d.alertThresholdPct),
        isFixed: Boolean(d.isFixed),
      })),
      fetchSub<Expense>('expenses', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        title: String(d.title),
        amount: Number(d.amount),
        category: String(d.category),
        priority: (d.priority as Expense['priority']) || 'NEED',
        memberName: String(d.memberName),
        date: String(d.date),
        monthKey: String(d.monthKey),
        notes: String(d.notes || ''),
      })),
      fetchSub<PlannedPurchase>('plannedPurchases', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        title: String(d.title),
        estimatedCost: Number(d.estimatedCost),
        category: String(d.category),
        priority: (d.priority as PlannedPurchase['priority']) || 'NEED',
        memberName: String(d.memberName),
        targetDate: String(d.targetDate),
        status: (d.status as PlannedPurchase['status']) || 'planned',
        notes: String(d.notes || ''),
      })),
      fetchSub<SavingsGoal>('savingsGoals', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        title: String(d.title),
        targetAmount: Number(d.targetAmount),
        currentAmount: Number(d.currentAmount),
        targetDate: String(d.targetDate),
        category: String(d.category),
      })),
      fetchSub<SavingsChallenge>('challenges', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        title: String(d.title),
        description: String(d.description),
        rewardPoints: Number(d.rewardPoints),
        targetCheckIns: Number(d.targetCheckIns),
        completedCheckIns: Number(d.completedCheckIns),
        status: d.status === 'completed' ? 'completed' : 'active',
      })),
      fetchSub<FamilyReward>('rewards', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        title: String(d.title),
        description: String(d.description),
        costPoints: Number(d.costPoints),
        redeemedCount: Number(d.redeemedCount),
      })),
      fetchSub<BudgetAlert>('alerts', (id, d) => ({
        id,
        ownerId: String(d.ownerId),
        severity: (d.severity as BudgetAlert['severity']) || 'info',
        title: String(d.title),
        message: String(d.message),
        category: String(d.category),
        acknowledged: Boolean(d.acknowledged),
        createdDate: String(d.createdDate || ''),
      })),
    ]);

  return {
    household,
    members,
    budgets,
    expenses,
    plannedPurchases,
    savingsGoals,
    challenges,
    rewards,
    alerts,
  };
}

export async function seedCloudHouseholdSample(uid: string, householdId: string): Promise<void> {
  const seed = buildSeedState(uid);
  const existingIds = async (subName: string): Promise<Set<string>> => {
    const colPath = `households/${householdId}/${subName}`;
    try {
      const q = query(collection(db, colPath), where('ownerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      return new Set(snap.docs.map((d) => d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  };

  const [existingMembers, existingBudgets, existingExpenses, existingPlanned, existingGoals, existingChallenges, existingRewards] =
    await Promise.all([
      existingIds('members'),
      existingIds('budgets'),
      existingIds('expenses'),
      existingIds('plannedPurchases'),
      existingIds('savingsGoals'),
      existingIds('challenges'),
      existingIds('rewards'),
    ]);

  const batch = writeBatch(db);
  let writeCount = 0;

  for (const m of seed.members) {
    if (existingMembers.has(m.id)) continue;
    batch.set(doc(db, `households/${householdId}/members`, m.id), {
      ownerId: uid,
      name: m.name,
      role: m.role,
      avatarKey: m.avatarKey,
      monthlyAllowance: m.monthlyAllowance,
      createdAt: serverTimestamp(),
    });
    writeCount++;
  }
  for (const b of seed.budgets) {
    if (existingBudgets.has(b.id)) continue;
    batch.set(doc(db, `households/${householdId}/budgets`, b.id), {
      ownerId: uid,
      monthKey: b.monthKey,
      category: b.category,
      monthlyLimit: b.monthlyLimit,
      alertThresholdPct: b.alertThresholdPct,
      isFixed: b.isFixed,
      updatedAt: serverTimestamp(),
    });
    writeCount++;
  }
  for (const e of seed.expenses.slice(0, 8)) {
    if (existingExpenses.has(e.id)) continue;
    batch.set(doc(db, `households/${householdId}/expenses`, e.id), {
      ownerId: uid,
      title: e.title,
      amount: e.amount,
      category: e.category,
      priority: e.priority,
      memberName: e.memberName,
      date: e.date,
      monthKey: e.monthKey,
      notes: e.notes,
      createdAt: serverTimestamp(),
    });
    writeCount++;
  }
  for (const p of seed.plannedPurchases.filter((x) => x.status === 'planned').slice(0, 4)) {
    if (existingPlanned.has(p.id)) continue;
    batch.set(doc(db, `households/${householdId}/plannedPurchases`, p.id), {
      ownerId: uid,
      title: p.title,
      estimatedCost: p.estimatedCost,
      category: p.category,
      priority: p.priority,
      memberName: p.memberName,
      targetDate: p.targetDate,
      status: 'planned',
      notes: p.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    writeCount++;
  }
  for (const g of seed.savingsGoals) {
    if (existingGoals.has(g.id)) continue;
    batch.set(doc(db, `households/${householdId}/savingsGoals`, g.id), {
      ownerId: uid,
      title: g.title,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      targetDate: g.targetDate,
      category: g.category,
      updatedAt: serverTimestamp(),
    });
    writeCount++;
  }
  for (const c of seed.challenges) {
    if (existingChallenges.has(c.id)) continue;
    batch.set(doc(db, `households/${householdId}/challenges`, c.id), {
      ownerId: uid,
      title: c.title,
      description: c.description,
      rewardPoints: c.rewardPoints,
      targetCheckIns: c.targetCheckIns,
      completedCheckIns: c.completedCheckIns,
      status: c.status,
      updatedAt: serverTimestamp(),
    });
    writeCount++;
  }
  for (const r of seed.rewards) {
    if (existingRewards.has(r.id)) continue;
    batch.set(doc(db, `households/${householdId}/rewards`, r.id), {
      ownerId: uid,
      title: r.title,
      description: r.description,
      costPoints: r.costPoints,
      redeemedCount: r.redeemedCount,
      updatedAt: serverTimestamp(),
    });
    writeCount++;
  }

  if (writeCount === 0) return;

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `households/${householdId}`);
  }
}

export async function cloudCreateExpense(householdId: string, uid: string, exp: Expense): Promise<void> {
  const path = `households/${householdId}/expenses/${exp.id}`;
  try {
    await setDoc(doc(db, `households/${householdId}/expenses`, exp.id), {
      ownerId: uid,
      title: exp.title,
      amount: exp.amount,
      category: exp.category,
      priority: exp.priority,
      memberName: exp.memberName,
      date: exp.date,
      monthKey: exp.monthKey,
      notes: exp.notes,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudDeleteExpense(householdId: string, expenseId: string): Promise<void> {
  const path = `households/${householdId}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, `households/${householdId}/expenses`, expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudUpsertBudget(householdId: string, uid: string, budget: CategoryBudget): Promise<void> {
  const path = `households/${householdId}/budgets/${budget.id}`;
  try {
    await setDoc(doc(db, `households/${householdId}/budgets`, budget.id), {
      ownerId: uid,
      monthKey: budget.monthKey,
      category: budget.category,
      monthlyLimit: budget.monthlyLimit,
      alertThresholdPct: budget.alertThresholdPct,
      isFixed: budget.isFixed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudCreatePlannedPurchase(householdId: string, uid: string, p: PlannedPurchase): Promise<void> {
  const path = `households/${householdId}/plannedPurchases/${p.id}`;
  try {
    await setDoc(doc(db, `households/${householdId}/plannedPurchases`, p.id), {
      ownerId: uid,
      title: p.title,
      estimatedCost: p.estimatedCost,
      category: p.category,
      priority: p.priority,
      memberName: p.memberName,
      targetDate: p.targetDate,
      status: 'planned',
      notes: p.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdatePlannedStatus(
  householdId: string,
  purchaseId: string,
  status: PlannedPurchase['status'],
): Promise<void> {
  const path = `households/${householdId}/plannedPurchases/${purchaseId}`;
  try {
    await updateDoc(doc(db, `households/${householdId}/plannedPurchases`, purchaseId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeletePlannedPurchase(householdId: string, purchaseId: string): Promise<void> {
  const path = `households/${householdId}/plannedPurchases/${purchaseId}`;
  try {
    await deleteDoc(doc(db, `households/${householdId}/plannedPurchases`, purchaseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudUpsertGoal(householdId: string, uid: string, g: SavingsGoal): Promise<void> {
  const path = `households/${householdId}/savingsGoals/${g.id}`;
  try {
    await setDoc(doc(db, `households/${householdId}/savingsGoals`, g.id), {
      ownerId: uid,
      title: g.title,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      targetDate: g.targetDate,
      category: g.category,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudUpdateChallenge(
  householdId: string,
  challengeId: string,
  completedCheckIns: number,
  status: 'active' | 'completed',
): Promise<void> {
  const path = `households/${householdId}/challenges/${challengeId}`;
  try {
    await updateDoc(doc(db, `households/${householdId}/challenges`, challengeId), {
      completedCheckIns,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateReward(householdId: string, rewardId: string, redeemedCount: number): Promise<void> {
  const path = `households/${householdId}/rewards/${rewardId}`;
  try {
    await updateDoc(doc(db, `households/${householdId}/rewards`, rewardId), {
      redeemedCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateHouseholdPoints(
  householdId: string,
  points: number,
  streakDays: number,
): Promise<void> {
  const path = `households/${householdId}`;
  try {
    await updateDoc(doc(db, 'households', householdId), {
      points,
      streakDays,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateHouseholdSettings(
  householdId: string,
  name: string,
  monthlyIncome: number,
  savingsTargetPct: number,
): Promise<void> {
  const path = `households/${householdId}`;
  try {
    await updateDoc(doc(db, 'households', householdId), {
      name,
      monthlyIncome,
      savingsTargetPct,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudUpsertAlert(householdId: string, uid: string, alert: BudgetAlert): Promise<void> {
  const path = `households/${householdId}/alerts/${alert.id}`;
  try {
    await setDoc(doc(db, `households/${householdId}/alerts`, alert.id), {
      ownerId: uid,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      category: alert.category,
      acknowledged: alert.acknowledged,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudAcknowledgeAlert(householdId: string, alertId: string): Promise<void> {
  const path = `households/${householdId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, `households/${householdId}/alerts`, alertId), {
      acknowledged: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
