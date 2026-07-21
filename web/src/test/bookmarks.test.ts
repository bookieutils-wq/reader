import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addBookmark,
  buildBookmarkLabel,
  consumePendingJump,
  getBookmarksForBook,
  loadBookmarks,
  removeBookmark,
  renameBookmark,
  setPendingJump,
} from '../lib/bookmarks';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('buildBookmarkLabel', () => {
  it('uses page and first five words', () => {
    expect(buildBookmarkLabel(12, 'The pond was quiet in the morning')).toBe(
      'Page 12 - The pond was quiet in...',
    );
  });

  it('falls back to page only when text is empty', () => {
    expect(buildBookmarkLabel(3, '   ')).toBe('Page 3');
  });
});

describe('bookmarks storage', () => {
  it('round-trips add, rename, remove, and per-book filter', () => {
    const first = addBookmark({
      bookId: 'english',
      wordId: 10,
      page: 2,
      text: 'Hello bright world today again tomorrow',
    });
    addBookmark({ bookId: 'math', wordId: 1, page: 4, text: 'Numbers' });

    expect(loadBookmarks()).toHaveLength(2);
    expect(first.label).toBe('Page 2 - Hello bright world today again...');
    expect(getBookmarksForBook('english')).toHaveLength(1);

    expect(renameBookmark(first.id, '  Pond start  ')?.label).toBe('Pond start');
    expect(renameBookmark(first.id, '   ')).toBeNull();
    expect(loadBookmarks().find((b) => b.id === first.id)?.label).toBe('Pond start');

    removeBookmark(first.id);
    expect(getBookmarksForBook('english')).toHaveLength(0);
    expect(loadBookmarks()).toHaveLength(1);
  });

  it('returns empty list for corrupt storage', () => {
    localStorage.setItem('studybook.bookmarks', '{not-json');
    expect(loadBookmarks()).toEqual([]);
    localStorage.setItem('studybook.bookmarks', '{"no":"array"}');
    expect(loadBookmarks()).toEqual([]);
  });
});

describe('pending jump', () => {
  it('stores and consumes a matching jump once', () => {
    setPendingJump('english', 42);
    expect(consumePendingJump('math')).toBeNull();
    expect(consumePendingJump('english')).toBe(42);
    expect(consumePendingJump('english')).toBeNull();
  });
});
