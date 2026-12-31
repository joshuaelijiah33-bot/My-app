import * as XLSX from 'xlsx';
import {
  CATEGORIES,
  CategoryBudget,
  Expense,
  PurchasePriority,
  SavingsGoal,
} from '../types/budget';
import { ShoppingListItem } from '../types/assistant';
import { IncomeEntry } from '../types/settings';

export interface ParsedSheet {
  name: string;
  headers: string[];
  rows: Array<Record<string, string | number | boolean>>;
}

export interface ParsedExcelWorkbook {
  fileName: string;
  sheetNames: string[];
  sheets: Record<string, ParsedSheet>;
}

export interface MappedExpenseInput {
  title: string;
  amount: number;
  category: string;
  priority: PurchasePriority;
  memberName: string;
  date: string;
  notes: string;
}

export interface MappedIncomeInput {
  title: string;
  amount: number;
  category: IncomeEntry['category'];
  memberName: string;
  date: string;
  notes: string;
}

export interface MappedExcelTransactions {
  expenses: MappedExpenseInput[];
  incomes: MappedIncomeInput[];
  skippedRows: number;
}

export function normalizeExcelDate(value: unknown, fallbackDate: string): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof value === 'number' && Number.isFinite(value) && value > 1 && value < 2958465) {
    // Excel epoch starts 1899-12-30
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y >= 1900 && parsed.m >= 1 && parsed.m <= 12 && parsed.d >= 1 && parsed.d <= 31) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  const text = String(value ?? '').trim();
  if (!text) return fallbackDate;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or MM/DD/YYYY (prefer DD/MM/YYYY unless second segment > 12)
  const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(text);
  if (dmyMatch) {
    const a = Number(dmyMatch[1]);
    const b = Number(dmyMatch[2]);
    const y = dmyMatch[3];
    const day = b > 12 ? b : a;
    const month = b > 12 ? a : b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return fallbackDate;
}

export function parseExcelAmount(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = String(value ?? '')
    .trim()
    .replace(/[₹$€£,\s]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function matchBudgetCategory(raw: unknown): string {
  const text = String(raw ?? '').trim().toLowerCase();
  if (!text) return 'Groceries';
  const exact = CATEGORIES.find((c) => c.toLowerCase() === text);
  if (exact) return exact;
  if (/grocer|veg|milk|rice|food|mart|supermarket|kirana/.test(text)) return 'Groceries';
  if (/rent|electric|power|water|bill|wifi|internet|house|util|gas/.test(text)) return 'Housing & Utilities';
  if (/school|kid|child|tuition|book|toy|college|education/.test(text)) return 'Kids & School';
  if (/dining|restaurant|cafe|coffee|snack|pizza|swigg|zomato|lunch|dinner|eat/.test(text)) return 'Dining Out';
  if (/petrol|diesel|fuel|auto|cab|uber|ola|bus|train|metro|travel|transport|toll/.test(text)) return 'Transport';
  if (/med|pharma|doctor|clinic|health|hospital|care|checkup/.test(text)) return 'Health & Care';
  if (/movie|fun|trip|vacation|game|party|park|concert|stream|netflix/.test(text)) return 'Family Fun';
  if (/home|gear|appliance|repair|furnit|phone|laptop|ac|filter/.test(text)) return 'Home & Gear';
  return 'Groceries';
}

export function matchIncomeCategory(raw: unknown): IncomeEntry['category'] {
  const text = String(raw ?? '').trim().toLowerCase();
  if (/salary|wage|payroll/.test(text)) return 'Salary';
  if (/freelance|consult|gig|contract/.test(text)) return 'Freelance';
  if (/business|sales|profit|shop/.test(text)) return 'Business';
  if (/rent/.test(text)) return 'Rental';
  if (/bonus|reward|gift|dividend|interest/.test(text)) return 'Bonus';
  return 'Other';
}

export function matchPriority(raw: unknown): PurchasePriority {
  const text = String(raw ?? '').trim().toUpperCase();
  if (text === 'BUY' || text === 'NEED' || text === 'WANT' || text === 'LUXURY') {
    return text;
  }
  if (text.includes('LUX')) return 'LUXURY';
  if (text.includes('WANT') || text.includes('WISH')) return 'WANT';
  if (text.includes('BUY')) return 'BUY';
  return 'NEED';
}

function findHeaderKey(headers: string[], patterns: RegExp[]): string | undefined {
  for (const pat of patterns) {
    const found = headers.find((h) => pat.test(h.trim().toLowerCase()));
    if (found) return found;
  }
  return undefined;
}

function formatCellValue(raw: unknown): string | number | boolean {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof raw === 'number' || typeof raw === 'boolean') return raw;
  return String(raw ?? '').trim();
}

export function parseExcelBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
): ParsedExcelWorkbook {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetNames = wb.SheetNames || [];
  const sheets: Record<string, ParsedSheet> = {};

  for (const name of sheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rawRows = XLSX.utils.sheet_to_json<Array<unknown>>(ws, { header: 1, defval: '' });
    if (rawRows.length === 0) {
      sheets[name] = { name, headers: [], rows: [] };
      continue;
    }

    // Use first non-empty row as header row
    const headerRowIndex = rawRows.findIndex((r) => r.some((cell) => String(cell ?? '').trim() !== ''));
    if (headerRowIndex === -1) {
      sheets[name] = { name, headers: [], rows: [] };
      continue;
    }

    const rawHeaders = rawRows[headerRowIndex];
    const headers = rawHeaders.map((h, i) => {
      const label = String(h ?? '').trim();
      return label || `Column ${i + 1}`;
    });

    const rows: Array<Record<string, string | number | boolean>> = [];
    for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
      const arr = rawRows[r];
      if (!arr || !arr.some((cell) => String(cell ?? '').trim() !== '')) continue;
      const obj: Record<string, string | number | boolean> = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = formatCellValue(arr[c]);
      }
      rows.push(obj);
    }

    sheets[name] = { name, headers, rows };
  }

  return { fileName, sheetNames, sheets };
}

export function mapSheetToTransactions(
  sheet: ParsedSheet,
  fallbackDate: string,
  fallbackMember: string,
): MappedExcelTransactions {
  const expenses: MappedExpenseInput[] = [];
  const incomes: MappedIncomeInput[] = [];
  let skippedRows = 0;

  if (!sheet.headers.length || !sheet.rows.length) {
    return { expenses, incomes, skippedRows };
  }

  const h = sheet.headers;
  const typeKey = findHeaderKey(h, [/^type$/, /txn.?type/, /kind/, /dr.?cr/, /flow/]);
  const dateKey = findHeaderKey(h, [/^date$/, /date/, /dt$/]);
  const titleKey = findHeaderKey(h, [/^title$/, /^item$/, /description/, /particulars/, /name/, /expense/, /memo/, /detail/]);
  const categoryKey = findHeaderKey(h, [/^category$/, /category/, /^cat$/, /group/, /tag/]);
  const priorityKey = findHeaderKey(h, [/^priority$/, /priority/, /tier/, /need.?want/]);
  const memberKey = findHeaderKey(h, [/^member$/, /member/, /person/, /who/, /paid.?by/, /owner/]);
  const amountKey = findHeaderKey(h, [/^amount$/, /amount/, /^price$/, /^cost$/, /^total$/, /^value$/, /amt/]);
  const debitKey = findHeaderKey(h, [/debit/, /withdrawal/, /outflow/, /spent/]);
  const creditKey = findHeaderKey(h, [/credit/, /deposit/, /inflow/, /received/]);
  const notesKey = findHeaderKey(h, [/^notes?$/, /remark/, /comment/, /memo/]);

  for (const row of sheet.rows) {
    const rawTitle = titleKey ? String(row[titleKey] ?? '').trim() : '';
    const title = rawTitle.slice(0, 100);

    let signedAmount: number | null = null;
    let isIncome = false;

    if (amountKey) {
      const parsed = parseExcelAmount(row[amountKey]);
      if (parsed !== null && parsed !== 0) {
        signedAmount = parsed;
      }
    }

    if (signedAmount === null && (debitKey || creditKey)) {
      const creditVal = creditKey ? parseExcelAmount(row[creditKey]) : null;
      const debitVal = debitKey ? parseExcelAmount(row[debitKey]) : null;
      if (creditVal && creditVal > 0) {
        signedAmount = creditVal;
        isIncome = true;
      } else if (debitVal && debitVal > 0) {
        signedAmount = Math.abs(debitVal);
        isIncome = false;
      }
    }

    if (!title || signedAmount === null || signedAmount === 0) {
      skippedRows++;
      continue;
    }

    const rawType = typeKey ? String(row[typeKey] ?? '').trim().toLowerCase() : '';
    if (rawType) {
      isIncome = /income|credit|salary|earning|deposit|inflow|\bcr\b/.test(rawType);
    } else if (!creditKey && !debitKey && signedAmount < 0) {
      // Bank export convention: negative values are expenses
      isIncome = false;
    }

    const amount = Math.round(Math.abs(signedAmount) * 100) / 100;
    const date = normalizeExcelDate(dateKey ? row[dateKey] : '', fallbackDate);
    const memberName = (memberKey ? String(row[memberKey] ?? '').trim() : '') || fallbackMember || 'Family';
    const notes = (notesKey ? String(row[notesKey] ?? '').trim() : '').slice(0, 240);

    if (isIncome) {
      incomes.push({
        title,
        amount,
        category: matchIncomeCategory(categoryKey ? row[categoryKey] : title),
        memberName: memberName.slice(0, 50),
        date,
        notes,
      });
    } else {
      expenses.push({
        title,
        amount,
        category: matchBudgetCategory(categoryKey ? row[categoryKey] : title),
        priority: matchPriority(priorityKey ? row[priorityKey] : ''),
        memberName: memberName.slice(0, 50),
        date,
        notes,
      });
    }
  }

  return { expenses, incomes, skippedRows };
}

export function buildExcelWorkbook(input: {
  householdName: string;
  expenses: Expense[];
  incomes: IncomeEntry[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  shoppingItems: ShoppingListItem[];
}): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const totalIncome = input.incomes.reduce((sum, i) => sum + i.amount, 0);
  const totalExpenses = input.expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalBudgeted = input.budgets.reduce((sum, b) => sum + b.monthlyLimit, 0);
  const totalSaved = input.goals.reduce((sum, g) => sum + g.currentAmount, 0);

  const summarySheet = XLSX.utils.json_to_sheet([
    { Metric: 'Household', Value: input.householdName },
    { Metric: 'Exported Date', Value: new Date().toISOString().slice(0, 10) },
    { Metric: 'Total Recorded Income', Value: totalIncome },
    { Metric: 'Total Recorded Expenses', Value: totalExpenses },
    { Metric: 'Net Balance', Value: Math.round((totalIncome - totalExpenses) * 100) / 100 },
    { Metric: 'Total Monthly Budgeted', Value: totalBudgeted },
    { Metric: 'Total Savings in Goals', Value: totalSaved },
    { Metric: 'Expense Count', Value: input.expenses.length },
    { Metric: 'Income Count', Value: input.incomes.length },
  ]);
  summarySheet['!cols'] = [{ wch: 28 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  const combinedRows = [
    ...input.incomes.map((inc) => ({
      Type: 'Income',
      Date: inc.date,
      Title: inc.title,
      Category: inc.category,
      Priority: 'INCOME',
      Member: inc.memberName,
      Amount: inc.amount,
      Notes: inc.notes,
    })),
    ...input.expenses.map((exp) => ({
      Type: 'Expense',
      Date: exp.date,
      Title: exp.title,
      Category: exp.category,
      Priority: exp.priority,
      Member: exp.memberName,
      Amount: exp.amount,
      Notes: exp.notes,
    })),
  ].sort((a, b) => b.Date.localeCompare(a.Date));

  const txSheet = XLSX.utils.json_to_sheet(
    combinedRows.length > 0
      ? combinedRows
      : [{ Type: '', Date: '', Title: '', Category: '', Priority: '', Member: '', Amount: '', Notes: '' }],
  );
  txSheet['!cols'] = [
    { wch: 10 },
    { wch: 12 },
    { wch: 28 },
    { wch: 20 },
    { wch: 10 },
    { wch: 14 },
    { wch: 12 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, txSheet, 'Transactions');

  const expRows = input.expenses.map((exp) => ({
    Date: exp.date,
    Title: exp.title,
    Category: exp.category,
    Priority: exp.priority,
    Member: exp.memberName,
    Amount: exp.amount,
    Notes: exp.notes,
  }));
  const expSheet = XLSX.utils.json_to_sheet(
    expRows.length > 0
      ? expRows
      : [{ Date: '', Title: '', Category: '', Priority: '', Member: '', Amount: '', Notes: '' }],
  );
  XLSX.utils.book_append_sheet(wb, expSheet, 'Expenses');

  const incRows = input.incomes.map((inc) => ({
    Date: inc.date,
    Title: inc.title,
    Category: inc.category,
    Member: inc.memberName,
    Amount: inc.amount,
    Notes: inc.notes,
  }));
  const incSheet = XLSX.utils.json_to_sheet(
    incRows.length > 0 ? incRows : [{ Date: '', Title: '', Category: '', Member: '', Amount: '', Notes: '' }],
  );
  XLSX.utils.book_append_sheet(wb, incSheet, 'Income');

  const budgetRows = input.budgets.map((b) => ({
    Month: b.monthKey,
    Category: b.category,
    MonthlyLimit: b.monthlyLimit,
    AlertThresholdPct: b.alertThresholdPct,
    Fixed: b.isFixed ? 'Yes' : 'No',
  }));
  if (budgetRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(budgetRows), 'Budgets');
  }

  const goalRows = input.goals.map((g) => ({
    Title: g.title,
    Category: g.category,
    CurrentAmount: g.currentAmount,
    TargetAmount: g.targetAmount,
    Remaining: Math.max(0, g.targetAmount - g.currentAmount),
    TargetDate: g.targetDate,
  }));
  if (goalRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(goalRows), 'Savings Goals');
  }

  const shopRows = input.shoppingItems.map((s) => ({
    Item: s.name,
    List: s.listType || 'grocery',
    Quantity: s.quantity,
    Category: s.category,
    EstimatedPrice: s.estimatedPrice,
    ActualPrice: s.actualPrice ?? '',
    Purchased: s.purchased ? 'Yes' : 'No',
    Notes: s.notes,
  }));
  if (shopRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(shopRows), 'Shopping List');
  }

  return wb;
}

export function downloadExcelWorkbook(input: {
  householdName: string;
  expenses: Expense[];
  incomes: IncomeEntry[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  shoppingItems: ShoppingListItem[];
}): string {
  const wb = buildExcelWorkbook(input);
  const fileName = `budgetbloom-data-${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function downloadExcelTemplate(defaultDate: string): string {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      Type: 'Expense',
      Date: defaultDate,
      Title: 'Weekly Vegetables & Milk',
      Category: 'Groceries',
      Priority: 'NEED',
      Member: 'Maya',
      Amount: 850,
      Notes: 'Fresh produce market',
    },
    {
      Type: 'Income',
      Date: defaultDate,
      Title: 'Monthly Salary',
      Category: 'Salary',
      Priority: 'INCOME',
      Member: 'Alex',
      Amount: 75000,
      Notes: 'Primary deposit',
    },
  ];
  const sheet = XLSX.utils.json_to_sheet(sampleRows);
  sheet['!cols'] = [
    { wch: 10 },
    { wch: 12 },
    { wch: 26 },
    { wch: 18 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, sheet, 'Transactions');
  const fileName = 'budgetbloom-template.xlsx';
  XLSX.writeFile(wb, fileName);
  return fileName;
}
