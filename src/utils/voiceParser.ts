import { CATEGORIES, PurchasePriority } from '../types/budget';
import { INCOME_CATEGORIES, IncomeEntry, LanguageCode } from '../types/settings';
import { addDaysToDate } from './assistantEngine';

export type VoiceEntryKind =
  | 'expense'
  | 'income'
  | 'shopping'
  | 'planned'
  | 'bill'
  | 'calendar'
  | 'health'
  | 'home';

export interface ParsedVoiceEntry {
  kind: VoiceEntryKind;
  title: string;
  amount: number;
  category: string;
  incomeCategory: IncomeEntry['category'];
  priority: PurchasePriority;
  quantity: string;
  date: string;
  notes: string;
  rawTranscript: string;
}

export function getSpeechRecognitionLocale(language: LanguageCode): string {
  switch (language) {
    case 'hi':
      return 'hi-IN';
    case 'mr':
      return 'mr-IN';
    case 'gu':
      return 'gu-IN';
    default:
      return 'en-IN';
  }
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

function parseSpokenEnglishNumber(text: string): number | null {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);

  let found = false;
  let total = 0;
  let current = 0;

  for (const tok of tokens) {
    if (tok in NUMBER_WORDS) {
      current += NUMBER_WORDS[tok];
      found = true;
    } else if (tok === 'hundred' && (current > 0 || found)) {
      current = (current || 1) * 100;
      found = true;
    } else if (tok === 'thousand' && (current > 0 || found)) {
      total += (current || 1) * 1000;
      current = 0;
      found = true;
    } else if (tok === 'lakh' && (current > 0 || found)) {
      total += (current || 1) * 100000;
      current = 0;
      found = true;
    } else if (tok === 'and' && found) {
      continue;
    } else if (found) {
      // End of first number phrase
      break;
    }
  }

  if (!found) return null;
  const result = total + current;
  return result > 0 ? result : null;
}

function extractQuantity(text: string): { quantity: string; stripped: string } {
  const qtyRegex = /\b(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|gram|grams|l|ltr|litre|litres|liter|liters|ml|pack|packs|packet|packets|dozen|pcs|pc|bottle|bottles|box|boxes)\b/i;
  const match = text.match(qtyRegex);
  if (!match) return { quantity: '', stripped: text };
  return {
    quantity: `${match[1]} ${match[2].toLowerCase()}`,
    stripped: text.replace(match[0], ' ').replace(/\s+/g, ' ').trim(),
  };
}

function extractAmount(text: string): { amount: number; stripped: string } {
  // 1. Check currency-prefixed or plain numeric values (supports 2.5k, 1,200, ₹500, rs 65)
  const amountRegex = /(?:₹|rs\.?|inr|\$|usd|£|gbp|€|eur)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakh|rupees|rupee|rs\.?|inr|bucks|dollars?)?\b/i;
  const match = text.match(amountRegex);
  if (match) {
    const rawNum = Number(match[1].replace(/,/g, ''));
    const suffix = (match[2] || '').toLowerCase();
    if (Number.isFinite(rawNum) && rawNum > 0) {
      let amount = rawNum;
      if (suffix === 'k' || suffix === 'thousand') amount *= 1000;
      if (suffix === 'lakh') amount *= 100000;
      return {
        amount: Math.round(amount * 100) / 100,
        stripped: text.replace(match[0], ' ').replace(/\s+/g, ' ').trim(),
      };
    }
  }

  // 2. Fallback to simple spoken English number words ("five hundred")
  const spoken = parseSpokenEnglishNumber(text);
  if (spoken !== null) {
    return { amount: spoken, stripped: text };
  }

  return { amount: 0, stripped: text };
}

function extractDate(text: string, todayDate: string): { date: string; stripped: string } {
  const lower = text.toLowerCase();
  if (/\b(day after tomorrow|parso)\b/.test(lower)) {
    return {
      date: addDaysToDate(todayDate, 2),
      stripped: text.replace(/\b(day after tomorrow|parso)\b/gi, ' ').replace(/\s+/g, ' ').trim(),
    };
  }
  if (/\b(tomorrow|next day)\b/.test(lower) || lower.includes('कल') || lower.includes('उद्या') || lower.includes('આવતીકાલે')) {
    return {
      date: addDaysToDate(todayDate, 1),
      stripped: text
        .replace(/\b(tomorrow|next day)\b/gi, ' ')
        .replace(/कल|उद्या|આવતીકાલે/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    };
  }
  if (/\byesterday\b/.test(lower)) {
    return {
      date: addDaysToDate(todayDate, -1),
      stripped: text.replace(/\byesterday\b/gi, ' ').replace(/\s+/g, ' ').trim(),
    };
  }
  if (/\btoday\b/.test(lower) || lower.includes('आज') || lower.includes('આજે')) {
    return {
      date: todayDate,
      stripped: text
        .replace(/\btoday\b/gi, ' ')
        .replace(/आज|આજે/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    };
  }
  return { date: todayDate, stripped: text };
}

function detectCategory(lower: string): string {
  if (/(grocery|groceries|milk|rice|vegetable|vegetables|veg|sabzi|fruit|fruits|dal|atta|oil|bread|egg|eggs|sugar|tea|coffee|paneer|flour|दूध|सब्जी|चावल|किराना|भाजी|किराणा|દૂધ|શાક)/.test(lower)) {
    return 'Groceries';
  }
  if (/(petrol|diesel|fuel|gas|uber|ola|auto|rickshaw|cab|taxi|bus|train|metro|toll|travel|commute|ticket|parking|पेट्रोल|डीजल|टिकट|प्रवास|પેટ્રોલ)/.test(lower)) {
    return 'Transport';
  }
  if (/(dinner|lunch|breakfast|food|restaurant|cafe|coffee|snack|snacks|pizza|burger|swiggy|zomato|dining|chai|hotel|खाना|चाय|नाश्ता|भोजन|જેમવાનું|જમવાનું)/.test(lower)) {
    return 'Dining Out';
  }
  if (/(medicine|medicines|tablet|doctor|clinic|hospital|pharmacy|chemist|health|checkup|vitamin|dental|medical|दवाई|दवा|डॉक्टर|औषध|દવા|ડૉક્ટર)/.test(lower)) {
    return 'Health & Care';
  }
  if (/(rent|electricity|power|water bill|internet|wifi|broadband|recharge|mobile bill|phone bill|emi|insurance|loan|maintenance bill|gas cylinder|cylinder|किराया|बिजली|बिल|रिचार्ज|भाडे|વીજળી|બિલ)/.test(lower)) {
    return 'Housing & Utilities';
  }
  if (/(school|tuition|fees|book|books|notebook|uniform|kids|toy|toys|stationery|pen|pencil|स्कूल|फीस|शाळा|ફી)/.test(lower)) {
    return 'Kids & School';
  }
  if (/(movie|cinema|outing|park|vacation|trip|gift|birthday|party|game|netflix|subscription|music|fun|मूवी|फिल्म|गिफ्ट|પાર્ટી)/.test(lower)) {
    return 'Family Fun';
  }
  if (/(bulb|battery|ac |servicing|tank|filter|plumber|repair|furniture|phone|watch|laptop|tv|fridge|washing|appliance|shoes|clothes|shirt|dress|home|gear|पंखा|मरम्मत)/.test(lower)) {
    return 'Home & Gear';
  }
  return CATEGORIES[0];
}

function detectIncomeCategory(lower: string): IncomeEntry['category'] {
  if (/(salary|paycheck|wage|वेतन|पगार|પગાર)/.test(lower)) return 'Salary';
  if (/(business|shop|sales|client|व्यापार|व्यवसाय|ધંધો)/.test(lower)) return 'Business';
  if (/(freelance|project|consulting|gig)/.test(lower)) return 'Freelance';
  if (/(bonus|incentive|reward|बोनस|બોનસ)/.test(lower)) return 'Bonus';
  if (/(rent received|rental|भाड़ा मिला)/.test(lower)) return 'Rental';
  if (/(dividend|interest|stock|mutual fund|investment|ब्याज)/.test(lower)) return 'Other';
  return INCOME_CATEGORIES[INCOME_CATEGORIES.length - 1];
}

function detectPriority(lower: string, kind: VoiceEntryKind): PurchasePriority {
  if (/\b(luxury|splurge|expensive|लक्ज़री)\b/.test(lower)) return 'LUXURY';
  if (/\b(want|wish|nice to have)\b/.test(lower) || lower.includes('चाहता') || lower.includes('चाहिए')) {
    return kind === 'planned' ? 'WANT' : 'WANT';
  }
  if (/\b(need|essential|urgent|must|जरूरी|आवश्यक|गरज|જરૂરી)\b/.test(lower)) return 'NEED';
  if (/\b(buy|purchase|refill|खरीद|खरेदी|ખરીદ)\b/.test(lower)) return 'BUY';
  if (/(restaurant|pizza|movie|outing|swiggy|zomato|dining|cafe|game|gift|watch|gadget)/.test(lower)) {
    return 'WANT';
  }
  return 'NEED';
}

function detectKind(lower: string): VoiceEntryKind {
  if (/(income|salary|earned|received|bonus|paycheck|freelance|dividend|वेतन|कमाई|मिला|पगार|આવક|પગાર)/.test(lower)) {
    return 'income';
  }
  if (/(shopping list|grocery list|to shopping|add to list|buy list|शॉपिंग लिस्ट|किराना लिस्ट|यादी|યાદી)/.test(lower)) {
    return 'shopping';
  }
  if (/(medicine reminder|take medicine|doctor appointment|health reminder|checkup reminder|tablet|vitamin|vaccination|दवाई याद|डॉक्टर अपॉइंटमेंट|गोळी|દવા યાદ)/.test(lower)) {
    return 'health';
  }
  if (/(ac service|ac servicing|water tank|tank cleaning|car service|bike service|vehicle service|filter service|ro service|gas cylinder|pest control|home maintenance|टंकी सफाई|सर्विसिंग|सिलेंडर)/.test(lower)) {
    return 'home';
  }
  if (/(bill reminder|remind.*bill|due tomorrow|electricity bill|internet bill|wifi bill|mobile recharge|recharge|insurance premium|loan emi|\bemi\b|rent due|बिल याद|रिचार्ज)/.test(lower)) {
    return 'bill';
  }
  if (/(birthday|anniversary|school event|appointment|meeting|ptm|calendar|event|reminder|remind me|जन्मदिन|सालगिरह|वाढदिवस|યાદ)/.test(lower)) {
    return 'calendar';
  }
  if (/(about to buy|plan to buy|planning to buy|want to buy|thinking to buy|maybe buy|खरीदना है|खरीदने वाला|लेना है|खरेदी करायचे)/.test(lower)) {
    return 'planned';
  }
  return 'expense';
}

function cleanTitle(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/\b(spent|spend|paid|pay|add|log|record|save|note|bought|buy|purchased|purchase|on|for|at|to|in|my|the|a|an|of|from|please|rupees|rupee|rs\.?|inr|dollars?|bucks|income|expense|shopping list|grocery list|reminder|remind me|remind|about to|plan to|planning to|want to|need|want|luxury|bill|due)\b/gi, ' ')
    .replace(/[₹$£€,.:;!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return fallback;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function parseVoiceTranscript(
  rawTranscript: string,
  todayDate: string,
  forcedKind?: VoiceEntryKind,
): ParsedVoiceEntry {
  const raw = rawTranscript.trim();
  const lower = raw.toLowerCase();

  const kind = forcedKind || detectKind(lower);
  const { date, stripped: withoutDate } = extractDate(raw, todayDate);
  const { quantity, stripped: withoutQty } = extractQuantity(withoutDate);
  const { amount, stripped: withoutAmount } = extractAmount(withoutQty);

  const category = detectCategory(lower);
  const incomeCategory = detectIncomeCategory(lower);
  const priority = detectPriority(lower, kind);

  const fallbackTitle =
    kind === 'income'
      ? incomeCategory
      : kind === 'shopping'
      ? 'Grocery item'
      : kind === 'bill'
      ? 'Monthly bill'
      : kind === 'health'
      ? 'Health reminder'
      : kind === 'home'
      ? 'Home maintenance'
      : kind === 'calendar'
      ? 'Family event'
      : category;

  const title = cleanTitle(withoutAmount, fallbackTitle);

  return {
    kind,
    title,
    amount,
    category,
    incomeCategory,
    priority,
    quantity,
    date,
    notes: '',
    rawTranscript: raw,
  };
}
