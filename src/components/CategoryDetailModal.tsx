import React, { useEffect } from 'react';
import {
  Car,
  Heart,
  Plus,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Utensils,
  X,
  Zap,
  GraduationCap,
} from 'lucide-react';
import { Expense } from '../types/budget';
import { formatCurrency, formatMonthLabel } from '../utils/budgetEngine';
import { PriorityLabel } from './PriorityLabel';

export interface CategoryBudgetRow {
  category: string;
  budgetLimit: number;
  spent: number;
  remaining: number;
  pctUsed: number;
  alertThresholdPct: number;
  isFixed: boolean;
  status: 'on-track' | 'warning' | 'over';
}

export function getCategoryVisual(category: string): {
  Icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
  bgClass: string;
} {
  const lower = category.toLowerCase();
  if (lower.includes('housing') || lower.includes('bill') || lower.includes('utilit')) {
    return { Icon: Zap, iconClass: 'text-amber-500', bgClass: 'bg-amber-50' };
  }
  if (lower.includes('health') || lower.includes('care') || lower.includes('medic')) {
    return { Icon: Heart, iconClass: 'text-rose-500', bgClass: 'bg-rose-50' };
  }
  if (lower.includes('grocer') || lower.includes('shop')) {
    return { Icon: ShoppingCart, iconClass: 'text-emerald-600', bgClass: 'bg-emerald-50' };
  }
  if (lower.includes('dining') || lower.includes('food')) {
    return { Icon: Utensils, iconClass: 'text-orange-500', bgClass: 'bg-orange-50' };
  }
  if (lower.includes('transport') || lower.includes('travel') || lower.includes('petrol')) {
    return { Icon: Car, iconClass: 'text-sky-600', bgClass: 'bg-sky-50' };
  }
  if (lower.includes('school') || lower.includes('edu') || lower.includes('kid')) {
    return { Icon: GraduationCap, iconClass: 'text-indigo-600', bgClass: 'bg-indigo-50' };
  }
  if (lower.includes('discretionary') || lower.includes('entertain') || lower.includes('sub')) {
    return { Icon: Sparkles, iconClass: 'text-violet-500', bgClass: 'bg-violet-50' };
  }
  return { Icon: Tag, iconClass: 'text-teal-700', bgClass: 'bg-teal-50' };
}

interface CategoryDetailModalProps {
  row: CategoryBudgetRow | null;
  monthKey: string;
  expenses: Expense[];
  onClose: () => void;
  onLogForCategory: (category: string) => void;
  onEditBudgets: () => void;
  onDeleteExpense: (expenseId: string) => void;
}

export function CategoryDetailModal({
  row,
  monthKey,
  expenses,
  onClose,
  onLogForCategory,
  onEditBudgets,
  onDeleteExpense,
}: CategoryDetailModalProps) {
  useEffect(() => {
    if (!row) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [row, onClose]);

  if (!row) return null;

  const { Icon, iconClass, bgClass } = getCategoryVisual(row.category);
  const categoryExpenses = expenses.filter(
    (e) => e.monthKey === monthKey && e.category === row.category,
  );
  const barWidth = Math.min(100, Math.max(0, row.pctUsed));
  const barColor =
    row.status === 'over'
      ? 'bg-rose-500'
      : row.pctUsed >= 70
      ? 'bg-amber-400'
      : 'bg-emerald-500';
  const pctColor =
    row.status === 'over'
      ? 'text-rose-600'
      : row.pctUsed >= 70
      ? 'text-amber-600'
      : 'text-emerald-600';
  const statusText =
    row.status === 'over' ? 'Over Cap' : row.pctUsed >= 70 ? 'Near Limit' : 'On Track';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5">
        <div className="w-10 h-1.5 rounded-full bg-slate-200 mx-auto sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${bgClass}`}>
              <Icon className={`w-5 h-5 ${iconClass}`} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="category-detail-title" className="text-xl font-semibold text-slate-900 truncate">
                {row.category}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {formatMonthLabel(monthKey)} · <span className={`font-semibold ${pctColor}`}>{statusText}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${row.category} details`}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 rounded-2xl">
          <div>
            <p className="text-xs text-slate-500">Spent</p>
            <p className="text-base sm:text-lg font-semibold font-mono tabular-nums text-slate-900">
              {formatCurrency(row.spent)}
            </p>
          </div>
          <div className="border-l border-slate-200 pl-3">
            <p className="text-xs text-slate-500">Cap</p>
            <p className="text-base sm:text-lg font-semibold font-mono tabular-nums text-slate-900">
              {row.budgetLimit > 0 ? formatCurrency(row.budgetLimit) : 'Unset'}
            </p>
          </div>
          <div className="border-l border-slate-200 pl-3">
            <p className="text-xs text-slate-500">{row.remaining < 0 ? 'Over by' : 'Left'}</p>
            <p
              className={`text-base sm:text-lg font-semibold font-mono tabular-nums ${
                row.remaining < 0 ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {formatCurrency(Math.abs(row.remaining))}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Alert milestones: 50% · 75% · 90% · 100%</span>
            <span className={`font-semibold font-mono tabular-nums ${pctColor}`}>{row.pctUsed}%</span>
          </div>
          <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${barWidth}%` }} />
            {[50, 75, 90].map((tick) => (
              <span
                key={tick}
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-px bg-white/90"
                style={{ left: `${tick}%` }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Entries in {row.category}
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {categoryExpenses.length} {categoryExpenses.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {categoryExpenses.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center bg-slate-50 rounded-2xl">
              No expenses logged in {row.category} for {formatMonthLabel(monthKey)} yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto pr-1">
              {categoryExpenses.map((exp) => (
                <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-slate-900 truncate">{exp.title}</p>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <PriorityLabel priority={exp.priority} />
                      <span aria-hidden="true">·</span>
                      <span>{exp.memberName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{exp.date}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                      {formatCurrency(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(exp.id)}
                      aria-label={`Delete expense "${exp.title}"`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditBudgets();
            }}
            className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            Edit Cap
          </button>
          <button
            type="button"
            onClick={() => {
              const cat = row.category;
              onClose();
              onLogForCategory(cat);
            }}
            className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-[#14532d] hover:bg-[#166534] rounded-2xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Log Expense
          </button>
        </div>
      </div>
    </div>
  );
}
