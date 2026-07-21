import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { extractPageWords } from '../src/extractPage.js';
import { writeFixturePdf } from './makeFixturePdf.js';

const fixture = path.resolve('test/fixtures/hello.pdf');

beforeAll(async () => {
  await writeFixturePdf(fixture);
});

describe('extractPageWords', () => {
  it('extracts selectable words with bounding boxes', async () => {
    const result = await extractPageWords(fixture, 1);

    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);
    expect(result.words.map((word) => word.text)).toEqual([
      'Hello',
      'world.',
      'Next',
      'sentence.',
      'Second',
      'line.',
    ]);

    for (const word of result.words) {
      expect(word.page).toBe(1);
      expect(word.bbox.w).toBeGreaterThan(0);
      expect(word.bbox.h).toBeGreaterThan(0);
    }
  });
});
