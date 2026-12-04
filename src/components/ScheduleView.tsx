import React from 'react';
import { Calendar, ArrowRight, CheckCircle2, Clock, TrendingUp, CalendarPlus, FileSpreadsheet } from 'lucide-react';
import { AdaptiveLogEntry, Branch, StudyDeck, ThemeMode } from '../types';
import { exportScheduleToCsv, exportScheduleToIcs } from '../utils/exporters';
import {
  addDaysToDateStr,
  applySelfRating,
  calculateAvgMastery,
  computeRetentionCurvePoints,
  getDaysUntil,
  getMasteryStyle,
  getTodayDateStr,
} from '../utils/spacedRepetition';
import { AppLang, UI_TEXT } from '../utils/i18n';
import { MathText } from './MathText';
import { ExamDatePicker } from './ExamDatePicker';

interface ScheduleViewProps {
  deck: StudyDeck;
  theme: ThemeMode;
  lang?: AppLang;
  isMobileLayout: boolean;
  onUpdateExamDate: (newDate: string) => void;
  onUpdateBranch: (branchId: string, patch: Partial<Branch>) => void;
  onAppendLog: (entry: AdaptiveLogEntry) => void;
  onStartReviewBranch: (branchId: string) => void;
  onOpenMindMap: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  deck,
  theme,
  lang = 'vi',
  isMobileLayout,
  onUpdateExamDate,
  onUpdateBranch,
  onAppendLog,
  onStartReviewBranch,
  onOpenMindMap,
  onNotify,
}) => {
  const t = UI_TEXT[lang];
  const daysLeft = getDaysUntil(deck.examDate);
  const avgMastery = calculateAvgMastery(deck.branches);
  const todayStr = getTodayDateStr();

  const dueToday = [...deck.branches]
    .filter((b) => b.nextReviewDays === 0)
    .sort((a, b) => a.mastery - b.mastery);

  const upcoming = [...deck.branches]
    .filter((b) => b.nextReviewDays > 0)
    .sort((a, b) => a.nextReviewDays - b.nextReviewDays);

  const masteredCount = deck.branches.filter((b) => b.mastery >= 80).length;
  const learningCount = deck.branches.filter((b) => b.mastery >= 55 && b.mastery < 80).length;
  const weakCount = deck.branches.filter((b) => b.mastery < 55).length;

  const handleSelfRate = (branch: Branch, rating: 'hard' | 'medium' | 'solid') => {
    const patch = applySelfRating(branch, rating, deck.examDate);
    onUpdateBranch(branch.id, patch);

    const ratingLabel = rating === 'hard' ? t.hard : rating === 'medium' ? t.medium : t.solidBtn;
    const nextDays = patch.nextReviewDays ?? branch.nextReviewDays;
    const compressedNote = patch.compressedByExam
      ? ` (${t.compressedBadge})`
      : '';

    onAppendLog({
      id: `log-rate-${Date.now()}`,
      timestamp: new Date().toISOString(),
      branchId: branch.id,
      branchName: branch.name,
      type: patch.compressedByExam ? 'exam_compressed' : 'self_rated',
      message:
        lang === 'en'
          ? `Self-rated "${ratingLabel}": mastery ${patch.mastery}%, next review ${
              nextDays === 0 ? 'Today' : `in ${nextDays} days`
            }${compressedNote}.`
          : `Tự đánh giá "${ratingLabel}": độ vững ${patch.mastery}%, hẹn ôn ${
              nextDays === 0 ? 'Hôm nay' : `sau ${nextDays} ngày`
            }${compressedNote}.`,
    });

    onNotify(
      rating === 'hard' ? 'warning' : 'success',
      lang === 'en'
        ? `Updated "${branch.name}" (${patch.mastery}%) — ${
            nextDays === 0 ? 'Kept for Today' : `Review in ${nextDays} days`
          }${compressedNote}`
        : `Đã cập nhật "${branch.name}" (${patch.mastery}%) — ${
            nextDays === 0 ? 'Giữ ở lịch Hôm nay' : `Ôn lại sau ${nextDays} ngày`
          }${compressedNote}`
    );
  };

  // Dynamic SVG Retention Curve data
  const curvePoints = computeRetentionCurvePoints(avgMastery, 14);
  const svgW = 520;
  const svgH = 190;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (day: number) => padL + (day / 14) * plotW;
  const toY = (pct: number) => padT + ((100 - pct) / 100) * plotH;

  const unreviewedPath = curvePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.day).toFixed(1)} ${toY(p.unreviewed).toFixed(1)}`)
    .join(' ');

  const mindPathCurve = curvePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.day).toFixed(1)} ${toY(p.withMindPath).toFixed(1)}`)
    .join(' ');

  const areaPath = `${mindPathCurve} L ${toX(14).toFixed(1)} ${toY(0).toFixed(1)} L ${toX(0).toFixed(1)} ${toY(0).toFixed(1)} Z`;

  return (
    <div className={`mx-auto p-4 ${isMobileLayout ? 'pb-24' : 'md:p-6 max-w-5xl pb-10'} space-y-5`}>
      {/* Top 2 Summary Cards (auto-fit prevents vertical text squishing) */}
      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
        <div className="bg-[var(--mp-card)] border border-[var(--mp-border)] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mp-muted)]">
              {t.examCountdown}
            </span>
            <Calendar className="w-4 h-4 text-[var(--mp-accent)]" />
          </div>
          <div className="mt-3">
            <div className="text-xl font-bold text-[var(--mp-text)]">
              {daysLeft > 0
                ? lang === 'en'
                  ? `${daysLeft} ${t.daysLeftSuffix}`
                  : `${t.daysLeftPrefix} ${daysLeft} ${t.daysLeftSuffix}`
                : daysLeft === 0
                  ? t.examToday
                  : t.examPassed}
            </div>
            <div className="mt-2.5 space-y-2.5">
              <ExamDatePicker
                value={deck.examDate}
                lang={lang}
                onChange={(newDate) => onUpdateExamDate(newDate)}
              />
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    exportScheduleToIcs(deck);
                    onNotify('success', t.downloadedIcsToast);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] text-[11px] font-semibold text-[var(--mp-text)] inline-flex items-center gap-1.5"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                  {t.addIcs}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportScheduleToCsv(deck);
                    onNotify('success', t.downloadedCsvToast);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] text-[11px] font-semibold text-[var(--mp-text)] inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                  {t.exportCsv}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[var(--mp-card)] border border-[var(--mp-border)] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mp-muted)]">
              {t.avgMasteryTitle}
            </span>
            <span className="text-base font-bold text-[var(--mp-accent)]">{avgMastery}%</span>
          </div>
          <div className="mt-3 space-y-2.5">
            <div className="w-full h-2.5 bg-[var(--mp-subtle)] rounded-full overflow-hidden flex">
              {deck.branches.length > 0 && (
                <>
                  <div
                    style={{ width: `${(masteredCount / deck.branches.length) * 100}%` }}
                    className="bg-[var(--mp-ok)] h-full"
                  />
                  <div
                    style={{ width: `${(learningCount / deck.branches.length) * 100}%` }}
                    className="bg-[var(--mp-warn)] h-full"
                  />
                  <div
                    style={{ width: `${(weakCount / deck.branches.length) * 100}%` }}
                    className="bg-[var(--mp-danger)] h-full"
                  />
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--mp-muted)]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--mp-ok)]" />
                {t.legendSolid}: {masteredCount}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--mp-warn)]" />
                {t.legendLearning}: {learningCount}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--mp-danger)]" />
                {t.legendWeak}: {weakCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic SVG Memory Retention Curve */}
      <div className="bg-[var(--mp-card)] border border-[var(--mp-border)] rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--mp-accent)]" />
            <h2 className="text-sm font-bold text-[var(--mp-text)]">
              {t.retentionTitle} ({avgMastery}%)
            </h2>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-[var(--mp-accent)]">
              <span className="w-3 h-0.5 bg-[var(--mp-accent)] inline-block" />
              {t.withMindPath}
            </span>
            <span className="flex items-center gap-1.5 text-[var(--mp-danger)]">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-[var(--mp-danger)] inline-block" />
              {t.noReview}
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto min-w-[320px] max-h-[210px]"
            role="img"
            aria-label={t.retentionAria}
          >
            {/* Horizontal grid lines */}
            {[25, 50, 75, 100].map((pct) => (
              <g key={pct}>
                <line
                  x1={padL}
                  y1={toY(pct)}
                  x2={svgW - padR}
                  y2={toY(pct)}
                  stroke="var(--mp-border)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padL - 6}
                  y={toY(pct) + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="var(--mp-muted)"
                >
                  {pct}%
                </text>
              </g>
            ))}

            {/* X axis days */}
            {[0, 1, 3, 7, 14].map((d) => (
              <g key={d}>
                <line
                  x1={toX(d)}
                  y1={padT}
                  x2={toX(d)}
                  y2={svgH - padB}
                  stroke="var(--mp-border)"
                  strokeWidth="0.7"
                  opacity="0.5"
                />
                <text
                  x={toX(d)}
                  y={svgH - 8}
                  textAnchor="middle"
                  fontSize="9"
                  fill="var(--mp-muted)"
                >
                  {d === 0 ? t.axisToday : `${t.axisDayPrefix}${d}`}
                </text>
              </g>
            ))}

            {/* Fill under MindPath curve */}
            <path d={areaPath} fill="var(--mp-accent)" opacity="0.1" />

            {/* Unreviewed forgetting curve */}
            <path
              d={unreviewedPath}
              fill="none"
              stroke="var(--mp-danger)"
              strokeWidth="2"
              strokeDasharray="5 4"
            />

            {/* MindPath Spaced Repetition curve */}
            <path
              d={mindPathCurve}
              fill="none"
              stroke="var(--mp-accent)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />

            {/* Review milestone dots */}
            {[0, 1, 3, 7, 14].map((day) => {
              const pt = curvePoints.find((p) => p.day === day);
              if (!pt) return null;
              return (
                <circle
                  key={day}
                  cx={toX(day)}
                  cy={toY(pt.withMindPath)}
                  r="4"
                  fill="var(--mp-card)"
                  stroke="var(--mp-accent)"
                  strokeWidth="2"
                />
              );
            })}
          </svg>
        </div>

        <p className="text-[11px] text-[var(--mp-muted)] leading-relaxed">
          {t.retentionCaption1}{' '}
          <strong className="text-[var(--mp-accent)]">
            {curvePoints[curvePoints.length - 1]?.withMindPath}%
          </strong>{' '}
          ({t.retentionCaptionVs}{' '}
          <strong className="text-[var(--mp-danger)]">
            {curvePoints[curvePoints.length - 1]?.unreviewed}%
          </strong>{' '}
          {t.retentionCaptionEnd}).
        </p>
      </div>

      {/* Due Today List */}
      <div className="bg-[var(--mp-card)] border border-[var(--mp-border)] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--mp-border)] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--mp-text)]">
              {t.dueTodayTitle} ({dueToday.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenMindMap}
            className="text-xs font-semibold text-[var(--mp-accent)] hover:underline shrink-0"
          >
            {t.openMap}
          </button>
        </div>

        {dueToday.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 className="w-8 h-8 text-[var(--mp-ok)] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[var(--mp-text)]">
              {t.allDoneToday}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--mp-border)]">
            {dueToday.map((branch) => {
              const style = getMasteryStyle(branch.mastery, theme, lang);
              return (
                <div
                  key={branch.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--mp-bg)]/60 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        style={{ backgroundColor: style.dot }}
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                      />
                      <span className="font-bold text-sm text-[var(--mp-text)]">
                        <MathText text={branch.name} />
                      </span>
                      <span
                        style={{ backgroundColor: style.badgeBg, color: style.text }}
                        className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                      >
                        {branch.mastery}% • {style.label}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--mp-muted)] line-clamp-1">
                      <MathText text={branch.summary} />
                    </p>
                  </div>

                  {/* Quick 3-level Self-Rating + Quiz Now */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelfRate(branch, 'hard')}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-danger)]/35 bg-[var(--mp-danger-soft)] text-[var(--mp-danger)] text-[11px] font-semibold hover:opacity-90"
                    >
                      {t.hard}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelfRate(branch, 'medium')}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-warn)]/35 bg-[var(--mp-warn-soft)] text-[var(--mp-warn)] text-[11px] font-semibold hover:opacity-90"
                    >
                      {t.medium}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelfRate(branch, 'solid')}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--mp-ok)]/35 bg-[var(--mp-ok-soft)] text-[var(--mp-ok)] text-[11px] font-semibold hover:opacity-90"
                    >
                      {t.solidBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartReviewBranch(branch.id)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-xs font-semibold hover:bg-[var(--mp-accent-hover)] inline-flex items-center gap-1 ml-1"
                    >
                      <span>{t.reviewNow}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upcoming Schedule with Exam-Compressed Tag */}
      {upcoming.length > 0 && (
        <div className="bg-[var(--mp-card)] border border-[var(--mp-border)] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--mp-border)]">
            <h3 className="text-sm font-bold text-[var(--mp-text)]">
              {t.upcomingTitle} ({upcoming.length})
            </h3>
          </div>
          <div className="divide-y divide-[var(--mp-border)]">
            {upcoming.map((branch) => {
              const style = getMasteryStyle(branch.mastery, theme, lang);
              const nextDate = addDaysToDateStr(todayStr, branch.nextReviewDays);
              return (
                <div
                  key={branch.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      style={{ backgroundColor: style.dot }}
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                    />
                    <span className="font-semibold text-[var(--mp-text)]">
                      <MathText text={branch.name} />
                    </span>
                    <span
                      style={{ backgroundColor: style.badgeBg, color: style.text }}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    >
                      {branch.mastery}%
                    </span>
                    {branch.compressedByExam && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--mp-warn-soft)] text-[var(--mp-warn)]">
                        {t.compressedBadge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[var(--mp-muted)] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {lang === 'en'
                        ? `In ${branch.nextReviewDays} ${t.daysLater} (${nextDate})`
                        : `Sau ${branch.nextReviewDays} ${t.daysLater} (${nextDate})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartReviewBranch(branch.id)}
                      className="text-[var(--mp-accent)] font-semibold hover:underline"
                    >
                      {t.reviewNow}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
