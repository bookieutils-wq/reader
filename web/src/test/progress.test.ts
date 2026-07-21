import { beforeEach, describe, expect, it } from 'vitest';
import { loadPrefs, loadProgress, savePrefs, saveProgress } from '../lib/progress';

beforeEach(() => localStorage.clear());

describe('prefs', () => {
  it('returns defaults then round-trips', () => {
    expect(loadPrefs()).toEqual({
      mode: 'sentence',
      rate: 0.9,
      view: 'easy',
      showLabels: true,
    });
    savePrefs({ mode: 'line', rate: 0.7, view: 'book', showLabels: false });
    expect(loadPrefs().mode).toBe('line');
    expect(loadPrefs().showLabels).toBe(false);
  });
});

describe('progress', () => {
  it('stores word cursor per book', () => {
    expect(loadProgress('class-8-english')).toBeNull();
    saveProgress({ bookId: 'class-8-english', wordId: 42, updatedAt: 1 });
    expect(loadProgress('class-8-english')?.wordId).toBe(42);
  });
});
