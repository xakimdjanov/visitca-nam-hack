import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle, WarningCircle, Info } from '@phosphor-icons/react';
import { cn } from '../lib/cn';

const ToastContext = createContext({ show: () => {} });
const ICONS = { success: CheckCircle, error: WarningCircle, info: Info };

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const show = useCallback((next) => {
    clearTimeout(timer.current);
    const item = typeof next === 'string' ? { text: next, type: 'info' } : { type: 'info', ...next };
    setToast({ ...item, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), item.type === 'error' ? 6000 : 3500);
  }, []);
  const value = useMemo(() => ({ show }), [show]);
  const Icon = toast ? ICONS[toast.type] || Info : null;
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-6 left-1/2 z-[90] -translate-x-1/2">
        {toast && (
          <div key={toast.id} role={toast.type === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex max-w-lg animate-fade-in items-center gap-2.5 rounded-lg bg-label-primary px-4 py-3 text-subhead text-bg-primary shadow-e3">
            <Icon size={20} weight="fill" className={cn('shrink-0', toast.type === 'success' ? 'text-status-success' : toast.type === 'error' ? 'text-status-danger' : 'text-tint-fill')} aria-hidden />
            {toast.text}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
