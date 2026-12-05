import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, Info, WarningCircle } from '@phosphor-icons/react';
import { cn } from '../lib/cn';

const ToastContext = createContext({ show: () => {} });
const ICONS = { success: CheckCircle, info: Info, error: WarningCircle };
const COLORS = { success: 'text-status-success', info: 'text-status-info', error: 'text-status-danger' };

/** Glass capsule toast at the top, auto-hides after 3s (design.md §4.1). */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = useCallback((next) => {
    clearTimeout(timer.current);
    const item = typeof next === 'string' ? { text: next, type: 'info' } : { type: 'info', ...next };
    setToast({ ...item, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), item.duration || (item.action ? 6000 : 3000));
  }, []);

  const value = useMemo(() => ({ show }), [show]);
  const Icon = toast ? ICONS[toast.type] || Info : null;

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}>
          {toast && (
            <div key={toast.id} role="status" className="glass pointer-events-auto flex max-w-[400px] animate-toast-in items-center gap-2 rounded-full py-2.5 pl-4 pr-2 text-subhead text-label-primary">
              <Icon size={20} weight="fill" className={cn('shrink-0', COLORS[toast.type])} aria-hidden />
              <span className="min-w-0 flex-1 py-0.5">{toast.text}</span>
              {toast.action && (
                <button type="button" className="shrink-0 rounded-full px-3 py-1.5 font-semibold text-tint-text" onClick={() => { toast.action.onClick(); setToast(null); }}>
                  {toast.action.label}
                </button>
              )}
            </div>
          )}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
