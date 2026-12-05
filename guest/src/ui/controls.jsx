import { useId, useRef } from 'react';
import { Check, X, Minus, Plus, WarningCircle, MagnifyingGlass } from '@phosphor-icons/react';
import { cn } from '../lib/cn';

/** Chip 34 (hit area 44): Filter | Choice | Removable. Selected = tint bg + tint text + check. */
export function Chip({ selected = false, onClick, onRemove, icon: Icon, children, className, count }) {
  return (
    <button
      type="button"
      onClick={onRemove || onClick}
      aria-pressed={onRemove ? undefined : selected}
      className={cn(
        'pressable relative inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-subhead',
        'before:absolute before:-inset-y-[5px] before:inset-x-0 before:content-[""]',
        selected ? 'bg-tint-bg font-semibold text-tint-text' : 'bg-bg-tertiary text-label-primary shadow-e1',
        className,
      )}
    >
      {selected && !onRemove && <Check size={14} weight="bold" aria-hidden />}
      {Icon && !selected && <Icon size={16} aria-hidden />}
      {children}
      {count > 0 && <span className="tnum rounded-full bg-tint-fill px-1.5 text-caption2 font-semibold text-on-tint">{count}</span>}
      {onRemove && <X size={14} weight="bold" aria-hidden />}
    </button>
  );
}

export function ChipRow({ children, className, label }) {
  return (
    <div role="group" aria-label={label} className={cn('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1.5 md:-mx-5 md:px-5', className)}>
      {children}
    </div>
  );
}

/** Segmented control 36, selected segment raised. */
export function Segmented({ options, value, onChange, label, className, size = 'm' }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-full bg-fill-tertiary p-0.5', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex-1 whitespace-nowrap rounded-full px-3.5 font-medium transition',
              size === 's' ? 'h-8 text-footnote' : 'h-9 text-subhead',
              active ? 'bg-bg-tertiary font-semibold text-label-primary shadow-e1' : 'text-label-secondary',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label, id }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors', checked ? 'bg-status-success' : 'bg-fill-primary')}
    >
      <span className={cn('absolute top-0.5 h-[27px] w-[27px] rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  );
}

const fieldClass = (error) => cn(
  'w-full rounded-sm bg-fill-secondary px-3.5 text-callout text-label-primary placeholder:text-label-tertiary',
  'outline-none ring-tint-text transition-[background-color,box-shadow] duration-150 focus:bg-bg-primary focus:ring-2 focus:ring-offset-0',
  error && 'ring-2 ring-status-danger',
);

function FieldShell({ id, label, hint, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label htmlFor={id} className="text-footnote text-label-secondary">{label}</label>}
      {children}
      {error ? (
        <p id={`${id}-err`} className="flex items-center gap-1 text-footnote text-status-danger"><WarningCircle size={14} weight="fill" aria-hidden />{error}</p>
      ) : hint ? <p className="text-footnote text-label-secondary">{hint}</p> : null}
    </div>
  );
}

export function Input({ label, hint, error, className, ...rest }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} className={cn(fieldClass(error), 'h-[52px]', className)} {...rest} />
    </FieldShell>
  );
}

export function Textarea({ label, hint, error, className, ...rest }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <textarea id={id} aria-invalid={Boolean(error)} className={cn(fieldClass(error), 'min-h-[110px] py-3', className)} {...rest} />
    </FieldShell>
  );
}

export function Select({ label, error, options, className, ...rest }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error}>
      <select id={id} className={cn(fieldClass(error), 'h-[52px] appearance-none', className)} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </FieldShell>
  );
}

export function SearchField({ value, onChange, placeholder, onClear, autoFocus, prominent = false, inputRef, onFocus, onBlur, label }) {
  return (
    <div className={cn('relative flex items-center rounded-full bg-fill-secondary ring-tint-text transition-[background-color,box-shadow] duration-150 focus-within:bg-bg-primary focus-within:ring-2', prominent ? 'h-13' : 'h-11')}>
      <MagnifyingGlass size={20} className="pointer-events-none absolute left-4 text-label-secondary" aria-hidden />
      <input
        ref={inputRef}
        type="search"
        aria-label={label || placeholder}
        value={value}
        autoFocus={autoFocus}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-full w-full rounded-full bg-transparent pl-11 pr-11 text-callout text-label-primary outline-none placeholder:text-label-secondary [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={onClear} aria-label={label ? `${label} ×` : '×'} className="absolute right-1 flex h-11 w-11 items-center justify-center text-label-secondary">
          <X size={16} weight="bold" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** 6-cell code input (48×60, mono). Auto-advance + paste. Value is upper-cased and filtered by `alphabet`. */
export function CodeInput({ value, onChange, length = 6, alphabet = /[A-HJ-KM-NP-Z2-9]/, label, error, autoFocus }) {
  const refs = useRef([]);
  const chars = value.padEnd(length, ' ').slice(0, length).split('');
  const clean = (s) => s.toUpperCase().split('').filter((c) => alphabet.test(c)).join('');

  const setAt = (i, ch) => {
    const next = chars.slice();
    next[i] = ch || ' ';
    onChange(next.join('').replace(/\s+$/, '').replace(/\s/g, ''));
  };
  return (
    <div role="group" aria-label={label} className="flex justify-center gap-2">
      {chars.map((c, i) => (
        <input
          // eslint-disable-next-line react/no-array-index-key
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={c.trim()}
          autoFocus={autoFocus && i === 0}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="one-time-code"
          aria-label={`${label} ${i + 1}`}
          aria-invalid={Boolean(error)}
          maxLength={1}
          onChange={(e) => {
            const v = clean(e.target.value);
            if (!v) return setAt(i, '');
            setAt(i, v.slice(-1));
            refs.current[Math.min(i + 1, length - 1)]?.focus();
            return undefined;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !c.trim() && i > 0) refs.current[i - 1]?.focus();
          }}
          onPaste={(e) => {
            e.preventDefault();
            const v = clean(e.clipboardData.getData('text')).slice(0, length);
            onChange(v);
            refs.current[Math.min(v.length, length - 1)]?.focus();
          }}
          className={cn(
            'h-[60px] w-12 min-w-0 rounded-sm bg-fill-secondary text-center font-mono text-[1.75rem] font-bold uppercase text-label-primary outline-none focus:ring-2 focus:ring-tint-text',
            error && 'ring-2 ring-status-danger',
          )}
        />
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 50, label }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-fill-secondary p-1" role="group" aria-label={label}>
      <button type="button" className="flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-40" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="−">
        <Minus size={16} weight="bold" aria-hidden />
      </button>
      <span className="tnum w-8 text-center text-headline" aria-live="polite">{value}</span>
      <button type="button" className="flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-40" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="+">
        <Plus size={16} weight="bold" aria-hidden />
      </button>
    </div>
  );
}

/** iOS Settings style inset grouped list. */
export function ListGroup({ header, footer, children, className }) {
  return (
    <section className={cn('flex flex-col gap-1.5', className)}>
      {header && <h3 className="px-4 text-footnote uppercase tracking-wide text-label-secondary">{header}</h3>}
      <div className="overflow-hidden rounded-md bg-bg-tertiary [&>*+*]:border-t [&>*+*]:border-separator">{children}</div>
      {footer && <p className="px-4 text-footnote text-label-secondary">{footer}</p>}
    </section>
  );
}

export function ListRow({ icon: Icon, iconBg = 'bg-tint-fill', title, subtitle, value, onClick, to, right, selected, as, className, ...rest }) {
  const Comp = as || (onClick ? 'button' : 'div');
  return (
    <Comp
      type={Comp === 'button' ? 'button' : undefined}
      onClick={onClick}
      aria-checked={selected === undefined ? undefined : selected}
      role={selected === undefined ? undefined : 'radio'}
      className={cn('flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left', (onClick || to || rest.href) && 'pressable', className)}
      {...(to ? { to } : {})}
      {...rest}
    >
      {Icon && (
        <span className={cn('flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] text-white', iconBg)}>
          <Icon size={18} weight="fill" aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-body text-label-primary">{title}</span>
        {subtitle && <span className="block text-footnote text-label-secondary">{subtitle}</span>}
      </span>
      {value && <span className="shrink-0 text-subhead text-label-secondary">{value}</span>}
      {selected && <Check size={18} weight="bold" className="shrink-0 text-tint-text" aria-hidden />}
      {right}
    </Comp>
  );
}
