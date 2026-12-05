import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from '@phosphor-icons/react';
import { cn } from '../lib/cn';

let openCount = 0;

/**
 * Bottom sheet (design.md §4.1): grabber, title row, Medium (floating glass) or Large detent.
 * `alert` renders a centered 270w alert for irreversible confirmations.
 */
export function Sheet({ open, onClose, title, children, footer, detent = 'medium', alert = false, dismissible = true, className }) {
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef(null);
  const lastFocus = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    lastFocus.current = document.activeElement;
    openCount += 1;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissible) onClose?.();
      if (e.key === 'Tab' && panelRef.current) {
        const nodes = panelRef.current.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => {
      const target = panelRef.current?.querySelector('[data-autofocus]') || panelRef.current;
      target?.focus();
    });
    return () => {
      document.removeEventListener('keydown', onKey);
      openCount -= 1;
      if (openCount <= 0) document.body.style.overflow = '';
      lastFocus.current?.focus?.();
    };
  }, [open, onClose, dismissible]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div aria-hidden className="absolute inset-0 animate-fade-in bg-scrim" onClick={dismissible ? onClose : undefined} />
      <div
        ref={panelRef}
        role={alert ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          'relative flex w-full max-w-[430px] flex-col outline-none',
          alert
            ? 'mx-auto mb-auto mt-auto w-[min(320px,90vw)] animate-fade-in rounded-lg bg-bg-tertiary p-5 text-center shadow-e3'
            : cn(
              'animate-sheet-in overflow-hidden bg-bg-secondary shadow-e3',
              detent === 'large' ? 'h-[92dvh] rounded-t-sheet' : 'mx-2 mb-2 max-h-[85dvh] rounded-sheet',
            ),
          className,
        )}
        style={alert ? undefined : { paddingBottom: detent === 'large' ? 'env(safe-area-inset-bottom)' : undefined }}
      >
        {!alert && (
          <>
            <div aria-hidden className="mx-auto mt-2 h-[5px] w-9 shrink-0 rounded-full bg-fill-primary" />
            <div className="flex min-h-12 shrink-0 items-center gap-2 px-4 pt-1">
              <h2 id={titleId} className="flex-1 text-headline text-label-primary">{title}</h2>
              {dismissible && (
                <button type="button" onClick={onClose} aria-label={t('common.close')} className="flex h-11 w-11 items-center justify-center rounded-full">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-secondary text-label-secondary"><X size={16} weight="bold" aria-hidden /></span>
                </button>
              )}
            </div>
          </>
        )}
        {alert && title && <h2 id={titleId} className="text-headline text-label-primary">{title}</h2>}
        <div className={cn(!alert && 'min-h-0 flex-1 overflow-y-auto px-4 pb-4')}>{children}</div>
        {footer && <div className={cn('shrink-0', alert ? 'mt-4 flex flex-col gap-2' : 'flex flex-col gap-2 border-t border-separator bg-bg-secondary px-4 pb-4 pt-3')}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
