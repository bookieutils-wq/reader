import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { usePlayback } from '../lib/playback/usePlayback';
import type { SpeakOptions, SpeechEngine } from '../lib/speech/SpeechEngine';
import type { PreparedBook } from '../types/book';

class FakeSpeechEngine implements SpeechEngine {
  speakCalls: SpeakOptions[] = [];
  cancelCalls = 0;

  speak(options: SpeakOptions): void {
    this.speakCalls.push(options);
  }

  pause(): void {}
  resume(): void {}

  cancel(): void {
    this.cancelCalls += 1;
  }

  getIsSpeaking(): boolean {
    return false;
  }
}

const book: PreparedBook = {
  id: 'test-book',
  title: 'Test Book',
  classLabel: 'Class 1',
  language: 'en-US',
  pdfPath: '/test.pdf',
  pages: [
    { pageNumber: 1, width: 100, height: 100 },
    { pageNumber: 2, width: 100, height: 100 },
  ],
  words: [
    { id: 0, text: 'One', page: 1, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 1, text: 'two.', page: 1, bbox: { x: 10, y: 0, w: 10, h: 10 } },
    { id: 2, text: 'Three', page: 2, bbox: { x: 0, y: 10, w: 10, h: 10 } },
    { id: 3, text: 'four.', page: 2, bbox: { x: 10, y: 10, w: 10, h: 10 } },
  ],
  lines: [
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'One two.' },
    { id: 1, page: 2, startWordId: 2, endWordId: 3, text: 'Three four.' },
  ],
  sentences: [
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'One two.' },
    { id: 1, page: 2, startWordId: 2, endWordId: 3, text: 'Three four.' },
  ],
};

const spanningBook: PreparedBook = {
  id: 'span-book',
  title: 'Span Book',
  classLabel: 'Class 1',
  language: 'en-US',
  pdfPath: '/span.pdf',
  pages: [
    { pageNumber: 1, width: 100, height: 100 },
    { pageNumber: 2, width: 100, height: 100 },
  ],
  words: [
    { id: 0, text: 'Alpha', page: 1, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 1, text: 'beta', page: 2, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 2, text: 'Gamma.', page: 2, bbox: { x: 10, y: 0, w: 10, h: 10 } },
  ],
  lines: [
    { id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Alpha' },
    { id: 1, page: 2, startWordId: 1, endWordId: 2, text: 'beta Gamma.' },
  ],
  sentences: [
    // Mirrors Tamil: one sentence labeled page 1 that still contains page-2 words
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'Alpha beta' },
    { id: 1, page: 2, startWordId: 2, endWordId: 2, text: 'Gamma.' },
  ],
};

beforeEach(() => localStorage.clear());

describe('usePlayback', () => {
  it('restores preferences and progress, then persists the current range start', () => {
    localStorage.setItem(
      'studybook.prefs',
      JSON.stringify({ mode: 'line', rate: 0.8, view: 'book' }),
    );
    localStorage.setItem(
      'studybook.progress.test-book',
      JSON.stringify({ bookId: book.id, wordId: 3, updatedAt: 1 }),
    );

    const { result } = renderHook(() => usePlayback(book, new FakeSpeechEngine()));

    expect(result.current.mode).toBe('line');
    expect(result.current.rate).toBe(0.8);
    expect(result.current.view).toBe('book');
    expect(result.current.unitIndex).toBe(1);
    expect(result.current.currentWordId).toBe(2);
    expect(JSON.parse(localStorage.getItem('studybook.progress.test-book')!)).toMatchObject({
      bookId: book.id,
      wordId: 2,
    });
  });

  it('plays the current unit and advances continuously when speech ends', () => {
    const engine = new FakeSpeechEngine();
    const { result } = renderHook(() => usePlayback(book, engine));

    act(() => result.current.play());
    expect(result.current.isPlaying).toBe(true);
    expect(engine.speakCalls[0]).toMatchObject({
      text: 'One two.',
      lang: 'en-US',
      rate: 0.9,
    });

    act(() => engine.speakCalls[0]?.onEnd?.());
    expect(result.current.unitIndex).toBe(1);
    expect(engine.cancelCalls).toBe(2);
    expect(engine.speakCalls[1]?.text).toBe('Three four.');

    act(() => engine.speakCalls[1]?.onEnd?.());
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.unitIndex).toBe(1);
  });

  it('pauses without advancing and restarts speech when navigating while playing', () => {
    const engine = new FakeSpeechEngine();
    const { result } = renderHook(() => usePlayback(book, engine));

    act(() => result.current.play());
    const firstUtterance = engine.speakCalls[0];
    act(() => result.current.next());
    expect(result.current.unitIndex).toBe(1);
    expect(engine.speakCalls.at(-1)?.text).toBe('Three four.');

    act(() => result.current.prev());
    expect(result.current.unitIndex).toBe(0);
    expect(engine.speakCalls.at(-1)?.text).toBe('One two.');

    act(() => result.current.pause());
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.unitIndex).toBe(0);
    expect(engine.cancelCalls).toBe(4);

    act(() => firstUtterance?.onEnd?.());
    expect(result.current.unitIndex).toBe(0);
    expect(engine.speakCalls).toHaveLength(3);
  });

  it('cancels speech on unmount and ignores the stale completion callback', () => {
    const engine = new FakeSpeechEngine();
    const { result, unmount } = renderHook(() => usePlayback(book, engine));

    act(() => result.current.play());
    const utterance = engine.speakCalls[0];

    unmount();
    expect(engine.cancelCalls).toBe(2);

    act(() => utterance?.onEnd?.());
    expect(engine.speakCalls).toHaveLength(1);
  });

  it('cancels active speech when a mode has no ranges', () => {
    localStorage.setItem(
      'studybook.prefs',
      JSON.stringify({ mode: 'line', rate: 0.9, view: 'scroll' }),
    );
    const engine = new FakeSpeechEngine();
    const bookWithoutSentences = { ...book, sentences: [] };
    const { result } = renderHook(() => usePlayback(bookWithoutSentences, engine));

    act(() => result.current.play());
    act(() => result.current.setMode('sentence'));

    expect(result.current.currentRange).toBeNull();
    expect(result.current.isPlaying).toBe(false);
    expect(engine.cancelCalls).toBe(2);
  });

  it('jumps by word id and maps the cursor when changing modes', () => {
    const engine = new FakeSpeechEngine();
    const { result } = renderHook(() => usePlayback(book, engine));

    act(() => result.current.jumpToWordId(3));
    expect(result.current.unitIndex).toBe(1);
    expect(result.current.currentRange?.startWordId).toBe(2);

    act(() => result.current.setMode('word'));
    expect(result.current.mode).toBe('word');
    expect(result.current.unitIndex).toBe(2);
    expect(result.current.currentRange?.text).toBe('Three');
  });

  it('goes to a page by jumping to that page\'s first word', () => {
    const { result } = renderHook(() => usePlayback(book, new FakeSpeechEngine()));

    expect(result.current.currentPage).toBe(1);
    act(() => result.current.goToPage(2));
    expect(result.current.currentPage).toBe(2);
    expect(result.current.currentWordId).toBe(2);

    act(() => result.current.goToPage(1));
    expect(result.current.currentPage).toBe(1);
    expect(result.current.currentWordId).toBe(0);
  });

  it('goes to the first range labeled for the target page even when an earlier sentence contains that page word', () => {
    const { result } = renderHook(() => usePlayback(spanningBook, new FakeSpeechEngine()));

    expect(result.current.mode).toBe('sentence');
    expect(result.current.currentPage).toBe(1);

    act(() => result.current.goToPage(2));
    expect(result.current.currentPage).toBe(2);
    expect(result.current.currentRange?.text).toBe('Gamma.');
    expect(result.current.currentWordId).toBe(2);

    act(() => result.current.goToPage(1));
    expect(result.current.currentPage).toBe(1);
    expect(result.current.currentRange?.text).toBe('Alpha beta');
  });

  it('changes rate in tenths and clamps persisted preferences to supported limits', () => {
    const { result } = renderHook(() => usePlayback(book, new FakeSpeechEngine()));

    for (let i = 0; i < 5; i += 1) act(() => result.current.slower());
    expect(result.current.rate).toBe(0.6);

    for (let i = 0; i < 10; i += 1) act(() => result.current.faster());
    expect(result.current.rate).toBe(1.2);
    expect(JSON.parse(localStorage.getItem('studybook.prefs')!).rate).toBe(1.2);
  });
});
