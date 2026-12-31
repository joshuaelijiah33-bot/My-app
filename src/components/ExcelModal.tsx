import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  CategoryBudget,
  Expense,
  PurchasePriority,
  SavingsGoal,
} from '../types/budget';
import { ShoppingListItem } from '../types/assistant';
import { IncomeEntry } from '../types/settings';
import {
  ParsedExcelWorkbook,
  downloadExcelTemplate,
  downloadExcelWorkbook,
  mapSheetToTransactions,
  parseExcelBuffer,
} from '../utils/excelEngine';

const MAX_EXCEL_BYTES = 10 * 1024 * 1024; // 10 MB

interface ExcelModalProps {
  open: boolean;
  onClose: () => void;
  householdName: string;
  defaultDate: string;
  defaultMember: string;
  expenses: Expense[];
  incomes: IncomeEntry[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  shoppingItems: ShoppingListItem[];
  onImportExpense: (input: {
    title: string;
    amount: number;
    category: string;
    priority: PurchasePriority;
    memberName: string;
    date: string;
    notes: string;
  }) => Promise<void> | void;
  onImportIncome: (input: Omit<IncomeEntry, 'id' | 'monthKey'>) => void;
}

export function ExcelModal({
  open,
  onClose,
  householdName,
  defaultDate,
  defaultMember,
  expenses,
  incomes,
  budgets,
  goals,
  shoppingItems,
  onImportExpense,
  onImportIncome,
}: ExcelModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [workbook, setWorkbook] = useState<ParsedExcelWorkbook | null>(null);
  const [activeSheetName, setActiveSheetName] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const activeSheet = workbook ? workbook.sheets[activeSheetName] : null;

  const detected = useMemo(() => {
    if (!activeSheet) return { expenses: [], incomes: [], skippedRows: 0 };
    return mapSheetToTransactions(activeSheet, defaultDate, defaultMember);
  }, [activeSheet, defaultDate, defaultMember]);

  const filteredRows = useMemo(() => {
    if (!activeSheet) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeSheet.rows;
    return activeSheet.rows.filter((row) =>
      Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(q)),
    );
  }, [activeSheet, searchQuery]);

  if (!open) return null;

  const loadFile = async (file: File) => {
    setStatusMsg(null);
    if (file.size > MAX_EXCEL_BYTES) {
      setStatusMsg({ type: 'error', text: 'File is too large. Please pick an Excel/CSV file under 10 MB.' });
      return;
    }
    const lower = file.name.toLowerCase();
    if (!/\.(xlsx|xls|csv|ods)$/.test(lower)) {
      setStatusMsg({ type: 'error', text: 'Please select an Excel (.xlsx, .xls) or CSV (.csv) file.' });
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseExcelBuffer(buffer, file.name);
      if (parsed.sheetNames.length === 0) {
        setStatusMsg({ type: 'error', text: 'No sheets were found in this file.' });
        return;
      }
      setWorkbook(parsed);
      const preferredSheet =
        parsed.sheetNames.find((n) => /transaction|expense|sheet1|data/i.test(n)) || parsed.sheetNames[0];
      setActiveSheetName(preferredSheet);
      setSearchQuery('');
      setStatusMsg({
        type: 'success',
        text: `Opened "${file.name}" (${parsed.sheetNames.length} sheet${parsed.sheetNames.length === 1 ? '' : 's'}).`,
      });
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Could not read that file. Make sure it is a valid, unencrypted Excel or CSV file.',
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void loadFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void loadFile(file);
    }
  };

  const handleImport = async () => {
    if (isImporting) return;
    const totalCount = detected.expenses.length + detected.incomes.length;
    if (totalCount === 0) return;
    setIsImporting(true);
    try {
      for (const exp of detected.expenses) {
        await onImportExpense(exp);
      }
      for (const inc of detected.incomes) {
        onImportIncome(inc);
      }
      setStatusMsg({
        type: 'success',
        text: `Imported ${detected.expenses.length} expense(s) and ${detected.incomes.length} income item(s) into BudgetBloom!`,
      });
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Something went wrong while importing rows. Please review the sheet and try again.',
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleExport = () => {
    const fileName = downloadExcelWorkbook({
      householdName,
      expenses,
      incomes,
      budgets,
      goals,
      shoppingItems,
    });
    setStatusMsg({ type: 'success', text: `Downloaded ${fileName} with all your BudgetBloom sheets.` });
  };

  const handleTemplate = () => {
    const fileName = downloadExcelTemplate(defaultDate);
    setStatusMsg({ type: 'success', text: `Downloaded starter template ${fileName}.` });
  };

  const previewRows = filteredRows.slice(0, 60);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Excel Files"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                Excel Files
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                Open, preview, import & export .xlsx, .xls, and .csv spreadsheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Excel Files"
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Quick Export & Template Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-3 rounded-2xl bb-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Export BudgetBloom (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handleTemplate}
              className="px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[var(--bb-primary)] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download Template (.xlsx)</span>
            </button>
          </div>

          {/* Dropzone / File Picker */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-[var(--bb-primary)] bg-emerald-50/60 dark:bg-emerald-950/30'
                : 'border-slate-300 dark:border-slate-700 hover:border-[var(--bb-primary)] bg-slate-50/70 dark:bg-slate-950/50'
            }`}
          >
            <Upload className="w-6 h-6 mx-auto text-slate-500 dark:text-slate-400 mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {workbook ? 'Open another Excel file' : 'Tap to open an Excel or CSV file'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Supports .xlsx, .xls, and .csv up to 10 MB — stays private on your device
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Status Banner */}
          {statusMsg && (
            <div
              role="status"
              className={`px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-900'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900'
              }`}
            >
              {statusMsg.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Workbook Preview */}
          {workbook && activeSheet && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {workbook.sheetNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setActiveSheetName(name)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                        activeSheetName === name
                          ? 'bb-btn-primary'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {name} ({workbook.sheets[name]?.rows.length || 0})
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWorkbook(null);
                    setActiveSheetName('');
                    setSearchQuery('');
                    setStatusMsg(null);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Clear preview
                </button>
              </div>

              {/* Search & Import Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search rows in this sheet..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Found {detected.expenses.length} exp · {detected.incomes.length} inc
                    {detected.skippedRows > 0 ? ` (${detected.skippedRows} skipped)` : ''}
                  </span>
                  <button
                    type="button"
                    disabled={isImporting || detected.expenses.length + detected.incomes.length === 0}
                    onClick={() => {
                      void handleImport();
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold bb-btn-primary rounded-xl disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {isImporting ? 'Importing...' : 'Import Entries'}
                  </button>
                </div>
              </div>

              {/* Spreadsheet Table */}
              {activeSheet.headers.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">This sheet is empty.</p>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto max-h-72">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 z-10">
                        <tr>
                          <th className="px-2.5 py-2 font-semibold text-slate-400 border-b border-r border-slate-200 dark:border-slate-700 w-9 text-center">
                            #
                          </th>
                          {activeSheet.headers.map((header) => (
                            <th
                              key={header}
                              className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 whitespace-nowrap"
                            >
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                        {previewRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="px-2.5 py-1.5 text-slate-400 font-mono border-r border-slate-100 dark:border-slate-800 text-center tabular-nums">
                              {idx + 1}
                            </td>
                            {activeSheet.headers.map((header) => (
                              <td
                                key={header}
                                className="px-3 py-1.5 text-slate-700 dark:text-slate-200 whitespace-nowrap max-w-[200px] truncate"
                                title={String(row[header] ?? '')}
                              >
                                {String(row[header] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                        {previewRows.length === 0 && (
                          <tr>
                            <td
                              colSpan={activeSheet.headers.length + 1}
                              className="px-4 py-6 text-center text-slate-500"
                            >
                              No matching rows found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {filteredRows.length > 60 && (
                    <p className="px-3 py-1.5 text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
                      Showing first 60 of {filteredRows.length} rows (all detected rows will be imported).
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
