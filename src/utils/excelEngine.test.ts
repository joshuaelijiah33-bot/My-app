import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  buildExcelWorkbook,
  mapSheetToTransactions,
  matchBudgetCategory,
  matchPriority,
  normalizeExcelDate,
  parseExcelAmount,
  parseExcelBuffer,
} from './excelEngine.ts';

test('normalizeExcelDate handles ISO, DMY, MDY, and Date objects', () => {
  assert.equal(normalizeExcelDate('2026-12-05', '2026-01-01'), '2026-12-05');
  assert.equal(normalizeExcelDate('05/12/2026', '2026-01-01'), '2026-12-05');
  assert.equal(normalizeExcelDate('12/25/2026', '2026-01-01'), '2026-12-25');
  assert.equal(normalizeExcelDate(new Date(2026, 11, 9), '2026-01-01'), '2026-12-09');
  assert.equal(normalizeExcelDate('', '2026-12-01'), '2026-12-01');
});

test('parseExcelAmount strips currency symbols and commas', () => {
  assert.equal(parseExcelAmount('₹1,250.50'), 1250.5);
  assert.equal(parseExcelAmount('$320'), 320);
  assert.equal(parseExcelAmount(450), 450);
  assert.equal(parseExcelAmount(''), null);
});

test('matchBudgetCategory and matchPriority normalize free-form labels', () => {
  assert.equal(matchBudgetCategory('Vegetables & Milk'), 'Groceries');
  assert.equal(matchBudgetCategory('Petrol refill'), 'Transport');
  assert.equal(matchBudgetCategory('Electricity Bill'), 'Housing & Utilities');
  assert.equal(matchPriority('lux'), 'LUXURY');
  assert.equal(matchPriority('Want'), 'WANT');
  assert.equal(matchPriority(''), 'NEED');
});

test('round-trips exported Excel workbook and parses transactions back cleanly', () => {
  const wb = buildExcelWorkbook({
    householdName: 'Rivera Family',
    expenses: [
      {
        id: 'e1',
        ownerId: 'demo',
        title: 'Fresh Milk & Bread',
        amount: 140,
        category: 'Groceries',
        priority: 'NEED',
        memberName: 'Maya',
        date: '2026-12-10',
        monthKey: '2026-12',
        notes: 'Morning run',
      },
    ],
    incomes: [
      {
        id: 'i1',
        title: 'Salary Deposit',
        amount: 85000,
        category: 'Salary',
        memberName: 'Alex',
        date: '2026-12-01',
        monthKey: '2026-12',
        notes: 'December',
      },
    ],
    budgets: [],
    goals: [],
    shoppingItems: [],
  });

  const raw = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const parsed = parseExcelBuffer(raw, 'budgetbloom-data.xlsx');

  assert.ok(parsed.sheetNames.includes('Summary'));
  assert.ok(parsed.sheetNames.includes('Transactions'));
  assert.equal(parsed.sheets.Transactions.rows.length, 2);

  const mapped = mapSheetToTransactions(parsed.sheets.Transactions, '2026-12-01', 'Family');
  assert.equal(mapped.expenses.length, 1);
  assert.equal(mapped.incomes.length, 1);
  assert.equal(mapped.expenses[0].title, 'Fresh Milk & Bread');
  assert.equal(mapped.expenses[0].amount, 140);
  assert.equal(mapped.incomes[0].title, 'Salary Deposit');
  assert.equal(mapped.incomes[0].amount, 85000);
});

test('mapSheetToTransactions supports debit/credit bank statement columns', () => {
  const mapped = mapSheetToTransactions(
    {
      name: 'Statement',
      headers: ['Date', 'Particulars', 'Debit', 'Credit'],
      rows: [
        { Date: '2026-12-02', Particulars: 'Petrol Station', Debit: '₹1,200', Credit: '' },
        { Date: '2026-12-03', Particulars: 'Freelance Payout', Debit: '', Credit: 15000 },
        { Date: '2026-12-04', Particulars: '', Debit: 50, Credit: '' },
      ],
    },
    '2026-12-01',
    'Maya',
  );
  assert.equal(mapped.expenses.length, 1);
  assert.equal(mapped.expenses[0].category, 'Transport');
  assert.equal(mapped.incomes.length, 1);
  assert.equal(mapped.incomes[0].amount, 15000);
  assert.equal(mapped.skippedRows, 1);
});
