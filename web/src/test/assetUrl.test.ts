import { describe, expect, it } from 'vitest';
import { withBasePath } from '../lib/assetUrl';

describe('withBasePath', () => {
  it('prefixes root-relative assets with a GitHub Pages project path', () => {
    expect(withBasePath('/prepared/index.json', '/studybook/')).toBe(
      '/studybook/prepared/index.json',
    );
  });

  it('supports Vite relative-base builds', () => {
    expect(withBasePath('/books/Class%208/English.pdf', './')).toBe(
      './books/Class%208/English.pdf',
    );
  });

  it('does not duplicate slashes', () => {
    expect(withBasePath('prepared/book.json', '/studybook/')).toBe(
      '/studybook/prepared/book.json',
    );
  });
});
