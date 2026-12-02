import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  const iconMap = {
    success: <CheckCircle2 className="w-4 h-4 text-[var(--mp-ok)] shrink-0" />,
    error: <AlertCircle className="w-4 h-4 text-[var(--mp-danger)] shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-[var(--mp-warn)] shrink-0" />,
    info: <Info className="w-4 h-4 text-[var(--mp-accent)] shrink-0" />,
  };

  return (
    <div className="fixed top-12 right-3 left-3 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-card)] shadow-lg text-xs text-[var(--mp-text)]"
        >
          <div className="mt-0.5">{iconMap[toast.type]}</div>
          <div className="flex-1 leading-relaxed">{toast.message}</div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Đóng thông báo"
            className="text-[var(--mp-muted)] hover:text-[var(--mp-text)] p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
