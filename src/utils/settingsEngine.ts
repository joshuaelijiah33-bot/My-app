import {
  CURRENCY_META,
  CurrencyCode,
  DateFormatOption,
  IncomeEntry,
  TimeFormatOption,
} from '../types/settings';
import { Expense } from '../types/budget';

export function formatMoneyWithSettings(
  amount: number,
  currency: CurrencyCode,
  hideAmounts = false,
): string {
  const meta = CURRENCY_META[currency] || CURRENCY_META.INR;
  if (hideAmounts) {
    return `${meta.symbol}••••`;
  }
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatCompactMoneyWithSettings(
  amount: number,
  currency: CurrencyCode,
  hideAmounts = false,
): string {
  const meta = CURRENCY_META[currency] || CURRENCY_META.INR;
  if (hideAmounts) {
    return `${meta.symbol}•••`;
  }
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (currency === 'INR') {
    if (abs >= 10000000) {
      const val = Math.round((abs / 10000000) * 10) / 10;
      return `${sign}${meta.symbol}${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}Cr`;
    }
    if (abs >= 100000) {
      const val = Math.round((abs / 100000) * 10) / 10;
      return `${sign}${meta.symbol}${val >= 10 ? Math.round(val) : val.toFixed(1).replace(/\.0$/, '')}L`;
    }
  } else {
    if (abs >= 1000000) {
      const val = Math.round((abs / 1000000) * 10) / 10;
      return `${sign}${meta.symbol}${val.toFixed(1).replace(/\.0$/, '')}M`;
    }
  }
  if (abs >= 10000) {
    const val = Math.round((abs / 1000) * 10) / 10;
    return `${sign}${meta.symbol}${val.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return formatMoneyWithSettings(amount, currency, false);
}

export function formatDateByPreference(isoDate: string, format: DateFormatOption): string {
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  if (format === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  if (format === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
  return `${d}/${m}/${y}`;
}

export function computeYearlyBreakdown(
  expenses: Expense[],
  incomeEntries: IncomeEntry[],
  fallbackMonthlyIncome: number,
  year: string,
): {
  year: string;
  totalExpenses: number;
  totalIncome: number;
  netSavings: number;
  months: Array<{ monthKey: string; label: string; expenses: number; income: number; savings: number }>;
} {
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const expMap = new Map<string, number>();
  const incMap = new Map<string, number>();

  for (const e of expenses) {
    if (e.date.startsWith(`${year}-`)) {
      const mk = e.date.slice(0, 7);
      expMap.set(mk, (expMap.get(mk) || 0) + e.amount);
    }
  }

  for (const inc of incomeEntries) {
    if (inc.date.startsWith(`${year}-`)) {
      const mk = inc.date.slice(0, 7);
      incMap.set(mk, (incMap.get(mk) || 0) + inc.amount);
    }
  }

  let totalExpenses = 0;
  let totalIncome = 0;

  const months = shortMonths.map((label, idx) => {
    const mk = `${year}-${String(idx + 1).padStart(2, '0')}`;
    const mExp = Math.round((expMap.get(mk) || 0) * 100) / 100;
    const recordedInc = incMap.get(mk) || 0;
    const mInc = recordedInc > 0 ? Math.round(recordedInc * 100) / 100 : mExp > 0 ? fallbackMonthlyIncome : 0;
    totalExpenses += mExp;
    totalIncome += mInc;
    return {
      monthKey: mk,
      label,
      expenses: mExp,
      income: mInc,
      savings: Math.round((mInc - mExp) * 100) / 100,
    };
  });

  return {
    year,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    totalIncome: Math.round(totalIncome * 100) / 100,
    netSavings: Math.round((totalIncome - totalExpenses) * 100) / 100,
    months,
  };
}

export function buildTransactionsCsv(expenses: Expense[], incomes: IncomeEntry[]): string {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const rows: string[] = ['Type,Date,Title,Category,Priority,Member,Amount,Notes'];
  for (const inc of incomes) {
    rows.push(
      ['Income', inc.date, inc.title, inc.category, 'INCOME', inc.memberName, inc.amount, inc.notes]
        .map(escape)
        .join(','),
    );
  }
  for (const exp of expenses) {
    rows.push(
      ['Expense', exp.date, exp.title, exp.category, exp.priority, exp.memberName, exp.amount, exp.notes]
        .map(escape)
        .join(','),
    );
  }
  return rows.join('\n');
}

export function getDueReminderStatus(daysUntil: number): 'overdue' | 'today' | 'tomorrow' | 'soon' | 'upcoming' {
  if (daysUntil < 0) return 'overdue';
  if (daysUntil === 0) return 'today';
  if (daysUntil === 1) return 'tomorrow';
  if (daysUntil <= 7) return 'soon';
  return 'upcoming';
}

export function validatePinCode(pin: string): boolean {
  return /^[0-9]{4}$/.test(pin);
}

export function formatLiveClockTime(
  date: Date,
  format: TimeFormatOption = '12h',
  showSeconds = false,
): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  if (format === '24h') {
    const h24 = String(hours).padStart(2, '0');
    return showSeconds ? `${h24}:${minutes}:${seconds}` : `${h24}:${minutes}`;
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return showSeconds ? `${h12}:${minutes}:${seconds} ${period}` : `${h12}:${minutes} ${period}`;
}

export function formatTime24WithSettings(
  time24: string,
  format: TimeFormatOption = '12h',
): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time24.trim());
  if (!match) return time24;
  const hours = Number(match[1]);
  const minutes = match[2];
  if (format === '24h') {
    return `${match[1]}:${minutes}`;
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${minutes} ${period}`;
}

export function formatLiveDateLabel(date: Date, dateFormat: DateFormatOption): string {
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const iso = `${y}-${m}-${d}`;
  return `${weekdays[date.getDay()]}, ${formatDateByPreference(iso, dateFormat)}`;
}
