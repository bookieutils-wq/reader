import fs from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { WordUnit } from './groupUnits.js';

export interface ExtractedPage {
  width: number;
  height: number;
  words: Omit<WordUnit, 'id'>[];
}

export async function extractPageWords(
  pdfPath: string,
  pageNumber: number,
): Promise<ExtractedPage> {
  const data = new Uint8Array(await fs.readFile(pdfPath));
  const pdf = await getDocument({ data, useSystemFonts: true }).promise;
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();

  const raw: Array<{ text: string; x: number; y: number; w: number; h: number }> = [];

  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue;

    const [, , , , x, y] = item.transform;
    const width = item.width ?? 0;
    const height = item.height || Math.abs(item.transform[3]) || 12;
    const parts = item.str.split(/\s+/).filter(Boolean);

    if (parts.length === 1) {
      raw.push({ text: parts[0], x, y, w: width, h: height });
      continue;
    }

    const totalCharacters = parts.reduce((sum, part) => sum + part.length, 0);
    const gapWidth = width / (totalCharacters + parts.length - 1);
    let offset = 0;

    for (const part of parts) {
      const partWidth = gapWidth * part.length;
      raw.push({ text: part, x: x + offset, y, w: partWidth, h: height });
      offset += partWidth + gapWidth;
    }
  }

  raw.sort((a, b) => b.y - a.y || a.x - b.x);

  return {
    width: viewport.width,
    height: viewport.height,
    words: raw.map((word) => ({
      text: word.text,
      page: pageNumber,
      bbox: { x: word.x, y: word.y, w: word.w, h: word.h },
    })),
  };
}
