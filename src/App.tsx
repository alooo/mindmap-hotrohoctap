import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileUp,
  Network,
  Target,
  CalendarClock,
  Sun,
  Moon,
  User,
  Bot,
  Loader2,
} from 'lucide-react';
import {
  AdaptiveLogEntry,
  Branch,
  ConfirmDialogState,
  NavTab,
  StudentProfile,
  StudyDeck,
  ThemeMode,
  ToastMessage,
} from './types';
import { createSampleDecks } from './data/sampleDecks';
import {
  loadActiveDeckId,
  loadDecks,
  loadProfile,
  loadTheme,
  saveActiveDeckId,
  saveDecks,
  saveProfile,
  saveTheme,
} from './utils/storage';
import {
  calculateAvgMastery,
  computeExamAwareInterval,
} from './utils/spacedRepetition';
import { AppLang, UI_TEXT, loadAppLang, saveAppLang } from './utils/i18n';
import {
  batchTranslateTexts,
  collectBackgroundStringsForDeck,
  collectPriorityStringsForTab,
  getCachedTranslation,
  setCachedTranslation,
  translateDeckFromCache,
} from './services/translationService';
import { IngestView } from './components/IngestView';
import { PomodoroWidget } from './components/PomodoroWidget';
import { ToastContainer } from './components/ToastContainer';
import { ConfirmModal } from './components/ConfirmModal';

const MindMapFlow = lazy(() =>
  import('./components/MindMapFlow').then((m) => ({ default: m.MindMapFlow }))
);
const OutlineView = lazy(() =>
  import('./components/OutlineView').then((m) => ({ default: m.OutlineView }))
);
const NodeDrawer = lazy(() =>
  import('./components/NodeDrawer').then((m) => ({ default: m.NodeDrawer }))
);
const AdaptiveQuizView = lazy(() =>
  import('./components/AdaptiveQuizView').then((m) => ({ default: m.AdaptiveQuizView }))
);
const ScheduleView = lazy(() =>
  import('./components/ScheduleView').then((m) => ({ default: m.ScheduleView }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const StudyBotDrawer = lazy(() =>
  import('./components/StudyBotDrawer').then((m) => ({ default: m.StudyBotDrawer }))
);

const TabFallback: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex-1 flex items-center justify-center p-8 text-xs text-[var(--mp-muted)]">
    {label}
  </div>
);

export default function App() {
  const [decks, setDecks] = useState<StudyDeck[]>(() => {
    const saved = loadDecks();
    return saved && saved.length > 0 ? saved : createSampleDecks();
  });

  const [activeDeckId, setActiveDeckId] = useState<string>(() => {
    const savedId = loadActiveDeckId();
    return savedId || 'sample-toan-9';
  });

  const [profile, setProfile] = useState<StudentProfile>(() => loadProfile());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [lang, setLang] = useState<AppLang>(() => loadAppLang());
  const t = UI_TEXT[lang];
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [reconnectedBanner, setReconnectedBanner] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('ingest');
  const [viewportMobile, setViewportMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isNarrowForDrawer, setIsNarrowForDrawer] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );
  const isMobileLayout = viewportMobile;

  const [mapViewMode] = useState<'flow' | 'outline'>('flow');
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [quizTargetBranchId, setQuizTargetBranchId] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showStudyBot, setShowStudyBot] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [transVersion, setTransVersion] = useState(0);

  const notify = useCallback(
    (type: ToastMessage['type'], message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  useEffect(() => {
    const onResize = () => {
      setViewportMobile(window.innerWidth < 768);
      setIsNarrowForDrawer(window.innerWidth < 1100);
    };
    let reconnectTimer: number | undefined;
    const onOffline = () => {
      setIsOnline(false);
      setReconnectedBanner(false);
    };
    const onOnline = () => {
      setIsOnline(true);
      setReconnectedBanner(true);
      window.clearTimeout(reconnectTimer);
      reconnectTimer = window.setTimeout(() => setReconnectedBanner(false), 3000);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.clearTimeout(reconnectTimer);
    };
  }, []);

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveTheme(theme);
    document.documentElement.classList.toggle('theme-dark', theme === 'dark');
    document.documentElement.classList.toggle('theme-light', theme === 'light');
  }, [theme]);

  useEffect(() => {
    saveAppLang(lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const activeDeck = decks.find((d) => d.id === activeDeckId) || decks[0];

  useEffect(() => {
    if (activeDeck) saveActiveDeckId(activeDeck.id);
  }, [activeDeck]);

  // Lazy / Prioritized Translation:
  // 1. Immediately translate ONLY the currently visible tab (activeTab) + deck dropdown titles
  // 2. Silently prefetch remaining tabs of activeDeck in background without blocking UI
  useEffect(() => {
    const priorityTexts = collectPriorityStringsForTab(activeDeck, decks, activeTab, lang);
    const uncachedPriority = priorityTexts.filter(
      (s) => s.trim() && !getCachedTranslation(s, lang)
    );
    const bgTexts = collectBackgroundStringsForDeck(activeDeck, lang).filter(
      (s) => s.trim() && !getCachedTranslation(s, lang)
    );

    if (uncachedPriority.length === 0 && bgTexts.length === 0) {
      return;
    }

    const controller = new AbortController();
    let bgTimer: number | undefined;

    const run = async () => {
      if (uncachedPriority.length > 0) {
        setIsTranslating(true);
        const res = await batchTranslateTexts({
          texts: uncachedPriority,
          targetLang: lang,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setIsTranslating(false);

        if (res.translatedCount > 0) {
          setTransVersion((v) => v + 1);
        }
      }

      // Silent background prefetch for unopened tabs of the active deck
      const remainingBg = collectBackgroundStringsForDeck(activeDeck, lang).filter(
        (s) => s.trim() && !getCachedTranslation(s, lang)
      );
      if (remainingBg.length > 0 && !controller.signal.aborted) {
        bgTimer = window.setTimeout(async () => {
          if (controller.signal.aborted) return;
          const bgRes = await batchTranslateTexts({
            texts: remainingBg,
            targetLang: lang,
            signal: controller.signal,
          });
          if (!controller.signal.aborted && bgRes.translatedCount > 0) {
            setTransVersion((v) => v + 1);
          }
        }, 350);
      }
    };

    void run();

    return () => {
      controller.abort();
      if (bgTimer) window.clearTimeout(bgTimer);
      setIsTranslating(false);
    };
  }, [lang, activeTab, activeDeck, decks]);

  // Non-destructive translated view of decks (original `decks` stays untouched in state & localStorage)
  const displayDecks = useMemo(() => {
    void transVersion;
    return decks.map((d) => translateDeckFromCache(d, lang));
  }, [decks, lang, transVersion]);

  const displayActiveDeck =
    displayDecks.find((d) => d.id === activeDeck.id) || displayDecks[0];

  const avgMastery = calculateAvgMastery(displayActiveDeck.branches);
  const weakCount = displayActiveDeck.branches.filter((b) => b.mastery < 55).length;
  const dueCount = displayActiveDeck.branches.filter((b) => b.nextReviewDays === 0).length;
  const selectedBranch =
    displayActiveDeck.branches.find((b) => b.id === selectedBranchId) || null;

  const updateActiveDeck = (updater: (deck: StudyDeck) => StudyDeck) => {
    setDecks((prev) =>
      prev.map((d) =>
        d.id === activeDeck.id
          ? { ...updater(d), updatedAt: new Date().toISOString() }
          : d
      )
    );
  };

  const handleUpdateBranch = (branchId: string, patch: Partial<Branch>) => {
    // If user edited text fields while viewing in translated mode, keep cache in sync
    if ((activeDeck.sourceLang || 'vi') !== lang) {
      if (patch.name) setCachedTranslation(patch.name, lang, patch.name);
      if (patch.summary) setCachedTranslation(patch.summary, lang, patch.summary);
      if (patch.tip) setCachedTranslation(patch.tip, lang, patch.tip);
      if (patch.keyPoints) {
        patch.keyPoints.forEach((kp) => setCachedTranslation(kp, lang, kp));
      }
      setTransVersion((v) => v + 1);
    }
    updateActiveDeck((deck) => ({
      ...deck,
      branches: deck.branches.map((b) => (b.id === branchId ? { ...b, ...patch } : b)),
    }));
  };

  const handleDeleteBranch = (branchId: string) => {
    updateActiveDeck((deck) => ({
      ...deck,
      branches: deck.branches.filter((b) => b.id !== branchId),
      questions: deck.questions.filter((q) => q.branchId !== branchId),
    }));
    setSelectedBranchId(null);
    notify('info', t.deletedBranchToast);
  };

  const handleAppendLog = (entry: AdaptiveLogEntry) => {
    updateActiveDeck((deck) => ({
      ...deck,
      adaptiveLogs: [entry, ...deck.adaptiveLogs].slice(0, 30),
    }));
  };

  const handleUpdateExamDate = (newDate: string) => {
    updateActiveDeck((deck) => {
      let compressedAny = 0;
      const updatedBranches = deck.branches.map((b) => {
        if (b.nextReviewDays === 0) return b;
        const schedule = computeExamAwareInterval(b.reviewStage, newDate);
        if (schedule.compressedByExam) compressedAny += 1;
        return {
          ...b,
          nextReviewDays: schedule.nextReviewDays,
          compressedByExam: schedule.compressedByExam,
        };
      });

      const logs = [...deck.adaptiveLogs];
      if (compressedAny > 0) {
        logs.unshift({
          id: `log-exam-${Date.now()}`,
          timestamp: new Date().toISOString(),
          branchId: updatedBranches[0]?.id || 'b-1',
          branchName: deck.subject,
          type: 'exam_compressed',
          message:
            lang === 'en'
              ? `Exam date updated to ${newDate}: automatically compressed review intervals for ${compressedAny} branch(es) to finish before the exam.`
              : `Ngày thi đổi sang ${newDate}: hệ thống đã tự động nén lịch ôn của ${compressedAny} nhánh để kịp ôn trước giờ thi.`,
        });
      }

      return {
        ...deck,
        examDate: newDate,
        branches: updatedBranches,
        adaptiveLogs: logs.slice(0, 30),
      };
    });
    notify('info', `${t.updatedExamDateToast} (${newDate}).`);
  };

  const handleRecordAnswerStats = (isCorrect: boolean, xpEarned: number) => {
    setProfile((prev) => {
      const nextCombo = isCorrect ? prev.combo + 1 : 0;
      return {
        ...prev,
        xp: prev.xp + xpEarned,
        combo: nextCombo,
        bestCombo: Math.max(prev.bestCombo, nextCombo),
      };
    });
  };

  const handleCompletePomodoro = useCallback(() => {
    setProfile((prev) => ({
      ...prev,
      xp: prev.xp + 30,
      pomodoroSessions: prev.pomodoroSessions + 1,
    }));
    notify('success', UI_TEXT[lang].pomodoroCompleteToast);
  }, [notify, lang]);

  const handleRestoreSamples = () => {
    const samples = createSampleDecks();
    const sampleIds = new Set(samples.map((s) => s.id));
    setDecks((prev) => {
      const customDecks = prev.filter((d) => !sampleIds.has(d.id));
      return [...samples, ...customDecks];
    });
    setActiveDeckId(samples[0].id);
    setSelectedBranchId(null);
    notify('success', t.restoredSamplesToast);
  };

  const navItems: {
    id: NavTab;
    stepTitle: string;
    shortLabel: string;
    icon: typeof FileUp;
    badge?: { count: number; tone: 'danger' | 'ok' };
  }[] = [
    {
      id: 'ingest',
      stepTitle: t.navIngest,
      shortLabel: t.navIngest,
      icon: FileUp,
    },
    {
      id: 'mindmap',
      stepTitle: t.navMindmap,
      shortLabel: t.navMindmap,
      icon: Network,
    },
    {
      id: 'quiz',
      stepTitle: t.navQuiz,
      shortLabel: t.navQuiz,
      icon: Target,
      badge: weakCount > 0 ? { count: weakCount, tone: 'danger' } : undefined,
    },
    {
      id: 'schedule',
      stepTitle: t.navSchedule,
      shortLabel: t.navSchedule,
      icon: CalendarClock,
      badge: dueCount > 0 ? { count: dueCount, tone: 'ok' } : undefined,
    },
  ];

  const renderAppShell = () => (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[var(--mp-bg)] text-[var(--mp-text)] relative">
      {/* LEFT SIDEBAR (Desktop) */}
      {!isMobileLayout && (
        <aside className="w-64 lg:w-68 shrink-0 flex flex-col bg-[var(--mp-card)] border-r border-[var(--mp-border)] print:hidden">
          <div className="px-4 py-4 border-b border-[var(--mp-border)]">
            <div className="font-bold text-base tracking-tight text-[var(--mp-accent)]">
              MindPath AI
            </div>
            <div className="text-[11px] text-[var(--mp-muted)]">
              {t.appSubtitle}
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'quiz') setQuizTargetBranchId(null);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-start gap-2.5 border ${
                    isActive
                      ? 'bg-[var(--mp-accent-soft)] border-[var(--mp-accent)]/30 text-[var(--mp-accent)]'
                      : 'bg-transparent border-transparent text-[var(--mp-text)] hover:bg-[var(--mp-subtle)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold truncate">{item.stepTitle}</span>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                          item.badge.tone === 'danger'
                            ? 'bg-[var(--mp-danger)] text-white'
                            : 'bg-[var(--mp-ok)] text-white'
                        }`}
                      >
                        {item.badge.count}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Mastery Progress + XP + Pomodoro */}
          <div className="p-3 border-t border-[var(--mp-border)]">
            <PomodoroWidget
              xp={profile.xp}
              avgMastery={avgMastery}
              lang={lang}
              onCompleteSession={handleCompletePomodoro}
              onLevelUp={(lvl) =>
                notify('success', `${t.levelPrefix} ${lvl}!`)
              }
            />
          </div>
        </aside>
      )}

      {/* RIGHT MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="print:hidden h-14 px-3.5 md:px-5 bg-[var(--mp-card)] border-b border-[var(--mp-border)] flex items-center justify-between gap-2 min-w-0 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <select
              aria-label={t.selectDeckAria}
              value={displayActiveDeck.id}
              onChange={(e) => {
                setActiveDeckId(e.target.value);
                setSelectedBranchId(null);
                setQuizTargetBranchId(null);
              }}
              className="font-bold text-xs sm:text-sm text-[var(--mp-text)] bg-[var(--mp-bg)] border border-[var(--mp-border)] rounded-xl px-2.5 py-1.5 min-w-0 flex-1 max-w-[320px] truncate focus:outline-none focus:border-[var(--mp-accent)] cursor-pointer"
            >
              {displayDecks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
            {isTranslating && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--mp-accent-soft)] text-[var(--mp-accent)] text-[11px] font-semibold shrink-0">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="hidden md:inline">{t.translatingContent}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
              className="min-h-[36px] px-2.5 py-1 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] text-xs font-bold text-[var(--mp-text)]"
            >
              {lang.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={() => setShowStudyBot((v) => !v)}
              className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                showStudyBot
                  ? 'bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] border-[var(--mp-accent)]'
                  : 'border-[var(--mp-border)] bg-[var(--mp-bg)] text-[var(--mp-text)] hover:border-[var(--mp-accent)]'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.aiAssistant}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((tMode) => (tMode === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? t.themeDark : t.themeLight}
              className="min-h-[36px] px-2.5 py-1 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] text-xs font-medium text-[var(--mp-text)] flex items-center gap-1.5"
            >
              {theme === 'light' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[var(--mp-text)]" />
                  <span className="hidden sm:inline">{t.themeLight}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[var(--mp-text)]" />
                  <span className="hidden sm:inline">{t.themeDark}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="min-h-[36px] px-2.5 py-1 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:border-[var(--mp-accent)] text-xs font-medium text-[var(--mp-text)] flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
              <span className="truncate max-w-[120px] sm:max-w-[160px]">
                {profile.name} • {t.gradePrefix} {profile.grade}
              </span>
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 flex min-h-0 overflow-hidden relative">
          {activeTab === 'ingest' && (
            <div className="flex-1 overflow-y-auto">
              <IngestView
                activeDeck={displayActiveDeck}
                sampleDecks={displayDecks.filter((d) => d.id.startsWith('sample-'))}
                studentGrade={profile.grade}
                isMobileLayout={isMobileLayout}
                lang={lang}
                onDeckCreated={(newDeck) => {
                  setDecks((prev) => [newDeck, ...prev]);
                  setActiveDeckId(newDeck.id);
                  setSelectedBranchId(null);
                  setQuizTargetBranchId(null);
                }}
                onSelectExistingDeck={(id) => {
                  setActiveDeckId(id);
                  setSelectedBranchId(null);
                  setQuizTargetBranchId(null);
                }}
                onGoToMindMap={() => setActiveTab('mindmap')}
                onNotify={notify}
              />
              {isMobileLayout && (
                <div className="px-4 pb-24">
                  <PomodoroWidget
                    xp={profile.xp}
                    avgMastery={avgMastery}
                    lang={lang}
                    onCompleteSession={handleCompletePomodoro}
                    onLevelUp={(lvl) =>
                      notify('success', `${t.levelPrefix} ${lvl}!`)
                    }
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'mindmap' && (
            <Suspense fallback={<TabFallback label={t.loading} />}>
              <div className="flex-1 min-w-0 h-full overflow-y-auto">
                {mapViewMode === 'flow' ? (
                  <MindMapFlow
                    deck={displayActiveDeck}
                    selectedBranchId={selectedBranchId}
                    theme={theme}
                    lang={lang}
                    onSelectBranch={(id) => setSelectedBranchId(id)}
                  />
                ) : (
                  <OutlineView
                    branches={displayActiveDeck.branches}
                    selectedBranchId={selectedBranchId}
                    theme={theme}
                    lang={lang}
                    onSelectBranch={(id) => setSelectedBranchId(id)}
                  />
                )}
              </div>

              {selectedBranch && (
                <NodeDrawer
                  key={`${selectedBranch.id}-${lang}-${transVersion}`}
                  branch={selectedBranch}
                  theme={theme}
                  lang={lang}
                  isMobileLayout={isMobileLayout}
                  canDelete={displayActiveDeck.branches.length > 1}
                  onClose={() => setSelectedBranchId(null)}
                  onUpdateBranch={handleUpdateBranch}
                  onDeleteBranch={handleDeleteBranch}
                  onRequestConfirm={setConfirmDialog}
                  onStartQuizForBranch={(branchId) => {
                    setSelectedBranchId(null);
                    setQuizTargetBranchId(branchId);
                    setActiveTab('quiz');
                  }}
                  onNotify={notify}
                />
              )}
            </Suspense>
          )}

          {activeTab === 'quiz' && (
            <div className="flex-1 overflow-y-auto">
              <Suspense fallback={<TabFallback label={t.loading} />}>
                <AdaptiveQuizView
                  key={`${displayActiveDeck.id}-${quizTargetBranchId || 'all'}`}
                  deck={displayActiveDeck}
                  theme={theme}
                  lang={lang}
                  combo={profile.combo}
                  initialBranchId={quizTargetBranchId}
                  isMobileLayout={isMobileLayout}
                  onUpdateBranch={handleUpdateBranch}
                  onAppendLog={handleAppendLog}
                  onRecordAnswerStats={handleRecordAnswerStats}
                  onNotify={notify}
                />
              </Suspense>
            </div>
          )}

          {activeTab === 'schedule' && (
            <div className="flex-1 overflow-y-auto">
              <Suspense fallback={<TabFallback label={t.loading} />}>
                <ScheduleView
                  deck={displayActiveDeck}
                  theme={theme}
                  lang={lang}
                  isMobileLayout={isMobileLayout}
                  onUpdateExamDate={handleUpdateExamDate}
                  onUpdateBranch={handleUpdateBranch}
                  onAppendLog={handleAppendLog}
                  onStartReviewBranch={(branchId) => {
                    setQuizTargetBranchId(branchId);
                    setActiveTab('quiz');
                  }}
                  onOpenMindMap={() => setActiveTab('mindmap')}
                  onNotify={notify}
                />
              </Suspense>
            </div>
          )}
        </main>

        {/* MOBILE BOTTOM NAVIGATION */}
        {isMobileLayout && (
          <nav className="print:hidden bg-[var(--mp-card)] border-t border-[var(--mp-border)] pb-safe shrink-0 z-20">
            <div className="grid grid-cols-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedBranchId(null);
                      if (item.id !== 'quiz') setQuizTargetBranchId(null);
                      setActiveTab(item.id);
                    }}
                    className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium relative ${
                      isActive ? 'text-[var(--mp-accent)] font-bold' : 'text-[var(--mp-muted)]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.shortLabel}</span>
                    {item.badge && (
                      <span
                        className={`absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${
                          item.badge.tone === 'danger'
                            ? 'bg-[var(--mp-danger)]'
                            : 'bg-[var(--mp-ok)]'
                        }`}
                      >
                        {item.badge.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen max-w-full overflow-hidden flex flex-col bg-[var(--mp-bg)] text-[var(--mp-text)]">
      {!isOnline && (
        <div className="print:hidden px-3 py-1.5 bg-[var(--mp-warn-soft)] border-b border-[var(--mp-warn)]/40 text-[var(--mp-warn)] text-xs font-semibold text-center shrink-0">
          {t.offlineBanner}
        </div>
      )}
      {isOnline && reconnectedBanner && (
        <div className="print:hidden px-3 py-1.5 bg-[var(--mp-ok-soft)] border-b border-[var(--mp-ok)]/40 text-[var(--mp-ok)] text-xs font-semibold text-center shrink-0">
          {t.onlineBanner}
        </div>
      )}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {renderAppShell()}
        {showStudyBot && (
          <Suspense fallback={null}>
            <StudyBotDrawer
              open={showStudyBot}
              isOverlay={isMobileLayout || isNarrowForDrawer}
              lang={lang}
              onClose={() => setShowStudyBot(false)}
            />
          </Suspense>
        )}
      </div>

      {showSettingsModal && (
        <Suspense fallback={null}>
          <SettingsModal
            profile={profile}
            examDate={activeDeck.examDate}
            decks={decks}
            lang={lang}
            onSaveProfile={setProfile}
            onUpdateExamDate={handleUpdateExamDate}
            onImportData={(imported) => {
              setDecks(imported.decks);
              setActiveDeckId(imported.decks[0].id);
              if (imported.profile) setProfile(imported.profile);
            }}
            onRestoreSamples={handleRestoreSamples}
            onRequestConfirm={setConfirmDialog}
            onNotify={notify}
            onClose={() => setShowSettingsModal(false)}
          />
        </Suspense>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <ConfirmModal
        dialog={confirmDialog}
        lang={lang}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
}
