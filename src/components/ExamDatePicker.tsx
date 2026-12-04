import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { addDaysToDateStr, getDaysUntil, getTodayDateStr } from '../utils/spacedRepetition';
import { AppLang, UI_TEXT } from '../utils/i18n';

interface ExamDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (newDate: string) => void;
  compact?: boolean;
  lang?: AppLang;
}

const WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function formatViDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const ExamDatePicker: React.FC<ExamDatePickerProps> = ({
  value,
  onChange,
  compact = false,
  lang = 'vi',
}) => {
  const t = UI_TEXT[lang];
  const weekdays = lang === 'en' ? WEEKDAYS_EN : WEEKDAYS_VI;
  const quickPresets = [
    { label: t.preset3, days: 3 },
    { label: t.preset7, days: 7 },
    { label: t.preset14, days: 14 },
    { label: t.preset30, days: 30 },
  ];
  const todayStr = getTodayDateStr();
  const daysLeft = getDaysUntil(value);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(() => {
    const y = Number(value.split('-')[0]);
    return Number.isFinite(y) && y > 2000 ? y : new Date().getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    const m = Number(value.split('-')[1]);
    return Number.isFinite(m) && m >= 1 && m <= 12 ? m - 1 : new Date().getMonth();
  });

  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleToggle = () => {
    if (!open) {
      const [y, m] = value.split('-').map(Number);
      if (y && m) {
        setViewYear(y);
        setViewMonth(m - 1);
      }
    }
    setOpen((prev) => !prev);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Build Monday-first calendar cells for viewYear / viewMonth
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
  const leadingEmpty = (firstDayOfMonth + 6) % 7; // convert to Mon=0..Sun=6
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<{ day: number; dateStr: string } | null> = [];
  for (let i = 0; i < leadingEmpty; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push({ day: d, dateStr: `${viewYear}-${mm}-${dd}` });
  }

  return (
    <div ref={containerRef} className="relative space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {/* Date Trigger Button */}
        <button
          type="button"
          onClick={handleToggle}
          className={`inline-flex items-center gap-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:border-[var(--mp-accent)] text-xs font-semibold text-[var(--mp-text)] transition-colors ${
            compact ? 'px-3 py-2 w-full justify-between' : 'px-3 py-1.5'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[var(--mp-accent)] shrink-0" />
            <span>{formatViDate(value)}</span>
          </span>
          <span className="text-[11px] font-medium text-[var(--mp-muted)]">
            {daysLeft > 0
              ? lang === 'en'
                ? `${daysLeft}d left`
                : `Còn ${daysLeft} ngày`
              : daysLeft === 0
                ? lang === 'en'
                  ? 'Today'
                  : 'Hôm nay'
                : lang === 'en'
                  ? 'Passed'
                  : 'Đã qua'}
          </span>
        </button>

        {/* Quick 1-tap Preset Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {quickPresets.map((preset) => {
            const targetDate = addDaysToDateStr(todayStr, preset.days);
            const isSelected = value === targetDate;
            return (
              <button
                key={preset.days}
                type="button"
                onClick={() => {
                  onChange(targetDate);
                  setOpen(false);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                  isSelected
                    ? 'bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] border-[var(--mp-accent)]'
                    : 'bg-[var(--mp-bg)] text-[var(--mp-muted)] border-[var(--mp-border)] hover:text-[var(--mp-text)] hover:border-[var(--mp-accent)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Calendar Popover */}
      {open && (
        <div className="absolute left-0 top-full mt-2 z-50 w-[280px] rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-card)] shadow-xl p-3.5 space-y-3">
          {/* Month / Year Header */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label={t.prevMonthAria}
              className="w-7 h-7 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] flex items-center justify-center text-[var(--mp-text)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-xs font-bold text-[var(--mp-text)]">
              {t.monthLabel} {viewMonth + 1} / {viewYear}
            </div>
            <button
              type="button"
              onClick={nextMonth}
              aria-label={t.nextMonthAria}
              className="w-7 h-7 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] flex items-center justify-center text-[var(--mp-text)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[var(--mp-muted)]">
            {weekdays.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {cells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} />;
              const isPast = cell.dateStr < todayStr;
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === value;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  disabled={isPast}
                  onClick={() => {
                    onChange(cell.dateStr);
                    setOpen(false);
                  }}
                  className={`h-8 w-full rounded-lg text-xs font-medium transition-colors flex items-center justify-center ${
                    isSelected
                      ? 'bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] font-bold'
                      : isPast
                        ? 'text-[var(--mp-muted)]/35 cursor-not-allowed'
                        : isToday
                          ? 'border border-[var(--mp-accent)] text-[var(--mp-accent)] font-bold hover:bg-[var(--mp-subtle)]'
                          : 'text-[var(--mp-text)] hover:bg-[var(--mp-subtle)]'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
