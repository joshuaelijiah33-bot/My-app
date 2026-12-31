import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, Crown, ShoppingBag, Sparkles } from 'lucide-react';
import { MEMBER_AVATARS } from '../data/seedData';
import { PurchasePriority } from '../types/budget';

const PRIORITY_META: Record<
  PurchasePriority,
  { label: string; textClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  BUY: {
    label: 'BUY',
    textClass: 'text-teal-700',
    Icon: ShoppingBag,
  },
  NEED: {
    label: 'NEED',
    textClass: 'text-slate-800',
    Icon: CheckCircle2,
  },
  WANT: {
    label: 'WANT',
    textClass: 'text-amber-700',
    Icon: Compass,
  },
  LUXURY: {
    label: 'LUXURY',
    textClass: 'text-rose-700',
    Icon: Crown,
  },
};

export function PriorityLabel({ priority }: { priority: PurchasePriority }) {
  const meta = PRIORITY_META[priority];
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide ${meta.textClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function MemberAvatar({
  name,
  avatarKey,
  size = 'md',
}: {
  name: string;
  avatarKey?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const key = (avatarKey || name.toLowerCase()).trim();
  const src = MEMBER_AVATARS[key];
  const dims = size === 'sm' ? 'w-7 h-7 text-xs' : size === 'lg' ? 'w-12 h-12 text-base' : 'w-10 h-10 text-sm';

  if (!src || failed) {
    return (
      <div
        className={`${dims} rounded-full bg-slate-200 text-slate-700 font-semibold flex items-center justify-center shrink-0 border border-slate-300`}
        aria-label={name}
      >
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} avatar`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} rounded-full object-cover shrink-0 border border-slate-200 bg-slate-100`}
    />
  );
}

export function AlertSeverityTag({ severity }: { severity: 'info' | 'warning' | 'critical' }) {
  if (severity === 'critical') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        Critical Alert
      </span>
    );
  }
  if (severity === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        Budget Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
      Smart Tip
    </span>
  );
}
