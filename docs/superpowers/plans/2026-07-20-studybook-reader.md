# Studybook Reader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a browser app that preprocesses Class 8 textbook PDFs and reads them aloud with sentence/line/word highlighting, a Notebook & Chalk kid-friendly UI, and Easy text / Book page views.

**Architecture:** A Node prep CLI extracts words, lines, and sentences (with PDF coordinates) into static JSON. A Vite React TypeScript app loads that JSON, speaks via a swappable `SpeechEngine` (Web Speech API first), and keeps clean-reader and PDF views in sync. Progress and preferences live in `localStorage`.

**Tech Stack:** React 19 + TypeScript + Vite, Vitest, PDF.js (`pdfjs-dist`), `pdf-lib` (test fixtures only), Web Speech API, CSS variables (Notebook & Chalk theme).

## Global Constraints

- Selectable-text PDFs only in v1 (no OCR).
- Web Speech API behind `SpeechEngine`; no cloud TTS in v1.
- Highlight modes: `sentence` (default), `line`, `word`.
- Default view: Easy text (clean reader); toggle to Book page (PDF).
- Theme: Notebook & Chalk (lined paper + chalkboard dock).
- No auth, no database, static hosting only.
- First pipeline proof: `books/Class 8/English_2024_Edition.pdf` (240 pages; support `--max-pages` for faster iteration).
- Play rate range 0.6–1.2; default 0.9.
- Touch targets for primary controls ? 56px.
- Commit after each task.

---

## File Structure

```text
studybook/
  books/                          # source PDFs (existing)
  tools/prep/                     # book preparation CLI
    package.json                  # or root workspace scripts
    src/
      schema.ts                   # shared types (or import from app)
      extractPage.ts              # PDF.js text + bbox extraction
      groupUnits.ts               # words ? lines ? sentences
      prepareBook.ts              # orchestration + write JSON
      cli.ts                      # CLI entry
    test/
      fixtures/                   # generated tiny PDF
      groupUnits.test.ts
      extractPage.test.ts
  web/                            # Vite React app
    public/
      books/                      # copies or symlinks of PDFs for serving
      prepared/
        index.json                # library index
        class-8-english.json      # prepared book
    src/
      main.tsx
      App.tsx
      styles/
        theme.css                 # Notebook & Chalk tokens
        global.css
      types/book.ts               # PreparedBook schema
      lib/
        units.ts                  # unit navigation helpers
        progress.ts               # localStorage progress/prefs
        speech/
          SpeechEngine.ts         # interface
          WebSpeechEngine.ts      # Web Speech implementation
        playback/
          usePlayback.ts          # play/pause/next + highlight cursor
      components/
        LibraryPage.tsx
        BookTile.tsx
        ReaderPage.tsx
        CleanReader.tsx
        PdfReader.tsx
        ControlDock.tsx
        HighlightModePicker.tsx
        ViewToggle.tsx
      test/
        units.test.ts
        progress.test.ts
        WebSpeechEngine.test.ts
    index.html
    package.json
    vite.config.ts
    vitest.config.ts
  docs/superpowers/...
```

Shared types live in `web/src/types/book.ts`. The prep tool imports them via a relative path or a duplicated thin copy kept in sync — prefer importing from `web/src/types/book.ts` in the prep package to avoid drift.

---

### Task 1: Scaffold web app + Notebook & Chalk theme

**Files:**
- Create: `web/package.json`, `web/vite.config.ts`, `web/tsconfig.json`, `web/tsconfig.app.json`, `web/tsconfig.node.json`, `web/index.html`, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/styles/theme.css`, `web/src/styles/global.css`, `web/vitest.config.ts`
- Modify: root `.gitignore` (add `web/node_modules`, `web/dist`, `tools/prep/node_modules`)

**Interfaces:**
- Produces: runnable Vite app shell with CSS variables `--paper`, `--ink`, `--chalk-board`, `--chalk-text`, `--accent-play`, `--highlight`, `--tile-border`, `--margin-line`

- [ ] **Step 1: Create Vite React TypeScript app**

Run from repo root:

```bash
npm create vite@latest web -- --template react-ts
cd web && npm install && npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

- [ ] **Step 2: Add Vitest config**

Create `web/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
});
```

Create `web/src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
```

Add to `web/package.json` scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: Add Notebook & Chalk theme**

Create `web/src/styles/theme.css`:

```css
:root {
  --paper: #f7fafc;
  --paper-line: #d6e4f0;
  --margin-line: #f0a0a0;
  --ink: #1a3a5c;
  --chalk-board: #2a4a3a;
  --chalk-text: #e8f0e8;
  --accent-play: #88c8a0;
  --highlight: #f0e050;
  --tile-border: #7aa8d4;
  --tile-bg: #fffef5;
  --control-min: 56px;
  --reader-font-size: 1.35rem;
  --reader-line-height: 1.7;
  font-family: "Nunito", "Trebuchet MS", sans-serif;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

Create `web/src/styles/global.css`:

```css
@import url("https://fonts.googleapis.com/css2?family=Nunito:wght@600;800&display=swap");
@import "./theme.css";

* { box-sizing: border-box; }

body {
  margin: 0;
  color: var(--ink);
  background-color: var(--paper);
  background-image: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 27px,
    var(--paper-line) 28px
  );
  min-height: 100vh;
}

#root { min-height: 100vh; }

.app-shell {
  position: relative;
  max-width: 960px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 2rem;
}

.app-shell::before {
  content: "";
  position: fixed;
  left: max(1.25rem, calc(50% - 480px + 1.25rem));
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--margin-line);
  opacity: 0.7;
  pointer-events: none;
}

.brand {
  font-size: clamp(2rem, 5vw, 2.75rem);
  font-weight: 800;
  margin: 0 0 0.5rem;
  color: #2a5a8a;
}
```

Update `web/src/main.tsx` to import `./styles/global.css`.

Replace `web/src/App.tsx` with a temporary shell:

```tsx
export default function App() {
  return (
    <div className="app-shell">
      <h1 className="brand">Studybook</h1>
      <p>Books that read with you.</p>
    </div>
  );
}
```

- [ ] **Step 4: Verify app starts**

Run: `cd web && npm run dev`

Expected: page shows large **Studybook** title on lined-paper background with pink margin rule.

- [ ] **Step 5: Commit**

```bash
git add web .gitignore
git commit -m "scaffold Studybook web app with Notebook & Chalk theme"
```

---

### Task 2: Prepared book schema + unit navigation helpers

**Files:**
- Create: `web/src/types/book.ts`, `web/src/lib/units.ts`, `web/src/test/units.test.ts`

**Interfaces:**
- Produces:
  - Types: `BBox`, `WordUnit`, `RangeUnit`, `PreparedPage`, `PreparedBook`, `LibraryEntry`, `HighlightMode`
  - Functions:
    - `getUnitRanges(book: PreparedBook, mode: HighlightMode): RangeUnit[]`
    - `findUnitIndexAtWord(ranges: RangeUnit[], wordId: number): number`
    - `wordsForRange(book: PreparedBook, range: RangeUnit): WordUnit[]`

- [ ] **Step 1: Write failing unit tests**

Create `web/src/types/book.ts` first with types only (needed by tests), then `web/src/test/units.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { PreparedBook, RangeUnit, WordUnit } from '../types/book';
import { findUnitIndexAtWord, getUnitRanges, wordsForRange } from '../lib/units';

function word(id: number, text: string, page = 1): WordUnit {
  return { id, text, page, bbox: { x: id * 10, y: 100, w: 8, h: 12 } };
}

const book: PreparedBook = {
  id: 'demo',
  title: 'Demo',
  classLabel: 'Class 8',
  language: 'en-IN',
  pdfPath: '/books/demo.pdf',
  pages: [{ pageNumber: 1, width: 600, height: 800 }],
  words: [
    word(0, 'Hello'),
    word(1, 'world.'),
    word(2, 'Next'),
    word(3, 'line'),
  ],
  lines: [
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'Hello world.' },
    { id: 1, page: 1, startWordId: 2, endWordId: 3, text: 'Next line' },
  ],
  sentences: [
    { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'Hello world.' },
    { id: 1, page: 1, startWordId: 2, endWordId: 3, text: 'Next line' },
  ],
};

describe('getUnitRanges', () => {
  it('returns sentences for sentence mode', () => {
    expect(getUnitRanges(book, 'sentence')).toHaveLength(2);
  });

  it('returns one range per word for word mode', () => {
    const ranges = getUnitRanges(book, 'word');
    expect(ranges).toHaveLength(4);
    expect(ranges[0]).toMatchObject({ startWordId: 0, endWordId: 0, text: 'Hello' });
  });
});

describe('findUnitIndexAtWord', () => {
  it('finds the sentence containing a word', () => {
    const ranges = getUnitRanges(book, 'sentence');
    expect(findUnitIndexAtWord(ranges, 2)).toBe(1);
  });
});

describe('wordsForRange', () => {
  it('slices inclusive word ids', () => {
    const range: RangeUnit = book.sentences[0];
    expect(wordsForRange(book, range).map((w) => w.text)).toEqual(['Hello', 'world.']);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd web && npm test -- src/test/units.test.ts`

Expected: FAIL (cannot resolve `../lib/units` or exports missing).

- [ ] **Step 3: Implement types + helpers**

`web/src/types/book.ts`:

```ts
export type HighlightMode = 'sentence' | 'line' | 'word';

export interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WordUnit {
  id: number;
  text: string;
  page: number;
  bbox: BBox;
}

export interface RangeUnit {
  id: number;
  page: number;
  startWordId: number;
  endWordId: number;
  text: string;
}

export interface PreparedPage {
  pageNumber: number;
  width: number;
  height: number;
}

export interface PreparedBook {
  id: string;
  title: string;
  classLabel: string;
  language: string;
  pdfPath: string;
  pages: PreparedPage[];
  words: WordUnit[];
  lines: RangeUnit[];
  sentences: RangeUnit[];
}

export interface LibraryEntry {
  id: string;
  title: string;
  classLabel: string;
  language: string;
  preparedPath: string;
}
```

`web/src/lib/units.ts`:

```ts
import type { HighlightMode, PreparedBook, RangeUnit, WordUnit } from '../types/book';

export function getUnitRanges(book: PreparedBook, mode: HighlightMode): RangeUnit[] {
  if (mode === 'sentence') return book.sentences;
  if (mode === 'line') return book.lines;
  return book.words.map((w) => ({
    id: w.id,
    page: w.page,
    startWordId: w.id,
    endWordId: w.id,
    text: w.text,
  }));
}

export function findUnitIndexAtWord(ranges: RangeUnit[], wordId: number): number {
  const idx = ranges.findIndex((r) => wordId >= r.startWordId && wordId <= r.endWordId);
  return idx === -1 ? 0 : idx;
}

export function wordsForRange(book: PreparedBook, range: RangeUnit): WordUnit[] {
  return book.words.filter((w) => w.id >= range.startWordId && w.id <= range.endWordId);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd web && npm test -- src/test/units.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/src/types/book.ts web/src/lib/units.ts web/src/test/units.test.ts
git commit -m "add prepared book schema and unit navigation helpers"
```

---

### Task 3: Prep tool — group lines and sentences

**Files:**
- Create: `tools/prep/package.json`, `tools/prep/tsconfig.json`, `tools/prep/src/groupUnits.ts`, `tools/prep/test/groupUnits.test.ts`

**Interfaces:**
- Consumes: `WordUnit` shape `{ id, text, page, bbox }`
- Produces:
  - `groupLines(words: WordUnit[], yTolerance?: number): RangeUnit[]`
  - `groupSentences(words: WordUnit[]): RangeUnit[]`

- [ ] **Step 1: Scaffold prep package**

```bash
mkdir -p tools/prep/src tools/prep/test
cd tools/prep && npm init -y
npm install -D typescript vitest tsx @types/node
npm install pdfjs-dist pdf-lib
```

Set `"type": "module"` in `tools/prep/package.json` and scripts:

```json
"test": "vitest run",
"prepare-book": "tsx src/cli.ts"
```

- [ ] **Step 2: Write failing tests for grouping**

`tools/prep/test/groupUnits.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { groupLines, groupSentences } from '../src/groupUnits';

const words = [
  { id: 0, text: 'Once', page: 1, bbox: { x: 10, y: 200, w: 20, h: 12 } },
  { id: 1, text: 'upon', page: 1, bbox: { x: 35, y: 201, w: 20, h: 12 } },
  { id: 2, text: 'a', page: 1, bbox: { x: 60, y: 200, w: 10, h: 12 } },
  { id: 3, text: 'time.', page: 1, bbox: { x: 75, y: 200, w: 24, h: 12 } },
  { id: 4, text: 'Later', page: 1, bbox: { x: 10, y: 170, w: 24, h: 12 } },
  { id: 5, text: 'on.', page: 1, bbox: { x: 40, y: 170, w: 16, h: 12 } },
];

describe('groupLines', () => {
  it('groups words with similar y into one line (PDF y up)', () => {
    const lines = groupLines(words);
    expect(lines).toHaveLength(2);
    expect(lines[0].text).toBe('Once upon a time.');
    expect(lines[1].text).toBe('Later on.');
  });
});

describe('groupSentences', () => {
  it('splits on sentence-ending punctuation', () => {
    const sentences = groupSentences(words);
    expect(sentences.map((s) => s.text)).toEqual(['Once upon a time.', 'Later on.']);
  });
});
```

- [ ] **Step 3: Run tests — expect fail**

Run: `cd tools/prep && npm test`

Expected: FAIL module not found / exports missing.

- [ ] **Step 4: Implement grouping**

`tools/prep/src/groupUnits.ts`:

```ts
export interface BBox { x: number; y: number; w: number; h: number }
export interface WordUnit { id: number; text: string; page: number; bbox: BBox }
export interface RangeUnit {
  id: number;
  page: number;
  startWordId: number;
  endWordId: number;
  text: string;
}

export function groupLines(words: WordUnit[], yTolerance = 4): RangeUnit[] {
  if (words.length === 0) return [];
  const byPage = new Map<number, WordUnit[]>();
  for (const w of words) {
    const list = byPage.get(w.page) ?? [];
    list.push(w);
    byPage.set(w.page, list);
  }

  const lines: RangeUnit[] = [];
  let lineId = 0;
  for (const [, pageWords] of [...byPage.entries()].sort((a, b) => a[0] - b[0])) {
    const sorted = [...pageWords].sort((a, b) => b.bbox.y - a.bbox.y || a.bbox.x - b.bbox.x);
    let current: WordUnit[] = [];
    let currentY = sorted[0]?.bbox.y ?? 0;

    const flush = () => {
      if (!current.length) return;
      const ordered = [...current].sort((a, b) => a.bbox.x - b.bbox.x);
      lines.push({
        id: lineId++,
        page: ordered[0].page,
        startWordId: Math.min(...ordered.map((w) => w.id)),
        endWordId: Math.max(...ordered.map((w) => w.id)),
        text: ordered.map((w) => w.text).join(' '),
      });
      current = [];
    };

    for (const w of sorted) {
      if (current.length && Math.abs(w.bbox.y - currentY) > yTolerance) {
        flush();
        currentY = w.bbox.y;
      }
      if (!current.length) currentY = w.bbox.y;
      current.push(w);
    }
    flush();
  }
  return lines;
}

export function groupSentences(words: WordUnit[]): RangeUnit[] {
  const sentences: RangeUnit[] = [];
  let start = 0;
  let id = 0;
  const enders = /[.!?…]["')\]]*$/;

  for (let i = 0; i < words.length; i++) {
    const isLast = i === words.length - 1;
    if (enders.test(words[i].text) || isLast) {
      const slice = words.slice(start, i + 1);
      if (slice.length) {
        sentences.push({
          id: id++,
          page: slice[0].page,
          startWordId: slice[0].id,
          endWordId: slice[slice.length - 1].id,
          text: slice.map((w) => w.text).join(' '),
        });
      }
      start = i + 1;
    }
  }
  return sentences;
}
```

Note: PDF user-space Y increases upward; higher `y` is visually higher on the page. Sort lines top-to-bottom by descending `y`.

- [ ] **Step 5: Run tests — expect pass**

Run: `cd tools/prep && npm test`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add tools/prep
git commit -m "add prep unit grouping for lines and sentences"
```

---

### Task 4: Prep tool — extract words from PDF pages

**Files:**
- Create: `tools/prep/src/extractPage.ts`, `tools/prep/test/extractPage.test.ts`, `tools/prep/test/makeFixturePdf.ts`

**Interfaces:**
- Produces: `extractPageWords(pdfPath: string, pageNumber: number): Promise<{ width: number; height: number; words: Omit<WordUnit, 'id'>[] }>`
- Word order: reading order approximation — sort by descending y bands then ascending x

- [ ] **Step 1: Write fixture PDF helper + failing extraction test**

`tools/prep/test/makeFixturePdf.ts`:

```ts
import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';

export async function writeFixturePdf(outPath: string): Promise<void> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 300]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Hello world. Next sentence.', {
    x: 50,
    y: 200,
    size: 14,
    font,
  });
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, await doc.save());
}
```

`tools/prep/test/extractPage.test.ts`:

```ts
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { extractPageWords } from '../src/extractPage';
import { writeFixturePdf } from './makeFixturePdf';

const fixture = path.resolve('test/fixtures/hello.pdf');

beforeAll(async () => {
  await writeFixturePdf(fixture);
});

describe('extractPageWords', () => {
  it('extracts selectable words with bounding boxes', async () => {
    const result = await extractPageWords(fixture, 1);
    expect(result.width).toBeGreaterThan(0);
    expect(result.words.length).toBeGreaterThanOrEqual(4);
    expect(result.words.map((w) => w.text).join(' ')).toContain('Hello');
    expect(result.words[0].bbox.w).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test — expect fail**

Run: `cd tools/prep && npm test -- test/extractPage.test.ts`

Expected: FAIL missing `extractPage`.

- [ ] **Step 3: Implement PDF.js extraction**

`tools/prep/src/extractPage.ts`:

```ts
import fs from 'node:fs/promises';
import { getDocument, type TextItem } from 'pdfjs-dist/legacy/build/pdf.mjs';

export async function extractPageWords(pdfPath: string, pageNumber: number) {
  const data = new Uint8Array(await fs.readFile(pdfPath));
  const pdf = await getDocument({ data, useSystemFonts: true }).promise;
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();

  const raw: { text: string; x: number; y: number; w: number; h: number }[] = [];

  for (const item of content.items as TextItem[]) {
    if (!('str' in item) || !item.str.trim()) continue;
    const [, , , , e, f] = item.transform; // e=x, f=y
    const w = item.width ?? 0;
    const h = item.height ?? Math.abs(item.transform[3]) || 12;
    // Split on spaces while distributing width roughly
    const parts = item.str.split(/(\s+)/).filter((p) => p.trim().length > 0);
    if (parts.length <= 1) {
      raw.push({ text: item.str.trim(), x: e, y: f, w, h });
      continue;
    }
    let offset = 0;
    const totalChars = parts.reduce((n, p) => n + p.length, 0) || 1;
    for (const part of parts) {
      const partW = (w * part.length) / totalChars;
      raw.push({ text: part, x: e + offset, y: f, w: partW, h });
      offset += partW + (w / totalChars); // crude gap
    }
  }

  raw.sort((a, b) => b.y - a.y || a.x - b.x);

  return {
    width: viewport.width,
    height: viewport.height,
    words: raw.map((r) => ({
      text: r.text,
      page: pageNumber,
      bbox: { x: r.x, y: r.y, w: r.w, h: r.h },
    })),
  };
}
```

If `pdfjs-dist` import path differs for the installed version, adjust to the documented legacy build entry for Node.

- [ ] **Step 4: Run tests — expect pass**

Run: `cd tools/prep && npm test`

Expected: PASS (both grouping + extract).

- [ ] **Step 5: Commit**

```bash
git add tools/prep
git commit -m "extract PDF page words with bounding boxes"
```

---

### Task 5: Prep CLI — prepare a book + library index

**Files:**
- Create: `tools/prep/src/prepareBook.ts`, `tools/prep/src/cli.ts`
- Create (generated, commit): `web/public/prepared/index.json`, `web/public/prepared/class-8-english.json` (after run)
- Create: symlink or copy PDF into `web/public/books/Class 8/English_2024_Edition.pdf`

**Interfaces:**
- Produces: `prepareBook(options): Promise<PreparedBook>`
- CLI: `npm run prepare-book -- --pdf "..." --id class-8-english --title "English" --lang en-IN --out ../../web/public/prepared --max-pages 15`

- [ ] **Step 1: Implement prepareBook + CLI**

`tools/prep/src/prepareBook.ts`:

```ts
import fs from 'node:fs/promises';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractPageWords } from './extractPage';
import { groupLines, groupSentences, type WordUnit } from './groupUnits';

export interface PrepareOptions {
  pdfPath: string;
  id: string;
  title: string;
  classLabel: string;
  language: string;
  publicPdfPath: string; // path used by the web app, e.g. /books/Class%208/English_2024_Edition.pdf
  outDir: string;
  maxPages?: number;
}

export async function prepareBook(opts: PrepareOptions) {
  const data = new Uint8Array(await fs.readFile(opts.pdfPath));
  const pdf = await getDocument({ data, useSystemFonts: true }).promise;
  const pageCount = Math.min(pdf.numPages, opts.maxPages ?? pdf.numPages);

  const pages = [];
  const words: WordUnit[] = [];
  let nextId = 0;

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    const extracted = await extractPageWords(opts.pdfPath, pageNumber);
    pages.push({
      pageNumber,
      width: extracted.width,
      height: extracted.height,
    });
    for (const w of extracted.words) {
      words.push({ id: nextId++, ...w });
    }
  }

  const book = {
    id: opts.id,
    title: opts.title,
    classLabel: opts.classLabel,
    language: opts.language,
    pdfPath: opts.publicPdfPath,
    pages,
    words,
    lines: groupLines(words),
    sentences: groupSentences(words),
  };

  await fs.mkdir(opts.outDir, { recursive: true });
  const outFile = path.join(opts.outDir, `${opts.id}.json`);
  await fs.writeFile(outFile, JSON.stringify(book));

  const indexPath = path.join(opts.outDir, 'index.json');
  let index: unknown[] = [];
  try {
    index = JSON.parse(await fs.readFile(indexPath, 'utf8'));
    if (!Array.isArray(index)) index = [];
  } catch {
    index = [];
  }
  const entry = {
    id: book.id,
    title: book.title,
    classLabel: book.classLabel,
    language: book.language,
    preparedPath: `/prepared/${book.id}.json`,
  };
  index = [...index.filter((e: { id?: string }) => e.id !== book.id), entry];
  await fs.writeFile(indexPath, JSON.stringify(index, null, 2));

  return book;
}
```

`tools/prep/src/cli.ts`:

```ts
import path from 'node:path';
import { prepareBook } from './prepareBook';

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1];
}

const pdf = arg('pdf');
if (!pdf) {
  console.error('Usage: --pdf <path> --id <id> --title <title> --lang <bcp47> --out <dir> [--max-pages N]');
  process.exit(1);
}

const maxPagesRaw = arg('max-pages');
await prepareBook({
  pdfPath: path.resolve(pdf),
  id: arg('id', 'book')!,
  title: arg('title', 'Book')!,
  classLabel: arg('class', 'Class 8')!,
  language: arg('lang', 'en-IN')!,
  publicPdfPath: arg('public-pdf', `/books/${path.basename(pdf)}`)!,
  outDir: path.resolve(arg('out', '../../web/public/prepared')!),
  maxPages: maxPagesRaw ? Number(maxPagesRaw) : undefined,
});

console.log('Prepared', arg('id'));
```

- [ ] **Step 2: Expose PDFs to the web app**

```bash
mkdir -p "web/public/books/Class 8"
ln -sf "$(pwd)/books/Class 8/English_2024_Edition.pdf" \
  "web/public/books/Class 8/English_2024_Edition.pdf"
```

(On systems where symlinks are awkward for deploy, copy instead.)

- [ ] **Step 3: Prepare first 15 pages of English (fast proof)**

```bash
cd tools/prep && npm run prepare-book -- \
  --pdf "../../books/Class 8/English_2024_Edition.pdf" \
  --id class-8-english \
  --title "English" \
  --class "Class 8" \
  --lang en-IN \
  --public-pdf "/books/Class%208/English_2024_Edition.pdf" \
  --out "../../web/public/prepared" \
  --max-pages 15
```

Expected: writes `web/public/prepared/class-8-english.json` and updates `index.json`. JSON contains `words`, `lines`, `sentences`.

- [ ] **Step 4: Spot-check JSON**

```bash
node -e "const b=require('../../web/public/prepared/class-8-english.json'); console.log(b.pages.length, b.words.length, b.sentences.length, b.words.slice(0,8).map(w=>w.text))"
```

Run from `tools/prep`. Expected: 15 pages, many words, printable sample text.

- [ ] **Step 5: Commit**

```bash
git add tools/prep web/public/prepared web/public/books
git commit -m "add prep CLI and prepare Class 8 English sample pages"
```

---

### Task 6: Progress + preferences storage

**Files:**
- Create: `web/src/lib/progress.ts`, `web/src/test/progress.test.ts`

**Interfaces:**
- Produces:
  - `ReaderPrefs { mode: HighlightMode; rate: number; view: 'easy' | 'book' }`
  - `BookProgress { bookId: string; wordId: number; updatedAt: number }`
  - `loadPrefs()`, `savePrefs(p)`, `loadProgress(bookId)`, `saveProgress(p)`, defaults: mode=`sentence`, rate=`0.9`, view=`easy`

- [ ] **Step 1: Write failing tests**

```ts
import { beforeEach, describe, expect, it } from 'vitest';
import { loadPrefs, loadProgress, savePrefs, saveProgress } from '../lib/progress';

beforeEach(() => localStorage.clear());

describe('prefs', () => {
  it('returns defaults then round-trips', () => {
    expect(loadPrefs()).toEqual({ mode: 'sentence', rate: 0.9, view: 'easy' });
    savePrefs({ mode: 'line', rate: 0.7, view: 'book' });
    expect(loadPrefs().mode).toBe('line');
  });
});

describe('progress', () => {
  it('stores word cursor per book', () => {
    expect(loadProgress('class-8-english')).toBeNull();
    saveProgress({ bookId: 'class-8-english', wordId: 42, updatedAt: 1 });
    expect(loadProgress('class-8-english')?.wordId).toBe(42);
  });
});
```

- [ ] **Step 2: Run — expect fail**

`cd web && npm test -- src/test/progress.test.ts`

- [ ] **Step 3: Implement**

```ts
import type { HighlightMode } from '../types/book';

export type ReaderView = 'easy' | 'book';

export interface ReaderPrefs {
  mode: HighlightMode;
  rate: number;
  view: ReaderView;
}

export interface BookProgress {
  bookId: string;
  wordId: number;
  updatedAt: number;
}

const PREFS_KEY = 'studybook.prefs';
const progressKey = (id: string) => `studybook.progress.${id}`;

const DEFAULT_PREFS: ReaderPrefs = { mode: 'sentence', rate: 0.9, view: 'easy' };

export function loadPrefs(): ReaderPrefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: ReaderPrefs): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export function loadProgress(bookId: string): BookProgress | null {
  try {
    const raw = localStorage.getItem(progressKey(bookId));
    return raw ? (JSON.parse(raw) as BookProgress) : null;
  } catch {
    return null;
  }
}

export function saveProgress(progress: BookProgress): void {
  localStorage.setItem(progressKey(progress.bookId), JSON.stringify(progress));
}
```

Clamp rate to `[0.6, 1.2]` inside `savePrefs`.

- [ ] **Step 4: Run — expect pass + commit**

```bash
cd web && npm test -- src/test/progress.test.ts
git add web/src/lib/progress.ts web/src/test/progress.test.ts
git commit -m "persist reader prefs and book progress in localStorage"
```

---

### Task 7: SpeechEngine (Web Speech)

**Files:**
- Create: `web/src/lib/speech/SpeechEngine.ts`, `web/src/lib/speech/WebSpeechEngine.ts`, `web/src/test/WebSpeechEngine.test.ts`

**Interfaces:**
- Produces:

```ts
export interface SpeakOptions {
  text: string;
  lang: string;
  rate: number;
  onBoundary?: (charIndex: number) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface SpeechEngine {
  speak(options: SpeakOptions): void;
  pause(): void;
  resume(): void;
  cancel(): void;
  getIsSpeaking(): boolean;
}
```

- [ ] **Step 1: Write tests with a mock `window.speechSynthesis`**

Stub `speechSynthesis` + `SpeechSynthesisUtterance` in the test file; assert `speak` sets `lang`/`rate`, `cancel` called on `cancel()`, and `onend` fires `onEnd`.

- [ ] **Step 2: Implement interface + `WebSpeechEngine`**

Select voice: prefer voice whose `lang` starts with book language prefix (`en`, `ta`); else default voice.

Map utterance `boundary` events (when `name === 'word'`) to `onBoundary(charIndex)`.

- [ ] **Step 3: Tests pass + commit**

```bash
git add web/src/lib/speech web/src/test/WebSpeechEngine.test.ts
git commit -m "add WebSpeechEngine behind SpeechEngine interface"
```

---

### Task 8: Playback hook

**Files:**
- Create: `web/src/lib/playback/usePlayback.ts`, `web/src/test/usePlayback.test.ts`

**Interfaces:**
- Consumes: `PreparedBook`, `SpeechEngine`, `getUnitRanges`, prefs
- Produces hook API:

```ts
usePlayback(book, engine) => {
  mode, setMode,
  rate, slower, faster,
  view, setView,
  unitIndex, currentRange, currentWordId,
  isPlaying,
  play, pause, next, prev,
  jumpToWordId(wordId: number)
}
```

Behavior:
- `play()` speaks `currentRange.text`; on end, advances to next unit and continues while still playing.
- `pause()` cancels/pauses engine and freezes `unitIndex`.
- `next`/`prev` move by one unit; if playing, restart speech for new unit.
- Persist `wordId` (= `currentRange.startWordId`) via `saveProgress` on change.
- Restore `unitIndex` from `loadProgress` on mount.
- Word mode: if boundary events arrive, optionally refine highlight to the active word within the spoken unit; if not, keep whole-word units (already one word each).

- [ ] **Step 1: Write hook tests with a fake SpeechEngine recording speak/cancel calls**

- [ ] **Step 2: Implement hook**

- [ ] **Step 3: Pass + commit**

```bash
git commit -m "add playback hook for play/pause/next with highlight cursor"
```

---

### Task 9: Library page (kid UI)

**Files:**
- Create: `web/src/components/LibraryPage.tsx`, `web/src/components/BookTile.tsx`
- Modify: `web/src/App.tsx`

**Interfaces:**
- Loads `/prepared/index.json`
- Navigates to reader via React state or simple hash route `#/read/:bookId`

- [ ] **Step 1: Style BookTile as dashed index-card on notebook paper; brand hero “Studybook”**

- [ ] **Step 2: LibraryPage fetches index and renders tiles**

- [ ] **Step 3: Manual check in browser — tiles for English appear**

- [ ] **Step 4: Commit**

```bash
git commit -m "add Notebook & Chalk library page"
```

---

### Task 10: Clean reader + control dock

**Files:**
- Create: `web/src/components/CleanReader.tsx`, `web/src/components/ControlDock.tsx`, `web/src/components/HighlightModePicker.tsx`, `web/src/components/ViewToggle.tsx`, `web/src/components/ReaderPage.tsx`
- Modify: `web/src/App.tsx`, `web/src/styles/global.css`

**Interfaces:**
- `CleanReader` renders page-grouped text; wraps each word in `<span data-word-id>` ; applies `.is-active` background `var(--highlight)` for words in `currentRange`.
- Click word ? `jumpToWordId`.
- Auto-scroll active unit into view (`scrollIntoView({ block: 'center' })`) unless reduced motion.
- `ControlDock`: chalkboard bar with Play/Pause (?56px), Slow, Faster, Prev, Next, mode chips, view toggle labels **Easy text** / **Book page**.

- [ ] **Step 1: Build ControlDock + pickers with accessible buttons (`aria-label`, visible text)**

- [ ] **Step 2: Build CleanReader highlight rendering**

- [ ] **Step 3: ReaderPage loads prepared JSON + wires `usePlayback` + `WebSpeechEngine`**

- [ ] **Step 4: Manual test in Chrome — sentence highlight advances with speech**

- [ ] **Step 5: Commit**

```bash
git commit -m "add clean reader and kid-friendly control dock"
```

---

### Task 11: PDF Book page view + highlight overlay

**Files:**
- Create: `web/src/components/PdfReader.tsx`
- Modify: `web/src/components/ReaderPage.tsx`, `web/package.json` (add `pdfjs-dist`)

**Interfaces:**
- Renders current page of `book.pdfPath` with PDF.js canvas.
- Overlay absolutely positioned boxes for words in `currentRange`, converting PDF bbox ? CSS pixels using page viewport scale. Remember PDF y origin is bottom-left:

```ts
const cssY = pageHeightCss - (bbox.y + bbox.h) * scale;
const cssX = bbox.x * scale;
```

- Same ControlDock shared; toggling view does not reset `unitIndex`.

- [ ] **Step 1: Install pdfjs-dist in web and copy worker to public or use Vite worker URL**

- [ ] **Step 2: Implement PdfReader overlay**

- [ ] **Step 3: Manual test — Easy text ? Book page keeps place; highlight visible on PDF**

- [ ] **Step 4: Commit**

```bash
git commit -m "add PDF book page view with synced highlight overlay"
```

---

### Task 12: Finish remaining Class 8 books + full English prep

**Files:**
- Generate: prepared JSON for Math, Science, Social Science, Tamil, PE (and full English without `--max-pages`)
- Symlink/copy PDFs under `web/public/books/Class 8/`
- Update `web/public/prepared/index.json`
- Modify: root `README.md` with how to run prep + `npm run dev`

- [ ] **Step 1: Prep each PDF** (Tamil uses `--lang ta-IN`)

Example:

```bash
cd tools/prep
for spec in \
  "Mathematics_English_2025_Edition.pdf|class-8-math|Mathematics|en-IN" \
  "Science_English_2024_Edition.pdf|class-8-science|Science|en-IN" \
  "Social_Science_English_2025_Edition.pdf|class-8-social|Social Science|en-IN" \
  "Tamil_2025_Edition.pdf|class-8-tamil|Tamil|ta-IN" \
  "Physical_Education-Tr.Resource_Book_English.pdf|class-8-pe|Physical Education|en-IN"
do
  IFS='|' read -r file id title lang <<< "$spec"
  npm run prepare-book -- \
    --pdf "../../books/Class 8/$file" \
    --id "$id" --title "$title" --class "Class 8" --lang "$lang" \
    --public-pdf "/books/Class%208/$(python3 -c "import urllib.parse; print(urllib.parse.quote('''$file'''))")" \
    --out "../../web/public/prepared"
done

# Full English (long-running)
npm run prepare-book -- \
  --pdf "../../books/Class 8/English_2024_Edition.pdf" \
  --id class-8-english --title English --class "Class 8" --lang en-IN \
  --public-pdf "/books/Class%208/English_2024_Edition.pdf" \
  --out "../../web/public/prepared"
```

- [ ] **Step 2: Write README with run instructions**

- [ ] **Step 3: End-to-end smoke checklist**

  - Library shows all books
  - Play / Pause / Slow / Faster work
  - Sentence / Line / Word modes switch
  - Easy text ? Book page keeps position
  - Reload restores progress
  - Tamil book requests `ta` voice when available

- [ ] **Step 4: Commit**

```bash
git add web/public/prepared web/public/books README.md
git commit -m "prepare remaining Class 8 books and document how to run Studybook"
```

---

## Spec coverage checklist

| Spec requirement | Task |
| --- | --- |
| Prep tool extracts words/lines/sentences + coords | 3–5 |
| Library of prepared books | 9, 12 |
| Clean reader default | 10 |
| PDF Book page view | 11 |
| Play / Pause / Speed / Prev / Next | 8, 10 |
| Sentence / Line / Word modes | 2, 8, 10 |
| Web Speech behind interface | 7 |
| localStorage progress/prefs | 6 |
| Notebook & Chalk kid UI | 1, 9, 10 |
| First prove English then batch | 5, 12 |
| No auth / static hosting | all |

## Placeholder / consistency review

- Schema field names fixed in Task 2 (`PreparedBook`, `RangeUnit`, etc.) and reused everywhere.
- Rate defaults 0.9, clamp 0.6–1.2 aligned with spec.
- View labels **Easy text** / **Book page** match spec.
- No TBD steps left; worker URL and pdfjs import path may need a one-line adjust for the exact `pdfjs-dist` version installed — verify against that package’s README during Task 4/11.
