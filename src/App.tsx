import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Mic, Plus, Undo2, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { MoneyHubView, MoneySubTab } from './components/MoneyHubView';
import { PlannerView } from './components/PlannerView';
import { FamilyAssistantView } from './components/FamilyAssistantView';
import { MoreProfileView, MoreSection } from './components/MoreProfileView';
import { LogExpenseModal } from './components/LogExpenseModal';
import { AddIncomeModal } from './components/AddIncomeModal';
import { PriorityTierModal, TierEntryMode } from './components/PriorityTierModal';
import { ShareSheetModal, ShareTopic } from './components/ShareSheetModal';
import { VoiceNoteModal } from './components/VoiceNoteModal';
import { AskAIModal } from './components/AskAIModal';
import { ExcelModal } from './components/ExcelModal';
import { MonthYearTimePicker } from './components/MonthYearTimePicker';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PinLockOverlay } from './components/PinLockOverlay';
import { AppSettingsProvider, useAppSettings } from './contexts/AppSettingsContext';
import { useBudgetStore } from './hooks/useBudgetStore';
import { useFamilyAssistantStore } from './hooks/useFamilyAssistantStore';
import { useFeaturesStore } from './hooks/useFeaturesStore';
import { Expense, NavTab, PurchasePriority } from './types/budget';
import { IncomeEntry } from './types/settings';
import { generateSmartMoneySuggestions, getDaysUntilDate } from './utils/assistantEngine';
import { formatMonthLabel } from './utils/budgetEngine';
import {
  computeCheckInStreak,
  computeDebtPlan,
  computeEmergencyFundStats,
  computeNoSpendStats,
  summarizeSubscriptions,
} from './utils/featuresEngine';

function BudgetBloomShell() {
  const { settings, updateSettings, t, incomes, addIncome, updateIncome } = useAppSettings();
  const store = useBudgetStore();
  const assistantStore = useFamilyAssistantStore({
    onAwardPoints: (delta, msg) => {
      void store.awardPoints(delta, msg);
    },
  });
  const featuresStore = useFeaturesStore({
    onAwardPoints: (delta, msg) => {
      void store.awardPoints(delta, msg);
    },
  });

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [moneySubTab, setMoneySubTab] = useState<MoneySubTab>('transactions');
  const [moreSection, setMoreSection] = useState<MoreSection>('menu');
  const [navHistory, setNavHistory] = useState<{
    items: Array<{ tab: NavTab; sub?: MoneySubTab }>;
    index: number;
  }>({ items: [{ tab: 'home' }], index: 0 });
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseModalCategory, setExpenseModalCategory] = useState<string | undefined>(undefined);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<IncomeEntry | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareTopic, setShareTopic] = useState<ShareTopic>('app');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [askAIOpen, setAskAIOpen] = useState(false);
  const [excelModalOpen, setExcelModalOpen] = useState(false);

  const [tierModal, setTierModal] = useState<{
    open: boolean;
    priority: PurchasePriority;
    mode: TierEntryMode;
  }>({ open: false, priority: 'BUY', mode: 'planned' });

  const openLogModal = (defaultCategory?: string) => {
    setEditingExpense(null);
    setExpenseModalCategory(defaultCategory);
    setExpenseModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseModalCategory(expense.category);
    setExpenseModalOpen(true);
  };

  const openAddIncome = () => {
    setEditingIncome(null);
    setIncomeModalOpen(true);
  };

  const openEditIncome = (inc: IncomeEntry) => {
    setEditingIncome(inc);
    setIncomeModalOpen(true);
  };

  const openShare = (topic: ShareTopic = 'app') => {
    setShareTopic(topic);
    setShareOpen(true);
  };

  const openPriorityModal = (priority: PurchasePriority, mode: TierEntryMode = 'planned') => {
    setTierModal({ open: true, priority, mode });
  };

  const handleSelectTab = (tab: NavTab, sub?: MoneySubTab) => {
    if (tab === 'money' && sub) {
      setMoneySubTab(sub);
    }
    if (tab === 'more') {
      setMoreSection('menu');
    }
    setActiveTab(tab);
    setNavHistory((prev) => {
      const current = prev.items[prev.index];
      if (current && current.tab === tab && current.sub === sub) {
        return prev;
      }
      const nextItems = prev.items.slice(0, prev.index + 1);
      nextItems.push({ tab, sub });
      const trimmed = nextItems.slice(-20);
      return { items: trimmed, index: trimmed.length - 1 };
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const isInSettingsSubpage = activeTab === 'more' && moreSection !== 'menu';
  const canGoBack = isInSettingsSubpage || navHistory.index > 0;
  const canGoForward = navHistory.index < navHistory.items.length - 1;

  const handleGoBack = () => {
    if (isInSettingsSubpage) {
      setMoreSection('menu');
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (navHistory.index <= 0) return;
    const nextIdx = navHistory.index - 1;
    const target = navHistory.items[nextIdx];
    setNavHistory((prev) => ({ ...prev, index: nextIdx }));
    if (target.tab === 'money' && target.sub) setMoneySubTab(target.sub);
    if (target.tab === 'more') setMoreSection('menu');
    setActiveTab(target.tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleGoForward = () => {
    if (!canGoForward) return;
    const nextIdx = navHistory.index + 1;
    const target = navHistory.items[nextIdx];
    setNavHistory((prev) => ({ ...prev, index: nextIdx }));
    if (target.tab === 'money' && target.sub) setMoneySubTab(target.sub);
    if (target.tab === 'more') setMoreSection('menu');
    setActiveTab(target.tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSyncRealTime = () => {
    const now = new Date();
    const mk = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const t24 = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    store.setActiveMonthKey(mk);
    store.setActiveTime(t24);
  };

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'home', label: t('navHome') },
    { id: 'money', label: t('navMoney') },
    { id: 'shop', label: t('navShop') },
    { id: 'planner', label: t('navPlanner') },
    { id: 'more', label: t('navMore') },
  ];

  const categoryRemainingMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of store.summary.categoryBreakdown) {
      map.set(row.category, row.remaining);
    }
    return map;
  }, [store.summary.categoryBreakdown]);

  const upcomingCounts = useMemo(() => {
    const bills = assistantStore.assistant.bills.filter(
      (b) => !b.paidForMonth && getDaysUntilDate(b.dueDate, store.todayDate) <= 7,
    ).length;
    const events = assistantStore.assistant.calendarEvents.filter((e) => {
      const d = getDaysUntilDate(e.date, store.todayDate);
      return d >= 0 && d <= 7;
    }).length;
    const home = assistantStore.assistant.homeMaintenance.filter(
      (m) => getDaysUntilDate(m.nextDueDate, store.todayDate) <= 7,
    ).length;
    return { bills, events, home };
  }, [assistantStore.assistant, store.todayDate]);

  const topSuggestion = useMemo(
    () =>
      generateSmartMoneySuggestions(
        store.state.expenses,
        store.summary,
        assistantStore.assistant.priceMemory,
        store.summary.monthKey,
      )[0],
    [store.state.expenses, store.summary, assistantStore.assistant.priceMemory],
  );

  const aiSnapshot = useMemo<Record<string, unknown>>(() => {
    const subSummary = summarizeSubscriptions(featuresStore.features.subscriptions, store.todayDate);
    const checkInStreak = computeCheckInStreak(featuresStore.features.dailyCheckIns, store.todayDate);
    const noSpendStats = computeNoSpendStats(featuresStore.features.noSpendChallenge, store.todayDate);
    const emergencyStats = computeEmergencyFundStats(featuresStore.features.emergencyFund);
    const debtPlan = computeDebtPlan(featuresStore.features.debts, 'avalanche');

    const topCategories = [...store.summary.categoryBreakdown]
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 6)
      .map((c) => ({
        category: c.category,
        spent: c.spent,
        limit: c.budgetLimit,
        remaining: c.remaining,
        usagePct: Math.round(c.pctUsed),
      }));

    const unpaidBills = assistantStore.assistant.bills
      .filter((b) => !b.paidForMonth)
      .slice(0, 6)
      .map((b) => ({
        name: b.title,
        amount: b.amount,
        dueDate: b.dueDate,
      }));

    const recentExpenses = store.state.expenses
      .filter((e) => e.date.startsWith(store.summary.monthKey))
      .slice(0, 12)
      .map((e) => ({
        date: e.date,
        item: e.title,
        category: e.category,
        amount: e.amount,
        priority: e.priority,
      }));

    return {
      householdName: store.state.household.name,
      monthLabel: formatMonthLabel(store.summary.monthKey),
      currency: settings.currency,
      monthlyIncome: store.state.household.monthlyIncome,
      monthlyBudget: store.summary.totalBudgeted,
      totalSpent: store.summary.totalSpent,
      remainingBudget: store.summary.remainingBudget,
      daysRemaining: store.summary.daysRemaining,
      projectedSavings: store.summary.expectedSavings,
      savingsTargetPct: store.state.household.savingsTargetPct,
      topCategories,
      activeSubscriptions: featuresStore.features.subscriptions
        .filter((s) => s.active)
        .map((s) => ({
          name: s.name,
          amount: s.amount,
          billingCycle: s.billingCycle,
          nextBillingDate: s.nextBillingDate,
        })),
      monthlySubscriptionTotal: subSummary.monthlyTotal,
      unpaidBills,
      emergencyFund: {
        balance: featuresStore.features.emergencyFund.currentBalance,
        targetAmount: emergencyStats.targetAmount,
        monthsCovered: emergencyStats.monthsCovered,
        pctFunded: emergencyStats.pctFunded,
      },
      debtSummary: {
        totalBalance: debtPlan.totalBalance,
        totalMinPayment: debtPlan.totalMinPayment,
        weightedApr: debtPlan.weightedApr,
        topDebt: debtPlan.topFocusDebt?.name || null,
      },
      habits: {
        checkInStreak: checkInStreak.currentStreak,
        noSpendStreak: noSpendStats.streak,
        noSpendDays: noSpendStats.noSpendCount,
      },
      recentExpenses,
    };
  }, [
    featuresStore.features,
    store.state.household.name,
    store.state.household.monthlyIncome,
    store.state.household.savingsTargetPct,
    store.state.expenses,
    store.summary,
    store.todayDate,
    assistantStore.assistant.bills,
    settings.currency,
  ]);

  return (
    <div className="min-h-screen bb-canvas text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleSelectTab('home');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight bb-text-primary whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <span aria-hidden="true">🌸</span>
            <span>{t('appName')}</span>
          </a>

          {/* 5 Concise Single-Line Desktop Nav Links */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'bb-text-primary border-[var(--bb-primary)]'
                      : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Primary Actions: Voice Note + Compact Add Expense */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setVoiceModalOpen(true)}
              aria-label={t('voiceNote')}
              className="h-9 px-3.5 text-xs sm:text-sm font-semibold bb-btn-primary rounded-full transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>{t('voiceNote')}</span>
            </button>
            <button
              type="button"
              onClick={() => openLogModal()}
              aria-label={t('logExpense')}
              className="h-9 px-2.5 sm:px-3.5 text-xs sm:text-sm font-semibold rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-[var(--bb-primary)] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t('logExpense')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3.5 pb-24 md:py-6 space-y-5">
        {/* Single-Row Family Name + Back/Next + Compact Date/Time */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 no-print">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <div
              className="inline-flex items-center rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 divide-x divide-slate-200 dark:divide-slate-700 shrink-0 shadow-xs"
              role="group"
              aria-label="Page navigation"
            >
              <button
                type="button"
                onClick={handleGoBack}
                disabled={!canGoBack}
                aria-label={isInSettingsSubpage ? 'Back to Settings' : 'Go back'}
                title={isInSettingsSubpage ? 'Back to Settings' : 'Back'}
                className="w-7 h-8 sm:w-8 sm:h-8 rounded-l-full text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleGoForward}
                disabled={!canGoForward}
                aria-label="Go forward"
                title="Next"
                className="w-7 h-8 sm:w-8 sm:h-8 rounded-r-full text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors shrink-0"
              >
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              </button>
            </div>
            <h1 className="font-display text-base sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {store.state.household.name}
            </h1>
          </div>

          <MonthYearTimePicker
            compact
            monthKey={store.activeMonthKey}
            onChangeMonthKey={store.setActiveMonthKey}
            time={store.activeTime}
            onChangeTime={store.setActiveTime}
          />
        </div>

        {/* Transient Feedback Banner with Undo & Dismiss */}
        {store.statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="px-4 py-2.5 rounded-xl bb-soft-bg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center justify-between gap-3"
          >
            <span>{store.statusNotice}</span>
            <div className="flex items-center gap-2 shrink-0">
              {store.canUndoDelete && (
                <button
                  type="button"
                  onClick={store.undoDeleteExpense}
                  className="px-2.5 py-1 text-xs font-semibold bg-white dark:bg-slate-900 rounded-md inline-flex items-center gap-1"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={store.dismissNotice}
                aria-label="Dismiss notice"
                className="p-1 rounded hover:bg-black/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {store.cloudError && (
          <div
            role="alert"
            className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-800 dark:text-rose-200"
          >
            {store.cloudError}
          </div>
        )}

        {store.loadingCloud ? (
          <div className="space-y-4 animate-pulse" aria-busy="true">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <OverviewView
                household={store.state.household}
                summary={store.summary}
                expenses={store.state.expenses}
                plannedPurchases={store.state.plannedPurchases}
                alerts={store.state.alerts}
                todayDate={store.todayDate}
                upcomingBillsCount={upcomingCounts.bills}
                upcomingEventsCount={upcomingCounts.events}
                upcomingHomeCount={upcomingCounts.home}
                topSuggestion={topSuggestion}
                onNavigate={handleSelectTab}
                onAcknowledgeAlert={store.acknowledgeAlert}
                onDeleteExpense={store.deleteExpense}
                onOpenPriority={openPriorityModal}
                onOpenLogModal={openLogModal}
                onOpenAddIncome={openAddIncome}
                dailyCheckIns={featuresStore.features.dailyCheckIns}
                onSaveCheckIn={featuresStore.saveDailyCheckIn}
                onOpenAskAI={() => setAskAIOpen(true)}
              />
            )}

            {activeTab === 'money' && (
              <MoneyHubView
                key={moneySubTab}
                initialSubTab={moneySubTab}
                household={store.state.household}
                budgets={store.state.budgets}
                expenses={store.state.expenses}
                members={store.state.members}
                summary={store.summary}
                nextMonthPlan={store.nextMonthPlan}
                goals={store.state.savingsGoals}
                challenges={store.state.challenges}
                rewards={store.state.rewards}
                badges={store.badges}
                todayDate={store.todayDate}
                priceMemory={assistantStore.assistant.priceMemory}
                dailyChallenges={assistantStore.assistant.customDailyChallenges}
                completedLessonIds={assistantStore.assistant.completedLessonIds}
                onEditExpense={openEditExpense}
                onDeleteExpense={store.deleteExpense}
                onOpenAddIncome={openAddIncome}
                onEditIncome={openEditIncome}
                onUpdateBudget={store.updateCategoryBudget}
                onApplyNextMonthPlan={store.applyNextMonthPlan}
                onUpdateHouseholdSettings={store.updateHouseholdSettings}
                onContributeGoal={store.contributeToGoal}
                onCreateGoal={store.createSavingsGoal}
                onCheckInChallenge={store.checkInChallenge}
                onRedeemReward={store.redeemReward}
                onCheckInDailyChallenge={assistantStore.checkInDailyChallenge}
                onAddDailyChallenge={assistantStore.addDailyChallenge}
                onCompleteLesson={assistantStore.markLessonCompleted}
                onOpenPriority={openPriorityModal}
                onOpenShareReport={() => openShare('report')}
                onOpenVoiceNote={() => setVoiceModalOpen(true)}
                onOpenAskAI={() => setAskAIOpen(true)}
                onOpenExcel={() => setExcelModalOpen(true)}
                aiSnapshot={aiSnapshot}
                noSpendChallenge={featuresStore.features.noSpendChallenge}
                onLogNoSpendDay={featuresStore.logNoSpendDay}
                onStartNewNoSpend={featuresStore.startNewNoSpendChallenge}
                emergencyFund={featuresStore.features.emergencyFund}
                debts={featuresStore.features.debts}
                onUpdateEmergencyFund={featuresStore.updateEmergencyFund}
                onDepositEmergency={featuresStore.depositEmergencyFund}
                onAddDebt={featuresStore.addDebt}
                onRecordDebtPayment={featuresStore.recordDebtPayment}
                onDeleteDebt={featuresStore.deleteDebt}
              />
            )}

            {activeTab === 'shop' && (
              <PlannerView
                plannedPurchases={store.state.plannedPurchases}
                expenses={store.state.expenses}
                members={store.state.members}
                summary={store.summary}
                defaultDate={store.todayDate}
                onOpenPriority={openPriorityModal}
                onAddPlanned={store.addPlannedPurchase}
                onMarkPurchased={store.markPlannedPurchased}
                onToggleDefer={store.toggleDeferPlanned}
                onDeletePlanned={store.deletePlannedPurchase}
                shoppingBudgetCap={assistantStore.assistant.shoppingBudgetCap}
                shoppingItems={assistantStore.assistant.shoppingItems}
                priceMemory={assistantStore.assistant.priceMemory}
                onSetShoppingBudgetCap={assistantStore.setShoppingBudgetCap}
                onAddShoppingItem={assistantStore.addShoppingItem}
                onToggleShoppingPurchased={assistantStore.toggleShoppingItemPurchased}
                onUpdateShoppingActualPrice={assistantStore.updateShoppingActualPrice}
                onDeleteShoppingItem={assistantStore.deleteShoppingItem}
                onRecordPrice={assistantStore.recordPriceMemory}
                onDeletePrice={assistantStore.deletePriceMemory}
                onShareShopping={() => openShare('shopping')}
              />
            )}

            {activeTab === 'planner' && (
              <FamilyAssistantView
                todayDate={store.todayDate}
                members={store.state.members}
                bills={assistantStore.assistant.bills}
                calendarEvents={assistantStore.assistant.calendarEvents}
                healthReminders={assistantStore.assistant.healthReminders}
                homeMaintenance={assistantStore.assistant.homeMaintenance}
                onAddBill={assistantStore.addBillReminder}
                onToggleBillPaid={assistantStore.toggleBillPaid}
                onDeleteBill={assistantStore.deleteBillReminder}
                onAddEvent={assistantStore.addCalendarEvent}
                onDeleteEvent={assistantStore.deleteCalendarEvent}
                onAddHealth={assistantStore.addHealthReminder}
                onToggleHealth={assistantStore.toggleHealthReminder}
                onDeleteHealth={assistantStore.deleteHealthReminder}
                onAddMaintenance={assistantStore.addHomeMaintenance}
                onMarkMaintenanceDone={assistantStore.markMaintenanceDone}
                onDeleteMaintenance={assistantStore.deleteHomeMaintenance}
                plannedPurchases={store.state.plannedPurchases}
                onApprovePlanned={store.markPlannedPurchased}
                onToggleDeferPlanned={store.toggleDeferPlanned}
                subscriptions={featuresStore.features.subscriptions}
                onAddSubscription={featuresStore.addSubscription}
                onToggleSubscriptionActive={featuresStore.toggleSubscriptionActive}
                onDeleteSubscription={featuresStore.deleteSubscription}
              />
            )}

            {activeTab === 'more' && (
              <MoreProfileView
                household={store.state.household}
                members={store.state.members}
                fullBudgetState={store.state}
                assistantState={assistantStore.assistant}
                isSignedIn={Boolean(store.user)}
                userEmail={store.user?.email}
                userName={store.user?.displayName}
                onSignIn={store.signInWithGoogle}
                onSignOut={store.signOutUser}
                onUpdateHousehold={store.updateHouseholdSettings}
                onRestoreBackup={(budget, assistant) => {
                  store.replaceFullState(budget);
                  assistantStore.replaceAssistantData(assistant);
                }}
                onClearAllData={() => {
                  store.clearLocalWorkspace();
                  assistantStore.clearAssistantData();
                }}
                onResetDemo={() => {
                  store.resetDemoWorkspace();
                  assistantStore.resetAssistantData();
                }}
                onOpenShare={() => openShare('app')}
                onOpenRewards={() => handleSelectTab('money', 'savings')}
                onOpenHome={() => handleSelectTab('home')}
                onOpenExcel={() => setExcelModalOpen(true)}
                onSyncRealTime={handleSyncRealTime}
                activeSection={moreSection}
                onSectionChange={setMoreSection}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 mt-auto pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span>{t('appName')} — {t('tagline')}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('more');
                setMoreSection('about');
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              className="font-semibold text-slate-700 dark:text-slate-200 hover:underline underline-offset-4"
            >
              About
            </button>
          </div>
          <span>{store.user ? 'Cloud Sync Active' : 'Local Private Workspace'}</span>
        </div>
      </footer>

      <MobileBottomNav activeTab={activeTab} onSelectTab={(tab) => handleSelectTab(tab)} />

      <LogExpenseModal
        open={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setExpenseModalCategory(undefined);
          setEditingExpense(null);
        }}
        members={store.state.members}
        defaultDate={store.todayDate}
        defaultCategory={expenseModalCategory}
        editingExpense={editingExpense}
        categoryRemainingMap={categoryRemainingMap}
        onSubmit={store.addExpense}
        onUpdate={store.editExpense}
      />

      <AddIncomeModal
        open={incomeModalOpen}
        onClose={() => {
          setIncomeModalOpen(false);
          setEditingIncome(null);
        }}
        members={store.state.members}
        defaultDate={store.todayDate}
        editingIncome={editingIncome}
        onSave={(input, existingId) => {
          if (existingId) {
            updateIncome(existingId, input);
          } else {
            addIncome(input);
          }
        }}
      />

      <ShareSheetModal
        open={shareOpen}
        initialTopic={shareTopic}
        onClose={() => setShareOpen(false)}
        household={store.state.household}
        summary={store.summary}
        goals={store.state.savingsGoals}
        shoppingItems={assistantStore.assistant.shoppingItems}
      />

      <PriorityTierModal
        open={tierModal.open}
        priority={tierModal.priority}
        initialMode={tierModal.mode}
        onSelectPriority={(priority) => setTierModal((prev) => ({ ...prev, priority }))}
        onClose={() => setTierModal((prev) => ({ ...prev, open: false }))}
        members={store.state.members}
        summary={store.summary}
        plannedPurchases={store.state.plannedPurchases}
        expenses={store.state.expenses}
        defaultDate={store.todayDate}
        onAddPlanned={store.addPlannedPurchase}
        onAddExpense={store.addExpense}
        onMarkPurchased={store.markPlannedPurchased}
        onToggleDefer={store.toggleDeferPlanned}
        onDeletePlanned={store.deletePlannedPurchase}
        onDeleteExpense={store.deleteExpense}
      />

      <VoiceNoteModal
        open={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        members={store.state.members}
        todayDate={store.todayDate}
        monthKey={store.summary.monthKey}
        onAddExpense={store.addExpense}
        onAddIncome={addIncome}
        onAddShoppingItem={assistantStore.addShoppingItem}
        onAddPlanned={store.addPlannedPurchase}
        onAddBill={assistantStore.addBillReminder}
        onAddEvent={assistantStore.addCalendarEvent}
        onAddHealth={assistantStore.addHealthReminder}
        onAddMaintenance={assistantStore.addHomeMaintenance}
      />

      <AskAIModal
        open={askAIOpen}
        onClose={() => setAskAIOpen(false)}
        snapshot={aiSnapshot}
      />

      <ExcelModal
        open={excelModalOpen}
        onClose={() => setExcelModalOpen(false)}
        householdName={store.state.household.name}
        defaultDate={store.todayDate}
        defaultMember={store.state.members[0]?.name || 'Family'}
        expenses={store.state.expenses}
        incomes={incomes}
        budgets={store.state.budgets}
        goals={store.state.savingsGoals}
        shoppingItems={assistantStore.assistant.shoppingItems}
        onImportExpense={store.addExpense}
        onImportIncome={addIncome}
      />

      <PinLockOverlay />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppSettingsProvider>
        <BudgetBloomShell />
      </AppSettingsProvider>
    </ErrorBoundary>
  );
}
