export type ThemeMode = 'light' | 'dark' | 'system';

export type ColorTheme = 'sage' | 'blue' | 'purple' | 'pink' | 'orange';

export type LanguageCode = 'en' | 'hi' | 'mr' | 'gu';

export type CurrencyCode = 'INR' | 'USD' | 'GBP' | 'EUR' | 'AED' | 'SGD' | 'CAD' | 'AUD';

export type FontSizeOption = 'small' | 'medium' | 'large';

export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';

export type TimeFormatOption = '12h' | '24h';

export type DashboardLayoutOption = 'detailed' | 'compact';

export interface DashboardCardVisibility {
  summaryTiles: boolean;
  budgetUsage: boolean;
  dailyDiary: boolean;
  upcomingReminders: boolean;
  smartTips: boolean;
  quickTiers: boolean;
  recentTransactions: boolean;
}

export interface NotificationPrefs {
  dailyExpenseReminder: boolean;
  budgetAlerts: boolean;
  billReminders: boolean;
  purchaseReminders: boolean;
  savingsChallenges: boolean;
  rewardsNotifications: boolean;
  weeklyMonthlyReports: boolean;
}

export interface IncomeEntry {
  id: string;
  title: string;
  amount: number;
  category: 'Salary' | 'Business' | 'Freelance' | 'Bonus' | 'Rental' | 'Other';
  memberName: string;
  date: string;
  monthKey: string;
  notes: string;
}

export interface AppSettings {
  themeMode: ThemeMode;
  colorTheme: ColorTheme;
  language: LanguageCode;
  currency: CurrencyCode;
  fontSize: FontSizeOption;
  dateFormat: DateFormatOption;
  timeFormat: TimeFormatOption;
  useRealTime: boolean;
  showSeconds: boolean;
  firstDayOfWeek: 'sunday' | 'monday';
  budgetStartDay: number; // 1-28
  dashboardLayout: DashboardLayoutOption;
  dashboardCards: DashboardCardVisibility;
  notifications: NotificationPrefs;
  hideAmounts: boolean;
  pinEnabled: boolean;
  pinCode: string; // 4-digit string when enabled
  biometricEnabled: boolean;
  isPremium: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeMode: 'light',
  colorTheme: 'sage',
  language: 'en',
  currency: 'INR',
  fontSize: 'medium',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '12h',
  useRealTime: true,
  showSeconds: false,
  firstDayOfWeek: 'monday',
  budgetStartDay: 1,
  dashboardLayout: 'detailed',
  dashboardCards: {
    summaryTiles: true,
    budgetUsage: true,
    dailyDiary: true,
    upcomingReminders: true,
    smartTips: true,
    quickTiers: true,
    recentTransactions: true,
  },
  notifications: {
    dailyExpenseReminder: true,
    budgetAlerts: true,
    billReminders: true,
    purchaseReminders: true,
    savingsChallenges: true,
    rewardsNotifications: true,
    weeklyMonthlyReports: true,
  },
  hideAmounts: false,
  pinEnabled: false,
  pinCode: '',
  biometricEnabled: false,
  isPremium: false,
};

export const INCOME_CATEGORIES: readonly IncomeEntry['category'][] = [
  'Salary',
  'Business',
  'Freelance',
  'Bonus',
  'Rental',
  'Other',
] as const;

export const LANGUAGE_OPTIONS: ReadonlyArray<{ code: LanguageCode; nativeLabel: string; label: string }> = [
  { code: 'en', nativeLabel: 'English', label: 'English' },
  { code: 'hi', nativeLabel: 'हिन्दी', label: 'Hindi' },
  { code: 'mr', nativeLabel: 'मराठी', label: 'Marathi' },
  { code: 'gu', nativeLabel: 'ગુજરાતી', label: 'Gujarati' },
];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; locale: string; label: string }> = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'Indian Rupee (₹)' },
  USD: { symbol: '$', locale: 'en-US', label: 'US Dollar ($)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'British Pound (£)' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'Euro (€)' },
  AED: { symbol: 'د.إ', locale: 'en-AE', label: 'UAE Dirham (د.إ)' },
  SGD: { symbol: 'S$', locale: 'en-SG', label: 'Singapore Dollar (S$)' },
  CAD: { symbol: 'C$', locale: 'en-CA', label: 'Canadian Dollar (C$)' },
  AUD: { symbol: 'A$', locale: 'en-AU', label: 'Australian Dollar (A$)' },
};

export const COLOR_THEME_PALETTES: ReadonlyArray<{
  id: ColorTheme;
  label: string;
  swatch: string;
  premiumOnly?: boolean;
}> = [
  { id: 'sage', label: 'Sage Green', swatch: '#4a6b5d' },
  { id: 'blue', label: 'Ocean Blue', swatch: '#2b5f8c' },
  { id: 'purple', label: 'Royal Plum', swatch: '#6b4c8c', premiumOnly: true },
  { id: 'pink', label: 'Rose Petal', swatch: '#a64d79', premiumOnly: true },
  { id: 'orange', label: 'Warm Terracotta', swatch: '#b85d2d', premiumOnly: true },
];
