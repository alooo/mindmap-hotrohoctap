import React, { useState } from 'react';
import { X, Download, Upload, RotateCcw, Check, User, Calendar } from 'lucide-react';
import { ConfirmDialogState, StudentProfile, StudyDeck } from '../types';
import { exportAllDataToJson, importAllDataFromJson } from '../utils/storage';
import { ExamDatePicker } from './ExamDatePicker';
import { AppLang, UI_TEXT } from '../utils/i18n';

interface SettingsModalProps {
  profile: StudentProfile;
  examDate: string;
  decks: StudyDeck[];
  lang?: AppLang;
  onSaveProfile: (profile: StudentProfile) => void;
  onUpdateExamDate: (date: string) => void;
  onImportData: (data: { decks: StudyDeck[]; profile?: StudentProfile }) => void;
  onRestoreSamples: () => void;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  profile,
  examDate,
  decks,
  lang = 'vi',
  onSaveProfile,
  onUpdateExamDate,
  onImportData,
  onRestoreSamples,
  onRequestConfirm,
  onNotify,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const [nameInput, setNameInput] = useState(profile.name);
  const [gradeInput, setGradeInput] = useState(profile.grade);
  const [examDateInput, setExamDateInput] = useState(examDate);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      ...profile,
      name: nameInput.trim() || t.defaultStudentName,
      grade: gradeInput,
    });
    if (examDateInput) {
      onUpdateExamDate(examDateInput);
    }
    setSavedNotice(true);
    onNotify('success', t.savedAllToast);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importAllDataFromJson(file);
      onImportData(imported);
      onNotify(
        'success',
        lang === 'en'
          ? `Restored ${imported.decks.length} study deck(s) from JSON.`
          : `Đã khôi phục ${imported.decks.length} bộ đề cương từ JSON.`
      );
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.importErrorToast);
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-[var(--mp-card)] border border-[var(--mp-border)] rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--mp-border)] shrink-0">
          <h2 className="text-base font-bold text-[var(--mp-text)]">
            {t.settingsTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeAria}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--mp-muted)] hover:bg-[var(--mp-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <form onSubmit={handleSaveAll} className="space-y-4">
            {/* Local Profile */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--mp-text)]">
                <User className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                {t.localProfile}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="col-span-2 px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                />
                <select
                  aria-label={t.selectGradeAria}
                  value={gradeInput}
                  onChange={(e) => setGradeInput(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                >
                  {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                    <option key={g} value={g}>
                      {t.gradePrefix} {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Target Exam Date */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--mp-text)]">
                <Calendar className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                {t.examDateLabel}
              </label>
              <ExamDatePicker
                value={examDateInput}
                lang={lang}
                onChange={(newDate) => setExamDateInput(newDate)}
                compact
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)] flex items-center justify-center gap-1.5"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4" />
                  {t.saved}
                </>
              ) : (
                t.saveSettings
              )}
            </button>
          </form>

          {/* JSON Backup */}
          <div className="pt-4 border-t border-[var(--mp-border)] space-y-2.5">
            <div className="text-xs font-bold text-[var(--mp-text)]">
              {t.backupTitle}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  exportAllDataToJson(decks, profile);
                  onNotify('success', t.exportedJsonToast);
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 text-[var(--mp-accent)]" />
                {t.exportJson}
              </button>
              <label className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-[var(--mp-accent)]" />
                {t.importJson}
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--mp-border)]">
            <button
              type="button"
              onClick={() =>
                onRequestConfirm({
                  title: t.restoreSamplesTitle,
                  message: t.restoreSamplesMsg,
                  confirmLabel: t.restoreSamplesConfirm,
                  onConfirm: () => {
                    onRestoreSamples();
                    onClose();
                  },
                })
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs font-medium text-[var(--mp-muted)] hover:text-[var(--mp-text)] flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.restoreSamples}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
