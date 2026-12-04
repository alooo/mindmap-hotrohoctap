import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Award, Bell, BellOff } from 'lucide-react';
import { AppLang, UI_TEXT } from '../utils/i18n';

interface PomodoroWidgetProps {
  xp: number;
  avgMastery: number;
  lang?: AppLang;
  onCompleteSession: () => void;
  onLevelUp?: (newLevel: number) => void;
}

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

function getAudioContext(ref: React.MutableRefObject<AudioContext | null>): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ref.current) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      ref.current = new AudioCtx();
    }
  }
  if (ref.current && ref.current.state === 'suspended') {
    ref.current.resume().catch(() => {});
  }
  return ref.current;
}

function playPomodoroChime(
  ctx: AudioContext | null,
  type: 'focus' | 'break'
): void {
  if (!ctx) return;
  try {
    // C5 - E5 - G5 when 25m focus ends; G5 - E5 - C5 when 5m break ends
    const notes =
      type === 'focus'
        ? [523.25, 659.25, 783.99]
        : [783.99, 659.25, 523.25];

    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.7);
    });
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export const PomodoroWidget: React.FC<PomodoroWidgetProps> = ({
  xp,
  avgMastery,
  lang = 'vi',
  onCompleteSession,
  onLevelUp,
}) => {
  const t = UI_TEXT[lang];
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // XP count-up, floating +XP, shimmer, and level-up fill-then-reset state
  const [displayXp, setDisplayXp] = useState(xp);
  const [floatingDelta, setFloatingDelta] = useState<number | null>(null);
  const [shimmerKey, setShimmerKey] = useState(0);
  const [barPctOverride, setBarPctOverride] = useState<number | null>(null);
  const prevXpRef = useRef(xp);

  useEffect(() => {
    const prev = prevXpRef.current;
    if (xp === prev) return;
    const delta = xp - prev;
    prevXpRef.current = xp;

    if (delta > 0) {
      setFloatingDelta(delta);
      setShimmerKey((k) => k + 1);
      const floatTimer = window.setTimeout(() => setFloatingDelta(null), 1200);

      const prevLevel = Math.floor(prev / 100) + 1;
      const nextLevel = Math.floor(xp / 100) + 1;
      if (nextLevel > prevLevel) {
        setBarPctOverride(100);
        onLevelUp?.(nextLevel);
        window.setTimeout(() => setBarPctOverride(null), 420);
      }

      // Smooth count-up animation
      const startTime = performance.now();
      const duration = 600;
      let rafId = 0;
      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / duration);
        setDisplayXp(Math.round(prev + delta * progress));
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);

      return () => {
        window.clearTimeout(floatTimer);
        cancelAnimationFrame(rafId);
      };
    } else {
      setDisplayXp(xp);
    }
  }, [xp, onLevelUp]);

  const currentLevel = Math.floor(xp / 100) + 1;
  const levelPct = barPctOverride !== null ? barPctOverride : xp % 100;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (soundEnabled) {
            playPomodoroChime(getAudioContext(audioCtxRef), mode);
          }
          if (mode === 'focus') {
            onCompleteSession();
          }
          return mode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, mode, soundEnabled, onCompleteSession]);

  const switchMode = (nextMode: 'focus' | 'break') => {
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(mode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  const handleToggleRun = () => {
    if (!running && soundEnabled) {
      // Unlock AudioContext on user gesture to satisfy browser Autoplay Policy
      getAudioContext(audioCtxRef);
    }
    setRunning((r) => !r);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-2.5">
      {/* Mastery & XP Summary Card */}
      <div className="p-2.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[var(--mp-muted)]">{t.masteryLabel}</span>
          <span className="font-bold text-[var(--mp-accent)]">{avgMastery}%</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[var(--mp-subtle)] overflow-hidden">
          <div
            style={{ width: `${avgMastery}%` }}
            className="h-full bg-[var(--mp-accent)] transition-all duration-300"
          />
        </div>
        <div className="pt-1 space-y-1 relative">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[var(--mp-muted)]">
              {t.xpLabel} <strong className="text-[var(--mp-text)]">{t.levelPrefix} {currentLevel}</strong>
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[var(--mp-accent)] tabular-nums">
              <Award className="w-3.5 h-3.5" />
              {displayXp} XP
            </span>
          </div>
          <div className="relative w-full h-1.5 rounded-full bg-[var(--mp-subtle)] overflow-hidden">
            <div
              style={{ width: `${levelPct}%` }}
              className="h-full bg-[var(--mp-accent)] transition-all duration-700 ease-out relative overflow-hidden"
            >
              {shimmerKey > 0 && (
                <span
                  key={shimmerKey}
                  className="mp-xp-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                />
              )}
            </div>
          </div>
          {floatingDelta !== null && (
            <span
              key={shimmerKey}
              className="mp-xp-float absolute -top-3 right-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] pointer-events-none shadow-xs"
            >
              +{floatingDelta} XP
            </span>
          )}
        </div>
      </div>

      {/* Pomodoro 25p / 5p */}
      <div className="p-2.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mp-muted)]">
            Pomodoro
          </span>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? t.muteBell : t.unmuteBell}
            title={soundEnabled ? t.bellOn : t.bellOff}
            className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--mp-muted)] hover:text-[var(--mp-text)] hover:bg-[var(--mp-subtle)]"
          >
            {soundEnabled ? (
              <Bell className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
            ) : (
              <BellOff className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[var(--mp-subtle)]">
          <button
            type="button"
            onClick={() => switchMode('focus')}
            className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
              mode === 'focus'
                ? 'bg-[var(--mp-card)] text-[var(--mp-text)] border border-[var(--mp-border)]'
                : 'text-[var(--mp-muted)]'
            }`}
          >
            {t.focus25}
          </button>
          <button
            type="button"
            onClick={() => switchMode('break')}
            className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
              mode === 'break'
                ? 'bg-[var(--mp-card)] text-[var(--mp-text)] border border-[var(--mp-border)]'
                : 'text-[var(--mp-muted)]'
            }`}
          >
            {t.break5}
          </button>
        </div>

        <div className="text-center">
          <div className="text-xl font-bold tabular-nums tracking-tight text-[var(--mp-text)]">
            {mins}:{secs}
          </div>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={handleToggleRun}
            className="flex-1 min-h-[34px] rounded-lg bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-xs font-medium hover:bg-[var(--mp-accent-hover)] flex items-center justify-center gap-1"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{running ? t.pause : t.start}</span>
          </button>
          <button
            type="button"
            onClick={resetTimer}
            aria-label={t.resetTimer}
            className="w-8 min-h-[34px] rounded-lg border border-[var(--mp-border)] bg-[var(--mp-card)] text-[var(--mp-muted)] hover:text-[var(--mp-text)] flex items-center justify-center"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
