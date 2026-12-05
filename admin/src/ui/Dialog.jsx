import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { Button } from './Button';

/** Modal dialog: focus trap, Esc, scrim click. Used for every dangerous action (B6). */
export function Dialog({ open, onClose, title, children, footer, size = 'm', dismissible = true }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const prev = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    prev.current = document.activeElement;
    const node = ref.current;
    const focusables = () => node.querySelectorAll('button:not([disabled]),[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])');
    (node.querySelector('[data-autofocus]') || focusables()[0])?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissible) onClose();
      if (e.key === 'Tab') {
        const list = focusables();
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev.current?.focus?.();
    };
  }, [open, onClose, dismissible]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-6">
      <div aria-hidden className="absolute inset-0 bg-scrim animate-fade-in" onClick={dismissible ? onClose : undefined} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cn('relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl bg-bg-tertiary shadow-e3 animate-fade-in', size === 's' ? 'max-w-sm' : size === 'l' ? 'max-w-3xl' : 'max-w-lg')}>
        <header className="flex items-center gap-3 border-b border-separator px-5 py-3.5">
          <h2 className="min-w-0 flex-1 text-headline">{title}</h2>
          {dismissible && <button type="button" onClick={onClose} aria-label={t('common.close')} className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-fill-tertiary"><X size={16} weight="bold" aria-hidden /></button>}
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-separator px-5 py-3">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** Confirm dialog for revoke / archive / cancel / delete. */
export function ConfirmDialog({ open, onClose, onConfirm, title, body, confirmLabel, destructive = true, loading = false, children }) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="s"
      footer={(
        <>
          <Button variant="gray" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant={destructive ? 'destructive' : 'filled'} loading={loading} onClick={onConfirm} data-autofocus>{confirmLabel || t('common.confirm')}</Button>
        </>
      )}
    >
      {body && <p className="text-subhead text-label-secondary">{body}</p>}
      {children}
    </Dialog>
  );
}
