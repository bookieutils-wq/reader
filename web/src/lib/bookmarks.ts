export interface Bookmark {
  id: string;
  bookId: string;
  wordId: number;
  page: number;
  label: string;
  createdAt: number;
}

const BOOKMARKS_KEY = 'studybook.bookmarks';
const PENDING_JUMP_KEY = 'studybook.pendingJump';

export function buildBookmarkLabel(page: number, text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return `Page ${page}`;
  const snippet = words.slice(0, 5).join(' ');
  const suffix = words.length > 5 ? '...' : '';
  return `Page ${page} - ${snippet}${suffix}`;
}

export function loadBookmarks(): Bookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Bookmark[]) : [];
  } catch {
    return [];
  }
}

export function saveBookmarks(list: Bookmark[]): void {
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
}

export function addBookmark(input: {
  bookId: string;
  wordId: number;
  page: number;
  text: string;
}): Bookmark {
  const bookmark: Bookmark = {
    id: crypto.randomUUID(),
    bookId: input.bookId,
    wordId: input.wordId,
    page: input.page,
    label: buildBookmarkLabel(input.page, input.text),
    createdAt: Date.now(),
  };
  saveBookmarks([...loadBookmarks(), bookmark]);
  return bookmark;
}

export function renameBookmark(id: string, label: string): Bookmark | null {
  const nextLabel = label.trim();
  if (!nextLabel) return null;
  const list = loadBookmarks();
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) return null;
  const updated = { ...list[index], label: nextLabel };
  const next = [...list];
  next[index] = updated;
  saveBookmarks(next);
  return updated;
}

export function removeBookmark(id: string): void {
  saveBookmarks(loadBookmarks().filter((item) => item.id !== id));
}

export function getBookmarksForBook(bookId: string): Bookmark[] {
  return loadBookmarks().filter((item) => item.bookId === bookId);
}

export function setPendingJump(bookId: string, wordId: number): void {
  sessionStorage.setItem(PENDING_JUMP_KEY, JSON.stringify({ bookId, wordId }));
}

export function consumePendingJump(bookId: string): number | null {
  try {
    const raw = sessionStorage.getItem(PENDING_JUMP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { bookId?: string; wordId?: number };
    if (parsed.bookId !== bookId || typeof parsed.wordId !== 'number') return null;
    sessionStorage.removeItem(PENDING_JUMP_KEY);
    return parsed.wordId;
  } catch {
    sessionStorage.removeItem(PENDING_JUMP_KEY);
    return null;
  }
}
