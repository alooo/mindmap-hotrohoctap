import { Branch, MasteryStatus, ThemeMode } from '../types';

export const REVIEW_CYCLES = [0, 1, 3, 7, 14] as const;

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getDaysUntil(targetDateStr: string): number {
  const todayStr = getTodayDateStr();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [ey, em, ed] = targetDateStr.split('-').map(Number);
  const today = new Date(ty, tm - 1, td);
  const exam = new Date(ey, em - 1, ed);
  const diffMs = exam.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getMasteryStatus(mastery: number): MasteryStatus {
  if (mastery < 55) return 'weak';
  if (mastery < 80) return 'learning';
  return 'mastered';
}

export function clampMastery(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Exam-Aware Spaced Repetition:
 * Standard cycles: 0 (Hôm nay) -> 1 -> 3 -> 7 -> 14 ngày.
 * If nextCycle exceeds daysLeft until exam, compresses to Math.min(nextCycle, Math.max(1, daysLeft - 1))
 * (or 0 if exam is today/tomorrow) and marks compressedByExam = true.
 */
export function computeExamAwareInterval(
  targetStage: number,
  examDate: string
): { nextReviewDays: number; reviewStage: number; compressedByExam: boolean } {
  const stage = Math.max(0, Math.min(REVIEW_CYCLES.length - 1, targetStage));
  const standardDays = REVIEW_CYCLES[stage];
  const daysLeft = getDaysUntil(examDate);

  if (standardDays === 0) {
    return { nextReviewDays: 0, reviewStage: 0, compressedByExam: false };
  }

  if (daysLeft <= 1) {
    return {
      nextReviewDays: 0,
      reviewStage: stage,
      compressedByExam: standardDays > 0,
    };
  }

  if (standardDays >= daysLeft) {
    const compressed = Math.min(standardDays, Math.max(1, daysLeft - 1));
    return {
      nextReviewDays: compressed,
      reviewStage: stage,
      compressedByExam: compressed < standardDays,
    };
  }

  return {
    nextReviewDays: standardDays,
    reviewStage: stage,
    compressedByExam: false,
  };
}

/**
 * Apply 3-level manual self-assessment from Tab 4: 'hard' | 'medium' | 'solid'
 */
export function applySelfRating(
  branch: Branch,
  rating: 'hard' | 'medium' | 'solid',
  examDate: string
): Partial<Branch> {
  const nowIso = new Date().toISOString();

  if (rating === 'hard') {
    return {
      mastery: clampMastery(Math.min(branch.mastery, 45) - 5),
      nextReviewDays: 0,
      reviewStage: 0,
      compressedByExam: false,
      lastReviewedAt: nowIso,
    };
  }

  if (rating === 'medium') {
    const nextStage = Math.max(1, Math.min(2, branch.reviewStage + 1));
    const schedule = computeExamAwareInterval(nextStage, examDate);
    return {
      mastery: clampMastery(Math.max(branch.mastery + 6, 65)),
      ...schedule,
      lastReviewedAt: nowIso,
    };
  }

  // solid
  const nextStage = Math.min(REVIEW_CYCLES.length - 1, Math.max(2, branch.reviewStage + 1));
  const schedule = computeExamAwareInterval(nextStage, examDate);
  return {
    mastery: clampMastery(Math.max(branch.mastery + 12, 85)),
    ...schedule,
    lastReviewedAt: nowIso,
  };
}

export function calculateAvgMastery(branches: Branch[]): number {
  if (branches.length === 0) return 0;
  const total = branches.reduce((sum, b) => sum + b.mastery, 0);
  return Math.round(total / branches.length);
}

/**
 * Compute dynamic Ebbinghaus retention points (days 0..14)
 * comparing unreviewed forgetting curve vs MindPath Spaced Repetition based on real avgMastery.
 */
export function computeRetentionCurvePoints(
  avgMastery: number,
  daysWindow = 14
): { day: number; unreviewed: number; withMindPath: number }[] {
  const points: { day: number; unreviewed: number; withMindPath: number }[] = [];
  const masteryFactor = Math.max(0.25, Math.min(1, avgMastery / 100));

  for (let day = 0; day <= daysWindow; day++) {
    // Classic Ebbinghaus exponential decay without review: drops rapidly to ~22%
    const unreviewed = Math.round(100 * Math.exp(-0.24 * day));

    // Spaced Repetition curve with review boosts at days 1, 3, 7, 14 scaled by actual avgMastery
    let lastReviewDay = 0;
    let stability = 3.2 + masteryFactor * 6.5;
    if (day >= 7) {
      lastReviewDay = 7;
      stability = 9.5 + masteryFactor * 14;
    } else if (day >= 3) {
      lastReviewDay = 3;
      stability = 6.2 + masteryFactor * 10;
    } else if (day >= 1) {
      lastReviewDay = 1;
      stability = 4.4 + masteryFactor * 8;
    }

    const elapsed = day - lastReviewDay;
    const basePeak = 74 + masteryFactor * 24; // 80%..98% peak after review
    const rawWithReview = basePeak * Math.exp(-elapsed / stability);
    const withMindPath = Math.max(unreviewed + 12, Math.min(99, Math.round(rawWithReview)));

    points.push({ day, unreviewed, withMindPath });
  }

  return points;
}

export interface MasteryVisualStyle {
  status: MasteryStatus;
  label: string;
  bg: string;
  border: string;
  text: string;
  dot: string;
  badgeBg: string;
}

export const MASTERY_PALETTE: Record<ThemeMode, Record<MasteryStatus, MasteryVisualStyle>> = {
  light: {
    weak: {
      status: 'weak',
      label: 'Cần củng cố gấp',
      bg: '#FDF0EE',
      border: '#DF9B90',
      text: '#9C3022',
      dot: '#C0392B',
      badgeBg: '#F9DCD7',
    },
    learning: {
      status: 'learning',
      label: 'Đang ghi nhớ',
      bg: '#FEF8E7',
      border: '#DFBF6B',
      text: '#8D5B0F',
      dot: '#C98A1C',
      badgeBg: '#FAECC2',
    },
    mastered: {
      status: 'mastered',
      label: 'Đã vững',
      bg: '#EAF5EF',
      border: '#7FC09F',
      text: '#1B5A40',
      dot: '#226B4F',
      badgeBg: '#D4EDE0',
    },
  },
  dark: {
    weak: {
      status: 'weak',
      label: 'Cần củng cố gấp',
      bg: '#321E1C',
      border: '#8E433A',
      text: '#F2A397',
      dot: '#E06C5B',
      badgeBg: '#462824',
    },
    learning: {
      status: 'learning',
      label: 'Đang ghi nhớ',
      bg: '#312817',
      border: '#876B2A',
      text: '#F0CA75',
      dot: '#E2B04A',
      badgeBg: '#42351E',
    },
    mastered: {
      status: 'mastered',
      label: 'Đã vững',
      bg: '#1A3127',
      border: '#3C7E60',
      text: '#8CE0B6',
      dot: '#4DB586',
      badgeBg: '#234234',
    },
  },
};

export function getMasteryStyle(
  mastery: number,
  theme: ThemeMode = 'light',
  lang: 'vi' | 'en' = 'vi'
): MasteryVisualStyle {
  const status = getMasteryStatus(mastery);
  const base = MASTERY_PALETTE[theme][status];
  if (lang === 'en') {
    const enLabels: Record<MasteryStatus, string> = {
      weak: 'Needs Review',
      learning: 'Learning',
      mastered: 'Mastered',
    };
    return { ...base, label: enLabels[status] };
  }
  return base;
}
