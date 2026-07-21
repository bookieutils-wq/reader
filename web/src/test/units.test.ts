import { describe, expect, it } from 'vitest';
import type { PreparedBook, RangeUnit, WordUnit } from '../types/book';
import { findUnitIndexAtWord, getUnitRanges, wordsForRange } from '../lib/units';

function word(id: number, text: string, page = 1): WordUnit {
  return { id, text, page, bbox: { x: id * 10, y: 100, w: 8, h: 12 } };
}

const book: PreparedBook = {
  id: 'demo',
  title: 'Demo',
  classLabel: 'Class 8',
  language: 'en-IN',
  pdfPath: '/books/demo.pdf',
  pages: [{ pageNumber: 1, width: 600, height: 800 }],
  words: [
    word(0, 'Hello'),
    word(1, 'world.'),
    word(2, 'Next'),
    word(3, 'line'),
  ],
  lines: [
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'Hello world.' },
    { id: 1, page: 1, startWordId: 2, endWordId: 3, text: 'Next line' },
  ],
  sentences: [
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'Hello world.' },
    { id: 1, page: 1, startWordId: 2, endWordId: 3, text: 'Next line' },
  ],
};

describe('getUnitRanges', () => {
  it('returns sentences for sentence mode', () => {
    expect(getUnitRanges(book, 'sentence')).toHaveLength(2);
  });

  it('returns one range per word for word mode', () => {
    const ranges = getUnitRanges(book, 'word');
    expect(ranges).toHaveLength(4);
    expect(ranges[0]).toMatchObject({ startWordId: 0, endWordId: 0, text: 'Hello' });
  });
});

describe('findUnitIndexAtWord', () => {
  it('finds the sentence containing a word', () => {
    const ranges = getUnitRanges(book, 'sentence');
    expect(findUnitIndexAtWord(ranges, 2)).toBe(1);
  });
});

describe('wordsForRange', () => {
  it('slices inclusive word ids', () => {
    const range: RangeUnit = book.sentences[0];
    expect(wordsForRange(book, range).map((w) => w.text)).toEqual(['Hello', 'world.']);
  });
});
