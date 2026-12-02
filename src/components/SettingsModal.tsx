import React, { useState } from 'react';
import { X, Key, Download, Upload, RotateCcw, Check, User, Calendar } from 'lucide-react';
import { ConfirmDialogState, StudentProfile, StudyDeck } from '../types';
import { exportAllDataToJson, importAllDataFromJson } from '../utils/storage';
import { detectProviderKind, parseApiKeys } from '../services/aiService';
import { ExamDatePicker } from './ExamDatePicker';

interface SettingsModalProps {
  apiKey: string;
  profile: StudentProfile;
  examDate: string;
  decks: StudyDeck[];
  onSaveApiKey: (key: string) => void;
  onSaveProfile: (profile: StudentProfile) => void;
  onUpdateExamDate: (date: string) => void;
  onImportData: (data: { decks: StudyDeck[]; profile?: StudentProfile }) => void;
  onRestoreSamples: () => void;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  apiKey,
  profile,
  examDate,
  decks,
  onSaveApiKey,
  onSaveProfile,
  onUpdateExamDate,
  onImportData,
  onRestoreSamples,
  onRequestConfirm,
  onNotify,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const [gradeInput, setGradeInput] = useState(profile.grade);
  const [examDateInput, setExamDateInput] = useState(examDate);
  const [keyInput, setKeyInput] = useState(apiKey);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      ...profile,
      name: nameInput.trim() || 'Học sinh',
      grade: gradeInput,
    });
    if (examDateInput) {
      onUpdateExamDate(examDateInput);
    }
    onSaveApiKey(keyInput);
    setSavedNotice(true);
    onNotify('success', 'Đã lưu cài đặt, hồ sơ & API Key cục bộ.');
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importAllDataFromJson(file);
      onImportData(imported);
      onNotify('success', `Đã khôi phục ${imported.decks.length} bộ đề cương từ JSON.`);
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể nhập tệp JSON.');
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-[var(--mp-card)] border border-[var(--mp-border)] rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--mp-border)] shrink-0">
          <h2 className="text-base font-bold text-[var(--mp-text)]">
            Cài đặt, Gemini API &amp; Sao lưu
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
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
                Hồ sơ học tập cục bộ
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Tên hiển thị"
                  className="col-span-2 px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                />
                <select
                  aria-label="Chọn lớp"
                  value={gradeInput}
                  onChange={(e) => setGradeInput(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                >
                  {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                    <option key={g} value={g}>
                      Lớp {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Target Exam Date */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--mp-text)]">
                <Calendar className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                Ngày thi mục tiêu (bộ đề cương đang mở)
              </label>
              <ExamDatePicker
                value={examDateInput}
                onChange={(newDate) => setExamDateInput(newDate)}
                compact
              />
            </div>

            {/* Multi-Provider API Keys */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--mp-text)]">
                  <Key className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                  Danh sách API Key dự phòng (mỗi dòng 1 key)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const keys = parseApiKeys(keyInput);
                    const kinds = Array.from(new Set(keys.map(detectProviderKind))).join(', ');
                    onNotify('info', `Đang hoạt động ${keys.length} key (${kinds}).`);
                  }}
                  className="text-[11px] font-semibold text-[var(--mp-accent)] hover:underline"
                >
                  Kiểm tra key
                </button>
              </div>
              <textarea
                rows={3}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Hỗ trợ dán nhiều key (sk-or-v1-..., AIza..., gsk_...). Để trống sẽ dùng khóa mặc định."
                className="w-full px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)] font-mono"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)] flex items-center justify-center gap-1.5"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4" />
                  Đã lưu thay đổi
                </>
              ) : (
                'Lưu cài đặt'
              )}
            </button>
          </form>

          {/* JSON Backup */}
          <div className="pt-4 border-t border-[var(--mp-border)] space-y-2.5">
            <div className="text-xs font-bold text-[var(--mp-text)]">
              Sao lưu &amp; Chuyển dữ liệu (JSON)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  exportAllDataToJson(decks, profile);
                  onNotify('success', 'Đã xuất tệp sao lưu JSON.');
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 text-[var(--mp-accent)]" />
                Xuất JSON
              </button>
              <label className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-[var(--mp-accent)]" />
                Nhập JSON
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
                  title: 'Khôi phục 3 bộ đề cương mẫu?',
                  message:
                    'Thao tác này sẽ khôi phục 3 bộ đề cương chuẩn (Toán học 9, KHTN 9, Lịch sử 9) về trạng thái mặc định ban đầu. Các bộ đề cương bạn tự tạo sẽ được giữ nguyên.',
                  confirmLabel: 'Khôi phục mẫu',
                  onConfirm: () => {
                    onRestoreSamples();
                    onClose();
                  },
                })
              }
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-xs font-medium text-[var(--mp-muted)] hover:text-[var(--mp-text)] flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Khôi phục 3 bộ đề cương mẫu (Toán 9, KHTN 9, Sử 9)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
