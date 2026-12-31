import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { PriceMemoryItem, ShoppingListItem } from '../types/assistant';
import { CATEGORIES } from '../types/budget';
import { computeShoppingSummary, getPriceDelta } from '../utils/assistantEngine';
import { formatCurrency } from '../utils/budgetEngine';
import { parseVoiceTranscript } from '../utils/voiceParser';
import { VoiceMicButton } from './VoiceMicButton';

interface SmartShoppingListProps {
  items: ShoppingListItem[];
  budgetCap: number;
  monthKey: string;
  listType?: 'grocery' | 'household';
  onSetBudgetCap: (cap: number) => void;
  onAddItem: (input: {
    name: string;
    quantity: string;
    category: string;
    estimatedPrice: number;
    notes: string;
    monthKey?: string;
    listType?: 'grocery' | 'household';
  }) => void;
  onTogglePurchased: (itemId: string, actualPrice?: number) => void;
  onUpdateActualPrice: (itemId: string, actualPrice: number) => void;
  onDeleteItem: (itemId: string) => void;
}

export function SmartShoppingListSection({
  items,
  budgetCap,
  monthKey,
  listType,
  onSetBudgetCap,
  onAddItem,
  onTogglePurchased,
  onUpdateActualPrice,
  onDeleteItem,
}: SmartShoppingListProps) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [estimated, setEstimated] = useState('');
  const [category, setCategory] = useState<string>(listType === 'household' ? 'Home & Gear' : 'Groceries');
  const [notes, setNotes] = useState('');
  const [capDraft, setCapDraft] = useState(String(budgetCap));
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const monthItems = useMemo(
    () =>
      items.filter(
        (i) => i.monthKey === monthKey && (!listType || (i.listType || 'grocery') === listType),
      ),
    [items, monthKey, listType],
  );
  const summary = useMemo(
    () => computeShoppingSummary(monthItems, budgetCap),
    [monthItems, budgetCap],
  );

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const est = Number(estimated);
    if (!name.trim()) {
      setFormError('Enter an item name.');
      return;
    }
    if (!Number.isFinite(est) || est <= 0) {
      setFormError('Enter a positive estimated price.');
      return;
    }
    setFormError(null);
    onAddItem({
      name,
      quantity,
      category,
      estimatedPrice: est,
      notes,
      monthKey,
      listType: listType || 'grocery',
    });
    setName('');
    setQuantity('');
    setEstimated('');
    setNotes('');
  }

  const spentBarPct =
    summary.budgetCap > 0
      ? Math.min(100, Math.round((summary.actualTotal / summary.budgetCap) * 100))
      : summary.estimatedTotal > 0
      ? Math.min(100, Math.round((summary.actualTotal / summary.estimatedTotal) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Estimated vs Actual Summary Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1">
            <div>
              <p className="text-xs text-slate-500">Monthly Cap</p>
              <p className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                {formatCurrency(summary.budgetCap)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Estimated List Total</p>
              <p className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                {formatCurrency(summary.estimatedTotal)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Actual Spent ({summary.purchasedCount}/{summary.totalItems})</p>
              <p className="text-lg font-mono font-semibold tabular-nums text-teal-700">
                {formatCurrency(summary.actualTotal)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Price Variance</p>
              <p
                className={`text-lg font-mono font-semibold tabular-nums ${
                  summary.variance > 0 ? 'text-rose-700' : summary.variance < 0 ? 'text-teal-700' : 'text-slate-700'
                }`}
              >
                {summary.variance > 0 ? `+${formatCurrency(summary.variance)}` : formatCurrency(summary.variance)}
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = Number(capDraft);
              if (Number.isFinite(next) && next >= 0) onSetBudgetCap(next);
            }}
            className="flex items-end gap-2 shrink-0"
          >
            <div>
              <label htmlFor="shopping-cap-input" className="block text-[11px] font-medium text-slate-500 mb-1">
                List Budget (₹)
              </label>
              <input
                id="shopping-cap-input"
                type="number"
                min="0"
                value={capDraft}
                onChange={(e) => setCapDraft(e.target.value)}
                className="w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Set Cap
            </button>
          </form>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${summary.overBudgetCap ? 'bg-rose-600' : 'bg-teal-600'}`}
              style={{ width: `${spentBarPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {summary.overBudgetCap
              ? `Heads up: Estimated + actual (${formatCurrency(summary.actualTotal + summary.remainingEstimate)}) exceeds your list cap by ${formatCurrency(summary.actualTotal + summary.remainingEstimate - summary.budgetCap)}.`
              : `Remaining items estimated at ${formatCurrency(summary.remainingEstimate)}. Ticking an item automatically updates Price Memory.`}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Add Grocery Item</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Plan your monthly staples and compare real shelf prices.
            </p>
          </div>
          <form onSubmit={handleAdd} className="space-y-3">
            {formError && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {formError}
              </p>
            )}
            <div>
              <label htmlFor="shop-name" className="block text-xs font-medium text-slate-700 mb-1">
                Item Name
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="shop-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Basmati Rice"
                  className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <VoiceMicButton
                  label="Speak shopping item"
                  onError={(msg) => setFormError(msg)}
                  onTranscript={(spoken) => {
                    const p = parseVoiceTranscript(spoken, `${monthKey}-01`, 'shopping');
                    setName(p.title);
                    if (p.quantity) setQuantity(p.quantity);
                    if (p.amount > 0) setEstimated(String(p.amount));
                    setCategory(p.category);
                    setFormError(null);
                  }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="shop-qty" className="block text-xs font-medium text-slate-700 mb-1">
                  Quantity
                </label>
                <input
                  id="shop-qty"
                  type="text"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="e.g., 5 kg"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="shop-est" className="block text-xs font-medium text-slate-700 mb-1">
                  Est. Price (₹)
                </label>
                <input
                  id="shop-est"
                  type="number"
                  min="1"
                  step="0.01"
                  value={estimated}
                  onChange={(e) => setEstimated(e.target.value)}
                  placeholder="450"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label htmlFor="shop-cat" className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                id="shop-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="shop-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Note (optional)
              </label>
              <input
                id="shop-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred brand or store"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add to List
            </button>
          </form>
        </section>

        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">Monthly Grocery Checklist</h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {summary.purchasedCount} of {summary.totalItems} bought
            </span>
          </div>

          {monthItems.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 border-t border-slate-100 text-center">
              No grocery items added for this month yet. Add your first item on the left.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {monthItems.map((item) => {
                const draftVal = priceInputs[item.id] ?? String(item.actualPrice ?? item.estimatedPrice);
                const diff =
                  item.purchased && item.actualPrice !== null
                    ? Math.round((item.actualPrice - item.estimatedPrice) * 100) / 100
                    : 0;
                return (
                  <div
                    key={item.id}
                    className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      item.purchased ? 'opacity-85' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.purchased}
                        aria-label={`Mark ${item.name} as purchased`}
                        onClick={() => {
                          const num = Number(priceInputs[item.id]);
                          onTogglePurchased(
                            item.id,
                            Number.isFinite(num) && num > 0 ? num : item.estimatedPrice,
                          );
                        }}
                        className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          item.purchased
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'bg-white border-slate-300 hover:border-teal-600'
                        }`}
                      >
                        {item.purchased && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <div className="min-w-0 space-y-0.5">
                        <p
                          className={`text-sm font-medium ${
                            item.purchased ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {item.quantity} · Est. {formatCurrency(item.estimatedPrice)}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <label htmlFor={`actual-${item.id}`} className="sr-only">
                        Actual price for {item.name}
                      </label>
                      <input
                        id={`actual-${item.id}`}
                        type="number"
                        min="1"
                        step="0.01"
                        value={draftVal}
                        onChange={(e) =>
                          setPriceInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onBlur={() => {
                          const val = Number(priceInputs[item.id]);
                          if (item.purchased && Number.isFinite(val) && val > 0 && val !== item.actualPrice) {
                            onUpdateActualPrice(item.id, val);
                          }
                        }}
                        className="w-20 px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded-lg"
                      />
                      {item.purchased && diff !== 0 && (
                        <span
                          className={`text-xs font-mono tabular-nums font-semibold whitespace-nowrap ${
                            diff > 0 ? 'text-rose-700' : 'text-teal-700'
                          }`}
                        >
                          {diff > 0 ? `+₹${diff}` : `-₹${Math.abs(diff)}`}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-lg hover:bg-rose-50"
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
  );
}

interface PriceMemorySectionProps {
  items: PriceMemoryItem[];
  onRecordPrice: (input: { itemName: string; price: number; unit: string; category: string }) => void;
  onDelete: (id: string) => void;
}

export function PriceMemorySection({ items, onRecordPrice, onDelete }: PriceMemorySectionProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('1 kg');
  const [category, setCategory] = useState<string>('Groceries');
  const [error, setError] = useState<string | null>(null);

  const availableCats = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.category)))],
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (i) =>
        (catFilter === 'All' || i.category === catFilter) &&
        (!q || i.itemName.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)),
    );
  }, [items, search, catFilter]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(price);
    if (!itemName.trim()) {
      setError('Enter an item name.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter a valid price in ₹.');
      return;
    }
    setError(null);
    onRecordPrice({ itemName, price: num, unit, category });
    setItemName('');
    setPrice('');
  }

  function renderSparkline(history: Array<{ date: string; price: number }>, isUp: boolean) {
    if (!history || history.length < 2) return null;
    const vals = history.map((h) => h.price);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1, max - min);
    const w = 68;
    const h = 22;
    const pts = vals
      .map((v, i) => {
        const x = (i / (vals.length - 1)) * w;
        const y = h - 3 - ((v - min) / span) * (h - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
        <polyline
          fill="none"
          stroke={isUp ? '#e11d48' : '#0f766e'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pts}
        />
      </svg>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Record a Price</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Entering an existing item logs a new point on its price history chart.
          </p>
        </div>
        <form onSubmit={handleSave} className="space-y-3">
          {error && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {error}
            </p>
          )}
          <div>
            <label htmlFor="pm-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Item Name
            </label>
            <input
              id="pm-name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Milk, Rice, Petrol"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pm-price" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                New Price (₹)
              </label>
              <input
                id="pm-price"
                type="number"
                min="1"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="65"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label htmlFor="pm-unit" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Unit
              </label>
              <input
                id="pm-unit"
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="1 L / 10 kg"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
          </div>
          <div>
            <label htmlFor="pm-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              id="pm-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 px-4 text-sm font-semibold bb-btn-primary rounded-xl transition-colors"
          >
            Save Price History
          </button>
        </form>
      </section>

      <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Price History &amp; Trends</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tap any row to inspect saved dates and spot rising household costs early.
            </p>
          </div>
          <div className="relative w-full sm:w-52">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search saved prices"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {availableCats.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap shrink-0 transition-colors ${
                catFilter === cat
                  ? 'bb-btn-primary'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {filtered.map((item) => {
            const delta = getPriceDelta(item);
            const isExpanded = expandedId === item.id;
            return (
              <div key={item.id} className="py-3 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="text-left min-w-0 flex-1 flex items-center gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.itemName}{' '}
                        <span className="text-xs font-normal text-slate-500">({item.unit})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.category} · {item.history.length} records · Last: {formatCurrency(item.lastPrice)}
                      </p>
                    </div>
                    <div className="hidden sm:flex items-center">
                      {renderSparkline(item.history, delta.direction === 'up')}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(item.currentPrice)}
                      </p>
                      <span
                        className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold tabular-nums ${
                          delta.direction === 'up'
                            ? 'text-rose-700 dark:text-rose-400'
                            : delta.direction === 'down'
                              ? 'text-teal-700 dark:text-teal-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {delta.direction === 'up' ? (
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        ) : delta.direction === 'down' ? (
                          <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Minus className="w-3 h-3" aria-hidden="true" />
                        )}
                        {delta.direction === 'same'
                          ? 'Flat'
                          : `${delta.diff > 0 ? '+' : ''}${delta.pct}%`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Delete price record ${item.itemName}`}
                      className="p-2 text-slate-400 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isExpanded && item.history.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      Saved Price Timeline
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {item.history.map((entry, idx) => (
                        <span
                          key={`${entry.date}-${idx}`}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200"
                        >
                          {entry.date}: <strong>{formatCurrency(entry.price)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500">No saved prices match that filter.</p>
          )}
        </div>
      </section>
    </div>
  );
}
