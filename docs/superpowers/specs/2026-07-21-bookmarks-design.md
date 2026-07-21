# Studybook Bookmarks - Design Spec

**Date:** 2026-07-21  
**Status:** Approved for planning  
**Product:** Explicit, named places a child can save and return to later, separate from automatic reading progress.

## Goals

- Let a child save the current reading place as a bookmark with an automatic label.
- Allow renaming that label and deleting bookmarks.
- Surface bookmarks on the library ("My bookmarks" strip) and inside the current book.
- Opening a bookmark jumps to that place and stays paused (child presses Play when ready).
- Keep storage local, browser-only, consistent with existing prefs/progress patterns.

## Non-goals (this feature)

- Syncing bookmarks across devices or accounts
- Sharing bookmarks between family members
- Folders, tags, or search
- Bookmarking PDF regions that are not word-anchored
- Replacing automatic `BookProgress` resume

## Decisions

| Topic | Decision |
| --- | --- |
| Labels | Auto page + text snippet; rename anytime |
| Library UI | Global "My bookmarks" strip above the book grid |
| Reader Save control | Inside ControlDock **More** panel (keeps primary dock compact) |
| Manage (rename/delete) | Both library strip and in-book list |
| Open behavior | Jump to place, stay paused |
| Storage | One global `localStorage` list |
| Anchor | Stable `wordId` (same unit as progress), plus `page` for display |

## Approach chosen

**Single global list in `localStorage`**

Alternatives considered:

1. **One global list (chosen)** - key `studybook.bookmarks`; library strip and in-book list share the same array (filter by `bookId` in the reader). Simple and matches a cross-book strip.
2. **Per-book storage keys** - cleaner per book, but more code for the strip and easier to desync.
3. **Fold into `BookProgress`** - mixes auto-resume with explicit saves; awkward for a global strip.

Bookmarks remain distinct from `BookProgress`: progress is the single auto last-place cursor; bookmarks are an explicit multi-entry list.

## Data model

```ts
interface Bookmark {
  id: string;       // crypto.randomUUID()
  bookId: string;
  wordId: number;   // stable playback anchor
  page: number;     // display + strip
  label: string;    // auto or user-renamed
  createdAt: number;
}
```

**Storage key:** `studybook.bookmarks`  
**Value:** `Bookmark[]` (JSON)

**Auto label format:** `Page {n} - {snippet}` where snippet is roughly the first ~5 words of the current unit/text at save time (truncated with `...` if longer). If text is empty, fall back to `Page {n}`.

## Module API

New file: `web/src/lib/bookmarks.ts` (mirrors `progress.ts` try/catch style).

| Function | Behavior |
| --- | --- |
| `loadBookmarks()` | Parse list; return `[]` on missing/corrupt data |
| `saveBookmarks(list)` | Persist full array |
| `addBookmark({ bookId, wordId, page, text })` | Build auto label, append, persist, return new bookmark |
| `renameBookmark(id, label)` | Update label (trimmed; ignore empty), persist |
| `removeBookmark(id)` | Remove by id, persist |
| `getBookmarksForBook(bookId)` | Filter helper for the reader list |

Pending-jump helpers in the same module, backed by `sessionStorage` key `studybook.pendingJump` so a library-to-reader navigation survives remount:

| Function | Behavior |
| --- | --- |
| `setPendingJump(bookId, wordId)` | Write `{ bookId, wordId }` |
| `consumePendingJump(bookId)` | If stored book matches, return `wordId` and clear; otherwise leave intact and return `null` |

## UI

### Shared: `BookmarkList`

Renders bookmark rows with:

- Primary action: **Open** (tap row or dedicated control)
- **Rename**: inline text field on the row (large, child-friendly); Save/Cancel on the row. No browser `prompt()`.
- **Delete**: two-step on the row (Remove, then Confirm remove). No tiny icon-only trash and no `window.confirm`.

Props include bookmarks, optional book title lookup for the library strip, and callbacks: `onOpen`, `onRename`, `onRemove`.

### Library (`LibraryPage`)

- **"My bookmarks"** strip above the book grid when `loadBookmarks().length > 0`.
- Each row shows book title (from library index), page, and label.
- Open: hash route `#/read/:bookId` plus `setPendingJump(bookId, wordId)`.
- Rename / delete call the bookmarks API and refresh the strip.

### Reader (`ControlDock` More panel + `ReaderPage`)

- **Save bookmark** button in the More panel.
- On save: use current `wordId` / `page` / nearby text; call `addBookmark`.
- Always-visible in-book `BookmarkList` in the More panel, filtered to the current book (same rename/delete/open).
- In-book Open: `jumpToWordId(wordId)` and ensure playback is paused.
- On load: if `consumePendingJump(book.id)` returns a wordId, apply `jumpToWordId` once after book + playback are ready; do not auto-play.

## Cross-view open flow

```text
Library strip Open
  -> setPendingJump(bookId, wordId)
  -> navigate #/read/:bookId
  -> ReaderPage loads book
  -> consumePendingJump
  -> jumpToWordId (paused)

In-book Open
  -> jumpToWordId (paused)
```

Auto progress continues to update independently when the child later plays or navigates.

## Error handling

- Corrupt or non-array storage: treat as empty list; do not crash the app.
- Missing book in library index: still show bookmark with `bookId` fallback label; Open may fail gracefully with a short message if prepared book JSON is gone.
- Duplicate saves at the same place are allowed (child may want two named notes); no dedupe in v1.
- No hard cap in v1; list scrolls in the strip and More panel.

## Testing

| Area | Coverage |
| --- | --- |
| `bookmarks.test.ts` | add / rename / remove / round-trip; auto-label; corrupt storage returns `[]` |
| `BookmarkList` tests | open / rename / delete callbacks fire |
| `LibraryPage` tests | strip renders when bookmarks exist; Open sets pending jump + hash |
| Reader / playback tests | Save from More; pending jump applied once paused; in-book Open jumps paused |

## Out of scope follow-ons

- Deep-link hash with wordId (`#/read/:bookId/:wordId`) instead of pending-jump session storage
- Per-device sync / family accounts
- Bookmark icons on PDF page margins

## Success criteria

- Child can save from More, see the bookmark on the library strip and in the book list, rename it, delete it, and reopen it paused at the right place after a reload (same browser).
- Primary dock stays compact; Save does not reintroduce overflow.
- Automatic resume progress still works and is not replaced by bookmarks; opening a bookmark only jumps the cursor and stays paused.
