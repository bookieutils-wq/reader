# Studybook Control Dock Layout Revision - Design Spec

**Date:** 2026-07-21  
**Status:** Approved for planning  
**Product:** Fix overlapping / uneven expanded More controls by replacing the four-column strip with a 2x2 control-card grid.  
**Supersedes layout section of:** `2026-07-21-control-dock-fix-design.md` (page-nav fix remains in force; do not reopen)

## Goals

- Stop button overlap and clipping in the expanded More panel (labels mode and icons-only mode).
- Give each control group enough horizontal room for its buttons.
- Keep Navigate / Speed / Follow by / Show as clear labeled groups.
- Keep bookmarks full-width below; keep the primary page/play row unchanged.

## Non-goals

- Changing playback, page navigation, or bookmark behavior
- Redesigning the primary dock control set
- New visual theme beyond Notebook & Chalk tokens already in use

## Root cause (layout)

The More panel uses `grid-template-columns: repeat(4, minmax(0, 1fr))` inside a dock capped near ~960px wide. Each column is too narrow for intrinsic button widths (`min-width: var(--control-min)` plus labels). Button rows overflow their cells and paint over neighbors (e.g. Faster under Sentence, Word under Easy text). Icons-only mode keeps four columns, so groups look sparse and Icons only sits awkwardly under Show.

## Decisions

| Topic | Decision |
| --- | --- |
| Expanded layout | **2x2 control cards** (not 4 columns) |
| Card order | Row 1: Navigate, Speed; Row 2: Follow by, Show |
| Card chrome | Subtle chalk card: padding, light border, soft fill; group label on top |
| Icons only | Inside Show card, under the view chips, left-aligned with the card content |
| Bookmarks | Full-width row below the 2x2 grid, separated by a divider |
| Primary dock | Unchanged |
| Overflow | Buttons wrap **inside** a card only; cards never overflow into each other (`min-width: 0`, `overflow: hidden` avoided for focus outlines — use wrapping instead) |

## Approach chosen

**2x2 labeled cards**

Alternatives considered:

1. **2x2 cards (chosen)** — each group gets ~half the dock width; stable alignment; no overlap at label widths.
2. Auto-fit wrapping cards — flexible but row alignment drifts.
3. Vertical accordion — compact but extra taps for children.

## Layout structure

```text
[ More panel ]
  +----------------------+  +----------------------+
  | NAVIGATE             |  | SPEED                |
  | Previous   Next      |  | Slow  1.0x  Faster   |
  +----------------------+  +----------------------+
  +----------------------+  +----------------------+
  | FOLLOW BY            |  | SHOW                 |
  | Sentence Line Word   |  | Easy text  Book page |
  |                      |  | Icons only           |
  +----------------------+  +----------------------+
  -----------------------------------------------
  Bookmarks: Save + list (full width)

[ Primary ]
  Prev page | Page n of N | Play | Next page | More/Hide
```

### CSS rules (intent)

- `.control-dock__more-grid`: `grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem;`
- Each grid child (Navigate, Speed, HighlightModePicker, Show group): card styles via a shared class e.g. `.control-dock__card` / enhance `.dock-picker` when inside more-grid.
- `.dock-picker__choices` / playback / speed: `flex-wrap: wrap;` with consistent gap; `justify-content: center` or `flex-start` consistently (prefer **center** within the card).
- `@media (max-width: 600px)`: `grid-template-columns: 1fr;` (one card per row).
- Remove the 4-column wide breakpoint and the mid-width 2-column rule that still assumed four items in a row of four — mid and wide both use **2 columns** until mobile stacks to 1.
- Active chips (`aria-pressed`) must not use transforms that pull them out of flow over siblings; keep hover `translateY` small or disable horizontal overflow from transforms (`overflow: visible` on card, wrap so neighbors have room).

### Icons-only mode

Same 2x2 grid. Cards stay the same size; only button labels hide. Show card still contains the prefs toggle under the view chips.

## Testing

| Area | Coverage |
| --- | --- |
| `ReaderComponents.test.tsx` | Keep group landmarks (Navigate, Speed, Highlight mode, Reader view, Bookmarks); Icons only still under Show when More is open |
| Manual | Labels mode at ~900–1100px: no overlapping buttons; icons-only: even 2x2; mobile: stacked cards |

## Success criteria

- In labels mode, no control button overlaps another in the More panel at typical desktop/tablet widths.
- Icons-only More panel still uses a tidy 2x2 with Icons only inside Show.
- Primary dock and bookmarks behavior unchanged; existing tests still pass.

## Out of scope

- Changing which controls live in More vs primary
- Redesigning bookmark row internals
