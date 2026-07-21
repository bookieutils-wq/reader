# Control Dock 2x2 Chalk Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop More-panel button overlap by switching from a 4-column strip to a 2x2 Classic Chalk card grid while keeping primary dock and bookmark behavior unchanged.

**Architecture:** Keep existing ControlDock group structure (Navigate, Speed, Follow by, Show, Bookmarks). Change CSS so `.control-dock__more-grid` is always 2 columns (1 on mobile), and give each cell soft chalk inset card chrome. Add `flex-wrap` inside cards so buttons wrap within a cell instead of overflowing neighbors.

**Tech Stack:** React 19 + TypeScript + Vite, Vitest + Testing Library, existing Notebook & Chalk CSS variables.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-21-control-dock-layout-revision-design.md`
- Layout: 2x2 cards (Navigate | Speed / Follow by | Show); bookmarks full-width below
- Theme: Classic Chalk Cards only (dark board + `rgba(0,0,0,0.14)` inset cards)
- Primary dock unchanged
- Do not change playback, `goToPage`, or bookmark APIs
- Mid and wide breakpoints both use 2 columns; mobile (<=600px) stacks to 1
- Valid UTF-8 / ASCII punctuation in source
- Commit after each task
- Run from `web/`: `npm test -- --run`

---

## File Structure

```text
web/src/
  components/ControlDock.tsx   # MODIFY: add control-dock__card class on More cells
  styles/global.css            # MODIFY: 2-col grid + chalk card chrome + wrap
  test/ReaderComponents.test.tsx  # MODIFY: assert card classes / Show contains Icons only
```

---

### Task 1: 2x2 Classic Chalk card grid

**Files:**
- Modify: `web/src/components/ControlDock.tsx`
- Modify: `web/src/styles/global.css`
- Modify: `web/src/test/ReaderComponents.test.tsx`

**Interfaces:**
- Consumes: existing ControlDock props and group landmarks
- Produces: More grid cells with class `control-dock__card` (in addition to existing classes); CSS 2-column chalk cards

- [ ] **Step 1: Write the failing structure assertions**

In `web/src/test/ReaderComponents.test.tsx`, in the test that opens More, after existing group checks, add:

```ts
const more = screen.getByLabelText('Reading controls').querySelector('.control-dock__more-grid');
expect(more).not.toBeNull();
expect(more!.querySelectorAll('.control-dock__card')).toHaveLength(4);

const showGroup = screen.getByRole('group', { name: 'Reader view' }).closest('.control-dock__card');
expect(showGroup).not.toBeNull();
expect(showGroup!.contains(screen.getByRole('button', { name: 'Icons only' }))).toBe(true);
```

Keep existing Navigate / Speed / Highlight mode / Reader view / Bookmarks assertions.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web && npm test -- --run src/test/ReaderComponents.test.tsx`  
Expected: FAIL — no `.control-dock__card` elements (or wrong count)

- [ ] **Step 3: Add card class in `ControlDock.tsx`**

On the four More grid cells, include `control-dock__card`:

1. Navigate root: `className="dock-picker control-dock__card"`
2. Speed root: `className="dock-picker control-dock__card"`
3. Wrap `HighlightModePicker` in `<div className="control-dock__card">...</div>` **or** pass a className prop — prefer wrapper to avoid changing HighlightModePicker API:

```tsx
<div className="control-dock__card">
  <HighlightModePicker mode={mode} onChange={onModeChange} showLabels={showLabels} />
</div>
```

4. Show group: `className="control-dock__show-group control-dock__card"`

Do not change primary dock or bookmarks markup beyond what's needed for classes.

- [ ] **Step 4: Update CSS to 2x2 chalk cards**

Replace the More-grid rules in `web/src/styles/global.css` with:

```css
.control-dock__more-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  align-items: stretch;
}

.control-dock__card {
  min-width: 0;
  display: grid;
  gap: 0.45rem;
  justify-items: center;
  align-content: start;
  padding: 0.75rem;
  background: rgba(0, 0, 0, 0.14);
  border: 1px solid rgba(232, 240, 232, 0.28);
  border-radius: 9px;
}

.control-dock__more-grid .dock-picker {
  width: 100%;
  justify-items: center;
}

.control-dock__show-group {
  display: grid;
  gap: 0.45rem;
  justify-items: center;
  width: 100%;
}

.control-dock__playback,
.control-dock__speed,
.control-dock__prefs,
.dock-picker__choices {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  align-items: center;
  justify-content: center;
  max-width: 100%;
}
```

In `@media (max-width: 600px)` keep:

```css
.control-dock__more-grid {
  grid-template-columns: 1fr;
}
```

In `@media (min-width: 601px) and (max-width: 1100px)` **remove** any override that set 2 columns only there if the base is already 2 columns (leave empty or delete the more-grid rule from that media block). Do not restore 4 columns anywhere.

Optionally reduce hover lift on dock buttons inside more panel if needed:

```css
.control-dock__more .dock-button:hover,
.control-dock__more .dock-chip:hover,
.control-dock__more .dock-button:focus-visible,
.control-dock__more .dock-chip:focus-visible {
  transform: translateY(-1px);
}
```

- [ ] **Step 5: Run full tests and build**

```bash
cd web && npm test -- --run && npm run build
```

Expected: all PASS; build succeeds.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/ControlDock.tsx web/src/styles/global.css web/src/test/ReaderComponents.test.tsx
git commit -m "Use a 2x2 chalk card grid for expanded reader controls."
```

---

### Task 2: Manual smoke

**Files:** none required

- [ ] **Step 1: Smoke checklist**

From `web/`: `npm run dev`

1. Open a book, expand More with labels: 2x2 inset chalk cards; no button overlap at desktop width.
2. Toggle Icons only: still 2x2; Icons only remains in Show card.
3. Narrow viewport: cards stack to one column; primary dock still usable.
4. Save bookmark / page nav / play still work.

- [ ] **Step 2: Fix only if smoke finds a regression; otherwise no commit**

---

## Self-review checklist (author)

1. **Spec coverage:** 2x2 grid, Classic Chalk inset cards, wrap inside cards, mobile 1-col, primary/bookmarks unchanged — Task 1.
2. **Placeholders:** None.
3. **Consistency:** Card class on all four cells; no 4-column CSS left.

---

## Execution handoff

Plan complete and saved to `docs/superpowers/plans/2026-07-21-control-dock-layout-revision.md`. Two execution options:

**1. Subagent-Driven (recommended)** - fresh subagent per task, review between tasks

**2. Inline Execution** - execute in this session with checkpoints

Which approach?
