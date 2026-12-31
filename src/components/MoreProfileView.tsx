import React, { useRef, useState } from 'react';
import {
  Award,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Crown,
  Download,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Lock,
  LogOut,
  Palette,
  RotateCcw,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  COLOR_THEME_PALETTES,
  CURRENCY_META,
  CurrencyCode,
  DateFormatOption,
  FontSizeOption,
  LANGUAGE_OPTIONS,
  ThemeMode,
} from '../types/settings';
import { BudgetStateSnapshot, FamilyMember, HouseholdConfig } from '../types/budget';
import { AssistantStateSnapshot } from '../types/assistant';
import {
  buildTransactionsCsv,
  formatLiveClockTime,
  formatLiveDateLabel,
  validatePinCode,
} from '../utils/settingsEngine';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { useLiveClock } from '../hooks/useLiveClock';
import { PWAInstallButton } from './PWAInstallButton';
import { AboutBudgetBloomView } from './AboutBudgetBloomView';

export type MoreSection =
  | 'menu'
  | 'personalize'
  | 'profile'
  | 'family'
  | 'appearance'
  | 'language'
  | 'currency'
  | 'notifications'
  | 'privacy'
  | 'general'
  | 'help'
  | 'about'
  | 'premium';

interface MoreProfileViewProps {
  household: HouseholdConfig;
  members: FamilyMember[];
  fullBudgetState: BudgetStateSnapshot;
  assistantState: AssistantStateSnapshot;
  isSignedIn: boolean;
  userEmail?: string | null;
  userName?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateHousehold: (name: string, income: number, savingsPct: number) => Promise<void>;
  onRestoreBackup: (budget: BudgetStateSnapshot, assistant: AssistantStateSnapshot) => void;
  onClearAllData: () => void;
  onResetDemo: () => void;
  onOpenShare: () => void;
  onOpenRewards: () => void;
  onOpenHome?: () => void;
  onOpenExcel?: () => void;
  onSyncRealTime?: () => void;
  activeSection?: MoreSection;
  onSectionChange?: (section: MoreSection) => void;
}

export function MoreProfileView({
  household,
  members,
  fullBudgetState,
  assistantState,
  isSignedIn,
  userEmail,
  userName,
  onSignIn,
  onSignOut,
  onUpdateHousehold,
  onRestoreBackup,
  onClearAllData,
  onResetDemo,
  onOpenShare,
  onOpenRewards,
  onOpenHome,
  onOpenExcel,
  onSyncRealTime,
  activeSection,
  onSectionChange,
}: MoreProfileViewProps) {
  const {
    settings,
    updateSettings,
    updateDashboardCard,
    updateNotificationPref,
    resetSettings,
    t,
    lockApp,
    incomes,
    replaceIncomes,
    resetIncomes,
  } = useAppSettings();

  const { now: liveNow } = useLiveClock(true, 1000);
  const [internalSection, setInternalSection] = useState<MoreSection>('menu');
  const section = activeSection ?? internalSection;
  const setSection = (next: MoreSection) => {
    if (onSectionChange) {
      onSectionChange(next);
    } else {
      setInternalSection(next);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const [hhName, setHhName] = useState(household.name);
  const [hhIncome, setHhIncome] = useState(String(household.monthlyIncome));
  const [hhSavings, setHhSavings] = useState(String(household.savingsTargetPct));
  const [profileSaved, setProfileSaved] = useState(false);

  const [pinDraft, setPinDraft] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const inc = Number(hhIncome);
    const pct = Number(hhSavings);
    if (!hhName.trim() || !Number.isFinite(inc) || inc < 0 || !Number.isFinite(pct) || pct < 0 || pct > 90) {
      return;
    }
    await onUpdateHousehold(hhName.trim(), inc, pct);
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2000);
  };

  const handleExportJsonBackup = () => {
    const payload = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      budgetState: fullBudgetState,
      assistantState,
      incomes,
      settings: { ...settings, pinCode: '' }, // Never write plaintext PIN into downloadable file
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `budgetbloom-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('Backup JSON downloaded (PIN omitted for security).');
  };

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(fullBudgetState.expenses, incomes);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `budgetbloom-data-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('CSV exported successfully.');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed?.budgetState?.household && parsed?.assistantState?.shoppingItems) {
          onRestoreBackup(parsed.budgetState, parsed.assistantState);
          if (Array.isArray(parsed.incomes)) replaceIncomes(parsed.incomes);
          setBackupMsg('Backup restored successfully!');
        } else {
          setBackupMsg('Invalid backup file structure.');
        }
      } catch {
        setBackupMsg('Could not read JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSavePin = () => {
    if (!validatePinCode(pinDraft)) {
      setPinMsg('Enter exactly 4 numeric digits.');
      return;
    }
    updateSettings({ pinEnabled: true, pinCode: pinDraft });
    setPinDraft('');
    setPinMsg('PIN lock enabled! Tap Lock App Now to test.');
  };

  const settingsOrder: Array<{ id: Exclude<MoreSection, 'menu'>; label: string; emoji: string }> = [
    { id: 'personalize', label: 'Personalize', emoji: '✨' },
    { id: 'appearance', label: t('catAppearance'), emoji: '🎨' },
    { id: 'language', label: t('catLanguage'), emoji: '🌐' },
    { id: 'currency', label: t('catCurrency'), emoji: '💱' },
    { id: 'notifications', label: t('catNotifications'), emoji: '🔔' },
    { id: 'privacy', label: t('catPrivacy'), emoji: '🔒' },
    { id: 'general', label: t('catGeneral'), emoji: '🕒' },
    { id: 'profile', label: t('myProfile'), emoji: '👤' },
    { id: 'family', label: t('familySettings'), emoji: '👨‍👩‍👧' },
    { id: 'help', label: t('helpSupport'), emoji: '❓' },
    { id: 'about', label: 'About BudgetBloom', emoji: 'ℹ️' },
    { id: 'premium', label: 'Premium', emoji: '👑' },
  ];

  const activeOrderIdx = settingsOrder.findIndex((item) => item.id === section);
  const prevSection = activeOrderIdx > 0 ? settingsOrder[activeOrderIdx - 1] : null;
  const nextSection =
    activeOrderIdx >= 0 && activeOrderIdx < settingsOrder.length - 1
      ? settingsOrder[activeOrderIdx + 1]
      : null;

  const settingsRows: Array<{
    id: MoreSection | 'share' | 'rewards' | 'excel';
    title: string;
    desc: string;
    emoji: string;
    Icon: React.ComponentType<{ className?: string }>;
    tint: string;
  }> = [
    { id: 'appearance', emoji: '🎨', title: t('catAppearance'), desc: t('catAppearanceDesc'), Icon: Palette, tint: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
    { id: 'language', emoji: '🌐', title: t('catLanguage'), desc: t('catLanguageDesc'), Icon: Globe, tint: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
    { id: 'currency', emoji: '💱', title: t('catCurrency'), desc: t('catCurrencyDesc'), Icon: Wallet, tint: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
    { id: 'notifications', emoji: '🔔', title: t('catNotifications'), desc: t('catNotificationsDesc'), Icon: Bell, tint: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' },
    { id: 'excel', emoji: '📊', title: 'Excel Files', desc: 'Open, preview, import & export .xlsx spreadsheets', Icon: Download, tint: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
    { id: 'share', emoji: '📤', title: t('catShare'), desc: t('catShareDesc'), Icon: Share2, tint: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300' },
    { id: 'privacy', emoji: '🔒', title: t('catPrivacy'), desc: t('catPrivacyDesc'), Icon: Shield, tint: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
    { id: 'general', emoji: '🕒', title: t('catGeneral'), desc: 'Real-time clock, 12h/24h format, date & reset', Icon: Sliders, tint: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
    { id: 'about', emoji: 'ℹ️', title: 'About BudgetBloom', desc: 'Mission, key features, privacy & version 2.0.0', Icon: HelpCircle, tint: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
    { id: 'premium', emoji: '👑', title: t('catPremium'), desc: t('catPremiumDesc'), Icon: Crown, tint: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200' },
  ];

  const handleSyncNow = () => {
    updateSettings({ useRealTime: true });
    onSyncRealTime?.();
  };

  const renderLiveClockCard = (compactCard = false) => (
    <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>⏰ Live Real Time</span>
            </span>
            {settings.useRealTime ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                Live
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full">
                Manual
              </span>
            )}
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100 leading-tight">
            {formatLiveClockTime(liveNow, settings.timeFormat, settings.showSeconds)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            📅 {formatLiveDateLabel(liveNow, settings.dateFormat)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncNow}
          className="px-3 py-1.5 text-xs font-semibold bb-soft-bg rounded-xl hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
        >
          🔄 Sync Now
        </button>
      </div>

      <div className={`flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 ${compactCard ? '' : 'sm:gap-2.5'}`}>
        <button
          type="button"
          onClick={() => updateSettings({ useRealTime: !settings.useRealTime })}
          aria-pressed={settings.useRealTime}
          className={`flex-1 min-w-[116px] px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
            settings.useRealTime
              ? 'bb-btn-primary border-transparent'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          {settings.useRealTime ? '🟢 Real Time ON' : '⏸️ Real Time OFF'}
        </button>

        <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
          {(['12h', '24h'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => updateSettings({ timeFormat: fmt })}
              aria-pressed={settings.timeFormat === fmt}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                settings.timeFormat === fmt
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {fmt.toUpperCase()}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => updateSettings({ showSeconds: !settings.showSeconds })}
          aria-pressed={settings.showSeconds}
          className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
            settings.showSeconds
              ? 'border-[var(--bb-primary)] bb-text-primary bg-emerald-50/50 dark:bg-emerald-950/30'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          {settings.showSeconds ? '⏱️ Sec ON' : '⏱️ Sec OFF'}
        </button>
      </div>
    </section>
  );

  const Toggle = ({
    checked,
    onChange,
    label,
  }: {
    checked: boolean;
    onChange: (val: boolean) => void;
    label: string;
  }) => (
    <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
      <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
          checked ? 'bg-[var(--bb-primary)]' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );

  const renderBack = (title: string, emoji = '⚙️') => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSection('menu')}
          aria-label="Back to Settings"
          className="h-9 px-3 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Settings</span>
        </button>
        <button
          type="button"
          onClick={() => setSection(nextSection ? nextSection.id : 'menu')}
          aria-label={nextSection ? `Next: ${nextSection.label}` : 'Done — Back to Settings'}
          className="h-9 px-3 text-xs font-semibold rounded-xl bb-soft-bg hover:opacity-90 inline-flex items-center gap-1 shrink-0 transition-opacity"
        >
          <span>{nextSection ? 'Next' : 'Done'}</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 px-0.5">
        <span aria-hidden="true" className="mr-2">{emoji}</span>
        {title}
      </h2>
    </div>
  );

  const renderSectionPager = () => {
    if (section === 'menu') return null;
    return (
      <nav
        aria-label="Settings page navigation"
        className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800"
      >
        <button
          type="button"
          onClick={() => setSection('menu')}
          className="flex-1 min-w-0 px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[var(--bb-primary)] text-left flex items-center gap-2 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Back</span>
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
              ⚙️ Settings
            </span>
          </div>
        </button>

        <span className="text-[11px] font-semibold text-slate-400 tabular-nums shrink-0 px-1">
          {activeOrderIdx + 1}/{settingsOrder.length}
        </span>

        <button
          type="button"
          onClick={() => setSection(nextSection ? nextSection.id : 'menu')}
          className="flex-1 min-w-0 px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[var(--bb-primary)] text-right flex items-center justify-end gap-2 transition-colors"
        >
          <div className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Next</span>
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
              {nextSection ? `${nextSection.emoji} ${nextSection.label}` : '⚙️ Settings'}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
        </button>
      </nav>
    );
  };

  return (
    <div className={`space-y-6 ${section === 'about' ? 'w-full' : 'max-w-4xl'}`}>
      {section === 'menu' && (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                ⚙️ {t('moreTitle')}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{t('moreSubtitle')}</p>
            </div>
            <PWAInstallButton />
          </div>

          {/* Live Real-Time Clock Card */}
          {renderLiveClockCard(true)}

          {/* Signature Featured Card: Personalize My BudgetBloom */}
          <button
            type="button"
            onClick={() => setSection('personalize')}
            className="w-full text-left bb-hero-card text-white rounded-3xl p-5 sm:p-6 shadow-md flex items-center justify-between gap-4 active:scale-[0.99] transition-all"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
                <span>✨ Featured</span>
              </div>
              <h3 className="font-display text-xl font-bold">🌸 {t('personalizeTitle')}</h3>
              <p className="text-xs sm:text-sm text-emerald-50/90">{t('personalizeDesc')}</p>
            </div>
            <ChevronRight className="w-6 h-6 text-white/80 shrink-0" />
          </button>

          {/* Profile & Quick Access Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setSection('profile')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
            >
              <span aria-hidden="true" className="text-xl block leading-none">👤</span>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('myProfile')}</p>
              <p className="text-[11px] text-slate-500 truncate">{household.name}</p>
            </button>

            <button
              type="button"
              onClick={onOpenRewards}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
            >
              <span aria-hidden="true" className="text-xl block leading-none">🏆</span>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('rewardsChallenges')}</p>
              <p className="text-[11px] text-slate-500 tabular-nums">{household.points} pts</p>
            </button>

            <button
              type="button"
              onClick={() => setSection('family')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
            >
              <span aria-hidden="true" className="text-xl block leading-none">👨‍👩‍👧</span>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('familySettings')}</p>
              <p className="text-[11px] text-slate-500 tabular-nums">{members.length} members</p>
            </button>

            <button
              type="button"
              onClick={() => setSection('help')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
            >
              <span aria-hidden="true" className="text-xl block leading-none">💡</span>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('helpSupport')}</p>
              <p className="text-[11px] text-slate-500">FAQs & Tips</p>
            </button>
          </div>

          {/* Categorized Settings List matching recommended design */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              🛠️ {t('appSettings')}
            </h3>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {settingsRows.map(({ id, emoji, title, desc, tint }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id === 'share') {
                      onOpenShare();
                    } else if (id === 'rewards') {
                      onOpenRewards();
                    } else if (id === 'excel') {
                      onOpenExcel?.();
                    } else {
                      setSection(id);
                    }
                  }}
                  className="w-full px-4 sm:px-5 py-4 text-left flex items-center gap-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-lg ${tint}`} aria-hidden="true">
                    {emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{desc}</p>
                  </div>
                  {id === 'premium' && settings.isPremium && (
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mr-1">
                      {t('activePlan')}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </section>

          {/* Quick Privacy Toggle Strip */}
          <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-5 py-3">
            <div className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
              {settings.hideAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{t('hideAmounts')}</span>
            </div>
            <button
              type="button"
              onClick={() => updateSettings({ hideAmounts: !settings.hideAmounts })}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl ${
                settings.hideAmounts
                  ? 'bb-btn-primary'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {settings.hideAmounts ? 'Hidden' : 'Visible'}
            </button>
          </div>
        </>
      )}

      {/* PERSONALIZE MY BUDGETBLOOM */}
      {section === 'personalize' && (
        <div className="space-y-5">
          {renderBack(t('personalizeTitle'), '✨')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-6">
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">{t('colorTheme')}</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {COLOR_THEME_PALETTES.map((pal) => {
                  const locked = Boolean(pal.premiumOnly && !settings.isPremium);
                  const active = settings.colorTheme === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          setSection('premium');
                        } else {
                          updateSettings({ colorTheme: pal.id });
                        }
                      }}
                      className={`p-3 rounded-2xl border text-left space-y-2 transition-all ${
                        active
                          ? 'border-[var(--bb-primary)] ring-2 ring-[var(--bb-primary)]/20 bg-slate-50 dark:bg-slate-800/60'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="w-6 h-6 rounded-full" style={{ backgroundColor: pal.swatch }} />
                        {active && <Check className="w-4 h-4 bb-text-primary" />}
                        {locked && !active && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                      </div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{pal.label}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">{t('themeMode')}</p>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateSettings({ themeMode: m })}
                      className={`py-2 text-xs font-semibold rounded-lg ${
                        settings.themeMode === m ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m === 'light' ? '☀️ ' : m === 'dark' ? '🌙 ' : '💻 '}
                      {t(m)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">{t('dashboardLayout')}</p>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  {(['detailed', 'compact'] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => updateSettings({ dashboardLayout: l })}
                      className={`py-2 text-xs font-semibold rounded-lg ${
                        settings.dashboardLayout === l ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t(l)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">{t('catLanguage')}</label>
                <select
                  value={settings.language}
                  onChange={(e) => updateSettings({ language: e.target.value as typeof settings.language })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>{l.nativeLabel} ({l.label})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">{t('catCurrency')}</label>
                <select
                  value={settings.currency}
                  onChange={(e) => updateSettings({ currency: e.target.value as CurrencyCode })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                    <option key={code} value={code}>{CURRENCY_META[code].label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
              <p className="text-xs font-semibold text-slate-500 py-2">{t('customizeCards')}</p>
              <Toggle label="Income / Expenses / Daily Avg Tiles" checked={settings.dashboardCards.summaryTiles} onChange={(v) => updateDashboardCard('summaryTiles', v)} />
              <Toggle label="Budget Usage Bars" checked={settings.dashboardCards.budgetUsage} onChange={(v) => updateDashboardCard('budgetUsage', v)} />
              <Toggle label="Smart Money Tips" checked={settings.dashboardCards.smartTips} onChange={(v) => updateDashboardCard('smartTips', v)} />
              <Toggle label="Daily / Weekly Spending Summary" checked={settings.dashboardCards.dailyDiary} onChange={(v) => updateDashboardCard('dailyDiary', v)} />
              <Toggle label="Upcoming Bills & Reminders" checked={settings.dashboardCards.upcomingReminders} onChange={(v) => updateDashboardCard('upcomingReminders', v)} />
              <Toggle label="Quick Add: Buy / Need / Want / Luxury" checked={settings.dashboardCards.quickTiers} onChange={(v) => updateDashboardCard('quickTiers', v)} />
              <Toggle label="Recent Transactions" checked={settings.dashboardCards.recentTransactions} onChange={(v) => updateDashboardCard('recentTransactions', v)} />
            </div>
          </section>
        </div>
      )}

      {/* APPEARANCE */}
      {section === 'appearance' && (
        <div className="space-y-5">
          {renderBack(t('catAppearance'), '🎨')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">{t('themeMode')}</p>
              <div className="grid grid-cols-3 gap-2">
                {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateSettings({ themeMode: m })}
                    className={`py-2.5 text-sm font-semibold rounded-xl border ${
                      settings.themeMode === m ? 'bb-btn-primary border-transparent' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {m === 'light' ? '☀️ ' : m === 'dark' ? '🌙 ' : '💻 '}
                    {t(m)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">{t('fontSize')}</p>
              <div className="grid grid-cols-3 gap-2">
                {(['small', 'medium', 'large'] as FontSizeOption[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => updateSettings({ fontSize: f })}
                    className={`py-2.5 text-sm font-semibold rounded-xl border ${
                      settings.fontSize === f ? 'bb-btn-primary border-transparent' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t(f)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSection('personalize')}
              className="w-full py-2.5 text-xs font-semibold bb-soft-bg rounded-xl"
            >
              Open Full Theme & Card Personalizer →
            </button>
          </section>
        </div>
      )}

      {/* LANGUAGE */}
      {section === 'language' && (
        <div className="space-y-5">
          {renderBack(t('catLanguage'), '🌐')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 divide-y divide-slate-100 dark:divide-slate-800">
            {LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => updateSettings({ language: lang.code })}
                className="w-full py-4 px-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl"
              >
                <div className="text-left">
                  <p className="text-base font-semibold text-slate-900 dark:text-slate-100">{lang.nativeLabel}</p>
                  <p className="text-xs text-slate-500">{lang.label}</p>
                </div>
                {settings.language === lang.code && <Check className="w-5 h-5 bb-text-primary" />}
              </button>
            ))}
          </section>
        </div>
      )}

      {/* CURRENCY */}
      {section === 'currency' && (
        <div className="space-y-5">
          {renderBack(t('catCurrency'), '💱')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 divide-y divide-slate-100 dark:divide-slate-800">
            {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => updateSettings({ currency: code })}
                className="w-full py-3.5 px-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl"
              >
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {CURRENCY_META[code].label}
                </span>
                {settings.currency === code && <Check className="w-5 h-5 bb-text-primary" />}
              </button>
            ))}
          </section>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {section === 'notifications' && (
        <div className="space-y-5">
          {renderBack(t('catNotifications'), '🔔')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl px-6 py-2 divide-y divide-slate-100 dark:divide-slate-800">
            <Toggle label="Daily Expense Reminders" checked={settings.notifications.dailyExpenseReminder} onChange={(v) => updateNotificationPref('dailyExpenseReminder', v)} />
            <Toggle label="Budget Alerts (50% / 75% / 90% / 100%)" checked={settings.notifications.budgetAlerts} onChange={(v) => updateNotificationPref('budgetAlerts', v)} />
            <Toggle label="Bill Payment Reminders (1 day before & due date)" checked={settings.notifications.billReminders} onChange={(v) => updateNotificationPref('billReminders', v)} />
            <Toggle label="Purchase Reminders" checked={settings.notifications.purchaseReminders} onChange={(v) => updateNotificationPref('purchaseReminders', v)} />
            <Toggle label="Savings Challenges" checked={settings.notifications.savingsChallenges} onChange={(v) => updateNotificationPref('savingsChallenges', v)} />
            <Toggle label="Rewards Notifications" checked={settings.notifications.rewardsNotifications} onChange={(v) => updateNotificationPref('rewardsNotifications', v)} />
            <Toggle label="Weekly & Monthly Reports" checked={settings.notifications.weeklyMonthlyReports} onChange={(v) => updateNotificationPref('weeklyMonthlyReports', v)} />
          </section>
        </div>
      )}

      {/* PRIVACY & SECURITY */}
      {section === 'privacy' && (
        <div className="space-y-5">
          {renderBack(t('catPrivacy'), '🔒')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <Toggle label={t('hideAmounts')} checked={settings.hideAmounts} onChange={(v) => updateSettings({ hideAmounts: v })} />
              <Toggle label={t('biometricLock')} checked={settings.biometricEnabled} onChange={(v) => updateSettings({ biometricEnabled: v })} />
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('appPinLock')}</p>
                {settings.pinEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      updateSettings({ pinEnabled: false, pinCode: '' });
                      setPinMsg('PIN lock turned off.');
                    }}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Disable PIN
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4-digit PIN"
                  className="flex-1 px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
                <button
                  type="button"
                  onClick={handleSavePin}
                  className="px-4 py-2 text-xs font-semibold bb-btn-primary rounded-xl whitespace-nowrap"
                >
                  {settings.pinEnabled ? 'Update PIN' : 'Set PIN'}
                </button>
              </div>
              {settings.pinEnabled && (
                <button
                  type="button"
                  onClick={lockApp}
                  className="text-xs font-semibold bb-text-primary hover:underline inline-flex items-center gap-1"
                >
                  <Lock className="w-3.5 h-3.5" /> Lock App Now
                </button>
              )}
              {pinMsg && <p className="text-xs text-slate-600 dark:text-slate-400">{pinMsg}</p>}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={handleExportJsonBackup}
                className="py-2.5 px-3 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> {t('backupData')}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-3 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> {t('restoreData')}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="py-2.5 px-3 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> {t('exportCsv')}
              </button>
              <button
                type="button"
                onClick={() => onOpenExcel?.()}
                className="py-2.5 px-3 text-xs font-semibold rounded-xl bb-btn-primary inline-flex items-center justify-center gap-1.5"
              >
                <span>📊 Excel (.xlsx)</span>
              </button>
              <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
            </div>
            {backupMsg && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{backupMsg}</p>}

            <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <button type="button" onClick={() => setPolicyModal('privacy')} className="underline text-slate-600 dark:text-slate-300">
                {t('privacyPolicy')}
              </button>
              <button type="button" onClick={() => setPolicyModal('terms')} className="underline text-slate-600 dark:text-slate-300">
                {t('termsConditions')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(true)}
                className="ml-auto font-semibold text-rose-600 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> {t('deleteAllData')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* GENERAL SETTINGS */}
      {section === 'general' && (
        <div className="space-y-5">
          {renderBack(t('catGeneral'), '🕒')}
          {renderLiveClockCard(false)}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">{t('dateFormat')}</label>
              <select
                value={settings.dateFormat}
                onChange={(e) => updateSettings({ dateFormat: e.target.value as DateFormatOption })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (19/12/2026)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (12/19/2026)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-19)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">{t('firstDayOfWeek')}</label>
                <select
                  value={settings.firstDayOfWeek}
                  onChange={(e) => updateSettings({ firstDayOfWeek: e.target.value as 'sunday' | 'monday' })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="monday">Monday</option>
                  <option value="sunday">Sunday</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">{t('budgetStartDate')}</label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={settings.budgetStartDay}
                  onChange={(e) => updateSettings({ budgetStartDay: Math.max(1, Math.min(28, Number(e.target.value) || 1)) })}
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={resetSettings}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {t('resetSettings')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  resetIncomes();
                }}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                {t('resetDemo')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSection('about')}
              className="text-xs font-medium bb-text-primary hover:underline underline-offset-4 pt-1 inline-flex items-center gap-1"
            >
              <span>About BudgetBloom · Smart Spending. Happy Family. · Version 2.0.0</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </section>
        </div>
      )}

      {/* PROFILE */}
      {section === 'profile' && (
        <div className="space-y-5">
          {renderBack(t('myProfile'), '👤')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Household / Profile Name</label>
                <input value={hhName} onChange={(e) => setHhName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">{t('monthlyIncome')}</label>
                  <input type="number" min="0" value={hhIncome} onChange={(e) => setHhIncome(e.target.value)} className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Savings Target (%)</label>
                  <input type="number" min="0" max="90" value={hhSavings} onChange={(e) => setHhSavings(e.target.value)} className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 text-sm font-semibold bb-btn-primary rounded-xl">
                {profileSaved ? 'Saved!' : t('save')}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs text-slate-500">
                {isSignedIn ? `Signed in as ${userName || userEmail || 'Family Account'} (Cloud Sync Active)` : 'Using single-phone local storage'}
              </div>
              {isSignedIn ? (
                <button type="button" onClick={onSignOut} className="px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-xl inline-flex items-center gap-1.5">
                  <LogOut className="w-3.5 h-3.5" /> {t('signOut')}
                </button>
              ) : (
                <button type="button" onClick={onSignIn} className="px-4 py-2 text-xs font-semibold bb-soft-bg rounded-xl inline-flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5" /> {t('signInGoogle')}
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* FAMILY SETTINGS */}
      {section === 'family' && (
        <div className="space-y-5">
          {renderBack(t('familySettings'), '👨‍👩‍👧')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <div key={m.id} className="py-3.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.name}</p>
                  <p className="text-xs text-slate-500">{m.role === 'parent' ? 'Family Organizer' : 'Family Member'}</p>
                </div>
                <span className="text-xs font-medium text-slate-500">{household.name}</span>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* HELP & SUPPORT */}
      {section === 'help' && (
        <div className="space-y-5">
          {renderBack(t('helpSupport'), '❓')}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">How do I track a daily expense?</h3>
              <p className="text-xs mt-1">Tap Add Expense on Home or Money, pick a quick preset or enter your amount, tag BUY/NEED/WANT/LUXURY, and save.</p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Where is my data stored?</h3>
              <p className="text-xs mt-1">By default your records and settings stay saved privately on your phone. Sign in with Google for optional cloud backup or export a JSON backup anytime.</p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Are Health Reminders medical advice?</h3>
              <p className="text-xs mt-1">No. Medicine and doctor reminders are purely scheduling tools to help you stay organized and never provide medical advice.</p>
            </div>
          </section>
        </div>
      )}

      {/* ABOUT BUDGETBLOOM */}
      {section === 'about' && (
        <div className="space-y-5">
          {renderBack('About BudgetBloom', 'ℹ️')}
          <AboutBudgetBloomView
            onGoHome={() => onOpenHome?.()}
            onOpenShare={onOpenShare}
            onOpenPrivacy={() => setSection('privacy')}
            onOpenHelp={() => setSection('help')}
            onOpenExcel={onOpenExcel}
          />
        </div>
      )}

      {/* PREMIUM SUBSCRIPTION */}
      {section === 'premium' && (
        <div className="space-y-5">
          {renderBack(t('premiumPlan'), '👑')}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t('freePlan')}</h3>
                {!settings.isPremium && <span className="text-xs font-semibold bb-text-primary">{t('activePlan')}</span>}
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Basic expense & income tracking</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Monthly budget & 50–100% alerts</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Grocery & household shopping lists</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Bill, calendar, health & home reminders</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Sage Green & Ocean Blue themes</li>
              </ul>
            </div>

            <div className="bb-hero-card text-white rounded-3xl p-6 space-y-4 shadow-md">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold inline-flex items-center gap-1.5">
                  <Crown className="w-5 h-5 text-amber-300" /> Premium
                </h3>
                {settings.isPremium && <span className="text-xs font-semibold text-emerald-200">{t('activePlan')}</span>}
              </div>
              <ul className="space-y-2 text-xs text-emerald-50">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-300" /> Royal Plum, Rose Petal & Terracotta themes</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-300" /> Advanced yearly reports & PDF print exports</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-300" /> Smart data-backed money suggestions</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-300" /> Family sharing previews & full backup suite</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-300" /> Advanced savings challenges & customization</li>
              </ul>
              <button
                type="button"
                onClick={() => updateSettings({ isPremium: !settings.isPremium })}
                className="w-full py-2.5 px-4 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-emerald-50 transition-colors"
              >
                {settings.isPremium ? 'Switch back to Free Preview' : 'Enable Premium Preview (Free Local Demo)'}
              </button>
              <p className="text-[11px] text-emerald-100/80">
                Local preview toggle — no payment is charged. Core features always remain free.
              </p>
            </div>
          </div>
        </div>
      )}

      {renderSectionPager()}

      {/* Privacy Policy / Terms Modal */}
      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {policyModal === 'privacy' ? t('privacyPolicy') : t('termsConditions')}
              </h3>
              <button type="button" onClick={() => setPolicyModal(null)} className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {policyModal === 'privacy'
                ? 'BudgetBloom keeps your settings, shopping lists, reminders, and local ledger on your device by default. Financial reports are never shared without your explicit preview confirmation. You may export or delete local records at any time.'
                : 'BudgetBloom is provided as a personal family budgeting and reminder utility. Always verify bill due dates, financial totals, and medical schedules independently.'}
            </p>
          </div>
        </div>
      )}

      {/* Confirm Delete All Local Data */}
      {confirmWipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{t('deleteAllData')}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This will permanently remove all locally stored transactions, budgets, shopping lists, and reminders on this device. Export a JSON backup first if you want to keep a copy.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmWipe(false)} className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800">
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  resetIncomes();
                  setConfirmWipe(false);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700"
              >
                {t('delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
