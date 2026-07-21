# Studybook Control Dock Fix - Design Spec

**Date:** 2026-07-21  
**Status:** Approved for planning  
**Product:** Fix broken Previous/Next page navigation and restructure the expanded More panel into a stable grouped grid.

## Goals

- Make Previous page / Next page / page jump reliably move the reader to the intended page in Sentence, Line, and Word modes.
- Give the expanded More panel clear labeled groups that stay aligned across desktop, tablet, and mobile widths.
- Keep the compact primary dock (page nav + Play + More) unchanged in purpose and always accessible.

## Non-goals

- Redesigning the primary dock control set
- Changing bookmark save/open/rename/delete behavior
- Replacing Web Speech or highlight modes
- Re-preparing textbook JSON (fix is in playback navigation, not prep data)

## Root cause (page navigation)

`goToPage(n)` jumps to the first word whose `page === n`, then resolves that word into the current highlight unit via `findUnitIndexAtWord`.

In Sentence mode, a unit can span multiple PDF pages. Example from Class 8 Tamil: sentence 0 covers wordIds 0–158 and is labeled `page: 1`, while page 2's first word (id 58) still falls inside that sentence. After "Next page":

1. Target page 2, first word id 58
2. `findUnitIndexAtWord` returns sentence 0 (still `page: 1`)
3. `currentPage` stays 1
4. Another click repeats the same no-op

Existing tests only used clean one-page-per-sentence fixtures, so the bug was invisible.

## Decisions

| Topic | Decision |
| --- | --- |
| Page navigation | Jump to the first playback **range** whose `page === targetPage` (for current highlight mode) |
| Fallback | If no range is labeled for that page, find the first word on/after that page and jump to its containing range |
| Primary dock | Unchanged: Previous page · Page input/total · Play/Pause · Next page · More/Hide |
| Expanded layout | Structured grouped grid (Navigate · Speed · Follow by · Show) |
| Bookmarks in More | Full-width section below the grid, under a divider |
| Icons only | Stays with the Show group |
| Compact vs expand | Primary always visible; More toggles the grid + bookmarks section |

## Approach chosen

**Navigate by first range on target page**

Alternatives considered:

1. **First range with `page === target` (chosen)** — matches what the page indicator displays (`currentRange.page`) and works for all highlight modes.
2. Advance past ranges labeled earlier than the target after word lookup — more branching, still tied to word-first semantics.
3. Separate visible-page state from playback cursor — two sources of truth; highlight and page can diverge.

## Playback behavior

### `goToPage(pageNumber)`

1. Clamp `pageNumber` to `[firstPage, lastPage]` from `book.pages`.
2. In the current mode's `ranges`, find the **first** range with `range.page === targetPage`.
3. If found: `moveTo(thatIndex)` (same as today: updates cursor; continues speaking only if already playing).
4. If not found: find the first word with `word.page >= targetPage` (or last word if none), then `jumpToWordId` / `findUnitIndexAtWord` as today.
5. Empty-word pages: fallback still lands on the nearest subsequent content rather than no-opping silently when a range exists later.

### Page indicator

`currentPage` continues to derive from `currentRange.page` (then word page, then first book page). After a successful Next page, the indicator must equal the target page when a range exists for that page.

### Tests (required)

- Fixture: one sentence spanning pages 1–2 (start word on page 1, later words on page 2), plus a page-2-only sentence.
- Assert: from page 1, `goToPage(2)` / Next page yields `currentPage === 2` and the page-2 range.
- Assert: from page 2, Previous page returns to page 1.
- Keep existing clean per-page fixture tests.

## Expanded More layout

### Structure

```text
[ More panel ]
  ?????????????????????????????????????????????
  ? Navigate ?  Speed   ? Follow by?   Show   ?
  ? Prev/Next? Slow x Fast? Sen/Line/Word? Easy/Book ?
  ?          ?          ?          ? Icons only?
  ?????????????????????????????????????????????
  ?????????????????????????????????????????????
  Bookmarks: Save + BookmarkList (full width)

[ Primary dock ]
  Prev page | Page n of N | Play | Next page | More/Hide
```

### CSS / grouping

- `.control-dock__more` becomes a CSS grid: 4 columns on wide screens, 2 columns mid, 1 column narrow.
- Each group is a labeled cell (reuse `.dock-picker` / group label pattern for Navigate and Speed for consistency with Follow by / Show).
- Bookmarks remain `.control-dock__bookmarks` spanning full grid width below the groups.
- Do not rely on free `flex-wrap` alone for the secondary controls; wrapping only within a group's button row.

### Responsive

| Width | More grid |
| --- | --- |
| > ~1100px | 4 columns |
| ~601–1100px | 2 × 2 |
| ? 600px | 1 column stacked; dock may scroll vertically |

Primary dock stays a centered wrapping flex row (already compact).

## Error handling / edge cases

- Target page with no labeled range and no later words: leave cursor unchanged (or land on last range); do not throw.
- Disabled Previous page when `currentPage <= 1`; disabled Next page when `currentPage >= pageCount` (unchanged).
- While playing, page jump may continue speech from the new range (existing `moveTo` behavior); no change required for this fix.

## Testing

| Area | Coverage |
| --- | --- |
| `usePlayback.test.ts` | Cross-page sentence: Next/Previous page and `goToPage` |
| `ReaderComponents.test.tsx` | More panel exposes Navigate / Speed / Follow by / Show grouping landmarks or labels; primary controls unchanged |
| Manual | Tamil Class 8 sentence mode: Next page from 1 ? 2; expand More and confirm aligned groups |

## Success criteria

- On Class 8 Tamil (and similar books), Next page / Previous page change the page indicator and highlighted content as expected in Sentence mode.
- Expanded More panel reads as four aligned groups plus a bookmarks block, not a scattered wrap.
- Primary dock remains usable and compact; all existing bookmark and playback tests still pass.

## Out of scope follow-ons

- Fixing prep so sentences never span pages (may still be desirable later; not required for this bugfix)
- Deep-link `/#/read/:bookId/page/:n`
