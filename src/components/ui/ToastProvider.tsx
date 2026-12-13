'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

type ToastKind = 'info' | 'success' | 'danger';

interface ToastState {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  notify: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    setToast(null);
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const notify = useCallback((message: string, kind: ToastKind = 'info') => {
    setToast({ id: Date.now(), message, kind });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), kind === 'danger' ? 6000 : 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      {toast ? (
        <div
          key={toast.id}
          role={toast.kind === 'danger' ? 'alert' : 'status'}
          aria-live="polite"
          className={`status-banner ${
            toast.kind === 'danger'
              ? 'status-banner--danger'
              : toast.kind === 'success'
                ? 'status-banner--success'
                : ''
          }`}
        >
          <span className="status-banner-icon">
            {toast.kind === 'danger' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : toast.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </span>
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Tutup notifikasi"
            className="toast-close-btn"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
