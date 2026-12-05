import { useTranslation } from 'react-i18next';
import { cn } from '../lib/cn';

export function Spinner({ size = 20, className }) {
  return (
    <svg className={cn('animate-spin', className)} width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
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
  passport: 'bg-module-passport-bg text-module-passport',
};

export function Pill({ tone = 'neutral', dot = false, icon: Icon, children, className }) {
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-caption1 font-semibold', TONES[tone], className)}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {Icon && <Icon size={12} weight="bold" aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  );
}

const STATUS_TONES = {
  draft: 'neutral', review: 'warning', published: 'success', archived: 'neutral', finished: 'info', cancelled: 'danger',
  submitted: 'info', in_review: 'warning', needs_info: 'warning', approved: 'success', rejected: 'danger', withdrawn: 'neutral',
  active: 'success', expired: 'neutral', revoked: 'danger', scheduled: 'info', invited: 'info', disabled: 'neutral',
  new: 'info', reviewing: 'warning', fixed: 'success', answered: 'success', closed: 'neutral', confirmed: 'success', completed: 'tint', pending: 'warning', suspended: 'danger',
};
/** StatusPill — color + dot + text (never color alone). */
export function StatusPill({ status, className }) {
  const { t } = useTranslation();
  return <Pill tone={STATUS_TONES[status] || 'neutral'} dot className={className}>{t(`status.${status}`, { defaultValue: status })}</Pill>;
}

export function Skeleton({ className }) {
  return <div aria-hidden className={cn('skeleton rounded-md', className)} />;
}

export function EmptyState({ icon: Icon, title, body, action, className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      {Icon && <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-tint-bg text-tint-text"><Icon size={28} aria-hidden /></span>}
      <p className="text-headline">{title}</p>
      {body && <p className="mt-1 max-w-md text-subhead text-label-secondary">{body}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Console card: title (Title 2) + optional subtitle + actions, no divider (Figma 02 Console). */
export function Card({ title, subtitle, actions, children, className, bodyClassName }) {
  const hasHeader = Boolean(title || actions);
  return (
    <section className={cn('card', className)}>
      {hasHeader && (
        <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">
            {title && <h2 className="text-title2">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-footnote text-label-secondary">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName ?? (hasHeader ? 'px-5 pb-5' : 'p-5')}>{children}</div>
    </section>
  );
}

export function Alert({ tone = 'info', icon: Icon, title, children, className }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-sm p-3 text-footnote', TONES[tone], className)}>
      {Icon && <Icon size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />}
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}
