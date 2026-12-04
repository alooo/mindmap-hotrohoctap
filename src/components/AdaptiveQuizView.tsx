import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  RotateCcw,
  BookMarked,
  ArrowLeft,
  Flame,
  Sparkles,
  BrainCircuit,
} from 'lucide-react';
import {
  AdaptiveLogEntry,
  Branch,
  QuestionDifficulty,
  QuizQuestion,
  StudyDeck,
  ThemeMode,
} from '../types';
import {
  clampMastery,
  computeExamAwareInterval,
  getMasteryStyle,
} from '../utils/spacedRepetition';
import { generateRemedialQuestionWithOpenRouter } from '../services/aiService';
import { selectOrCreateRemedialOffline } from '../services/offlineAi';
import { AppLang, UI_TEXT } from '../utils/i18n';
import { MathText } from './MathText';

interface AdaptiveQuizViewProps {
  deck: StudyDeck;
  theme: ThemeMode;
  lang?: AppLang;
  combo: number;
  initialBranchId: string | null;
  isMobileLayout: boolean;
  onUpdateBranch: (branchId: string, patch: Partial<Branch>) => void;
  onAppendLog: (entry: AdaptiveLogEntry) => void;
  onRecordAnswerStats: (isCorrect: boolean, xpEarned: number) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

function getDifficultyMeta(
  difficulty: QuestionDifficulty,
  lang: AppLang
): { label: string; bgVar: string; textVar: string } {
  const t = UI_TEXT[lang];
  if (difficulty === 3) {
    return { label: t.diff3, bgVar: 'var(--mp-danger-soft)', textVar: 'var(--mp-danger)' };
  }
  if (difficulty === 2) {
    return { label: t.diff2, bgVar: 'var(--mp-warn-soft)', textVar: 'var(--mp-warn)' };
  }
  return { label: t.diff1, bgVar: 'var(--mp-accent-soft)', textVar: 'var(--mp-accent)' };
}

function buildAdaptiveQueue(
  deck: StudyDeck,
  focusBranchId: string | null
): QuizQuestion[] {
  const branchMasteryMap = new Map(deck.branches.map((b) => [b.id, b.mastery]));
  const pool = focusBranchId
    ? deck.questions.filter((q) => q.branchId === focusBranchId)
    : [...deck.questions];

  // Order by lowest branch mastery first, then ascending difficulty (1 -> 2 -> 3)
  return [...pool].sort((a, b) => {
    const mA = branchMasteryMap.get(a.branchId) ?? 50;
    const mB = branchMasteryMap.get(b.branchId) ?? 50;
    if (mA !== mB) return mA - mB;
    return a.difficulty - b.difficulty;
  });
}

export const AdaptiveQuizView: React.FC<AdaptiveQuizViewProps> = ({
  deck,
  theme,
  lang = 'vi',
  combo,
  initialBranchId,
  isMobileLayout,
  onUpdateBranch,
  onAppendLog,
  onRecordAnswerStats,
  onNotify,
}) => {
  const t = UI_TEXT[lang];
  const [mode, setMode] = useState<'lobby' | 'active'>(initialBranchId ? 'active' : 'lobby');
  const [focusBranchId, setFocusBranchId] = useState<string | null>(initialBranchId);
  const [queue, setQueue] = useState<QuizQuestion[]>(() =>
    buildAdaptiveQueue(deck, initialBranchId)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [loadingRemedial, setLoadingRemedial] = useState(false);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionAnswered, setSessionAnswered] = useState(0);
  const [finished, setFinished] = useState(false);
  const usedIdsRef = useRef<Set<string>>(new Set(queue.map((q) => q.id)));

  const sortedBranches = useMemo(
    () => [...deck.branches].sort((a, b) => a.mastery - b.mastery),
    [deck.branches]
  );

  const startSession = (branchId: string | null) => {
    const qList = buildAdaptiveQueue(deck, branchId);
    if (qList.length === 0) {
      onNotify('warning', t.noQuestionsBranchWarn);
      return;
    }
    usedIdsRef.current = new Set(qList.map((q) => q.id));
    setFocusBranchId(branchId);
    setQueue(qList);
    setCurrentIdx(0);
    setSelectedOption(null);
    setSessionCorrect(0);
    setSessionAnswered(0);
    setFinished(false);
    setMode('active');
  };

  const rawCurrentQ = queue[currentIdx];
  const currentQ = rawCurrentQ
    ? deck.questions.find((q) => q.id === rawCurrentQ.id) || rawCurrentQ
    : undefined;
  const currentBranch = currentQ
    ? deck.branches.find((b) => b.id === currentQ.branchId) || deck.branches[0]
    : null;

  const handleAnswer = async (optionIdx: number) => {
    if (selectedOption !== null || !currentQ || !currentBranch) return;
    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === currentQ.correctIndex;
    setSessionAnswered((c) => c + 1);

    const nowIso = new Date().toISOString();

    if (isCorrect) {
      setSessionCorrect((c) => c + 1);
      const newMastery = clampMastery(currentBranch.mastery + 8);
      const nextStage = Math.min(4, currentBranch.reviewStage + 1);
      const schedule = computeExamAwareInterval(nextStage, deck.examDate);

      onUpdateBranch(currentBranch.id, {
        mastery: newMastery,
        totalAttempts: currentBranch.totalAttempts + 1,
        totalCorrect: currentBranch.totalCorrect + 1,
        lastReviewedAt: nowIso,
        ...schedule,
      });

      const xpEarned = 15 + combo * 5;
      onRecordAnswerStats(true, xpEarned);

      // Adaptive rule: If currently level 1 (Nhận biết), promote level 2 or 3 question of same branch next!
      if (currentQ.difficulty === 1) {
        const remaining = queue.slice(currentIdx + 1);
        const harderIdx = remaining.findIndex(
          (q) => q.branchId === currentBranch.id && q.difficulty >= 2
        );
        if (harderIdx > 0) {
          const promoted = remaining[harderIdx];
          setQueue((prev) => {
            const head = prev.slice(0, currentIdx + 1);
            const rest = prev.slice(currentIdx + 1).filter((_, i) => i !== harderIdx);
            return [...head, promoted, ...rest];
          });
          onAppendLog({
            id: `log-${Date.now()}`,
            timestamp: nowIso,
            branchId: currentBranch.id,
            branchName: currentBranch.name,
            type: 'level_up',
            message:
              lang === 'en'
                ? `Correct on Level 1 (+8% → ${newMastery}%): Promoted a Level ${promoted.difficulty} question next to deepen understanding.`
                : `Trả lời đúng mức 1 (+8% → ${newMastery}%): Hệ thống đẩy câu Mức ${promoted.difficulty} lên làm kế tiếp để nâng tư duy.`,
          });
        } else {
          onAppendLog({
            id: `log-${Date.now()}`,
            timestamp: nowIso,
            branchId: currentBranch.id,
            branchName: currentBranch.name,
            type: 'mastery_boost',
            message:
              lang === 'en'
                ? `Mastery of "${currentBranch.name}" increased +8% to ${newMastery}% (+${xpEarned} XP).`
                : `Độ vững "${currentBranch.name}" tăng +8% lên ${newMastery}% (+${xpEarned} XP).`,
          });
        }
      } else {
        onAppendLog({
          id: `log-${Date.now()}`,
          timestamp: nowIso,
          branchId: currentBranch.id,
          branchName: currentBranch.name,
          type: 'mastery_boost',
          message:
            lang === 'en'
              ? `Correct on Level ${currentQ.difficulty} (+8% → ${newMastery}%).${
                  schedule.compressedByExam
                    ? ` Review compressed to ${schedule.nextReviewDays} day(s) for exam.`
                    : ''
                }`
              : `Đúng câu Mức ${currentQ.difficulty} (+8% → ${newMastery}%).${
                  schedule.compressedByExam
                    ? ` Đã nén lịch ôn còn ${schedule.nextReviewDays} ngày theo ngày thi.`
                    : ''
                }`,
        });
      }
    } else {
      // WRONG ANSWER: -12% mastery, nextReviewDays = 0, insert remedial/higher-difficulty question 1-2 turns ahead!
      const newMastery = clampMastery(currentBranch.mastery - 12);
      onUpdateBranch(currentBranch.id, {
        mastery: newMastery,
        nextReviewDays: 0,
        reviewStage: 0,
        compressedByExam: false,
        totalAttempts: currentBranch.totalAttempts + 1,
        lastReviewedAt: nowIso,
      });
      onRecordAnswerStats(false, 0);

      setLoadingRemedial(true);
      try {
        let remedial: QuizQuestion;
        let sourceLabel = lang === 'en' ? 'Question Bank / Offline AI' : 'Ngân hàng/AI Offline';

        if (navigator.onLine) {
          try {
            remedial = await generateRemedialQuestionWithOpenRouter({
              branch: { ...currentBranch, mastery: newMastery },
              missedQuestion: currentQ,
              chosenWrongOption: currentQ.options[optionIdx],
              lang,
            });
            sourceLabel = 'AI';
          } catch {
            remedial = selectOrCreateRemedialOffline({
              branch: currentBranch,
              missedQuestion: currentQ,
              allQuestionsInDeck: deck.questions,
              alreadyUsedIds: usedIdsRef.current,
            });
          }
        } else {
          remedial = selectOrCreateRemedialOffline({
            branch: currentBranch,
            missedQuestion: currentQ,
            allQuestionsInDeck: deck.questions,
            alreadyUsedIds: usedIdsRef.current,
          });
        }

        usedIdsRef.current.add(remedial.id);
        // Insert 1 or 2 turns ahead (if more questions remain, insert at currentIdx + 2, else + 1)
        setQueue((prev) => {
          const insertPos = Math.min(prev.length, currentIdx + 2);
          const next = [...prev];
          next.splice(insertPos, 0, remedial);
          return next;
        });

        onAppendLog({
          id: `log-${Date.now()}`,
          timestamp: nowIso,
          branchId: currentBranch.id,
          branchName: currentBranch.name,
          type: 'remedial_inserted',
          message:
            lang === 'en'
              ? `Missed "${currentBranch.name}" (-12% → ${newMastery}%, scheduled for Today). Inserted a Level ${remedial.difficulty} remedial question (${sourceLabel}) 1–2 turns ahead.`
              : `Sai ở "${currentBranch.name}" (-12% → ${newMastery}%, đưa về Ôn Hôm nay). Đã chèn câu củng cố Mức ${remedial.difficulty} (${sourceLabel}) vào sau 1–2 lượt.`,
        });
      } finally {
        setLoadingRemedial(false);
      }
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < queue.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
    } else {
      setFinished(true);
    }
  };

  // LOBBY VIEW
  if (mode === 'lobby') {
    return (
      <div className={`mx-auto p-4 ${isMobileLayout ? 'pb-24' : 'md:p-6 max-w-5xl pb-10'} space-y-5`}>
        <div className="rounded-2xl bg-[var(--mp-card)] border border-[var(--mp-border)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-[var(--mp-text)]">
              {t.quizTitle}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => startSession(null)}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)] shrink-0 flex items-center justify-center gap-2 shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t.practiceAll} ({deck.questions.length} {t.questionsCount})</span>
          </button>
        </div>

        {/* Branches sorted by lowest mastery first (auto-fit prevents vertical squishing) */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3">
          {sortedBranches.map((branch) => {
            const style = getMasteryStyle(branch.mastery, theme, lang);
            const qCount = deck.questions.filter((q) => q.branchId === branch.id).length;
            return (
              <button
                key={branch.id}
                type="button"
                onClick={() => startSession(branch.id)}
                className="text-left p-4 rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-card)] hover:border-[var(--mp-accent)] transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[var(--mp-text)] line-clamp-1">
                    <MathText text={branch.name} />
                  </span>
                  <span
                    style={{ backgroundColor: style.badgeBg, color: style.text }}
                    className="text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0"
                  >
                    {branch.mastery}% • {style.label}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--mp-subtle)] overflow-hidden">
                  <div
                    style={{ width: `${branch.mastery}%`, backgroundColor: style.dot }}
                    className="h-full transition-all"
                  />
                </div>
                <p className="text-xs text-[var(--mp-muted)] line-clamp-2 leading-relaxed">
                  <MathText text={branch.summary} />
                </p>
                <div className="text-[11px] font-semibold text-[var(--mp-accent)]">
                  {t.practiceBranch} ({qCount} {t.questionsCount}) →
                </div>
              </button>
            );
          })}
        </div>

        {/* Recent Adaptive AI Log */}
        {deck.adaptiveLogs.length > 0 && (
          <div className="rounded-2xl bg-[var(--mp-card)] border border-[var(--mp-border)] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--mp-text)]">
              <BrainCircuit className="w-4 h-4 text-[var(--mp-accent)]" />
              <span>{t.adaptiveLog}</span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {deck.adaptiveLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="text-xs p-2.5 rounded-xl bg-[var(--mp-bg)] border border-[var(--mp-border)] text-[var(--mp-muted)] leading-relaxed"
                >
                  <span className="font-semibold text-[var(--mp-text)]">
                    [{log.branchName}]
                  </span>{' '}
                  {log.message}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ACTIVE QUIZ VIEW
  const diffMeta = getDifficultyMeta(currentQ ? currentQ.difficulty : 1, lang);
  const branchStyle = currentBranch
    ? getMasteryStyle(currentBranch.mastery, theme, lang)
    : getMasteryStyle(50, theme, lang);

  return (
    <div className={`mx-auto p-4 ${isMobileLayout ? 'pb-24' : 'md:p-6 max-w-5xl pb-10'}`}>
      <div className={`grid gap-5 ${isMobileLayout ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Quiz Card */}
        <div className={`${isMobileLayout ? '' : 'lg:col-span-8'} space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMode('lobby')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-card)] text-xs font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.branchList}
            </button>

            <div className="flex items-center gap-2">
              {combo > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[var(--mp-warn-soft)] text-[var(--mp-warn)] text-xs font-bold inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  Combo x{combo}
                </span>
              )}
              <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[var(--mp-subtle)] text-[var(--mp-muted)]">
                {focusBranchId ? t.branchMode : t.adaptiveQueue}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--mp-card)] border border-[var(--mp-border)] p-5 space-y-4">
            {finished ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-11 h-11 text-[var(--mp-ok)] mx-auto" />
                <h2 className="text-lg font-bold text-[var(--mp-text)]">
                  {t.quizDoneTitle}
                </h2>
                <p className="text-sm text-[var(--mp-muted)]">
                  {t.quizResultPrefix}{' '}
                  <strong className="text-[var(--mp-text)]">
                    {sessionCorrect}/{sessionAnswered}
                  </strong>{' '}
                  {t.quizResultSuffix}
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2 max-w-sm mx-auto">
                  <button
                    type="button"
                    onClick={() => startSession(focusBranchId)}
                    className="flex-1 min-h-[44px] px-4 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {t.retryTurn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('lobby')}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)]"
                  >
                    {t.chooseOtherBranch}
                  </button>
                </div>
              </div>
            ) : currentQ && currentBranch ? (
              <div className="space-y-4">
                {/* Branch & Mastery header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--mp-border)]">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mp-accent)]">
                      {t.knowledgeBranchLabel}
                    </div>
                    <div className="font-bold text-sm text-[var(--mp-text)] truncate">
                      <MathText text={currentBranch.name} />
                    </div>
                  </div>
                  <span
                    style={{ backgroundColor: branchStyle.badgeBg, color: branchStyle.text }}
                    className="text-xs font-bold px-2.5 py-1 rounded-full shrink-0"
                  >
                    {t.masteryLabel}: {currentBranch.mastery}%
                  </span>
                </div>

                {/* Progress + Difficulty + Remedial badge */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--mp-muted)]">
                    {t.questionProgress} {currentIdx + 1} / {queue.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: diffMeta.bgVar, color: diffMeta.textVar }}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                    >
                      {diffMeta.label}
                    </span>
                    {currentQ.isRemedial && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--mp-warn-soft)] text-[var(--mp-warn)] text-[11px] font-bold">
                        {t.remedialBadge}
                      </span>
                    )}
                  </div>
                </div>

                {/* Question box */}
                <div className="p-4 rounded-xl bg-[var(--mp-bg)] border border-[var(--mp-border)] text-sm font-medium text-[var(--mp-text)] leading-relaxed">
                  <MathText text={currentQ.question} />
                </div>

                {/* Options */}
                <div className="space-y-2.5">
                  {currentQ.options.map((opt, idx) => {
                    const isPicked = selectedOption === idx;
                    const isRight = idx === currentQ.correctIndex;
                    let cls =
                      'bg-[var(--mp-card)] border-[var(--mp-border)] text-[var(--mp-text)] hover:border-[var(--mp-accent)]';

                    if (selectedOption !== null) {
                      if (isRight) {
                        cls = 'bg-[var(--mp-ok-soft)] border-[var(--mp-ok)] text-[var(--mp-ok)]';
                      } else if (isPicked && !isRight) {
                        cls =
                          'bg-[var(--mp-danger-soft)] border-[var(--mp-danger)] text-[var(--mp-danger)]';
                      } else {
                        cls =
                          'bg-[var(--mp-card)] border-[var(--mp-border)] text-[var(--mp-muted)] opacity-75';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={selectedOption !== null}
                        onClick={() => handleAnswer(idx)}
                        className={`w-full min-h-[52px] text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-start gap-2.5 ${cls}`}
                      >
                        <span className="font-bold shrink-0">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span className="flex-1 leading-snug">
                          <MathText text={opt} />
                        </span>
                        {selectedOption !== null && isRight && (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        {selectedOption !== null && isPicked && !isRight && (
                          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation */}
                {selectedOption !== null && (
                  <div className="p-4 rounded-xl bg-[var(--mp-bg)] border border-[var(--mp-border)] space-y-2 text-xs">
                    <div className="font-bold text-[var(--mp-text)]">
                      {selectedOption === currentQ.correctIndex
                        ? t.correctFeedback
                        : t.wrongFeedback}
                    </div>
                    <p className="text-[var(--mp-muted)] leading-relaxed">
                      <MathText text={currentQ.explanation} />
                    </p>
                    {(currentQ.sourceQuote || currentBranch.sourceQuote) && (
                      <div className="pt-1.5 border-t border-[var(--mp-border)] flex items-start gap-1.5 text-[var(--mp-accent)]">
                        <BookMarked className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="italic">
                          “<MathText text={currentQ.sourceQuote || currentBranch.sourceQuote || ''} />”
                        </span>
                      </div>
                    )}
                    {loadingRemedial && (
                      <div className="flex items-center gap-1.5 text-[var(--mp-warn)] pt-1 font-medium">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{t.loadingRemedialText}</span>
                      </div>
                    )}
                  </div>
                )}

                {selectedOption !== null && (
                  <button
                    type="button"
                    disabled={loadingRemedial}
                    onClick={handleNext}
                    className="w-full min-h-[46px] rounded-xl bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)] disabled:opacity-60"
                  >
                    {currentIdx + 1 < queue.length
                      ? t.nextQuestion
                      : t.viewSummary}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Live Adaptive AI Log Panel */}
        <div className={`${isMobileLayout ? '' : 'lg:col-span-4'}`}>
          <div className="rounded-2xl bg-[var(--mp-card)] border border-[var(--mp-border)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--mp-text)]">
                <BrainCircuit className="w-4 h-4 text-[var(--mp-accent)]" />
                <span>{t.liveAdaptiveLog}</span>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--mp-accent-soft)] text-[var(--mp-accent)]">
                Live
              </span>
            </div>

            {deck.adaptiveLogs.length === 0 ? (
              <p className="text-xs text-[var(--mp-muted)]">
                {t.emptyLogHint}
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
                {deck.adaptiveLogs.slice(0, 12).map((log) => {
                  const badgeCls =
                    log.type === 'remedial_inserted'
                      ? 'border-l-[var(--mp-danger)]'
                      : log.type === 'level_up'
                        ? 'border-l-[var(--mp-warn)]'
                        : 'border-l-[var(--mp-ok)]';
                  return (
                    <div
                      key={log.id}
                      className={`p-2.5 rounded-xl bg-[var(--mp-bg)] border border-[var(--mp-border)] border-l-4 ${badgeCls} text-xs space-y-0.5`}
                    >
                      <div className="font-bold text-[11px] text-[var(--mp-text)] truncate">
                        {log.branchName}
                      </div>
                      <p className="text-[11px] text-[var(--mp-muted)] leading-relaxed">
                        {log.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
