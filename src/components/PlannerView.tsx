import React, { useMemo, useState } from 'react';
import { Check, Clock, Share2, ShoppingCart, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  Expense,
  FamilyMember,
  PRIORITIES,
  PlannedPurchase,
  PurchasePriority,
} from '../types/budget';
import {
  FOUR_TIER_MEANINGS,
  FourQuestionsAnswers,
  PriceMemoryItem,
  ShoppingListItem,
} from '../types/assistant';
import {
  MonthlySummary,
  evaluatePurchaseDecision,
  formatCurrency,
  validatePlannedPurchaseInput,
} from '../utils/budgetEngine';
import { PriorityLabel } from './PriorityLabel';
import { FourQuestionsPanel } from './FourQuestionsPanel';
import { PriceMemorySection, SmartShoppingListSection } from './SmartShoppingSection';
import { SmartPurchaseChecklistCard } from './SmartPurchaseChecklistCard';

interface PlannerViewProps {
  plannedPurchases: PlannedPurchase[];
  expenses: Expense[];
  members: FamilyMember[];
  summary: MonthlySummary;
  defaultDate: string;
  onOpenPriority: (priority: PurchasePriority, mode?: 'planned' | 'purchased') => void;
  onAddPlanned: (input: {
    title: string;
    estimatedCost: number;
    category: string;
    priority: PurchasePriority;
    memberName: string;
    targetDate: string;
    notes: string;
  }) => Promise<void>;
  onMarkPurchased: (purchase: PlannedPurchase) => Promise<void>;
  onToggleDefer: (purchase: PlannedPurchase) => Promise<void>;
  onDeletePlanned: (purchaseId: string) => Promise<void>;
  shoppingBudgetCap: number;
  shoppingItems: ShoppingListItem[];
  priceMemory: PriceMemoryItem[];
  onSetShoppingBudgetCap: (cap: number) => void;
  onAddShoppingItem: (input: {
    name: string;
    quantity: string;
    category: string;
    estimatedPrice: number;
    notes: string;
    monthKey?: string;
    listType?: 'grocery' | 'household';
  }) => void;
  onToggleShoppingPurchased: (itemId: string, actualPrice?: number) => void;
  onUpdateShoppingActualPrice: (itemId: string, actualPrice: number) => void;
  onDeleteShoppingItem: (itemId: string) => void;
  onRecordPrice: (input: { itemName: string; price: number; unit: string; category: string }) => void;
  onDeletePrice: (id: string) => void;
  onShareShopping?: () => void;
}

export function PlannerView({
  plannedPurchases,
  expenses,
  members,
  summary,
  defaultDate,
  onOpenPriority,
  onAddPlanned,
  onMarkPurchased,
  onToggleDefer,
  onDeletePlanned,
  shoppingBudgetCap,
  shoppingItems,
  priceMemory,
  onSetShoppingBudgetCap,
  onAddShoppingItem,
  onToggleShoppingPurchased,
  onUpdateShoppingActualPrice,
  onDeleteShoppingItem,
  onRecordPrice,
  onDeletePrice,
  onShareShopping,
}: PlannerViewProps) {
  const [subTab, setSubTab] = useState<'overview' | 'grocery' | 'household' | 'four-things' | 'prices'>('overview');
  const [title, setTitle] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [fourAnswers, setFourAnswers] = useState<FourQuestionsAnswers>({
    reallyNeed: null,
    canAfford: null,
    cheaperAlternative: null,
    canPostpone: null,
  });
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [priority, setPriority] = useState<PurchasePriority>('NEED');
  const [memberName, setMemberName] = useState<string>(members[0]?.name || 'Maya');
  const [targetDate, setTargetDate] = useState(defaultDate);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [filterPriority, setFilterPriority] = useState<'ALL' | PurchasePriority>('ALL');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all'>('active');

  const categoryRemainingMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of summary.categoryBreakdown) {
      map.set(row.category, row.remaining);
    }
    return map;
  }, [summary.categoryBreakdown]);

  const draftGuidance = useMemo(() => {
    const cost = Number(estimatedCost) || 0;
    if (cost <= 0) return null;
    const catRem = categoryRemainingMap.get(category) ?? 0;
    return evaluatePurchaseDecision(
      { estimatedCost: cost, priority, category },
      catRem,
      summary.safeDailySpend,
      summary.remainingBudget,
    );
  }, [estimatedCost, priority, category, categoryRemainingMap, summary.safeDailySpend, summary.remainingBudget]);

  const filteredItems = useMemo(() => {
    return plannedPurchases.filter((item) => {
      if (statusFilter === 'active' && item.status === 'purchased') return false;
      if (filterPriority !== 'ALL' && item.priority !== filterPriority) return false;
      return true;
    });
  }, [plannedPurchases, filterPriority, statusFilter]);

  const plannedTotalCost = useMemo(
    () =>
      plannedPurchases
        .filter((p) => p.status === 'planned')
        .reduce((sum, p) => sum + p.estimatedCost, 0),
    [plannedPurchases],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validatePlannedPurchaseInput({
      title,
      estimatedCost,
      category,
      priority,
      memberName,
      targetDate,
      notes,
    });
    if (!validation.valid) {
      setFormError(validation.error);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onAddPlanned({
        title,
        estimatedCost: validation.estimatedCost,
        category,
        priority,
        memberName,
        targetDate,
        notes,
      });
      setTitle('');
      setEstimatedCost('');
      setNotes('');
      setFourAnswers({ reallyNeed: null, canAfford: null, cheaperAlternative: null, canPostpone: null });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Compact Smart Shopping Header + Inline Share */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Smart Shopping
          </h2>
          {onShareShopping && (
            <button
              type="button"
              onClick={onShareShopping}
              aria-label="Share shopping list"
              className="px-3.5 py-2 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-[var(--bb-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Share</span>
            </button>
          )}
        </div>
        <div className="inline-flex items-center gap-0.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto max-w-full w-full sm:w-auto" role="tablist" aria-label="Smart Shopping sections">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'grocery', label: 'Grocery' },
              { id: 'household', label: 'Home' },
              { id: 'four-things', label: '4 Things' },
              { id: 'prices', label: 'Prices' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex-1 sm:flex-initial px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                subTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'overview' && (() => {
        const groceryItems = shoppingItems.filter((i) => i.monthKey === summary.monthKey && (i.listType || 'grocery') === 'grocery');
        const householdItems = shoppingItems.filter((i) => i.monthKey === summary.monthKey && i.listType === 'household');
        const pendingCount = shoppingItems.filter((i) => i.monthKey === summary.monthKey && !i.purchased).length;
        const avoidedTotal = plannedPurchases
          .filter((p) => p.status === 'deferred')
          .reduce((s, p) => s + p.estimatedCost, 0);
        return (
          <div className="space-y-6">
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => setSubTab('grocery')}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Grocery List</p>
                <p className="text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {groceryItems.filter((i) => !i.purchased).length} left
                </p>
                <p className="text-xs text-slate-500 tabular-nums">{groceryItems.length} total items</p>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('household')}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Household List</p>
                <p className="text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {householdItems.filter((i) => !i.purchased).length} left
                </p>
                <p className="text-xs text-slate-500 tabular-nums">{householdItems.length} total items</p>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('four-things')}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Saved by Deferring</p>
                <p className="text-3xl font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(avoidedTotal)}
                </p>
                <p className="text-xs text-slate-500">Skipped impulse buys</p>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('prices')}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-1.5 hover:border-[var(--bb-primary)] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Tracked Prices</p>
                <p className="text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {priceMemory.length}
                </p>
                <p className="text-xs text-slate-500">{pendingCount} items still to buy</p>
              </button>
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {PRIORITIES.map((p) => {
                const count = plannedPurchases.filter((item) => item.status === 'planned' && item.priority === p).length;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onOpenPriority(p, 'planned')}
                    className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[var(--bb-primary)] rounded-2xl p-4 space-y-1.5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <PriorityLabel priority={p} />
                      <span className="text-xs font-mono tabular-nums text-slate-500">{count} queued</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{FOUR_TIER_MEANINGS[p].short}</p>
                    <p className="text-xs text-slate-500 leading-relaxed">{FOUR_TIER_MEANINGS[p].meaning}</p>
                  </button>
                );
              })}
            </section>
          </div>
        );
      })()}

      {subTab === 'grocery' && (
        <SmartShoppingListSection
          items={shoppingItems}
          budgetCap={shoppingBudgetCap}
          monthKey={summary.monthKey}
          listType="grocery"
          onSetBudgetCap={onSetShoppingBudgetCap}
          onAddItem={onAddShoppingItem}
          onTogglePurchased={onToggleShoppingPurchased}
          onUpdateActualPrice={onUpdateShoppingActualPrice}
          onDeleteItem={onDeleteShoppingItem}
        />
      )}

      {subTab === 'household' && (
        <SmartShoppingListSection
          items={shoppingItems}
          budgetCap={shoppingBudgetCap}
          monthKey={summary.monthKey}
          listType="household"
          onSetBudgetCap={onSetShoppingBudgetCap}
          onAddItem={onAddShoppingItem}
          onTogglePurchased={onToggleShoppingPurchased}
          onUpdateActualPrice={onUpdateShoppingActualPrice}
          onDeleteItem={onDeleteShoppingItem}
        />
      )}

      {subTab === 'prices' && (
        <PriceMemorySection
          items={priceMemory}
          onRecordPrice={onRecordPrice}
          onDelete={onDeletePrice}
        />
      )}

      {subTab === 'four-things' && (
      <div className="space-y-8">
      {/* 4-Tier Classification Strip (tap any tier to open direct entry & list) */}
      <section aria-label="Purchase Classification Guide" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {PRIORITIES.map((p) => {
          const count = plannedPurchases.filter((item) => item.status === 'planned' && item.priority === p).length;
          const total = plannedPurchases
            .filter((item) => item.status === 'planned' && item.priority === p)
            .reduce((s, item) => s + item.estimatedCost, 0);
          const boughtCount = expenses.filter(
            (e) => e.monthKey === summary.monthKey && e.priority === p,
          ).length;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onOpenPriority(p, 'planned')}
              className="text-left bg-white border border-slate-200 hover:border-teal-500 hover:bg-teal-50/20 rounded-xl p-4 space-y-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <div className="flex items-center justify-between gap-2">
                <PriorityLabel priority={p} />
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {count} to buy · {boughtCount} bought
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-800">{FOUR_TIER_MEANINGS[p].short}</p>
              <p className="text-xs text-slate-500 leading-relaxed">{FOUR_TIER_MEANINGS[p].meaning}</p>
              <p className="text-xs font-medium text-teal-700 pt-0.5">
                Tap to add ({formatCurrency(total)} queued)
              </p>
            </button>
          );
        })}
      </section>

      <SmartPurchaseChecklistCard
        remainingBudget={summary.remainingBudget}
        onQueuePlanned={(itemTitle, cost) => {
          void onAddPlanned({
            title: itemTitle,
            estimatedCost: cost,
            category: 'Groceries',
            priority: 'WANT',
            memberName: members[0]?.name || 'Maya',
            targetDate: defaultDate,
            notes: 'Added from Smart Purchase Checklist',
          });
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Daily Purchase Plan Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Plan a Daily Purchase</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Check affordability before buying and earn +10 smart-planning points.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="plan-title" className="block text-sm font-medium text-slate-700 mb-1">
                Item Name
              </label>
              <input
                id="plan-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Winter Boots for Leo"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="plan-cost" className="block text-sm font-medium text-slate-700 mb-1">
                  Estimated Cost (₹)
                </label>
                <input
                  id="plan-cost"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                  placeholder="1200"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label htmlFor="plan-date" className="block text-sm font-medium text-slate-700 mb-1">
                  Target Date
                </label>
                <input
                  id="plan-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="plan-category" className="block text-sm font-medium text-slate-700 mb-1">
                  Category
                </label>
                <select
                  id="plan-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="plan-member" className="block text-sm font-medium text-slate-700 mb-1">
                  For Member
                </label>
                <select
                  id="plan-member"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">Classification</span>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    aria-pressed={priority === p}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      priority === p
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="plan-notes" className="block text-sm font-medium text-slate-700 mb-1">
                Reason / Note
              </label>
              <input
                id="plan-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Outgrew last season's pair"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {draftGuidance && (
              <div
                className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                  draftGuidance.verdict === 'stretch'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : draftGuidance.verdict === 'caution'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-teal-50 border-teal-200 text-teal-900'
                }`}
              >
                <p className="font-semibold">{draftGuidance.headline}</p>
                <p className="leading-relaxed opacity-90">{draftGuidance.detail}</p>
              </div>
            )}

            <FourQuestionsPanel
              answers={fourAnswers}
              onChange={setFourAnswers}
              priority={priority}
              budgetGuidance={draftGuidance}
              compact
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Adding to Planner...' : 'Add to Purchase Planner'}
            </button>
          </form>
        </section>

        {/* Planned Purchases Queue */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Planned Purchases</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Active queue total: {formatCurrency(plannedTotalCost)} · Safe daily spend:{' '}
                {formatCurrency(summary.safeDailySpend)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStatusFilter((s) => (s === 'active' ? 'all' : 'active'))}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {statusFilter === 'active' ? 'Show Purchased History' : 'Hide Purchased'}
            </button>
          </div>

          {/* Interactive Segmented Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(['ALL', ...PRIORITIES] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterPriority(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterPriority === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'ALL' ? 'All Tiers' : tab}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-10 text-center space-y-3 border-t border-slate-100">
              <p className="text-sm font-medium text-slate-700">No items match this filter.</p>
              <p className="text-xs text-slate-500">
                Add a planned BUY, NEED, WANT, or LUXURY purchase on the left to evaluate it first.
              </p>
              {(filterPriority !== 'ALL' || statusFilter !== 'active') && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterPriority('ALL');
                    setStatusFilter('active');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                >
                  Show All Active Tiers
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {filteredItems.map((item) => {
                const catRem = categoryRemainingMap.get(item.category) ?? 0;
                const guidance = evaluatePurchaseDecision(
                  item,
                  catRem,
                  summary.safeDailySpend,
                  summary.remainingBudget,
                );
                const verdictTextColor =
                  guidance.verdict === 'stretch'
                    ? 'text-rose-700'
                    : guidance.verdict === 'caution'
                    ? 'text-amber-700'
                    : 'text-teal-700';

                return (
                  <div key={item.id} className="py-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <PriorityLabel priority={item.priority} />
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-xs text-slate-600">{item.category}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-xs text-slate-600">{item.memberName}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-xs font-mono tabular-nums text-slate-500">
                            {item.targetDate}
                          </span>
                          {item.status !== 'planned' && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="text-xs font-semibold text-slate-700 capitalize">
                                {item.status}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                        {item.notes && <p className="text-xs text-slate-600">{item.notes}</p>}
                        {item.status === 'planned' && (
                          <p className={`text-xs font-medium ${verdictTextColor}`}>
                            {guidance.headline} — {guidance.detail}
                          </p>
                        )}
                      </div>

                      <span className="text-base font-mono font-semibold tabular-nums text-slate-900 shrink-0">
                        {formatCurrency(item.estimatedCost)}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 flex-wrap">
                      {item.status !== 'purchased' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onToggleDefer(item)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            {item.status === 'deferred' ? 'Reactivate' : 'Defer'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onMarkPurchased(item)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            Approve & Log
                          </button>
                        </>
                      )}
                      {item.status === 'purchased' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                          <Check className="w-3.5 h-3.5" />
                          Logged to Expenses
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeletePlanned(item.id)}
                        aria-label={`Remove planned item "${item.title}"`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-lg hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
      </div>
      )}
    </div>
  );
}
