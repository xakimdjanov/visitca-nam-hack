import { Link } from 'react-router';
import { cn } from '../lib/cn';
import { Spinner } from './feedback';

const VARIANTS = {
  filled: 'bg-tint-fill text-on-tint hover:brightness-110',
  tinted: 'bg-tint-bg text-tint-text hover:brightness-95',
  gray: 'bg-fill-secondary text-label-primary hover:bg-fill-primary',
  plain: 'bg-transparent text-tint-text hover:bg-tint-bg',
  destructive: 'bg-status-danger text-white hover:brightness-110',
  'destructive-tinted': 'bg-status-danger-bg text-status-danger hover:brightness-95',
  outline: 'border border-stroke bg-bg-primary text-label-primary hover:bg-fill-tertiary',
};
const SIZES = {
  s: 'min-h-8 px-3.5 text-footnote font-semibold gap-1.5',
  m: 'min-h-10 px-5 text-subhead font-semibold gap-2',
  l: 'min-h-11 px-6 text-callout font-semibold gap-2',
  xl: 'min-h-[52px] px-6 text-headline gap-2',
};
const ICON = { s: 16, m: 18, l: 18, xl: 20 };

export function Button({
  variant = 'filled', size = 'm', icon: Icon, loading = false, block = false, className, children, disabled, to, href, type = 'button', ...rest
}) {
  const classes = cn(
    'relative inline-flex select-none items-center justify-center rounded-full text-center leading-tight transition',
    'disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40',
    VARIANTS[variant], SIZES[size], block && 'w-full', className,
  );
  const content = (
    <>
      <span className={cn('inline-flex items-center gap-[inherit]', loading && 'invisible')}>
        {Icon && <Icon size={ICON[size]} weight={variant === 'filled' ? 'bold' : 'regular'} aria-hidden />}
        {children}
      </span>
      {loading && <Spinner className="absolute" size={18} />}
    </>
  );
  if (to) return <Link to={to} className={classes} aria-disabled={disabled || undefined} {...rest}>{content}</Link>;
  if (href) return <a href={href} className={classes} {...rest}>{content}</a>;
  return (
    // eslint-disable-next-line react/button-has-type
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>{content}</button>
  );
}

export function IconButton({ icon: Icon, label, className, size = 18, to, ...rest }) {
  const classes = cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-label-secondary transition hover:bg-fill-tertiary hover:text-label-primary', className);
  if (to) return <Link to={to} aria-label={label} title={label} className={classes} {...rest}><Icon size={size} aria-hidden /></Link>;
  return <button type="button" aria-label={label} title={label} className={classes} {...rest}><Icon size={size} aria-hidden /></button>;
}
