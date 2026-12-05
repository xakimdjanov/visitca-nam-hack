import { Link } from 'react-router';
import { cn } from '../lib/cn';
import { Spinner } from './feedback';

const VARIANTS = {
  filled: 'bg-tint-fill text-on-tint',
  tinted: 'bg-tint-bg text-tint-text',
  gray: 'bg-fill-secondary text-label-primary',
  plain: 'bg-transparent text-tint-text',
  destructive: 'bg-status-danger-bg text-status-danger',
  glass: 'glass text-label-primary',
  clear: 'glass-clear text-white',
};
const SIZES = {
  l: 'min-h-[52px] px-6 text-headline gap-2',
  m: 'min-h-11 px-5 text-subhead font-semibold gap-2',
  s: 'min-h-[34px] px-4 text-footnote font-semibold gap-1.5',
};
const ICON_SIZES = { l: 22, m: 20, s: 16 };

/**
 * Capsule button (design.md §4.2). One Filled per screen; Loading keeps the width.
 * `to` renders a router Link, `href` an anchor.
 */
export function Button({
  variant = 'filled', size = 'm', icon: Icon, iconRight: IconRight, loading = false, block = false, iconOnly = false,
  className, children, disabled, to, href, type = 'button', ...rest
}) {
  const classes = cn(
    'pressable relative inline-flex select-none items-center justify-center rounded-full text-center leading-tight',
    'disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40',
    VARIANTS[variant],
    iconOnly ? 'aspect-square min-h-11 p-0' : SIZES[size],
    block && 'w-full',
    className,
  );
  const content = (
    <>
      <span className={cn('inline-flex items-center justify-center gap-[inherit]', loading && 'invisible')}>
        {Icon && <Icon size={ICON_SIZES[size]} weight={variant === 'filled' ? 'bold' : 'regular'} aria-hidden />}
        {!iconOnly && children}
        {IconRight && <IconRight size={ICON_SIZES[size] - 2} aria-hidden />}
      </span>
      {loading && <Spinner className="absolute" size={20} />}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={classes} aria-disabled={disabled || undefined} {...rest}>
        {content}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {content}
      </a>
    );
  }
  return (
    // eslint-disable-next-line react/button-has-type
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  );
}

/** 44px hit area round icon button (glass / clear / plain). */
export function IconButton({ icon: Icon, label, variant = 'glass', size = 20, weight, className, to, ...rest }) {
  const classes = cn(
    'pressable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
    variant === 'glass' && 'glass text-label-primary',
    variant === 'clear' && 'glass-clear',
    variant === 'gray' && 'bg-fill-secondary text-label-primary',
    variant === 'plain' && 'text-tint-text',
    className,
  );
  if (to) {
    return (
      <Link to={to} aria-label={label} className={classes} {...rest}>
        <Icon size={size} weight={weight} aria-hidden />
      </Link>
    );
  }
  return (
    <button type="button" aria-label={label} className={classes} {...rest}>
      <Icon size={size} weight={weight} aria-hidden />
    </button>
  );
}
