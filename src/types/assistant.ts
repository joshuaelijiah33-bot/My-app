import { PurchasePriority } from './budget';

export interface FourQuestionsAnswers {
  reallyNeed: boolean | null;
  canAfford: boolean | null;
  cheaperAlternative: boolean | null; // true means a cheaper option exists
  canPostpone: boolean | null;        // true means it can wait
}

export interface ShoppingListItem {
  id: string;
  name: string;
  quantity: string;
  category: string;
  estimatedPrice: number;
  actualPrice: number | null;
  purchased: boolean;
  monthKey: string;
  notes: string;
  listType?: 'grocery' | 'household';
}

export interface PriceHistoryEntry {
  date: string;
  price: number;
}

export interface PriceMemoryItem {
  id: string;
  itemName: string;
  unit: string;
  category: string;
  lastPrice: number;
  currentPrice: number;
  lastUpdated: string;
  history: PriceHistoryEntry[];
}

export type BillCategory =
  | 'Electricity'
  | 'Mobile Recharge'
  | 'Internet'
  | 'Rent'
  | 'Insurance'
  | 'Loan EMI'
  | 'Other';

export type RecurrenceFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'once';

export interface BillReminder {
  id: string;
  title: string;
  category: BillCategory;
  amount: number;
  dueDate: string;
  frequency: RecurrenceFrequency;
  paidForMonth: boolean;
  notes: string;
}

export type FamilyEventType =
  | 'Birthday'
  | 'Anniversary'
  | 'School Event'
  | 'Appointment'
  | 'Activity';

export interface FamilyCalendarEvent {
  id: string;
  title: string;
  eventType: FamilyEventType;
  date: string;
  time: string;
  memberName: string;
  notes: string;
}

export type HealthReminderType = 'Medicine' | 'Doctor Visit' | 'Routine Check';

export interface HealthReminder {
  id: string;
  title: string;
  reminderType: HealthReminderType;
  memberName: string;
  scheduleTime: string;
  frequency: string;
  nextDate: string;
  completedToday: boolean;
  notes: string;
}

export type HomeMaintenanceType =
  | 'Water tank cleaning'
  | 'AC servicing'
  | 'Vehicle servicing'
  | 'Gas cylinder booking'
  | 'Water filter servicing'
  | 'Other';

export interface HomeMaintenanceReminder {
  id: string;
  title: string;
  serviceType: HomeMaintenanceType;
  lastDoneDate: string;
  nextDueDate: string;
  intervalDays: number;
  estimatedCost: number;
  notes: string;
}

export interface LearningLesson {
  id: string;
  title: string;
  topic: 'Saving' | 'Spending Control' | 'Emergency Fund' | 'Monthly Planning' | 'Subscriptions' | 'Debt';
  readMinutes: number;
  summary: string;
  keyTakeaways: string[];
  actionTip: string;
  quizQuestion?: string;
  quizOptions?: string[];
  quizCorrectIndex?: number;
}

export interface AssistantStateSnapshot {
  shoppingBudgetCap: number;
  shoppingItems: ShoppingListItem[];
  priceMemory: PriceMemoryItem[];
  bills: BillReminder[];
  calendarEvents: FamilyCalendarEvent[];
  healthReminders: HealthReminder[];
  homeMaintenance: HomeMaintenanceReminder[];
  completedLessonIds: string[];
  customDailyChallenges: Array<{
    id: string;
    title: string;
    description: string;
    rewardPoints: number;
    targetCheckIns: number;
    completedCheckIns: number;
    status: 'active' | 'completed';
  }>;
}

export const FOUR_TIER_MEANINGS: Record<PurchasePriority, { short: string; meaning: string }> = {
  BUY: {
    short: 'Purchase decision',
    meaning: 'Ready-to-buy everyday replenishment you already decided to pick up.',
  },
  NEED: {
    short: 'Essential requirement',
    meaning: 'Core family obligations like food, bills, school, health, and commute.',
  },
  WANT: {
    short: 'Something desirable',
    meaning: 'Nice-to-have items, dining out, or fun upgrades that can wait if needed.',
  },
  LUXURY: {
    short: 'Non-essential expensive item',
    meaning: 'Big optional splurges — pause and review your savings goals first.',
  },
};

export const BILL_CATEGORIES: readonly BillCategory[] = [
  'Electricity',
  'Mobile Recharge',
  'Internet',
  'Rent',
  'Insurance',
  'Loan EMI',
  'Other',
] as const;

export const FAMILY_EVENT_TYPES: readonly FamilyEventType[] = [
  'Birthday',
  'Anniversary',
  'School Event',
  'Appointment',
  'Activity',
] as const;

export const HEALTH_REMINDER_TYPES: readonly HealthReminderType[] = [
  'Medicine',
  'Doctor Visit',
  'Routine Check',
] as const;

export const HOME_MAINTENANCE_TYPES: readonly HomeMaintenanceType[] = [
  'Water tank cleaning',
  'AC servicing',
  'Vehicle servicing',
  'Gas cylinder booking',
  'Water filter servicing',
  'Other',
] as const;

export const GOAL_TEMPLATES: ReadonlyArray<{ label: string; title: string; category: string; suggestedAmount: number }> = [
  { label: 'New Phone', title: 'New Family Smartphone', category: 'Tech', suggestedAmount: 30000 },
  { label: 'Bike', title: 'Commuter Bike Fund', category: 'Vehicle', suggestedAmount: 95000 },
  { label: 'Vacation', title: 'Family Holiday Trip', category: 'Travel', suggestedAmount: 75000 },
  { label: 'Education', title: 'School & College Fund', category: 'Education', suggestedAmount: 100000 },
  { label: 'Emergency Fund', title: '6-Month Emergency Buffer', category: 'Emergency', suggestedAmount: 240000 },
];
