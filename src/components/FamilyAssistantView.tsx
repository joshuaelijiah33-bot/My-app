import React, { useMemo, useState } from 'react';
import { Calendar, Check, HeartPulse, Plus, Receipt, Trash2, Wrench } from 'lucide-react';
import {
  BILL_CATEGORIES,
  BillCategory,
  BillReminder,
  FAMILY_EVENT_TYPES,
  FamilyCalendarEvent,
  FamilyEventType,
  HEALTH_REMINDER_TYPES,
  HOME_MAINTENANCE_TYPES,
  HealthReminder,
  HealthReminderType,
  HomeMaintenanceReminder,
  HomeMaintenanceType,
  RecurrenceFrequency,
} from '../types/assistant';
import { FamilyMember, PlannedPurchase } from '../types/budget';
import { getDaysUntilDate } from '../utils/assistantEngine';
import { formatCurrency, formatTimeLabel } from '../utils/budgetEngine';
import { SubscriptionItem } from '../types/features';
import { SubscriptionTrackerSection } from './SubscriptionTrackerSection';

interface FamilyAssistantViewProps {
  todayDate: string;
  members: FamilyMember[];
  bills: BillReminder[];
  calendarEvents: FamilyCalendarEvent[];
  healthReminders: HealthReminder[];
  homeMaintenance: HomeMaintenanceReminder[];
  onAddBill: (input: Omit<BillReminder, 'id' | 'paidForMonth'>) => void;
  onToggleBillPaid: (id: string) => void;
  onDeleteBill: (id: string) => void;
  onAddEvent: (input: Omit<FamilyCalendarEvent, 'id'>) => void;
  onDeleteEvent: (id: string) => void;
  onAddHealth: (input: Omit<HealthReminder, 'id' | 'completedToday'>) => void;
  onToggleHealth: (id: string) => void;
  onDeleteHealth: (id: string) => void;
  onAddMaintenance: (input: Omit<HomeMaintenanceReminder, 'id'>) => void;
  onMarkMaintenanceDone: (id: string) => void;
  onDeleteMaintenance: (id: string) => void;
  plannedPurchases?: PlannedPurchase[];
  onApprovePlanned?: (purchase: PlannedPurchase) => Promise<void>;
  onToggleDeferPlanned?: (purchase: PlannedPurchase) => Promise<void>;
  subscriptions: SubscriptionItem[];
  onAddSubscription: (input: Omit<SubscriptionItem, 'id'>) => void;
  onToggleSubscriptionActive: (id: string) => void;
  onDeleteSubscription: (id: string) => void;
}

type FamilyTab = 'bills' | 'subs' | 'calendar' | 'health' | 'home' | 'purchases';

function formatCountdown(days: number): { text: string; tone: string } {
  if (days < 0) return { text: `${Math.abs(days)}d overdue`, tone: 'text-rose-700 font-semibold' };
  if (days === 0) return { text: 'Due today', tone: 'text-amber-700 font-semibold' };
  if (days === 1) return { text: 'Tomorrow', tone: 'text-amber-700 font-medium' };
  if (days <= 7) return { text: `In ${days} days`, tone: 'text-teal-700 font-medium' };
  return { text: `In ${days} days`, tone: 'text-slate-500' };
}

export function FamilyAssistantView({
  todayDate,
  members,
  bills,
  calendarEvents,
  healthReminders,
  homeMaintenance,
  onAddBill,
  onToggleBillPaid,
  onDeleteBill,
  onAddEvent,
  onDeleteEvent,
  onAddHealth,
  onToggleHealth,
  onDeleteHealth,
  onAddMaintenance,
  onMarkMaintenanceDone,
  onDeleteMaintenance,
  plannedPurchases = [],
  onApprovePlanned,
  onToggleDeferPlanned,
  subscriptions,
  onAddSubscription,
  onToggleSubscriptionActive,
  onDeleteSubscription,
}: FamilyAssistantViewProps) {
  const [tab, setTab] = useState<FamilyTab>('bills');

  // Bills form state
  const [billTitle, setBillTitle] = useState('');
  const [billCat, setBillCat] = useState<BillCategory>('Electricity');
  const [billAmount, setBillAmount] = useState('');
  const [billDate, setBillDate] = useState(todayDate);
  const [billFreq, setBillFreq] = useState<RecurrenceFrequency>('monthly');
  const [billNotes, setBillNotes] = useState('');

  // Calendar form state
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState<FamilyEventType>('Birthday');
  const [evDate, setEvDate] = useState(todayDate);
  const [evTime, setEvTime] = useState('18:00');
  const [evMember, setEvMember] = useState('All Family');
  const [evNotes, setEvNotes] = useState('');

  // Health form state
  const [hlthTitle, setHlthTitle] = useState('');
  const [hlthType, setHlthType] = useState<HealthReminderType>('Medicine');
  const [hlthMember, setHlthMember] = useState(members[0]?.name || 'Maya');
  const [hlthTime, setHlthTime] = useState('08:30');
  const [hlthFreq, setHlthFreq] = useState('Daily');
  const [hlthDate, setHlthDate] = useState(todayDate);
  const [hlthNotes, setHlthNotes] = useState('');

  // Home maintenance form state
  const [maintTitle, setMaintTitle] = useState('');
  const [maintType, setMaintType] = useState<HomeMaintenanceType>('Water tank cleaning');
  const [maintDue, setMaintDue] = useState(todayDate);
  const [maintInterval, setMaintInterval] = useState('90');
  const [maintCost, setMaintCost] = useState('');
  const [maintNotes, setMaintNotes] = useState('');

  const sortedBills = useMemo(
    () => [...bills].sort((a, b) => Number(a.paidForMonth) - Number(b.paidForMonth) || a.dueDate.localeCompare(b.dueDate)),
    [bills],
  );
  const unpaidBillTotal = useMemo(
    () => bills.filter((b) => !b.paidForMonth).reduce((s, b) => s + b.amount, 0),
    [bills],
  );
  const sortedEvents = useMemo(
    () => [...calendarEvents].sort((a, b) => a.date.localeCompare(b.date)),
    [calendarEvents],
  );
  const sortedMaintenance = useMemo(
    () => [...homeMaintenance].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)),
    [homeMaintenance],
  );

  const upcomingBills7d = bills.filter((b) => !b.paidForMonth && getDaysUntilDate(b.dueDate, todayDate) <= 7).length;
  const upcomingEvents7d = calendarEvents.filter((e) => {
    const d = getDaysUntilDate(e.date, todayDate);
    return d >= 0 && d <= 7;
  }).length;
  const pendingHealthToday = healthReminders.filter((h) => !h.completedToday).length;
  const upcomingHome7d = homeMaintenance.filter((m) => getDaysUntilDate(m.nextDueDate, todayDate) <= 7).length;

  return (
    <div className="space-y-6">
      {/* Header + 4-Domain Snapshot Cards */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Daily Planner
        </h2>

        <div className="inline-flex max-w-full items-center gap-0.5 sm:gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto self-start sm:self-auto" role="tablist" aria-label="Family Assistant sections">
          {(
            [
              { id: 'bills', label: 'Bills' },
              { id: 'subs', label: 'Subs' },
              { id: 'calendar', label: 'Calendar' },
              { id: 'health', label: 'Health' },
              { id: 'home', label: 'Home' },
              { id: 'purchases', label: 'Purchases' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setTab('bills')}
          className={`text-left bg-white border rounded-xl p-4 space-y-1 transition-colors ${
            tab === 'bills' ? 'border-teal-600' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Receipt className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>Bills Due (7d)</span>
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900">{upcomingBills7d}</p>
          <p className="text-xs text-slate-500 tabular-nums">{formatCurrency(unpaidBillTotal)} unpaid total</p>
        </button>

        <button
          type="button"
          onClick={() => setTab('calendar')}
          className={`text-left bg-white border rounded-xl p-4 space-y-1 transition-colors ${
            tab === 'calendar' ? 'border-teal-600' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>Events (7d)</span>
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900">{upcomingEvents7d}</p>
          <p className="text-xs text-slate-500 tabular-nums">{calendarEvents.length} saved dates</p>
        </button>

        <button
          type="button"
          onClick={() => setTab('health')}
          className={`text-left bg-white border rounded-xl p-4 space-y-1 transition-colors ${
            tab === 'health' ? 'border-teal-600' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <HeartPulse className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>Health Today</span>
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900">{pendingHealthToday}</p>
          <p className="text-xs text-slate-500 tabular-nums">pending reminders</p>
        </button>

        <button
          type="button"
          onClick={() => setTab('home')}
          className={`text-left bg-white border rounded-xl p-4 space-y-1 transition-colors ${
            tab === 'home' ? 'border-teal-600' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Wrench className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>Home Upkeep</span>
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900">{upcomingHome7d}</p>
          <p className="text-xs text-slate-500 tabular-nums">due within 7 days</p>
        </button>
      </section>

      {/* TAB: SUBSCRIPTIONS */}
      {tab === 'subs' && (
        <SubscriptionTrackerSection
          subscriptions={subscriptions}
          todayDate={todayDate}
          onAdd={onAddSubscription}
          onToggleActive={onToggleSubscriptionActive}
          onDelete={onDeleteSubscription}
        />
      )}

      {/* TAB 1: BILL PAYMENT REMINDERS */}
      {tab === 'bills' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Add Bill Reminder</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(billAmount);
                if (!billTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
                onAddBill({
                  title: billTitle.trim(),
                  category: billCat,
                  amount: Math.round(amt * 100) / 100,
                  dueDate: billDate,
                  frequency: billFreq,
                  notes: billNotes.trim(),
                });
                setBillTitle('');
                setBillAmount('');
                setBillNotes('');
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="bill-title" className="block text-xs font-medium text-slate-700 mb-1">Bill Name</label>
                <input id="bill-title" type="text" required value={billTitle} onChange={(e) => setBillTitle(e.target.value)} placeholder="e.g., BESCOM Electricity" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bill-cat" className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select id="bill-cat" value={billCat} onChange={(e) => setBillCat(e.target.value as BillCategory)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    {BILL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="bill-amt" className="block text-xs font-medium text-slate-700 mb-1">Amount (₹)</label>
                  <input id="bill-amt" type="number" required min="1" value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="2400" className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bill-date" className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                  <input id="bill-date" type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                </div>
                <div>
                  <label htmlFor="bill-freq" className="block text-xs font-medium text-slate-700 mb-1">Repeats</label>
                  <select id="bill-freq" value={billFreq} onChange={(e) => setBillFreq(e.target.value as RecurrenceFrequency)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                    <option value="once">One-time</option>
                  </select>
                </div>
              </div>
              <input type="text" value={billNotes} onChange={(e) => setBillNotes(e.target.value)} placeholder="Note (optional)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
              <button type="submit" className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" /> Add Bill Reminder
              </button>
            </form>
          </section>

          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Upcoming Bills & EMIs</h3>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {sortedBills.map((bill) => {
                const cd = formatCountdown(getDaysUntilDate(bill.dueDate, todayDate));
                return (
                  <div key={bill.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        <span className="font-semibold text-slate-700">{bill.category}</span>
                        <span>·</span>
                        <span className="capitalize">{bill.frequency}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{bill.dueDate}</span>
                        {!bill.paidForMonth && (
                          <>
                            <span>·</span>
                            <span className={cd.tone}>{cd.text}</span>
                          </>
                        )}
                      </div>
                      <p className={`text-sm font-semibold ${bill.paidForMonth ? 'text-slate-500 line-through' : 'text-slate-900'}`}>
                        {bill.title}
                      </p>
                      {bill.notes && <p className="text-xs text-slate-500">{bill.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 mr-1">
                        {formatCurrency(bill.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleBillPaid(bill.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1 whitespace-nowrap ${
                          bill.paidForMonth
                            ? 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                            : 'bg-teal-700 text-white hover:bg-teal-800'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {bill.paidForMonth ? 'Paid' : 'Mark Paid'}
                      </button>
                      <button type="button" onClick={() => onDeleteBill(bill.id)} aria-label={`Delete bill ${bill.title}`} className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-lg hover:bg-rose-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: FAMILY CALENDAR */}
      {tab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Add Family Date</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!evTitle.trim()) return;
                onAddEvent({
                  title: evTitle.trim(),
                  eventType: evType,
                  date: evDate,
                  time: evTime,
                  memberName: evMember,
                  notes: evNotes.trim(),
                });
                setEvTitle('');
                setEvNotes('');
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="ev-title" className="block text-xs font-medium text-slate-700 mb-1">Event Title</label>
                <input id="ev-title" type="text" required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="e.g., School Annual Day" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-type" className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select id="ev-type" value={evType} onChange={(e) => setEvType(e.target.value as FamilyEventType)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    {FAMILY_EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ev-member" className="block text-xs font-medium text-slate-700 mb-1">Who</label>
                  <select id="ev-member" value={evMember} onChange={(e) => setEvMember(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    <option value="All Family">All Family</option>
                    {members.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-date" className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input id="ev-date" type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                </div>
                <div>
                  <label htmlFor="ev-time" className="block text-xs font-medium text-slate-700 mb-1">Time</label>
                  <input id="ev-time" type="time" value={evTime} onChange={(e) => setEvTime(e.target.value)} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                </div>
              </div>
              <input type="text" value={evNotes} onChange={(e) => setEvNotes(e.target.value)} placeholder="Venue or prep note (optional)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
              <button type="submit" className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" /> Save to Calendar
              </button>
            </form>
          </section>

          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Upcoming Family Calendar</h3>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {sortedEvents.map((ev) => {
                const cd = formatCountdown(getDaysUntilDate(ev.date, todayDate));
                return (
                  <div key={ev.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        <span className="font-semibold text-slate-700">{ev.eventType}</span>
                        <span>·</span>
                        <span>{ev.memberName}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{ev.date}</span>
                        {ev.time && (
                          <>
                            <span>·</span>
                            <span className="font-mono tabular-nums">{formatTimeLabel(ev.time)}</span>
                          </>
                        )}
                        <span>·</span>
                        <span className={cd.tone}>{cd.text}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{ev.title}</p>
                      {ev.notes && <p className="text-xs text-slate-500">{ev.notes}</p>}
                    </div>
                    <button type="button" onClick={() => onDeleteEvent(ev.id)} aria-label={`Delete event ${ev.title}`} className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-lg hover:bg-rose-50 shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: MEDICINE & HEALTH REMINDERS */}
      {tab === 'health' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-900">Reminder feature only:</strong> This schedule helps your family remember medicine times, doctor visits, and routine checks. It does not provide medical advice or diagnoses.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Add Health Reminder</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!hlthTitle.trim()) return;
                  onAddHealth({
                    title: hlthTitle.trim(),
                    reminderType: hlthType,
                    memberName: hlthMember,
                    scheduleTime: hlthTime,
                    frequency: hlthFreq.trim() || 'Daily',
                    nextDate: hlthDate,
                    notes: hlthNotes.trim(),
                  });
                  setHlthTitle('');
                  setHlthNotes('');
                }}
                className="space-y-3"
              >
                <div>
                  <label htmlFor="hlth-title" className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                  <input id="hlth-title" type="text" required value={hlthTitle} onChange={(e) => setHlthTitle(e.target.value)} placeholder="e.g., Evening medicine" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="hlth-type" className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                    <select id="hlth-type" value={hlthType} onChange={(e) => setHlthType(e.target.value as HealthReminderType)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                      {HEALTH_REMINDER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="hlth-member" className="block text-xs font-medium text-slate-700 mb-1">Member</label>
                    <select id="hlth-member" value={hlthMember} onChange={(e) => setHlthMember(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                      {members.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="hlth-time" className="block text-xs font-medium text-slate-700 mb-1">Time</label>
                    <input id="hlth-time" type="time" value={hlthTime} onChange={(e) => setHlthTime(e.target.value)} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label htmlFor="hlth-date" className="block text-xs font-medium text-slate-700 mb-1">Next Date</label>
                    <input id="hlth-date" type="date" value={hlthDate} onChange={(e) => setHlthDate(e.target.value)} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                  </div>
                </div>
                <input type="text" value={hlthFreq} onChange={(e) => setHlthFreq(e.target.value)} placeholder="Frequency (e.g., Daily after dinner)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                <input type="text" value={hlthNotes} onChange={(e) => setHlthNotes(e.target.value)} placeholder="Clinic or note (optional)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
                <button type="submit" className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-1.5">
                  <Plus className="w-4 h-4" /> Add Reminder
                </button>
              </form>
            </section>

            <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Medicine Schedules & Appointments</h3>
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {healthReminders.map((rem) => (
                  <div key={rem.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        <span className="font-semibold text-slate-700">{rem.reminderType}</span>
                        <span>·</span>
                        <span>{rem.memberName}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{formatTimeLabel(rem.scheduleTime)}</span>
                        <span>·</span>
                        <span>{rem.frequency}</span>
                      </div>
                      <p className={`text-sm font-semibold ${rem.completedToday ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                        {rem.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        Next: <span className="font-mono tabular-nums">{rem.nextDate}</span>
                        {rem.notes ? ` · ${rem.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleHealth(rem.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center gap-1 whitespace-nowrap ${
                          rem.completedToday
                            ? 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {rem.completedToday ? 'Done Today' : 'Mark Done'}
                      </button>
                      <button type="button" onClick={() => onDeleteHealth(rem.id)} aria-label={`Delete health reminder ${rem.title}`} className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-lg hover:bg-rose-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: HOME MAINTENANCE */}
      {tab === 'home' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Add Home Task</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const interval = Math.max(7, Number(maintInterval) || 90);
                onAddMaintenance({
                  title: maintTitle.trim() || maintType,
                  serviceType: maintType,
                  lastDoneDate: todayDate,
                  nextDueDate: maintDue,
                  intervalDays: interval,
                  estimatedCost: Math.max(0, Number(maintCost) || 0),
                  notes: maintNotes.trim(),
                });
                setMaintTitle('');
                setMaintCost('');
                setMaintNotes('');
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="maint-type" className="block text-xs font-medium text-slate-700 mb-1">Service Type</label>
                <select id="maint-type" value={maintType} onChange={(e) => setMaintType(e.target.value as HomeMaintenanceType)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {HOME_MAINTENANCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="maint-title" className="block text-xs font-medium text-slate-700 mb-1">Custom Title (optional)</label>
                <input id="maint-title" type="text" value={maintTitle} onChange={(e) => setMaintTitle(e.target.value)} placeholder="Defaults to service type" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="maint-due" className="block text-xs font-medium text-slate-700 mb-1">Next Due</label>
                  <input id="maint-due" type="date" value={maintDue} onChange={(e) => setMaintDue(e.target.value)} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                </div>
                <div>
                  <label htmlFor="maint-interval" className="block text-xs font-medium text-slate-700 mb-1">Every (Days)</label>
                  <input id="maint-interval" type="number" min="7" value={maintInterval} onChange={(e) => setMaintInterval(e.target.value)} className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
                </div>
              </div>
              <div>
                <label htmlFor="maint-cost" className="block text-xs font-medium text-slate-700 mb-1">Est. Cost (₹)</label>
                <input id="maint-cost" type="number" min="0" value={maintCost} onChange={(e) => setMaintCost(e.target.value)} placeholder="1200" className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white" />
              </div>
              <input type="text" value={maintNotes} onChange={(e) => setMaintNotes(e.target.value)} placeholder="Technician or note (optional)" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white" />
              <button type="submit" className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" /> Save Maintenance Task
              </button>
            </form>
          </section>

          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Home Maintenance Schedule</h3>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {sortedMaintenance.map((m) => {
                const cd = formatCountdown(getDaysUntilDate(m.nextDueDate, todayDate));
                return (
                  <div key={m.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        <span className="font-semibold text-slate-700">{m.serviceType}</span>
                        <span>·</span>
                        <span>Every {m.intervalDays}d</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">Due {m.nextDueDate}</span>
                        <span>·</span>
                        <span className={cd.tone}>{cd.text}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{m.title}</p>
                      <p className="text-xs text-slate-500">
                        Last done: <span className="font-mono tabular-nums">{m.lastDoneDate}</span>
                        {m.notes ? ` · ${m.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {m.estimatedCost > 0 && (
                        <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 mr-1">
                          ~{formatCurrency(m.estimatedCost)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onMarkMaintenanceDone(m.id)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Mark Done
                      </button>
                      <button type="button" onClick={() => onDeleteMaintenance(m.id)} aria-label={`Delete maintenance task ${m.title}`} className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-700 rounded-lg hover:bg-rose-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: PURCHASE REMINDERS */}
      {tab === 'purchases' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Upcoming Purchase Reminders
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Items queued from Smart Shopping with target buy dates and 1-day-ahead alerts.
            </p>
          </div>
          {plannedPurchases.filter((p) => p.status === 'planned').length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center bg-slate-50 dark:bg-slate-950 rounded-xl">
              No pending purchase reminders right now. Add one in the Shop tab.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {plannedPurchases
                .filter((p) => p.status === 'planned')
                .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
                .map((item) => {
                  const days = getDaysUntilDate(item.targetDate, todayDate);
                  const cd = formatCountdown(days);
                  return (
                    <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {item.priority} · {item.category} · {item.targetDate} ·{' '}
                          <span className={cd.tone}>{cd.text}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(item.estimatedCost)}
                        </span>
                        {onToggleDeferPlanned && (
                          <button
                            type="button"
                            onClick={() => onToggleDeferPlanned(item)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200"
                          >
                            Defer
                          </button>
                        )}
                        {onApprovePlanned && (
                          <button
                            type="button"
                            onClick={() => onApprovePlanned(item)}
                            className="px-3 py-1.5 text-xs font-semibold bb-btn-primary rounded-lg"
                          >
                            Mark Bought
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
