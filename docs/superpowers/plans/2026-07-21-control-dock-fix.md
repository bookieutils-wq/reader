# Control Dock Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Previous/Next page work when sentences span PDF pages, and restructure the expanded More panel into a stable labeled grid (Navigate, Speed, Follow by, Show) with bookmarks full-width below.

**Architecture:** Change `goToPage` to select the first playback range labeled for the target page (fallback: first word on/after that page). Keep the primary dock as-is. Replace free `flex-wrap` on `.control-dock__more` with a responsive CSS grid of labeled groups.

**Tech Stack:** React 19 + TypeScript + Vite, Vitest + Testing Library, existing Notebook & Chalk CSS.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-21-control-dock-fix-design.md`
- Page nav: jump to first range with `range.page === targetPage` in current highlight mode
- Fallback: first word with `word.page >= targetPage`, else last word; then `jumpToWordId`
- Primary dock unchanged: Previous page, page input/total, Play/Pause, Next page, More/Hide
- More grid groups: Navigate, Speed, Follow by, Show (Icons only under Show)
- Bookmarks: full-width below grid under divider
- Grid: 4 cols wide, 2 cols mid (~601-1100), 1 col narrow (<=600)
- Do not re-prepare textbook JSON
- Source files must be valid UTF-8 / prefer ASCII punctuation in new strings
- Commit after each task
- Run tests from `web/`: `npm test -- --run`

---

## File Structure

```text
web/src/
  lib/
    playback/usePlayback.ts     # MODIFY: goToPage by range.page
    units.ts                    # optional tiny helper; prefer keep logic in usePlayback unless reused
  components/
    ControlDock.tsx             # MODIFY: labeled Navigate/Speed groups + Show prefs nesting
    HighlightModePicker.tsx     # keep (already Follow by)
    ViewToggle.tsx              # MODIFY lightly: accept Icons only sibling OR nest prefs in ControlDock Show cell
  styles/
    global.css                  # MODIFY: more panel CSS grid
  test/
    usePlayback.test.ts         # MODIFY: cross-page sentence fixture + asserts
    ReaderComponents.test.tsx   # MODIFY: More group labels / structure
```

---

### Task 1: Fix `goToPage` for cross-page ranges

**Files:**
- Modify: `web/src/lib/playback/usePlayback.ts`
- Modify: `web/src/test/usePlayback.test.ts`

**Interfaces:**
- Consumes: existing `ranges`, `moveTo`, `jumpToWordId`, `findUnitIndexAtWord`
- Produces: `goToPage(pageNumber: number): void` with range-first semantics

- [ ] **Step 1: Write the failing cross-page test**

In `web/src/test/usePlayback.test.ts`, keep the existing `book` fixture and existing `goes to a page by jumping to that page's first word` test.

Add a second fixture and test:

```ts
const spanningBook: PreparedBook = {
  id: 'span-book',
  title: 'Span Book',
  classLabel: 'Class 1',
  language: 'en-US',
  pdfPath: '/span.pdf',
  pages: [
    { pageNumber: 1, width: 100, height: 100 },
    { pageNumber: 2, width: 100, height: 100 },
  ],
  words: [
    { id: 0, text: 'Alpha', page: 1, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 1, text: 'beta', page: 2, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 2, text: 'Gamma.', page: 2, bbox: { x: 10, y: 0, w: 10, h: 10 } },
  ],
  lines: [
    { id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Alpha' },
    { id: 1, page: 2, startWordId: 1, endWordId: 2, text: 'beta Gamma.' },
  ],
  sentences: [
    // Mirrors Tamil: one sentence labeled page 1 that still contains page-2 words
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'Alpha beta' },
    { id: 1, page: 2, startWordId: 2, endWordId: 2, text: 'Gamma.' },
  ],
};

it('goes to the first range labeled for the target page even when an earlier sentence contains that page word', () => {
  const { result } = renderHook(() => usePlayback(spanningBook, new FakeSpeechEngine()));

  expect(result.current.mode).toBe('sentence');
  expect(result.current.currentPage).toBe(1);

  act(() => result.current.goToPage(2));
  expect(result.current.currentPage).toBe(2);
  expect(result.current.currentRange?.text).toBe('Gamma.');
  expect(result.current.currentWordId).toBe(2);

  act(() => result.current.goToPage(1));
  expect(result.current.currentPage).toBe(1);
  expect(result.current.currentRange?.text).toBe('Alpha beta');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web && npm test -- --run src/test/usePlayback.test.ts`  
Expected: FAIL — after `goToPage(2)`, `currentPage` stays `1` (word 1 still inside sentence 0)

- [ ] **Step 3: Implement range-first `goToPage`**

Replace `goToPage` in `web/src/lib/playback/usePlayback.ts` with:

```ts
function goToPage(pageNumber: number): void {
  const firstPage = book.pages[0]?.pageNumber ?? 1;
  const lastPage = book.pages[book.pages.length - 1]?.pageNumber ?? 1;
  const targetPage = Math.min(Math.max(pageNumber, firstPage), lastPage);

  const rangeIndex = ranges.findIndex((range) => range.page === targetPage);
  if (rangeIndex >= 0) {
    moveTo(rangeIndex);
    return;
  }

  const firstWord =
    book.words.find((word) => word.page >= targetPage) ??
    book.words[book.words.length - 1];
  if (!firstWord) return;
  jumpToWordId(firstWord.id);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd web && npm test -- --run src/test/usePlayback.test.ts`  
Expected: PASS (including prior page test)

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/playback/usePlayback.ts web/src/test/usePlayback.test.ts
git commit -m "Fix page navigation for sentences that span PDF pages."
```

---

### Task 2: Grouped More panel grid

**Files:**
- Modify: `web/src/components/ControlDock.tsx`
- Modify: `web/src/components/ViewToggle.tsx` (only if needed to nest Icons only; prefer nesting prefs inside ControlDock Show cell without changing ViewToggle API)
- Modify: `web/src/styles/global.css`
- Modify: `web/src/test/ReaderComponents.test.tsx`

**Interfaces:**
- Consumes: existing ControlDock props unchanged
- Produces: More panel DOM structure with labeled groups `Navigate`, `Speed`, and existing Follow by / Show; bookmarks full width

- [ ] **Step 1: Write failing structure tests**

In `ReaderComponents.test.tsx`, inside the More-open test (or a new one), after clicking More controls, assert:

```ts
expect(screen.getByRole('group', { name: 'Navigate' })).toBeInTheDocument();
expect(screen.getByRole('group', { name: 'Speed' })).toBeInTheDocument();
expect(screen.getByRole('group', { name: 'Highlight mode' })).toBeInTheDocument(); // Follow by
expect(screen.getByRole('group', { name: 'Reader view' })).toBeInTheDocument(); // Show
expect(screen.getByRole('group', { name: 'Bookmarks' })).toBeInTheDocument();
```

Also assert visible labels when `showLabels` is true:

```ts
expect(screen.getByText('Navigate')).toBeInTheDocument();
expect(screen.getByText('Speed')).toBeInTheDocument();
```

Update any brittle tests that assumed prefs lived in a lone `control-dock__prefs` sibling outside Show.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd web && npm test -- --run src/test/ReaderComponents.test.tsx`  
Expected: FAIL missing Navigate/Speed group names or labels

- [ ] **Step 3: Restructure `ControlDock` More markup**

Replace the free-flowing children inside `control-dock__more` with:

```tsx
<div className="control-dock__more" id="control-dock-more">
  <div className="control-dock__more-grid">
    <div className="dock-picker" aria-label="Navigate" role="group">
      {showLabels ? <span className="dock-picker__label">Navigate</span> : null}
      <div className="dock-picker__choices control-dock__playback">
        {/* Previous / Next unit buttons unchanged */}
      </div>
    </div>

    <div className="dock-picker" aria-label="Speed" role="group">
      {showLabels ? <span className="dock-picker__label">Speed</span> : null}
      <div className="dock-picker__choices control-dock__speed">
        {/* Slow / rate / Faster unchanged */}
      </div>
    </div>

    <HighlightModePicker mode={mode} onChange={onModeChange} showLabels={showLabels} />

    <div className="control-dock__show-group">
      <ViewToggle view={view} onChange={onViewChange} showLabels={showLabels} />
      <div className="control-dock__prefs">
        {/* Icons only button unchanged */}
      </div>
    </div>
  </div>

  <div className="control-dock__bookmarks" aria-label="Bookmarks">
    {/* Save + BookmarkList unchanged */}
  </div>
</div>
```

Keep the primary dock block unchanged.

- [ ] **Step 4: Update CSS**

Replace `.control-dock__more { display: flex; flex-wrap: wrap; ... }` with:

```css
.control-dock__more {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding-bottom: 0.55rem;
  border-bottom: 2px solid rgba(232, 240, 232, 0.25);
}

.control-dock__more-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.65rem;
  align-items: start;
}

.control-dock__show-group {
  display: grid;
  gap: 0.45rem;
  justify-items: center;
}

.control-dock__bookmarks {
  width: 100%;
  display: grid;
  gap: 0.55rem;
  padding-top: 0.35rem;
  border-top: 2px solid rgba(232, 240, 232, 0.25);
}
```

In `@media (max-width: 600px)`:

```css
.control-dock__more-grid {
  grid-template-columns: 1fr;
}
```

In `@media (min-width: 601px) and (max-width: 1100px)`:

```css
.control-dock__more-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
```

Ensure `.dock-picker` inside the more grid centers content; keep `.control-dock__playback` / `__speed` as flex rows for buttons.

Remove obsolete rules that depended on free-wrapping all groups as siblings of bookmarks if they conflict.

- [ ] **Step 5: Run focused + full tests and build**

```bash
cd web && npm test -- --run && npm run build
```

Expected: all PASS; build succeeds; files are valid UTF-8.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/ControlDock.tsx web/src/styles/global.css web/src/test/ReaderComponents.test.tsx
git commit -m "Organize expanded reader controls into a labeled grid."
```

---

### Task 3: Manual smoke (no code unless broken)

**Files:** none required

- [ ] **Step 1: Smoke checklist**

From `web/`: `npm run dev`

1. Open Class 8 Tamil, Sentence mode, page 1: Next page moves indicator and highlight to page 2 content.
2. Previous page returns to page 1.
3. Expand More: Navigate / Speed / Follow by / Show align in a grid; bookmarks sit below.
4. Resize narrow: groups stack; primary dock still usable.
5. Save bookmark still works from More.

- [ ] **Step 2: If smoke finds a regression, fix with a focused commit; otherwise no commit**

---

## Self-review checklist (author)

1. **Spec coverage:** Cross-page `goToPage`, primary dock unchanged, More grid 4/2/1, bookmarks full-width, Icons only under Show, tests — Tasks 1-2.
2. **Placeholders:** None.
3. **Type consistency:** `goToPage` signature unchanged; ControlDock props unchanged.

---

## Execution handoff

Plan complete and saved to `docs/superpowers/plans/2026-07-21-control-dock-fix.md`. Two execution options:

**1. Subagent-Driven (recommended)** - fresh subagent per task, review between tasks

**2. Inline Execution** - execute in this session with checkpoints

Which approach?
