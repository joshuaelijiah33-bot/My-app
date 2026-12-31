import React from 'react';
import { HelpCircle } from 'lucide-react';
import { FourQuestionsAnswers } from '../types/assistant';
import { PurchasePriority } from '../types/budget';
import { PurchaseGuidance } from '../utils/budgetEngine';
import { evaluateFourQuestions } from '../utils/assistantEngine';

interface FourQuestionsPanelProps {
  answers: FourQuestionsAnswers;
  onChange: (next: FourQuestionsAnswers) => void;
  priority: PurchasePriority;
  budgetGuidance?: PurchaseGuidance | null;
  compact?: boolean;
}

const QUESTIONS: Array<{
  key: keyof FourQuestionsAnswers;
  label: string;
  helper: string;
  goodWhenYes: boolean;
}> = [
  {
    key: 'reallyNeed',
    label: 'Do I really need this?',
    helper: 'Essential for family life right now?',
    goodWhenYes: true,
  },
  {
    key: 'canAfford',
    label: 'Can I afford it?',
    helper: 'Fits within this month’s remaining budget?',
    goodWhenYes: true,
  },
  {
    key: 'cheaperAlternative',
    label: 'Is there a cheaper alternative?',
    helper: 'Different brand, store, or refill pack?',
    goodWhenYes: false,
  },
  {
    key: 'canPostpone',
    label: 'Can I postpone this purchase?',
    helper: 'Okay to wait 48 hours or next month?',
    goodWhenYes: false,
  },
];

export function FourQuestionsPanel({
  answers,
  onChange,
  priority,
  budgetGuidance,
  compact = false,
}: FourQuestionsPanelProps) {
  const evaluation = evaluateFourQuestions(answers, priority, budgetGuidance);

  const verdictStyle =
    evaluation.verdict === 'buy'
      ? 'bg-teal-50 border-teal-200 text-teal-900'
      : evaluation.verdict === 'skip'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : 'bg-amber-50 border-amber-200 text-amber-900';

  return (
    <div className={`rounded-xl border border-slate-200 bg-slate-50/70 ${compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <HelpCircle className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
          <span>Four Things Before Buying</span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-500">
          {evaluation.answeredCount}/4 checked
        </span>
      </div>

      <div className="divide-y divide-slate-200/70">
        {QUESTIONS.map((q) => {
          const val = answers[q.key];
          return (
            <div key={q.key} className="py-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900">{q.label}</p>
                {!compact && <p className="text-[11px] text-slate-500">{q.helper}</p>}
              </div>
              <div className="inline-flex items-center gap-1 p-0.5 bg-white border border-slate-200 rounded-lg shrink-0">
                <button
                  type="button"
                  aria-pressed={val === true}
                  onClick={() => onChange({ ...answers, [q.key]: val === true ? null : true })}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                    val === true
                      ? q.goodWhenYes
                        ? 'bg-teal-700 text-white'
                        : 'bg-amber-500 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  aria-pressed={val === false}
                  onClick={() => onChange({ ...answers, [q.key]: val === false ? null : false })}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                    val === false
                      ? q.goodWhenYes
                        ? 'bg-rose-600 text-white'
                        : 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  No
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className={`p-3 rounded-lg border text-xs space-y-0.5 ${verdictStyle}`}>
        <p className="font-semibold">{evaluation.headline}</p>
        <p className="opacity-90 leading-relaxed">{evaluation.advice}</p>
      </div>
    </div>
  );
}
