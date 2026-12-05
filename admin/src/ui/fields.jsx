import { forwardRef, useId } from 'react';
import { Check } from '@phosphor-icons/react';
import { cn } from '../lib/cn';

export function Field({ label, hint, error, children, id, className, required }) {
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="field-label">{label}{required && <span className="text-status-danger"> *</span>}</label>}
      {children}
      {error ? <p id={`${id}-err`} role="alert" className="mt-1 text-caption1 text-status-danger">{error}</p> : hint ? <p className="mt-1 text-caption1 text-label-secondary">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, hint, error, className, inputClassName, required, ...rest }, ref) {
  const auto = useId();
  const id = rest.id || auto;
  return (
    <Field label={label} hint={hint} error={error} id={id} className={className} required={required}>
      <input ref={ref} id={id} className={cn('field-input', inputClassName)} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${id}-err` : undefined} required={required} {...rest} />
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, hint, error, className, rows = 4, required, ...rest }, ref) {
  const auto = useId();
  const id = rest.id || auto;
  return (
    <Field label={label} hint={hint} error={error} id={id} className={className} required={required}>
      <textarea ref={ref} id={id} rows={rows} className="field-input py-2" aria-invalid={error ? 'true' : undefined} required={required} {...rest} />
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, hint, error, options, placeholder, className, required, ...rest }, ref) {
  const auto = useId();
  const id = rest.id || auto;
  return (
    <Field label={label} hint={hint} error={error} id={id} className={className} required={required}>
      <select ref={ref} id={id} className="field-input pr-8" aria-invalid={error ? 'true' : undefined} required={required} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
      </select>
    </Field>
  );
});

export const Checkbox = forwardRef(function Checkbox({ label, className, ...rest }, ref) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 text-subhead', className)}>
      <input ref={ref} type="checkbox" className="h-4 w-4 accent-[var(--tint-fill)]" {...rest} />
      {label}
    </label>
  );
});

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-10 shrink-0 rounded-full transition disabled:opacity-40', checked ? 'bg-status-success' : 'bg-fill-primary')}
    >
      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
    </button>
  );
}

export function Segmented({ options, value, onChange, label, size = 'm', className }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-full bg-fill-tertiary p-0.5', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full font-semibold transition',
            size === 's' ? 'px-2.5 py-1 text-caption1' : 'px-3 py-1.5 text-footnote',
            value === o.value ? 'bg-bg-primary text-label-primary shadow-[0_1px_3px_rgba(0,0,0,0.12)]' : 'text-label-secondary hover:text-label-primary',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Filter chip — gray pill; selected = tinted with a check (Figma 02 Console FilterBar). */
export function Chip({ selected, onClick, children, count }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn('inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-subhead font-semibold transition', selected ? 'bg-tint-bg text-tint-text' : 'bg-fill-tertiary text-label-primary hover:bg-fill-secondary')}
    >
      {selected && <Check size={14} weight="bold" aria-hidden />}
      {children}
      {count != null && <span className="tnum">· {count}</span>}
    </button>
  );
}
