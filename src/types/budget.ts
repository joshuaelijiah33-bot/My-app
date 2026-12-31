export type PurchasePriority = 'BUY' | 'NEED' | 'WANT' | 'LUXURY';

export type PurchaseStatus = 'planned' | 'purchased' | 'deferred';

export type AlertSeverity = 'info' | 'warning' | 'critical';

export type MemberRole = 'parent' | 'child';

export type NavTab = 'home' | 'money' | 'shop' | 'planner' | 'more';

export const PRIORITIES: readonly PurchasePriority[] = ['BUY', 'NEED', 'WANT', 'LUXURY'] as const;

export const CATEGORIES: readonly string[] = [
  'Groceries',
  'Housing & Utilities',
  'Kids & School',
  'Dining Out',
  'Transport',
  'Health & Care',
  'Family Fun',
  'Home & Gear',
] as const;

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  householdNameMax: 80,
  memberNameMax: 50,
  categoryMax: 40,
  titleMax: 100,
  notesMax: 240,
  goalTitleMax: 80,
  challengeTitleMax: 80,
  challengeDescMax: 200,
  rewardTitleMax: 80,
  rewardDescMax: 160,
  alertTitleMax: 100,
  alertMessageMax: 240,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  monthKeyPattern: /^[0-9]{4}-[0-9]{2}$/,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
} as const;

export interface FamilyMember {
  id: string;
  ownerId: string;
  name: string;
  role: MemberRole;
  avatarKey: string;
  monthlyAllowance: number;
}

export interface HouseholdConfig {
  id: string;
  name: string;
  ownerId: string;
  monthlyIncome: number;
  savingsTargetPct: number;
  points: number;
  streakDays: number;
}

export interface CategoryBudget {
  id: string;
  ownerId: string;
  monthKey: string;
  category: string;
  monthlyLimit: number;
  alertThresholdPct: number;
  isFixed: boolean;
}

export interface Expense {
  id: string;
  ownerId: string;
  title: string;
  amount: number;
  category: string;
  priority: PurchasePriority;
  memberName: string;
  date: string;
  monthKey: string;
  notes: string;
}

export interface PlannedPurchase {
  id: string;
  ownerId: string;
  title: string;
  estimatedCost: number;
  category: string;
  priority: PurchasePriority;
  memberName: string;
  targetDate: string;
  status: PurchaseStatus;
  notes: string;
}

export interface SavingsGoal {
  id: string;
  ownerId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: string;
}

export interface SavingsChallenge {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  rewardPoints: number;
  targetCheckIns: number;
  completedCheckIns: number;
  status: 'active' | 'completed';
}

export interface FamilyReward {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  costPoints: number;
  redeemedCount: number;
}

export interface BudgetAlert {
  id: string;
  ownerId: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  category: string;
  acknowledged: boolean;
  createdDate: string;
}

export interface BadgeStatus {
  id: string;
  name: string;
  criteria: string;
  earned: boolean;
  progressLabel: string;
}

export interface NextMonthRecommendation {
  category: string;
  currentLimit: number;
  actualSpent: number;
  recommendedLimit: number;
  delta: number;
  isFixed: boolean;
  alertThresholdPct: number;
  reason: string;
}

export interface BudgetStateSnapshot {
  household: HouseholdConfig;
  members: FamilyMember[];
  budgets: CategoryBudget[];
  expenses: Expense[];
  plannedPurchases: PlannedPurchase[];
  savingsGoals: SavingsGoal[];
  challenges: SavingsChallenge[];
  rewards: FamilyReward[];
  alerts: BudgetAlert[];
}
