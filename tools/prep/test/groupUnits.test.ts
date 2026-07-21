import { describe, expect, it } from 'vitest';
import { groupLines, groupSentences } from '../src/groupUnits.js';

const words = [
  { id: 0, text: 'Once', page: 1, bbox: { x: 10, y: 200, w: 20, h: 12 } },
  { id: 1, text: 'upon', page: 1, bbox: { x: 35, y: 201, w: 20, h: 12 } },
  { id: 2, text: 'a', page: 1, bbox: { x: 60, y: 200, w: 10, h: 12 } },
  { id: 3, text: 'time.', page: 1, bbox: { x: 75, y: 200, w: 24, h: 12 } },
  { id: 4, text: 'Later', page: 1, bbox: { x: 10, y: 170, w: 24, h: 12 } },
  { id: 5, text: 'on.', page: 1, bbox: { x: 40, y: 170, w: 16, h: 12 } },
];

describe('groupLines', () => {
  it('groups words with similar y into one line (PDF y up)', () => {
    const lines = groupLines(words);
    expect(lines).toHaveLength(2);
    expect(lines[0].text).toBe('Once upon a time.');
    expect(lines[1].text).toBe('Later on.');
  });
});

describe('groupSentences', () => {
  it('splits on sentence-ending punctuation', () => {
    const sentences = groupSentences(words);
    expect(sentences.map((s) => s.text)).toEqual(['Once upon a time.', 'Later on.']);
  });

  it('splits on a Unicode ellipsis', () => {
    const ellipsisWords = [
      { id: 0, text: 'Wait\u2026', page: 1, bbox: { x: 10, y: 200, w: 20, h: 12 } },
      { id: 1, text: 'Go', page: 1, bbox: { x: 35, y: 200, w: 20, h: 12 } },
    ];

    expect(groupSentences(ellipsisWords).map((sentence) => sentence.text)).toEqual([
      'Wait\u2026',
      'Go',
    ]);
  });
});
