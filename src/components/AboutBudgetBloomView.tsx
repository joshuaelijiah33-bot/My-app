import React from 'react';
import { ArrowRight, Share2 } from 'lucide-react';

interface AboutBudgetBloomViewProps {
  onGoHome: () => void;
  onOpenShare: () => void;
  onOpenPrivacy: () => void;
  onOpenHelp: () => void;
  onOpenExcel?: () => void;
}

const CORE_PILLARS: ReadonlyArray<{ number: string; title: string; body: string }> = [
  {
    number: '01.',
    title: 'Thoughtful Purchase Decisions',
    body: 'Before you buy, sort every item into Buy, Need, Want, or Luxury and check four simple questions to avoid impulse spending.',
  },
  {
    number: '02.',
    title: 'Clear Daily Money Tracking',
    body: 'Log everyday expenses and income by tapping, speaking a voice note, or importing Excel spreadsheets—with instant budget progress and milestone alerts.',
  },
  {
    number: '03.',
    title: 'Everyday Family Organization',
    body: 'Manage grocery lists, saved price history, recurring bills, subscriptions, family events, health schedules, and home maintenance together.',
  },
  {
    number: '04.',
    title: 'Steady Financial Habits',
    body: 'Build an emergency fund, follow debt payoff plans, save toward family goals, and check in daily with practical guidance based on your real numbers.',
  },
];

const TRUST_COMMITMENTS: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: 'Private by default',
    body: 'Your budget stays saved locally on your device unless you opt in to Google cloud sync. Your personal reports are never shared without your explicit preview and confirmation.',
  },
  {
    title: 'Calculated from real entries',
    body: 'Monthly summaries, budget warnings, and money-saving tips come directly from the income and expenses you record—with no guesswork or hidden assumptions.',
  },
  {
    title: 'Always portable & yours',
    body: 'Open or export Excel (.xlsx) workbooks, CSV sheets, printable PDFs, and full JSON backups anytime. You stay in complete control of your household data.',
  },
];

const HIGHLIGHTS: ReadonlyArray<{ label: string; value: string }> = [
  { label: 'Languages', value: 'English, Hindi, Marathi & Gujarati' },
  { label: 'Devices', value: 'Works on phone, tablet & desktop' },
  { label: 'Offline Ready', value: 'Installable app for daily use' },
  { label: 'Formats', value: 'Excel (.xlsx), CSV, PDF & JSON' },
];

export function AboutBudgetBloomView({
  onGoHome,
  onOpenShare,
  onOpenPrivacy,
  onOpenHelp,
  onOpenExcel,
}: AboutBudgetBloomViewProps) {
  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Simple, Calm Hero Introduction */}
      <section className="bb-hero-card text-white rounded-3xl p-6 sm:p-10 shadow-sm">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-medium text-emerald-100/90 tracking-wide">
            BudgetBloom <span aria-hidden="true">·</span> Version 2.0.0
          </p>
          <h3
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Smart Spending. Happy Family.
          </h3>
          <p className="text-sm sm:text-base text-emerald-50/90 leading-relaxed max-w-xl">
            BudgetBloom is a simple, private workspace designed to help individuals and families
            plan purchases calmly, stay aware of monthly budgets, organize everyday reminders, and
            grow steady savings—all in one place.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoHome}
              className="px-5 py-2.5 rounded-xl bg-white text-slate-900 text-sm font-semibold hover:bg-emerald-50 transition-colors inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenShare}
              className="px-5 py-2.5 rounded-xl border border-white/35 text-white text-sm font-semibold hover:bg-white/10 transition-colors inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>Share with Family</span>
            </button>
          </div>
        </div>
      </section>

      {/* Core Capabilities — Editorial List with Hairline Dividers */}
      <section aria-labelledby="about-what-it-does" className="space-y-4">
        <div className="space-y-1">
          <h3
            id="about-what-it-does"
            className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100"
          >
            What BudgetBloom helps you do
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Designed to be clear on day one—for beginners, households, and everyday planning.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
          {CORE_PILLARS.map((pillar) => (
            <div
              key={pillar.number}
              className="flex items-baseline gap-4 border-t border-slate-100 dark:border-slate-800 pt-4 first:border-t-0 first:pt-0 md:[&:nth-child(2)]:border-t-0 md:[&:nth-child(2)]:pt-0"
            >
              <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 dark:text-slate-500 shrink-0 w-7">
                {pillar.number}
              </span>
              <div className="space-y-1 min-w-0">
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {pillar.title}
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {pillar.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Confidence & Privacy Commitments */}
      <section aria-labelledby="about-trust" className="space-y-4">
        <div className="space-y-1">
          <h3
            id="about-trust"
            className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100"
          >
            Built for peace of mind
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Simple principles that keep your family money organized without surprises.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 pt-1">
          {TRUST_COMMITMENTS.map((item) => (
            <div key={item.title} className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Practical Details + Real Action Links */}
      <section
        aria-labelledby="about-details"
        className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6"
      >
        <h3
          id="about-details"
          className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
        >
          At a glance
        </h3>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
          {HIGHLIGHTS.map((item) => (
            <div
              key={item.label}
              className="flex flex-col gap-0.5 border-b border-slate-100 dark:border-slate-800 pb-3"
            >
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-sm font-semibold">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="bb-text-primary hover:underline underline-offset-4"
          >
            Privacy &amp; Security
          </button>
          {onOpenExcel && (
            <button
              type="button"
              onClick={onOpenExcel}
              className="bb-text-primary hover:underline underline-offset-4"
            >
              Excel Files
            </button>
          )}
          <button
            type="button"
            onClick={onOpenHelp}
            className="bb-text-primary hover:underline underline-offset-4"
          >
            Help &amp; Support
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Health and bill reminders inside BudgetBloom are organizational scheduling tools only and
          do not replace medical or professional financial advice.
        </p>
      </section>
    </div>
  );
}
