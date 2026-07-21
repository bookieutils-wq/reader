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
  const enders = /[.!?\u2026]["')\]]*$/;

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
