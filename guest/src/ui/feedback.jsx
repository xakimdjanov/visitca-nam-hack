import { useTranslation } from 'react-i18next';
import { SealCheck, ClockCountdown, WarningCircle } from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { fmtDate } from '../lib/format';

export function Spinner({ size = 20, className }) {
  return (
    <svg className={cn('animate-spin', className)} width={size} height={size} viewBox="0 0 24 24" fill="none" role="presentation">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const TONES = {
  neutral: 'bg-fill-tertiary text-label-secondary',
  tint: 'bg-tint-bg text-tint-text',
  success: 'bg-status-success-bg text-status-success',
  warning: 'bg-status-warning-bg text-status-warning',
  danger: 'bg-status-danger-bg text-status-danger',
  info: 'bg-status-info-bg text-status-info',
  festival: 'bg-module-festival-bg text-module-festival',
  quest: 'bg-module-quest-bg text-module-quest',
  nature: 'bg-module-nature-bg text-module-nature',
  experience: 'bg-module-experience-bg text-module-experience',
  passport: 'bg-module-passport-bg text-module-passport',
  outline: 'border border-separator text-label-secondary',
  light: 'bg-white/90 text-[#1d1d1f]',
};

/** Pill / badge — color is never the only signal: dot or icon + text. */
export function Pill({ tone = 'neutral', dot = false, pulse = false, icon: Icon, children, className }) {
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-caption1 font-medium', TONES[tone], className)}>
      {dot && <span aria-hidden className={cn('h-1.5 w-1.5 shrink-0 rounded-full bg-current', pulse && 'animate-pulse-dot')} />}
      {Icon && <Icon size={14} weight="bold" aria-hidden className="shrink-0" />}
      <span className="truncate">{children}</span>
    </span>
  );
}

/**
 * Truth layer badge (design.md §5): verified / stale / unverified.
 * `micro` = 12px icon only for cards (aria-label keeps the meaning).
 */
export function TrustBadge({ trust, micro = false, className }) {
  const { t, i18n } = useTranslation();
  if (!trust) return null;
  const { status } = trust;
  const Icon = status === 'verified' ? SealCheck : status === 'stale' ? ClockCountdown : WarningCircle;
  const color = status === 'verified' ? 'text-status-success' : 'text-status-warning';
  const label = status === 'verified'
    ? t('trust.verifiedOn', { date: fmtDate(trust.verifiedAt, i18n.language, { short: true }) })
    : status === 'stale'
      ? t('trust.stale', { days: trust.ageDays ?? '' })
      : t('trust.unverified');
  if (micro) {
    return (
      <span className={cn('inline-flex', color, className)} title={label} role="img" aria-label={label}>
        <Icon size={12} weight="fill" aria-hidden />
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1 text-footnote', color, className)}>
      <Icon size={14} weight="fill" aria-hidden />
      {label}
    </span>
  );
}

export function Skeleton({ className, rounded = 'rounded-md' }) {
  return <div aria-hidden className={cn('skeleton', rounded, className)} />;
}

/** Empty / error illustration block: icon tile + title + body + one action. */
export function EmptyState({ icon: Icon, title, body, action, tone = 'tint', className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      {Icon && (
        <div className={cn('mb-4 flex h-[88px] w-[88px] items-center justify-center rounded-full', TONES[tone])}>
          <Icon size={44} weight="light" aria-hidden />
        </div>
      )}
      <h2 className="text-title3 text-label-primary">{title}</h2>
      {body && <p className="mt-2 max-w-[300px] text-subhead text-label-secondary">{body}</p>}
      {action && <div className="mt-5 flex flex-col items-center gap-2">{action}</div>}
    </div>
  );
}

/** Progress ring 28 / 56 / 120 with "n/N" in the middle. */
export function ProgressRing({ value = 0, total = 1, size = 56, stroke, color = 'var(--module-quest)', label, showText = true, className }) {
  const sw = stroke ?? (size <= 28 ? 4 : size <= 56 ? 6 : 12);
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(value / total, 1) : 0;
  return (
    <div className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fill-primary)" strokeWidth={sw} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} style={{ transition: 'stroke-dashoffset 600ms ease' }}
        />
      </svg>
      {showText && size > 28 && (
        <span className={cn('tnum absolute font-semibold text-label-primary', size >= 120 ? 'text-title2' : 'text-footnote')}>
          {value}/{total}
        </span>
      )}
    </div>
  );
}
