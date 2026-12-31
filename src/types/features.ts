export type SubscriptionCycle = 'monthly' | 'quarterly' | 'yearly';

export interface SubscriptionItem {
  id: string;
  name: string;
  amount: number;
  billingCycle: SubscriptionCycle;
  category: string;
  nextBillingDate: string; // YYYY-MM-DD
  active: boolean;
  notes: string;
}

export type CheckInMood = 'on_track' | 'mindful' | 'overspent' | 'no_spend';

export interface DailyCheckIn {
  id: string;
  date: string; // YYYY-MM-DD
  mood: CheckInMood;
  note: string;
  dailySpend: number;
}

export interface NoSpendChallenge {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  targetDays: number;
  dailySavingsEstimate: number;
  loggedDays: Record<string, 'no_spend' | 'spent'>;
  active: boolean;
}

export interface EmergencyFundState {
  monthlyEssentials: number;
  targetMonths: number;
  currentBalance: number;
  monthlyContribution: number;
  lastUpdated: string; // YYYY-MM-DD
}

export type DebtType =
  | 'Credit Card'
  | 'Personal Loan'
  | 'Home Loan'
  | 'Auto Loan'
  | 'Education'
  | 'Family';

export interface DebtItem {
  id: string;
  name: string;
  debtType: DebtType;
  balance: number;
  originalBalance: number;
  apr: number; // annual %
  minPayment: number;
  dueDay: number; // 1-31
  notes: string;
}

export interface PurchaseChecklistChecks {
  needWithinWeek: boolean;
  fitsMonthlyBudget: boolean;
  comparedCheaperOption: boolean;
  waited24Hours: boolean;
  checkedPriceHistory: boolean;
}

export interface FeaturesStateSnapshot {
  subscriptions: SubscriptionItem[];
  dailyCheckIns: DailyCheckIn[];
  noSpendChallenge: NoSpendChallenge;
  emergencyFund: EmergencyFundState;
  debts: DebtItem[];
}

export interface MonthlyAIReport {
  headline: string;
  healthScore: number;
  healthLabel: string;
  summary: string;
  highlights: string[];
  warnings: string[];
  savingsMoves: string[];
  subscriptionNote: string;
  debtNote: string;
}

export interface AskAIMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const DEBT_TYPES: readonly DebtType[] = [
  'Credit Card',
  'Personal Loan',
  'Home Loan',
  'Auto Loan',
  'Education',
  'Family',
] as const;

export const SUBSCRIPTION_CATEGORIES: readonly string[] = [
  'Entertainment',
  'Cloud & Apps',
  'Music & Media',
  'Fitness & Health',
  'News & Learning',
  'Utilities & Delivery',
] as const;
