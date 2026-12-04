import React, { useState } from 'react';
import {
  X,
  Edit3,
  Trash2,
  Lightbulb,
  Target,
  Calendar,
  BookMarked,
  CheckCircle2,
  Copy,
} from 'lucide-react';
import { Branch, ConfirmDialogState, ThemeMode } from '../types';
import { getMasteryStyle } from '../utils/spacedRepetition';
import { AppLang, UI_TEXT } from '../utils/i18n';
import { MathText } from './MathText';

interface NodeDrawerProps {
  branch: Branch;
  theme: ThemeMode;
  lang?: AppLang;
  isMobileLayout: boolean;
  canDelete: boolean;
  onClose: () => void;
  onUpdateBranch: (branchId: string, patch: Partial<Branch>) => void;
  onDeleteBranch: (branchId: string) => void;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  onStartQuizForBranch: (branchId: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export const NodeDrawer: React.FC<NodeDrawerProps> = ({
  branch,
  theme,
  lang = 'vi',
  isMobileLayout,
  canDelete,
  onClose,
  onUpdateBranch,
  onDeleteBranch,
  onRequestConfirm,
  onStartQuizForBranch,
  onNotify,
}) => {
  const t = UI_TEXT[lang];
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(branch.name);
  const [editSummary, setEditSummary] = useState(branch.summary);
  const [editKeyPointsText, setEditKeyPointsText] = useState(branch.keyPoints.join('\n'));
  const [editTip, setEditTip] = useState(branch.tip);

  const style = getMasteryStyle(branch.mastery, theme, lang);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    const keyPoints = editKeyPointsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    onUpdateBranch(branch.id, {
      name: editName.trim(),
      summary: editSummary.trim(),
      keyPoints: keyPoints.length > 0 ? keyPoints : [editSummary.trim() || editName.trim()],
      tip: editTip.trim(),
    });
    setEditing(false);
  };

  return (
    <div
      className={
        isMobileLayout
          ? 'fixed inset-x-0 bottom-0 top-16 z-40 rounded-t-2xl border-t border-[var(--mp-border)] bg-[var(--mp-card)] flex flex-col shadow-2xl'
          : 'w-[370px] lg:w-[410px] shrink-0 bg-[var(--mp-card)] border-l border-[var(--mp-border)] flex flex-col h-full'
      }
    >
      {/* Drag indicator on mobile bottom sheet */}
      {isMobileLayout && (
        <div className="pt-2 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[var(--mp-border)]" />
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--mp-border)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            style={{ backgroundColor: style.badgeBg, color: style.text }}
            className="text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0"
          >
            {branch.mastery}% • {style.label}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closeBranchAria}
          className="w-8 h-8 flex items-center justify-center rounded-md text-[var(--mp-muted)] hover:bg-[var(--mp-subtle)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 pb-24 md:pb-6">
        {!editing ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[var(--mp-text)] leading-snug">
                <MathText text={branch.name} />
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-[var(--mp-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                  {branch.nextReviewDays === 0
                    ? t.dueTodayLabel
                    : `${t.reviewInPrefix} ${branch.nextReviewDays} ${t.daysLater}`}
                </span>
                {branch.compressedByExam && (
                  <span className="px-2 py-0.5 rounded bg-[var(--mp-warn-soft)] text-[var(--mp-warn)] text-[10px] font-semibold">
                    {t.compressedBadge}
                  </span>
                )}
              </div>
            </div>

            {/* Summary */}
            <div className="p-3.5 rounded-xl bg-[var(--mp-bg)] border border-[var(--mp-border)]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mp-muted)]">
                  {t.summaryHeading}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const text = `${branch.name}\n${branch.summary}\n- ${branch.keyPoints.join('\n- ')}`;
                    navigator.clipboard?.writeText(text).then(
                      () => onNotify('success', t.copiedBranchToast),
                      () => onNotify('warning', t.clipboardErrorToast)
                    );
                  }}
                  className="text-[11px] font-medium text-[var(--mp-muted)] hover:text-[var(--mp-text)] inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  {t.copy}
                </button>
              </div>
              <p className="text-sm text-[var(--mp-text)] leading-relaxed">
                <MathText text={branch.summary} />
              </p>
            </div>

            {/* Key Points */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mp-muted)]">
                {t.keyPointsHeading} ({branch.keyPoints.length})
              </div>
              <ul className="space-y-2">
                {branch.keyPoints.map((kp, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 p-2.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs text-[var(--mp-text)] leading-relaxed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--mp-accent)] shrink-0 mt-0.5" />
                    <span className="flex-1">
                      <MathText text={kp} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Memory Tip */}
            {branch.tip && (
              <div className="p-3.5 rounded-xl bg-[var(--mp-warn-soft)] border border-[var(--mp-warn)]/30">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--mp-warn)] mb-1">
                  <Lightbulb className="w-4 h-4 shrink-0" />
                  <span>{t.tipHeading}</span>
                </div>
                <p className="text-xs text-[var(--mp-text)] leading-relaxed">
                  <MathText text={branch.tip} />
                </p>
              </div>
            )}

            {/* Source Quote */}
            {branch.sourceQuote && (
              <div className="p-3 rounded-lg border border-[var(--mp-border)] border-l-2 border-l-[var(--mp-accent)] text-xs text-[var(--mp-muted)] italic">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--mp-accent)] not-italic mb-1">
                  <BookMarked className="w-3.5 h-3.5" />
                  <span>{t.quoteHeading}</span>
                </div>
                “<MathText text={branch.sourceQuote} />”
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => onStartQuizForBranch(branch.id)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] font-semibold text-sm hover:bg-[var(--mp-accent-hover)] transition-colors flex items-center justify-center gap-2"
            >
              <Target className="w-4 h-4" />
              <span>{t.practiceBranch}</span>
            </button>

            {/* Secondary Edit / Delete */}
            <div className="pt-2 border-t border-[var(--mp-border)] flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex-1 min-h-[40px] px-3 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {t.editBranch}
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestConfirm({
                      title: t.deleteBranchTitle,
                      message:
                        lang === 'en'
                          ? `Are you sure you want to delete "${branch.name}" and its linked questions? This cannot be undone.`
                          : `Bạn có chắc muốn xóa nhánh "${branch.name}" và các câu hỏi gắn với nhánh này? Thao tác không thể hoàn tác.`,
                      confirmLabel: t.deleteBranchConfirm,
                      danger: true,
                      onConfirm: () => onDeleteBranch(branch.id),
                    })
                  }
                  className="min-h-[40px] px-3 rounded-lg border border-[var(--mp-danger)]/30 bg-[var(--mp-danger-soft)] text-xs font-medium text-[var(--mp-danger)] flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.delete}
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-3.5">
            <h3 className="text-sm font-bold text-[var(--mp-text)]">{t.editBranchTitle}</h3>
            <div>
              <label className="block text-xs font-medium text-[var(--mp-muted)] mb-1">
                {t.branchNameLabel}
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--mp-muted)] mb-1">
                {t.summaryLatexLabel}
              </label>
              <textarea
                rows={2}
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--mp-muted)] mb-1">
                {t.keyPointsPerLineLabel}
              </label>
              <textarea
                rows={4}
                value={editKeyPointsText}
                onChange={(e) => setEditKeyPointsText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--mp-muted)] mb-1">
                {t.tipHeading}
              </label>
              <textarea
                rows={2}
                value={editTip}
                onChange={(e) => setEditTip(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[42px] rounded-lg bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-xs font-semibold hover:bg-[var(--mp-accent-hover)]"
              >
                {t.saveChanges}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 min-h-[42px] rounded-lg border border-[var(--mp-border)] text-xs font-medium text-[var(--mp-muted)]"
              >
                {t.cancel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
