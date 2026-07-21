# Bookmarks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let children save, rename, delete, and reopen word-anchored bookmarks from a library strip and from the reader More panel, jumping to the place paused.

**Architecture:** One global `localStorage` list (`studybook.bookmarks`) managed by `web/src/lib/bookmarks.ts`. Shared `BookmarkList` powers the library strip and the in-book list. Library opens use `sessionStorage` pending jump (`studybook.pendingJump`); the reader consumes it once after load and calls `pause` + `jumpToWordId`. Save lives in ControlDock More so the primary dock stays compact.

**Tech Stack:** React 19 + TypeScript + Vite, Vitest + Testing Library, existing Notebook & Chalk CSS, `localStorage` / `sessionStorage`.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-21-bookmarks-design.md`
- Bookmarks are distinct from `BookProgress` auto-resume.
- Auto label: `Page {n} - {snippet}` (~5 words) or `Page {n}` if empty text.
- Open always stays paused (call `pause()` before `jumpToWordId` when opening a bookmark).
- Rename/delete: inline on the row; no `prompt()` / `window.confirm`.
- Save control: inside ControlDock **More** only.
- Duplicate bookmarks at the same place are allowed.
- No hard cap; lists scroll.
- Commit after each task.
- Run tests from `web/`: `npm test -- --run`

---

## File Structure

```text
web/src/
  lib/
    bookmarks.ts              # NEW: storage + pending jump + auto label
  components/
    BookmarkList.tsx          # NEW: shared open/rename/delete UI
    LibraryPage.tsx           # MODIFY: My bookmarks strip
    ControlDock.tsx           # MODIFY: Save + BookmarkList in More
    ReaderPage.tsx            # MODIFY: wire bookmarks + consume pending jump
  styles/
    global.css                # MODIFY: strip + bookmark list styles
  test/
    bookmarks.test.ts         # NEW
    BookmarkList.test.tsx     # NEW
    LibraryPage.test.tsx      # MODIFY
    ReaderComponents.test.tsx # MODIFY (ControlDock save/list)
    usePlayback.test.ts       # optional only if jump/pause helpers change
```

No changes to prep tools, `progress.ts` schema, or routing shape (`#/read/:bookId` stays).

---

### Task 1: Bookmarks storage module

**Files:**
- Create: `web/src/lib/bookmarks.ts`
- Create: `web/src/test/bookmarks.test.ts`

**Interfaces:**
- Produces:

```ts
export interface Bookmark {
  id: string;
  bookId: string;
  wordId: number;
  page: number;
  label: string;
  createdAt: number;
}

export function loadBookmarks(): Bookmark[];
export function saveBookmarks(list: Bookmark[]): void;
export function addBookmark(input: {
  bookId: string;
  wordId: number;
  page: number;
  text: string;
}): Bookmark;
export function renameBookmark(id: string, label: string): Bookmark | null;
export function removeBookmark(id: string): void;
export function getBookmarksForBook(bookId: string): Bookmark[];
export function buildBookmarkLabel(page: number, text: string): string;
export function setPendingJump(bookId: string, wordId: number): void;
export function consumePendingJump(bookId: string): number | null;
```

- [ ] **Step 1: Write the failing tests**

Create `web/src/test/bookmarks.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd web && npm test -- --run src/test/bookmarks.test.ts`  
Expected: FAIL (cannot find module `../lib/bookmarks` or exports missing)

- [ ] **Step 3: Implement `web/src/lib/bookmarks.ts`**

```ts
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd web && npm test -- --run src/test/bookmarks.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/bookmarks.ts web/src/test/bookmarks.test.ts
git commit -m "Add localStorage bookmarks and pending-jump helpers."
```

---

### Task 2: Shared `BookmarkList` component

**Files:**
- Create: `web/src/components/BookmarkList.tsx`
- Create: `web/src/test/BookmarkList.test.tsx`
- Modify: `web/src/styles/global.css` (add `.bookmark-list` styles at end of file before media queries is fine; keep Notebook & Chalk tokens)

**Interfaces:**
- Consumes: `Bookmark` from `../lib/bookmarks`
- Produces:

```ts
interface BookmarkListProps {
  bookmarks: Bookmark[];
  titleForBook?: (bookId: string) => string;
  onOpen: (bookmark: Bookmark) => void;
  onRename: (id: string, label: string) => void;
  onRemove: (id: string) => void;
}
```

- [ ] **Step 1: Write the failing tests**

Create `web/src/test/BookmarkList.test.tsx`:

```ts
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookmarkList from '../components/BookmarkList';
import type { Bookmark } from '../lib/bookmarks';

const bookmark: Bookmark = {
  id: 'b1',
  bookId: 'english',
  wordId: 10,
  page: 2,
  label: 'Page 2 - Hello',
  createdAt: 1,
};

afterEach(cleanup);

describe('BookmarkList', () => {
  it('opens, renames inline, and confirms remove', () => {
    const onOpen = vi.fn();
    const onRename = vi.fn();
    const onRemove = vi.fn();

    render(
      <BookmarkList
        bookmarks={[bookmark]}
        titleForBook={() => 'English'}
        onOpen={onOpen}
        onRename={onRename}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText('English')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Page 2 - Hello' }));
    expect(onOpen).toHaveBeenCalledWith(bookmark);

    fireEvent.click(screen.getByRole('button', { name: 'Rename Page 2 - Hello' }));
    fireEvent.change(screen.getByLabelText('Bookmark name'), {
      target: { value: 'Pond' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(onRename).toHaveBeenCalledWith('b1', 'Pond');

    fireEvent.click(screen.getByRole('button', { name: 'Remove Page 2 - Hello' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm remove Page 2 - Hello' }));
    expect(onRemove).toHaveBeenCalledWith('b1');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web && npm test -- --run src/test/BookmarkList.test.tsx`  
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `BookmarkList.tsx`**

```tsx
import { useState } from 'react';
import type { Bookmark } from '../lib/bookmarks';

interface BookmarkListProps {
  bookmarks: Bookmark[];
  titleForBook?: (bookId: string) => string;
  onOpen: (bookmark: Bookmark) => void;
  onRename: (id: string, label: string) => void;
  onRemove: (id: string) => void;
}

export default function BookmarkList({
  bookmarks,
  titleForBook,
  onOpen,
  onRename,
  onRemove,
}: BookmarkListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  if (bookmarks.length === 0) return null;

  return (
    <ul className="bookmark-list">
      {bookmarks.map((bookmark) => {
        const title = titleForBook?.(bookmark.bookId);
        const isEditing = editingId === bookmark.id;
        const isConfirming = confirmId === bookmark.id;

        return (
          <li className="bookmark-list__item" key={bookmark.id}>
            {title ? <p className="bookmark-list__book">{title}</p> : null}
            {isEditing ? (
              <form
                className="bookmark-list__rename"
                onSubmit={(event) => {
                  event.preventDefault();
                  onRename(bookmark.id, draft);
                  setEditingId(null);
                }}
              >
                <label className="visually-hidden" htmlFor={`bookmark-name-${bookmark.id}`}>
                  Bookmark name
                </label>
                <input
                  id={`bookmark-name-${bookmark.id}`}
                  aria-label="Bookmark name"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <button type="submit">Save name</button>
                <button type="button" onClick={() => setEditingId(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <p className="bookmark-list__label">
                  <span className="bookmark-list__page">Page {bookmark.page}</span>
                  {' — '}
                  {bookmark.label}
                </p>
                <div className="bookmark-list__actions">
                  <button
                    type="button"
                    aria-label={`Open ${bookmark.label}`}
                    onClick={() => onOpen(bookmark)}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${bookmark.label}`}
                    onClick={() => {
                      setEditingId(bookmark.id);
                      setDraft(bookmark.label);
                      setConfirmId(null);
                    }}
                  >
                    Rename
                  </button>
                  {isConfirming ? (
                    <button
                      type="button"
                      aria-label={`Confirm remove ${bookmark.label}`}
                      onClick={() => {
                        onRemove(bookmark.id);
                        setConfirmId(null);
                      }}
                    >
                      Confirm remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remove ${bookmark.label}`}
                      onClick={() => setConfirmId(bookmark.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
```

Add CSS in `global.css` (use existing chalk/paper tokens; large tap targets >= `--control-min` where buttons appear):

```css
.bookmark-list {
  display: grid;
  gap: 0.65rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bookmark-list__item {
  padding: 0.65rem 0.75rem;
  background: rgba(255, 254, 245, 0.92);
  border: 2px solid var(--tile-border);
  border-radius: 8px;
}

.bookmark-list__book {
  margin: 0 0 0.25rem;
  font-weight: 800;
  color: var(--ink);
}

.bookmark-list__label {
  margin: 0 0 0.5rem;
  color: var(--ink);
}

.bookmark-list__page {
  font-weight: 800;
}

.bookmark-list__actions,
.bookmark-list__rename {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
}

.bookmark-list__actions button,
.bookmark-list__rename button {
  min-height: var(--control-min);
  padding: 0.45rem 0.75rem;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
  border: 2px solid var(--tile-border);
  border-radius: 7px;
  background: #fffef5;
  color: var(--ink);
}

.bookmark-list__rename input {
  min-height: var(--control-min);
  min-width: 10rem;
  flex: 1;
  padding: 0.35rem 0.55rem;
  font: inherit;
  font-weight: 700;
  border: 2px solid var(--tile-border);
  border-radius: 7px;
}

.bookmarks-strip {
  margin: 0 0 1.5rem;
  padding: 1rem;
  background: #fff7a3;
  border: 3px solid var(--tile-border);
  border-radius: 10px;
}

.bookmarks-strip h2 {
  margin: 0 0 0.75rem;
  font-size: 1.1rem;
}

.control-dock__bookmarks {
  width: 100%;
  display: grid;
  gap: 0.55rem;
}

.control-dock__bookmarks .bookmark-list__item {
  background: rgba(0, 0, 0, 0.22);
  border-color: rgba(232, 240, 232, 0.45);
  color: var(--chalk-text);
}

.control-dock__bookmarks .bookmark-list__label,
.control-dock__bookmarks .bookmark-list__book {
  color: var(--chalk-text);
}

.control-dock__bookmarks .bookmark-list__actions button,
.control-dock__bookmarks .bookmark-list__rename button,
.control-dock__bookmarks .bookmark-list__rename input {
  color: var(--ink);
  background: #fffef5;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd web && npm test -- --run src/test/BookmarkList.test.tsx`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/src/components/BookmarkList.tsx web/src/test/BookmarkList.test.tsx web/src/styles/global.css
git commit -m "Add shared BookmarkList with inline rename and confirm remove."
```

---

### Task 3: Library "My bookmarks" strip

**Files:**
- Modify: `web/src/components/LibraryPage.tsx`
- Modify: `web/src/test/LibraryPage.test.tsx`

**Interfaces:**
- Consumes: `loadBookmarks`, `renameBookmark`, `removeBookmark`, `setPendingJump`, `BookmarkList`
- Produces: strip above book grid; Open sets pending jump and `window.location.hash = \`#/read/${bookId}\``

- [ ] **Step 1: Write the failing library strip test**

Add to `web/src/test/LibraryPage.test.tsx` (keep existing tests). Import bookmark helpers and seed storage in the new test:

```ts
import { addBookmark, consumePendingJump } from '../lib/bookmarks';

// inside describe('LibraryPage'):
it('shows My bookmarks and opens a bookmark into the reader paused jump', async () => {
  localStorage.clear();
  sessionStorage.clear();
  addBookmark({
    bookId: 'class-8-english',
    wordId: 0,
    page: 1,
    text: 'Welcome to reading',
  });

  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input);
    return Promise.resolve(
      new Response(JSON.stringify(url.endsWith('index.json') ? library : preparedBook)),
    );
  });

  render(<App />);

  expect(await screen.findByRole('heading', { name: 'My bookmarks' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Open Page 1/ }));

  expect(window.location.hash).toBe('#/read/class-8-english');
  expect(consumePendingJump('class-8-english')).toBe(0);
  // Re-seed because consume cleared it — the real app consumes in ReaderPage.
  // Prefer asserting set pending BEFORE navigation by re-checking via sessionStorage:
});
```

Prefer this stronger assertion instead of consuming in the test:

```ts
it('shows My bookmarks and opens with a pending jump', async () => {
  localStorage.clear();
  sessionStorage.clear();
  addBookmark({
    bookId: 'class-8-english',
    wordId: 0,
    page: 1,
    text: 'Welcome to reading',
  });

  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(library)));

  render(<App />);

  expect(await screen.findByRole('heading', { name: 'My bookmarks' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Open Page 1/ }));

  expect(window.location.hash).toBe('#/read/class-8-english');
  expect(JSON.parse(sessionStorage.getItem('studybook.pendingJump') || 'null')).toEqual({
    bookId: 'class-8-english',
    wordId: 0,
  });
});
```

Also add `fireEvent` to the existing Testing Library import in that file.

Clear `localStorage` / `sessionStorage` in `afterEach` of `LibraryPage.test.tsx`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web && npm test -- --run src/test/LibraryPage.test.tsx`  
Expected: FAIL (no "My bookmarks" heading)

- [ ] **Step 3: Wire `LibraryPage.tsx`**

```tsx
import { useEffect, useState } from 'react';
import { withBasePath } from '../lib/assetUrl';
import {
  loadBookmarks,
  removeBookmark,
  renameBookmark,
  setPendingJump,
  type Bookmark,
} from '../lib/bookmarks';
import type { LibraryEntry } from '../types/book';
import BookTile from './BookTile';
import BookmarkList from './BookmarkList';

export default function LibraryPage() {
  const [books, setBooks] = useState<LibraryEntry[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => loadBookmarks());
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    // existing fetch effect unchanged...
  }, []);

  function refreshBookmarks() {
    setBookmarks(loadBookmarks());
  }

  const titleForBook = (bookId: string) =>
    books.find((book) => book.id === bookId)?.title ?? bookId;

  return (
    <main className="library-page">
      {/* existing hero unchanged */}

      <section className="library-shelf" aria-labelledby="library-title">
        {/* existing heading */}

        {bookmarks.length > 0 ? (
          <section className="bookmarks-strip" aria-labelledby="bookmarks-title">
            <h2 id="bookmarks-title">My bookmarks</h2>
            <BookmarkList
              bookmarks={bookmarks}
              titleForBook={titleForBook}
              onOpen={(bookmark) => {
                setPendingJump(bookmark.bookId, bookmark.wordId);
                window.location.hash = `#/read/${bookmark.bookId}`;
              }}
              onRename={(id, label) => {
                renameBookmark(id, label);
                refreshBookmarks();
              }}
              onRemove={(id) => {
                removeBookmark(id);
                refreshBookmarks();
              }}
            />
          </section>
        ) : null}

        {/* existing status messages + book-grid unchanged */}
      </section>
    </main>
  );
}
```

Keep the existing fetch `useEffect` body exactly as today; only add bookmarks state and the strip.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd web && npm test -- --run src/test/LibraryPage.test.tsx`  
Expected: PASS (including prior library tests)

- [ ] **Step 5: Commit**

```bash
git add web/src/components/LibraryPage.tsx web/src/test/LibraryPage.test.tsx
git commit -m "Show My bookmarks strip on the library page."
```

---

### Task 4: Reader Save + list + pending jump

**Files:**
- Modify: `web/src/components/ControlDock.tsx`
- Modify: `web/src/components/ReaderPage.tsx`
- Modify: `web/src/test/ReaderComponents.test.tsx`
- Modify: `web/src/test/LibraryPage.test.tsx` (or add `ReaderPage` coverage in a new test in `LibraryPage.test.tsx` / `usePlayback.test.ts`) — prefer extending `LibraryPage.test.tsx` reader route test OR add a focused test in `ReaderComponents.test.tsx` for dock save, plus an integration test that pending jump moves highlight.

**Interfaces:**
- Consumes: `addBookmark`, `getBookmarksForBook` / `loadBookmarks`, `renameBookmark`, `removeBookmark`, `consumePendingJump`, `BookmarkList`
- ControlDock new optional/required props:

```ts
bookmarks: Bookmark[];
onSaveBookmark: () => void;
onOpenBookmark: (bookmark: Bookmark) => void;
onRenameBookmark: (id: string, label: string) => void;
onRemoveBookmark: (id: string) => void;
```

- Reader open path MUST call `playback.pause()` then `playback.jumpToWordId(wordId)`.

- [ ] **Step 1: Write failing ControlDock tests**

Update `dockProps` in `ReaderComponents.test.tsx` to include bookmark props (empty list + vi.fn handlers). Extend existing More tests and add:

```ts
it('saves and lists bookmarks inside More', () => {
  const onSaveBookmark = vi.fn();
  const onOpenBookmark = vi.fn();
  render(
    <ControlDock
      {...dockProps}
      bookmarks={[
        {
          id: 'b1',
          bookId: 'test-book',
          wordId: 0,
          page: 1,
          label: 'Page 1 - One two.',
          createdAt: 1,
        },
      ]}
      onSaveBookmark={onSaveBookmark}
      onOpenBookmark={onOpenBookmark}
      onRenameBookmark={vi.fn()}
      onRemoveBookmark={vi.fn()}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'More controls' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save bookmark' }));
  expect(onSaveBookmark).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Open Page 1 - One two.' }));
  expect(onOpenBookmark).toHaveBeenCalled();
});
```

Update every existing `ControlDock` render in that file to pass the new bookmark props (empty array + mocks) so TypeScript compiles.

Add integration coverage in `LibraryPage.test.tsx`:

```ts
it('applies a pending bookmark jump when opening the reader', async () => {
  localStorage.clear();
  sessionStorage.clear();
  setPendingJump('class-8-english', 0);
  // Extend preparedBook with a second word/sentence on page 2 if needed so jump is observable.
  // For the existing one-word book, assert the active word remains Welcome and pending is cleared:
  window.location.hash = '#/read/class-8-english';
  vi.stubGlobal('speechSynthesis', { cancel: vi.fn() });
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input);
    return Promise.resolve(
      new Response(JSON.stringify(url.endsWith('index.json') ? library : preparedBook)),
    );
  });

  render(<App />);
  await waitFor(() => {
    expect(screen.getByText('Welcome')).toHaveClass('is-active');
  });
  expect(sessionStorage.getItem('studybook.pendingJump')).toBeNull();
});
```

For a stronger jump assertion, extend `preparedBook` in that one test with two sentences and set pending jump to the second word id; expect the second sentence text to be `.is-active`.

Example stronger fixture:

```ts
const twoPlaceBook: PreparedBook = {
  ...preparedBook,
  pages: [
    { pageNumber: 1, width: 100, height: 100 },
    { pageNumber: 2, width: 100, height: 100 },
  ],
  words: [
    { id: 0, text: 'Welcome', page: 1, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 1, text: 'Later.', page: 2, bbox: { x: 0, y: 0, w: 10, h: 10 } },
  ],
  lines: [
    { id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Welcome' },
    { id: 1, page: 2, startWordId: 1, endWordId: 1, text: 'Later.' },
  ],
  sentences: [
    { id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Welcome' },
    { id: 1, page: 2, startWordId: 1, endWordId: 1, text: 'Later.' },
  ],
};
// setPendingJump('class-8-english', 1) then expect Later. active and Welcome absent/not active
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd web && npm test -- --run src/test/ReaderComponents.test.tsx src/test/LibraryPage.test.tsx`  
Expected: FAIL (missing Save bookmark / props / pending not consumed)

- [ ] **Step 3: Update `ControlDock.tsx`**

Import `Bookmark` and `BookmarkList`. Add the four bookmark props to the interface and destructuring. Inside `control-dock__more`, after prefs (or before), add:

```tsx
<div className="control-dock__bookmarks" aria-label="Bookmarks">
  <button
    type="button"
    className="dock-button"
    aria-label="Save bookmark"
    onClick={onSaveBookmark}
  >
    <span aria-hidden="true">{'\u2605'}</span>
    <DockLabel show={showLabels}>Save bookmark</DockLabel>
  </button>
  <BookmarkList
    bookmarks={bookmarks}
    onOpen={onOpenBookmark}
    onRename={onRenameBookmark}
    onRemove={onRemoveBookmark}
  />
</div>
```

- [ ] **Step 4: Wire `ReaderPage.tsx` `LoadedReader`**

```tsx
import { useEffect, useMemo, useState } from 'react';
import {
  addBookmark,
  consumePendingJump,
  getBookmarksForBook,
  loadBookmarks,
  removeBookmark,
  renameBookmark,
  type Bookmark,
} from '../lib/bookmarks';

function LoadedReader({ book }: { book: PreparedBook }) {
  const engine = useMemo(() => new WebSpeechEngine(), []);
  const playback = usePlayback(book, engine);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => getBookmarksForBook(book.id));

  function refreshBookmarks() {
    setBookmarks(getBookmarksForBook(book.id));
  }

  useEffect(() => {
    const wordId = consumePendingJump(book.id);
    if (wordId == null) return;
    playback.pause();
    playback.jumpToWordId(wordId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount for this book
  }, [book.id]);

  function openBookmark(bookmark: Bookmark) {
    playback.pause();
    playback.jumpToWordId(bookmark.wordId);
  }

  // pass bookmark props into ControlDock:
  // bookmarks={bookmarks}
  // onSaveBookmark={() => {
  //   addBookmark({
  //     bookId: book.id,
  //     wordId: playback.currentWordId,
  //     page: playback.currentPage,
  //     text: playback.currentRange?.text ?? '',
  //   });
  //   refreshBookmarks();
  // }}
  // onOpenBookmark={openBookmark}
  // onRenameBookmark={(id, label) => { renameBookmark(id, label); refreshBookmarks(); }}
  // onRemoveBookmark={(id) => { removeBookmark(id); refreshBookmarks(); }}
}
```

Important: the pending-jump `useEffect` must not re-run on every playback identity change. Depend only on `book.id`. Call `pause` + `jumpToWordId` from the playback object created in that render; if exhaustive-deps lint complains, keep the book.id-only deps and a ref for playback methods, or structure as:

```tsx
const playbackRef = useRef(playback);
playbackRef.current = playback;

useEffect(() => {
  const wordId = consumePendingJump(book.id);
  if (wordId == null) return;
  playbackRef.current.pause();
  playbackRef.current.jumpToWordId(wordId);
}, [book.id]);
```

- [ ] **Step 5: Run full web tests and build**

Run:

```bash
cd web && npm test -- --run && npm run build
```

Expected: all tests PASS; build succeeds.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/ControlDock.tsx web/src/components/ReaderPage.tsx web/src/test/ReaderComponents.test.tsx web/src/test/LibraryPage.test.tsx
git commit -m "Wire bookmark save, list, and paused jump-open in the reader."
```

---

### Task 5: Manual smoke + README note (optional light docs)

**Files:**
- Modify: `README.md` only if it already documents reader features in a short list; otherwise skip docs beyond the existing spec/plan.

- [ ] **Step 1: Manual smoke checklist**

From `web/`: `npm run dev`

1. Open a book, open More, Save bookmark — label shows page + snippet.
2. Back to library — My bookmarks strip lists it with book title.
3. Rename and Remove from strip.
4. Save two bookmarks; Open one from strip — lands paused on that place.
5. In reader More list, Open another — jumps paused; Play still works afterward.
6. Confirm primary dock still fits without horizontal overflow.

- [ ] **Step 2: If README has a feature bullet list, add one line about bookmarks; otherwise skip**

- [ ] **Step 3: Commit only if README changed**

```bash
git add README.md
git commit -m "Mention bookmarks in the project README."
```

---

## Self-review checklist (author)

1. **Spec coverage:** Global list, auto label + rename, library strip, Save in More, manage both places, paused open, pending jump sessionStorage, corrupt storage, tests — all mapped to Tasks 1–4.
2. **Placeholders:** None intentionally left; implementers should paste the provided code and adapt only where existing file context requires (keep LibraryPage fetch effect intact).
3. **Type consistency:** `Bookmark`, `addBookmark`, `setPendingJump`, `consumePendingJump`, ControlDock bookmark props shared across tasks.

---

## Execution handoff

Plan complete and saved to `docs/superpowers/plans/2026-07-21-bookmarks.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
