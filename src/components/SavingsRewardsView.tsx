import React, { useState } from 'react';
import { Award, BookOpen, Check, CheckCircle2, Flame, Gift, Plus, Sparkles, Target } from 'lucide-react';
import { SAVINGS_BANNER_IMAGE } from '../data/seedData';
import { LEARNING_LESSONS } from '../data/assistantSeed';
import { GOAL_TEMPLATES } from '../types/assistant';
import {
  BadgeStatus,
  FamilyReward,
  HouseholdConfig,
  SavingsChallenge,
  SavingsGoal,
} from '../types/budget';
import { formatCurrency } from '../utils/budgetEngine';
import { DebtItem, EmergencyFundState, NoSpendChallenge } from '../types/features';
import { NoSpendChallengeCard } from './NoSpendChallengeCard';
import { EmergencyDebtSection } from './EmergencyDebtSection';

interface SavingsRewardsViewProps {
  household: HouseholdConfig;
  goals: SavingsGoal[];
  challenges: SavingsChallenge[];
  rewards: FamilyReward[];
  badges: BadgeStatus[];
  onContributeGoal: (goalId: string, amount: number) => Promise<void>;
  onCreateGoal: (input: {
    title: string;
    targetAmount: number;
    targetDate: string;
    category: string;
  }) => Promise<void>;
  onCheckInChallenge: (challengeId: string) => Promise<void>;
  onRedeemReward: (rewardId: string) => Promise<void>;
  dailyChallenges: Array<{
    id: string;
    title: string;
    description: string;
    rewardPoints: number;
    targetCheckIns: number;
    completedCheckIns: number;
    status: 'active' | 'completed';
  }>;
  completedLessonIds: string[];
  onCheckInDailyChallenge: (id: string) => void;
  onAddDailyChallenge: (input: {
    title: string;
    description: string;
    rewardPoints: number;
    targetCheckIns: number;
  }) => void;
  onCompleteLesson: (lessonId: string) => void;
  todayDate: string;
  noSpendChallenge: NoSpendChallenge;
  onLogNoSpendDay: (date: string, status: 'no_spend' | 'spent') => void;
  onStartNewNoSpend: (input: { title: string; targetDays: number; dailySavingsEstimate: number }) => void;
  emergencyFund: EmergencyFundState;
  debts: DebtItem[];
  onUpdateEmergencyFund: (patch: Partial<EmergencyFundState>) => void;
  onDepositEmergency: (amount: number) => void;
  onAddDebt: (input: Omit<DebtItem, 'id'>) => void;
  onRecordDebtPayment: (id: string, amount: number) => void;
  onDeleteDebt: (id: string) => void;
}

export function SavingsRewardsView({
  household,
  goals,
  challenges,
  rewards,
  badges,
  onContributeGoal,
  onCreateGoal,
  onCheckInChallenge,
  onRedeemReward,
  dailyChallenges,
  completedLessonIds,
  onCheckInDailyChallenge,
  onAddDailyChallenge,
  onCompleteLesson,
  todayDate,
  noSpendChallenge,
  onLogNoSpendDay,
  onStartNewNoSpend,
  emergencyFund,
  debts,
  onUpdateEmergencyFund,
  onDepositEmergency,
  onAddDebt,
  onRecordDebtPayment,
  onDeleteDebt,
}: SavingsRewardsViewProps) {
  const [bannerError, setBannerError] = useState(false);
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState('2027-09-01');
  const [goalCat, setGoalCat] = useState('Family');
  const [goalError, setGoalError] = useState<string | null>(null);
  const [customDeposits, setCustomDeposits] = useState<Record<string, string>>({});
  const [newChallengeTitle, setNewChallengeTitle] = useState('');
  const [newChallengePoints, setNewChallengePoints] = useState('30');
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(LEARNING_LESSONS[0].id);
  const [lessonTopic, setLessonTopic] = useState<string>('All');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalGoalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const earnedBadges = badges.filter((b) => b.earned);

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    const target = Number(goalTarget);
    if (!goalTitle.trim()) {
      setGoalError('Please enter a savings goal title.');
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setGoalError('Please enter a positive target amount.');
      return;
    }
    setGoalError(null);
    await onCreateGoal({
      title: goalTitle.trim(),
      targetAmount: target,
      targetDate: goalDate,
      category: goalCat.trim() || 'Family',
    });
    setGoalTitle('');
    setGoalTarget('');
    setShowNewGoal(false);
  }

  return (
    <div className="space-y-8">
      {/* Editorial Savings & Gamification Hero Split */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-teal-700">Family Prosperity & Rewards</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 text-balance">
              Turn mindful daily choices into shared family milestones.
            </h2>
            <p className="text-sm text-slate-600 max-w-xl leading-relaxed">
              Every planned purchase, goal deposit, and challenge check-in builds points your family can redeem together.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Saved in Goals</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-slate-900">
                {formatCurrency(totalSaved)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">of {formatCurrency(totalGoalTarget)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Available Points</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-teal-700">
                {household.points} pts
              </p>
              <p className="text-xs text-slate-500 tabular-nums">{earnedBadges.length}/{badges.length} badges</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Budget Streak</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-slate-900 inline-flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-600" aria-hidden="true" />
                {household.streakDays} days
              </p>
              <p className="text-xs text-slate-500">active check-in streak</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] bg-slate-100">
          {!bannerError ? (
            <img
              src={SAVINGS_BANNER_IMAGE}
              alt="Sunlit family kitchen table with savings jar and budget ledger"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full min-h-[220px] bg-gradient-to-br from-teal-50 via-slate-50 to-slate-100 flex items-center justify-center p-6">
              <div className="text-center space-y-2">
                <Target className="w-8 h-8 text-teal-700 mx-auto" />
                <p className="text-sm font-medium text-slate-700">BudgetBloom Family Savings</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Savings Goals & Active Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Family Savings Goals</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Deposit toward goals anytime to earn +20 points.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewGoal((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {showNewGoal ? 'Close Form' : 'New Goal'}
            </button>
          </div>

          {showNewGoal && (
            <form onSubmit={handleCreateGoal} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              {goalError && (
                <p role="alert" className="text-xs font-medium text-rose-700">
                  {goalError}
                </p>
              )}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-slate-500">Quick goal templates</span>
                <div className="flex flex-wrap gap-1.5">
                  {GOAL_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setGoalTitle(tpl.title);
                        setGoalTarget(String(tpl.suggestedAmount));
                        setGoalCat(tpl.category);
                        setGoalError(null);
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-teal-500 hover:text-teal-800 rounded-md transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-title" className="block text-xs font-medium text-slate-700 mb-1">
                    Goal Title
                  </label>
                  <input
                    id="goal-title"
                    type="text"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    placeholder="e.g., New Family Bikes"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="goal-target" className="block text-xs font-medium text-slate-700 mb-1">
                    Target Amount (₹)
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    min="1"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    placeholder="25000"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Target Date
                  </label>
                  <input
                    id="goal-date"
                    type="date"
                    value={goalDate}
                    onChange={(e) => setGoalDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="goal-category" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <input
                    id="goal-category"
                    type="text"
                    value={goalCat}
                    onChange={(e) => setGoalCat(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Save Goal
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {goals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
              const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
              return (
                <div key={goal.id} className="py-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        {goal.category} · Target {goal.targetDate}
                      </p>
                      <h4 className="text-base font-semibold text-slate-900">{goal.title}</h4>
                      <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                        {remaining === 0 ? 'Goal reached!' : `${formatCurrency(remaining)} remaining`}
                      </p>
                    </div>
                    <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 text-right">
                      {formatCurrency(goal.currentAmount)} / {formatCurrency(goal.targetAmount)} ({pct}%)
                    </span>
                  </div>

                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="1"
                        aria-label={`Custom deposit amount for ${goal.title}`}
                        placeholder="Custom ₹"
                        value={customDeposits[goal.id] || ''}
                        onChange={(e) =>
                          setCustomDeposits((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Math.round(Number(customDeposits[goal.id]));
                          if (!Number.isFinite(amt) || amt <= 0) return;
                          void onContributeGoal(goal.id, amt);
                          setCustomDeposits((prev) => ({ ...prev, [goal.id]: '' }));
                        }}
                        disabled={!Number.isFinite(Number(customDeposits[goal.id])) || Number(customDeposits[goal.id]) <= 0}
                        className="px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Deposit
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onContributeGoal(goal.id, 500)}
                        aria-label={`Add ₹500 to ${goal.title}`}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors font-mono tabular-nums"
                      >
                        +₹500
                      </button>
                      <button
                        type="button"
                        onClick={() => onContributeGoal(goal.id, 1000)}
                        aria-label={`Add ₹1,000 to ${goal.title}`}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors font-mono tabular-nums"
                      >
                        +₹1,000
                      </button>
                      <button
                        type="button"
                        onClick={() => onContributeGoal(goal.id, 2500)}
                        aria-label={`Add ₹2,500 to ${goal.title}`}
                        className="px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors font-mono tabular-nums"
                      >
                        +₹2,500
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Savings Challenges</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete weekly habits together to build streaks and unlock bonus points.
            </p>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {challenges.map((ch) => {
              const pct = Math.min(100, Math.round((ch.completedCheckIns / ch.targetCheckIns) * 100));
              const isDone = ch.status === 'completed';

              return (
                <div key={ch.id} className="py-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className={isDone ? 'font-semibold text-teal-700' : 'font-semibold text-amber-700'}>
                          {isDone ? 'Completed' : 'Active Challenge'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums text-slate-600">+{ch.rewardPoints} pts</span>
                      </div>
                      <h4 className="text-base font-semibold text-slate-900">{ch.title}</h4>
                      <p className="text-xs text-slate-600">{ch.description}</p>
                    </div>
                    <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 shrink-0">
                      {ch.completedCheckIns}/{ch.targetCheckIns}
                    </span>
                  </div>

                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isDone ? 'bg-teal-600' : 'bg-amber-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex justify-end">
                    {isDone ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Reward Points Claimed
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCheckInChallenge(ch.id)}
                        aria-label={`Log check-in for ${ch.title}`}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        Log Check-In
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Badges & Redeemable Family Rewards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Achievement Badges</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Earned automatically from your family’s saving and planning milestones.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-4">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`p-4 rounded-lg border space-y-1.5 ${
                  badge.earned ? 'bg-teal-50/50 border-teal-200' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Award
                      className={`w-4 h-4 ${badge.earned ? 'text-teal-700' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    {badge.name}
                  </span>
                  <span
                    className={`text-xs font-mono tabular-nums font-medium ${
                      badge.earned ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  >
                    {badge.earned ? 'Unlocked' : badge.progressLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{badge.criteria}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Family Rewards Catalog</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Redeem earned smart-spending points for guilt-free family treats.
            </p>
          </div>
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {rewards.map((reward) => {
              const canRedeem = household.points >= reward.costPoints;
              return (
                <div key={reward.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Gift className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums font-semibold text-slate-700">
                        {reward.costPoints} pts
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Redeemed {reward.redeemedCount}x</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900">{reward.title}</h4>
                    <p className="text-xs text-slate-600">{reward.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRedeemReward(reward.id)}
                    disabled={!canRedeem}
                    aria-label={`Redeem ${reward.title} for ${reward.costPoints} points`}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      canRedeem
                        ? 'bg-teal-700 text-white hover:bg-teal-800'
                        : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {canRedeem ? 'Redeem' : `Need ${reward.costPoints - household.points} pts`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Daily Savings Challenges & Ways to Earn Points */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Daily Savings Challenges</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Small daily wins like saving ₹20 or cooking at home add up fast.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {dailyChallenges.map((dc) => {
              const done = dc.status === 'completed';
              return (
                <div key={dc.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={done ? 'font-semibold text-teal-700' : 'font-semibold text-slate-700'}>
                        {done ? 'Completed' : `${dc.completedCheckIns}/${dc.targetCheckIns} done`}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums text-teal-700">+{dc.rewardPoints} pts</span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900">{dc.title}</h4>
                    <p className="text-xs text-slate-600">{dc.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => onCheckInDailyChallenge(dc.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 self-start sm:self-center inline-flex items-center gap-1 ${
                      done
                        ? 'bg-teal-50 text-teal-800 cursor-default'
                        : 'bg-teal-700 text-white hover:bg-teal-800'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {done ? 'Claimed' : 'Complete'}
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newChallengeTitle.trim()) return;
              onAddDailyChallenge({
                title: newChallengeTitle.trim(),
                description: 'Custom family savings habit.',
                rewardPoints: Number(newChallengePoints) || 30,
                targetCheckIns: 1,
              });
              setNewChallengeTitle('');
            }}
            className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              aria-label="New daily challenge title"
              value={newChallengeTitle}
              onChange={(e) => setNewChallengeTitle(e.target.value)}
              placeholder="Add custom challenge (e.g., Save ₹50 today)"
              className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              min="10"
              aria-label="Challenge reward points"
              value={newChallengePoints}
              onChange={(e) => setNewChallengePoints(e.target.value)}
              className="w-20 px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
            >
              Add Challenge
            </button>
          </form>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-slate-900">How You Earn Reward Points</h3>
          </div>
          <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
            {[
              { action: 'Complete a savings challenge', pts: '+30 to +150 pts' },
              { action: 'Avoid / defer a WANT or LUXURY buy', pts: '+20 pts' },
              { action: 'Deposit to a family savings goal', pts: '+20 pts' },
              { action: 'Record a daily essential expense', pts: '+15 pts' },
              { action: 'Pay a bill or home task on time', pts: '+10 pts' },
              { action: 'Finish a Financial Learning lesson', pts: '+10 pts' },
              { action: 'Record a daily discretionary expense', pts: '+5 pts' },
            ].map((row) => (
              <div key={row.action} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-700">{row.action}</span>
                <span className="font-mono font-semibold tabular-nums text-teal-700 whitespace-nowrap">
                  {row.pts}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* No-Spend Challenge */}
      <NoSpendChallengeCard
        challenge={noSpendChallenge}
        todayDate={todayDate}
        onLogDay={onLogNoSpendDay}
        onStartNew={onStartNewNoSpend}
      />

      {/* Emergency Fund + Debt Tracker */}
      <EmergencyDebtSection
        emergencyFund={emergencyFund}
        debts={debts}
        onUpdateEmergencyFund={onUpdateEmergencyFund}
        onDepositEmergency={onDepositEmergency}
        onAddDebt={onAddDebt}
        onRecordDebtPayment={onRecordDebtPayment}
        onDeleteDebt={onDeleteDebt}
      />

      {/* Financial Learning Corner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold bb-text-primary">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Financial Learning Corner</span>
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Simple Money Habits for the Whole Family
            </h3>
          </div>
          <span className="text-xs font-mono font-semibold tabular-nums bb-text-primary">
            {completedLessonIds.length}/{LEARNING_LESSONS.length} completed
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${Math.round((completedLessonIds.length / Math.max(1, LEARNING_LESSONS.length)) * 100)}%` }}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['All', 'Saving', 'Spending Control', 'Emergency Fund', 'Monthly Planning', 'Subscriptions', 'Debt'].map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setLessonTopic(topic)}
              className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap shrink-0 transition-colors ${
                lessonTopic === topic
                  ? 'bb-btn-primary'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          {LEARNING_LESSONS.filter((l) => lessonTopic === 'All' || l.topic === lessonTopic).map((lesson) => {
            const isRead = completedLessonIds.includes(lesson.id);
            const isExpanded = expandedLessonId === lesson.id;
            const chosenIdx = quizAnswers[lesson.id];
            const answeredCorrect = chosenIdx !== undefined && chosenIdx === lesson.quizCorrectIndex;
            return (
              <div
                key={lesson.id}
                className={`p-4 rounded-2xl border space-y-2.5 ${
                  isRead
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                    : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold bb-text-primary">
                      {lesson.topic} · {lesson.readMinutes} min read
                    </p>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{lesson.title}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedLessonId(isExpanded ? null : lesson.id)}
                    className="text-xs font-semibold bb-text-primary hover:underline whitespace-nowrap"
                  >
                    {isExpanded ? 'Hide' : 'Read'}
                  </button>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{lesson.summary}</p>
                {isExpanded && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 space-y-3">
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                      {lesson.keyTakeaways.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                    <p className="text-xs font-medium bb-text-primary">{lesson.actionTip}</p>

                    {lesson.quizQuestion && lesson.quizOptions && (
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          Quick Check: {lesson.quizQuestion}
                        </p>
                        <div className="flex flex-col gap-1.5">
                          {lesson.quizOptions.map((opt, idx) => {
                            const selected = chosenIdx === idx;
                            const isCorrect = idx === lesson.quizCorrectIndex;
                            const style = selected
                              ? isCorrect
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-300'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700';
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setQuizAnswers((prev) => ({ ...prev, [lesson.id]: idx }))}
                                className={`text-left px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${style}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {chosenIdx !== undefined && (
                          <p className={`text-[11px] font-semibold ${answeredCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {answeredCorrect ? 'Correct! Great money instinct.' : 'Not quite — try another answer.'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    disabled={isRead}
                    onClick={() => onCompleteLesson(lesson.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1 ${
                      isRead
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900 cursor-default'
                        : 'bb-btn-primary'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {isRead ? 'Completed' : 'Mark Read (+10 pts)'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
