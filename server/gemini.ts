import { GoogleGenAI } from '@google/genai';

const MODEL_ID = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export interface FinancialSnapshotInput {
  householdName?: string;
  monthLabel?: string;
  currencyCode?: string;
  monthlyIncome?: number;
  monthlyBudget?: number;
  totalSpent?: number;
  remainingBudget?: number;
  totalSavings?: number;
  daysRemaining?: number;
  topCategories?: Array<{ name: string; spent: number; limit: number; pctUsed: number }>;
  subscriptionsMonthlyTotal?: number;
  activeSubscriptionsCount?: number;
  upcomingBillsTotal?: number;
  upcomingBillsCount?: number;
  emergencyFundBalance?: number;
  emergencyFundMonths?: number;
  totalDebtBalance?: number;
  debtMinMonthly?: number;
  noSpendStreakDays?: number;
  checkInStreakDays?: number;
  recentExpenses?: Array<{ title: string; amount: number; category: string; priority: string }>;
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function str(v: unknown, maxLen = 80): string {
  return typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen) : '';
}

export function sanitizeSnapshot(raw: unknown): FinancialSnapshotInput {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cats = Array.isArray(obj.topCategories)
    ? obj.topCategories.slice(0, 10).map((c) => {
        const row = c && typeof c === 'object' ? (c as Record<string, unknown>) : {};
        return {
          name: str(row.name, 40),
          spent: num(row.spent),
          limit: num(row.limit),
          pctUsed: num(row.pctUsed),
        };
      })
    : [];
  const exps = Array.isArray(obj.recentExpenses)
    ? obj.recentExpenses.slice(0, 12).map((e) => {
        const row = e && typeof e === 'object' ? (e as Record<string, unknown>) : {};
        return {
          title: str(row.title, 60),
          amount: num(row.amount),
          category: str(row.category, 30),
          priority: str(row.priority, 12),
        };
      })
    : [];

  return {
    householdName: str(obj.householdName, 60) || 'Your Family',
    monthLabel: str(obj.monthLabel, 30) || 'This Month',
    currencyCode: str(obj.currencyCode, 6) || 'INR',
    monthlyIncome: num(obj.monthlyIncome),
    monthlyBudget: num(obj.monthlyBudget),
    totalSpent: num(obj.totalSpent),
    remainingBudget: num(obj.remainingBudget),
    totalSavings: num(obj.totalSavings),
    daysRemaining: Math.max(0, Math.round(num(obj.daysRemaining))),
    topCategories: cats,
    subscriptionsMonthlyTotal: num(obj.subscriptionsMonthlyTotal),
    activeSubscriptionsCount: Math.max(0, Math.round(num(obj.activeSubscriptionsCount))),
    upcomingBillsTotal: num(obj.upcomingBillsTotal),
    upcomingBillsCount: Math.max(0, Math.round(num(obj.upcomingBillsCount))),
    emergencyFundBalance: num(obj.emergencyFundBalance),
    emergencyFundMonths: num(obj.emergencyFundMonths),
    totalDebtBalance: num(obj.totalDebtBalance),
    debtMinMonthly: num(obj.debtMinMonthly),
    noSpendStreakDays: Math.max(0, Math.round(num(obj.noSpendStreakDays))),
    checkInStreakDays: Math.max(0, Math.round(num(obj.checkInStreakDays))),
    recentExpenses: exps,
  };
}

function formatSnapshotBlock(snap: FinancialSnapshotInput): string {
  const cur = snap.currencyCode || 'INR';
  const catLines = (snap.topCategories || [])
    .map((c) => `  - ${c.name}: ${cur} ${c.spent} / ${cur} ${c.limit} (${c.pctUsed}%)`)
    .join('\n');
  const expLines = (snap.recentExpenses || [])
    .map((e) => `  - ${e.title}: ${cur} ${e.amount} (${e.category}, ${e.priority})`)
    .join('\n');

  return [
    `Family: ${snap.householdName} | Period: ${snap.monthLabel} | Currency: ${cur}`,
    `Income: ${cur} ${snap.monthlyIncome} | Budget: ${cur} ${snap.monthlyBudget} | Spent: ${cur} ${snap.totalSpent} | Remaining: ${cur} ${snap.remainingBudget}`,
    `Net Savings This Month: ${cur} ${snap.totalSavings} | Days Left in Month: ${snap.daysRemaining}`,
    `Active Subscriptions: ${snap.activeSubscriptionsCount} (${cur} ${snap.subscriptionsMonthlyTotal}/mo)`,
    `Upcoming Unpaid Bills: ${snap.upcomingBillsCount} (${cur} ${snap.upcomingBillsTotal})`,
    `Emergency Fund: ${cur} ${snap.emergencyFundBalance} (${snap.emergencyFundMonths} months covered)`,
    `Total Debt: ${cur} ${snap.totalDebtBalance} (Min monthly: ${cur} ${snap.debtMinMonthly})`,
    `Check-in Streak: ${snap.checkInStreakDays}d | No-Spend Streak: ${snap.noSpendStreakDays}d`,
    catLines ? `Categories:\n${catLines}` : 'Categories: none recorded',
    expLines ? `Recent Expenses:\n${expLines}` : 'Recent Expenses: none recorded',
  ].join('\n');
}

export async function askBudgetBloomAI(params: {
  question: string;
  snapshot: FinancialSnapshotInput;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<string> {
  const ai = getGeminiClient();
  const safeHistory = (params.history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${str(m.text, 500)}`)
    .join('\n');

  const prompt = [
    'Here is the family financial snapshot (use ONLY these real numbers; never invent transactions):',
    formatSnapshotBlock(params.snapshot),
    safeHistory ? `\nRecent conversation:\n${safeHistory}` : '',
    `\nUser question: ${params.question}`,
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_ID,
    input: prompt,
    system_instruction:
      'You are BudgetBloom AI, a warm, practical, easy-to-understand family money coach. ' +
      'Answer concisely in 2-5 short sentences or crisp bullet points using plain language and the exact currency & numbers from the snapshot. ' +
      'Never invent spending, never give legal/investment/medical advice, and never output raw HTML.',
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('BudgetBloom AI returned an empty response. Please try again.');
  }
  return text;
}

export interface MonthlyAIReport {
  headline: string;
  healthScore: number;
  healthLabel: string;
  summary: string;
  highlights: string[];
  warnings: string[];
  savingsMoves: string[];
  subscriptionNote: string;
  debtNote: string;
}

export async function generateMonthlyAIReport(snapshot: FinancialSnapshotInput): Promise<MonthlyAIReport> {
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create({
    model: MODEL_ID,
    input: [
      'Generate a concise, practical Monthly AI Money Report for this family using ONLY the real snapshot below. Never invent transactions or balances.',
      formatSnapshotBlock(snapshot),
    ].join('\n\n'),
    system_instruction:
      'You are BudgetBloom AI creating a friendly, encouraging monthly family money report. ' +
      'Keep every string short, concrete, and strictly grounded in the provided numbers. ' +
      'Compute healthScore from 0 to 100 based on budget usage, savings rate, emergency runway, and debt load.',
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string', description: 'Short uplifting or focused title under 10 words.' },
          healthScore: { type: 'integer', description: 'Financial wellness score between 0 and 100.' },
          healthLabel: { type: 'string', description: 'One or two words like Strong, Steady, Needs Focus.' },
          summary: { type: 'string', description: 'Two clear sentences summarizing the month.' },
          highlights: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 positive wins based on recorded numbers.',
          },
          warnings: {
            type: 'array',
            items: { type: 'string' },
            description: '1-3 areas nearing limit or needing attention.',
          },
          savingsMoves: {
            type: 'array',
            items: { type: 'string' },
            description: '3 specific actionable ways to save next month.',
          },
          subscriptionNote: { type: 'string', description: 'One concise sentence on active subscriptions.' },
          debtNote: { type: 'string', description: 'One concise sentence on debt and emergency buffer.' },
        },
        required: [
          'headline',
          'healthScore',
          'healthLabel',
          'summary',
          'highlights',
          'warnings',
          'savingsMoves',
          'subscriptionNote',
          'debtNote',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('BudgetBloom AI returned an empty report. Please try again.');
  }
  const parsed = JSON.parse(raw) as Partial<MonthlyAIReport>;
  return {
    headline: str(parsed.headline, 90) || 'Monthly Money Snapshot',
    healthScore: Math.min(100, Math.max(0, Math.round(num(parsed.healthScore)))),
    healthLabel: str(parsed.healthLabel, 24) || 'Steady',
    summary: str(parsed.summary, 400) || '',
    highlights: Array.isArray(parsed.highlights) ? parsed.highlights.slice(0, 4).map((x) => str(x, 200)).filter(Boolean) : [],
    warnings: Array.isArray(parsed.warnings) ? parsed.warnings.slice(0, 4).map((x) => str(x, 200)).filter(Boolean) : [],
    savingsMoves: Array.isArray(parsed.savingsMoves) ? parsed.savingsMoves.slice(0, 4).map((x) => str(x, 200)).filter(Boolean) : [],
    subscriptionNote: str(parsed.subscriptionNote, 240) || '',
    debtNote: str(parsed.debtNote, 240) || '',
  };
}

export function extractApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const rawStatus = Number(e?.status ?? e?.statusCode ?? 0);
  const msg = typeof e?.message === 'string' ? e.message : 'Unable to reach BudgetBloom AI right now.';

  if (rawStatus === 503 || msg.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'BudgetBloom AI is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawStatus === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Please check your API key in Settings > Secrets.',
    };
  }
  if (rawStatus === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI usage limit reached right now. Please wait a moment and try again.',
    };
  }
  if (rawStatus === 404 || msg.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'The AI model could not be reached right now.',
    };
  }
  return {
    status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    message: msg.slice(0, 220),
  };
}
