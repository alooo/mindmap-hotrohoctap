import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ConfirmDialogState } from '../types';
import { AppLang, UI_TEXT } from '../utils/i18n';

interface ConfirmModalProps {
  dialog: ConfirmDialogState | null;
  lang?: AppLang;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  dialog,
  lang = 'vi',
  onCancel,
}) => {
  if (!dialog) return null;
  const t = UI_TEXT[lang];

  return (
    <div className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-xl border border-[var(--mp-border)] bg-[var(--mp-card)] shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--mp-border)]">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className={`w-4 h-4 ${
                dialog.danger ? 'text-[var(--mp-danger)]' : 'text-[var(--mp-warn)]'
              }`}
            />
            <h3 className="text-sm font-bold text-[var(--mp-text)]">{dialog.title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.closeAria}
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--mp-muted)] hover:bg-[var(--mp-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 text-xs text-[var(--mp-muted)] leading-relaxed">
          {dialog.message}
        </div>

        <div className="px-4 py-3 bg-[var(--mp-bg)] border-t border-[var(--mp-border)] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[38px] px-3.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-card)] text-xs font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)]"
          >
            {t.confirmCancel}
          </button>
          <button
            type="button"
            onClick={() => {
              dialog.onConfirm();
              onCancel();
            }}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold ${
              dialog.danger
                ? 'bg-[var(--mp-danger)] text-white hover:opacity-90'
                : 'bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] hover:bg-[var(--mp-accent-hover)]'
            }`}
          >
            {dialog.confirmLabel || t.confirmOk}
          </button>
        </div>
      </div>
    </div>
  );
};
