import type { HighlightMode } from '../types/book';

export type ReaderView = 'easy' | 'book';

export interface ReaderPrefs {
  mode: HighlightMode;
  rate: number;
  view: ReaderView;
  showLabels: boolean;
}

export interface BookProgress {
  bookId: string;
  wordId: number;
  updatedAt: number;
}

const PREFS_KEY = 'studybook.prefs';
const progressKey = (id: string) => `studybook.progress.${id}`;

const DEFAULT_PREFS: ReaderPrefs = {
  mode: 'sentence',
  rate: 0.9,
  view: 'easy',
  showLabels: true,
};

const MIN_RATE = 0.6;
const MAX_RATE = 1.2;

function clampRate(rate: number): number {
  return Math.min(MAX_RATE, Math.max(MIN_RATE, rate));
}

export function loadPrefs(): ReaderPrefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: ReaderPrefs): void {
  const clamped: ReaderPrefs = { ...prefs, rate: clampRate(prefs.rate) };
  localStorage.setItem(PREFS_KEY, JSON.stringify(clamped));
}

export function loadProgress(bookId: string): BookProgress | null {
  try {
    const raw = localStorage.getItem(progressKey(bookId));
    return raw ? (JSON.parse(raw) as BookProgress) : null;
  } catch {
    return null;
  }
}

export function saveProgress(progress: BookProgress): void {
  localStorage.setItem(progressKey(progress.bookId), JSON.stringify(progress));
}
