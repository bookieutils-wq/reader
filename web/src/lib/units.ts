import type { HighlightMode, PreparedBook, RangeUnit, WordUnit } from '../types/book';

export function getUnitRanges(book: PreparedBook, mode: HighlightMode): RangeUnit[] {
  if (mode === 'sentence') return book.sentences;
  if (mode === 'line') return book.lines;
  return book.words.map((w) => ({
    id: w.id,
    page: w.page,
    startWordId: w.id,
    endWordId: w.id,
    text: w.text,
  }));
}

export function findUnitIndexAtWord(ranges: RangeUnit[], wordId: number): number {
  const idx = ranges.findIndex((r) => wordId >= r.startWordId && wordId <= r.endWordId);
  return idx === -1 ? 0 : idx;
}

export function wordsForRange(book: PreparedBook, range: RangeUnit): WordUnit[] {
  return book.words.filter((w) => w.id >= range.startWordId && w.id <= range.endWordId);
}
