export type ThemeMode = 'light' | 'dark';

export type NavTab = 'ingest' | 'mindmap' | 'quiz' | 'schedule';

export type QuestionDifficulty = 1 | 2 | 3; // 1: Nhận biết, 2: Thông hiểu, 3: Vận dụng

export type MasteryStatus = 'weak' | 'learning' | 'mastered';

export interface StudentProfile {
  name: string;
  grade: number;
  xp: number;
  combo: number;
  bestCombo: number;
  pomodoroSessions: number;
}

export interface Branch {
  id: string;
  name: string;
  summary: string;
  keyPoints: string[];
  tip: string;
  sourceQuote?: string;
  mastery: number; // 0..100
  nextReviewDays: number; // 0 = Hôm nay, 1, 3, 7, 14
  reviewStage: number; // 0..4 index into [0, 1, 3, 7, 14]
  compressedByExam?: boolean;
  lastReviewedAt: string | null;
  totalAttempts: number;
  totalCorrect: number;
}

export interface QuizQuestion {
  id: string;
  branchId: string;
  difficulty: QuestionDifficulty;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  sourceQuote?: string;
  isRemedial?: boolean;
}

export interface AdaptiveLogEntry {
  id: string;
  timestamp: string;
  branchId: string;
  branchName: string;
  type:
    | 'level_up'
    | 'remedial_inserted'
    | 'mastery_boost'
    | 'exam_compressed'
    | 'self_rated';
  message: string;
}

export interface StudyDeck {
  id: string;
  title: string;
  subject: string;
  grade: number;
  examDate: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  sourceFiles: string[];
  rawText?: string;
  sourceLang?: 'vi' | 'en';
  branches: Branch[];
  questions: QuizQuestion[];
  adaptiveLogs: AdaptiveLogEntry[];
}

export interface ProcessedImage {
  id: string;
  name: string;
  dataUrl: string;
  base64: string;
  mimeType: string;
  fromScannedPdf?: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}
