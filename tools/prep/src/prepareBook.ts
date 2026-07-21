import fs from 'node:fs/promises';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractPageWords } from './extractPage.js';
import {
  groupLines,
  groupSentences,
  type RangeUnit,
  type WordUnit,
} from './groupUnits.js';

export interface PrepareOptions {
  pdfPath: string;
  id: string;
  title: string;
  classLabel: string;
  language: string;
  publicPdfPath: string;
  outDir: string;
  maxPages?: number;
}

export interface PreparedBook {
  id: string;
  title: string;
  classLabel: string;
  language: string;
  pdfPath: string;
  pages: Array<{ pageNumber: number; width: number; height: number }>;
  words: WordUnit[];
  lines: RangeUnit[];
  sentences: RangeUnit[];
}

interface LibraryEntry {
  id: string;
  title: string;
  classLabel: string;
  language: string;
  preparedPath: string;
}

export async function prepareBook(opts: PrepareOptions): Promise<PreparedBook> {
  const data = new Uint8Array(await fs.readFile(opts.pdfPath));
  const loadingTask = getDocument({ data, useSystemFonts: true });
  const pdf = await loadingTask.promise;

  try {
    const pageCount = Math.min(pdf.numPages, opts.maxPages ?? pdf.numPages);
    const pages: PreparedBook['pages'] = [];
    const words: WordUnit[] = [];
    let nextId = 0;

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const extracted = await extractPageWords(opts.pdfPath, pageNumber);
      pages.push({
        pageNumber,
        width: extracted.width,
        height: extracted.height,
      });
      for (const word of extracted.words) {
        words.push({ id: nextId++, ...word });
      }
    }

    const book: PreparedBook = {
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
    await fs.writeFile(path.join(opts.outDir, `${opts.id}.json`), JSON.stringify(book));

    const indexPath = path.join(opts.outDir, 'index.json');
    let index: LibraryEntry[] = [];
    try {
      const parsed: unknown = JSON.parse(await fs.readFile(indexPath, 'utf8'));
      if (Array.isArray(parsed)) {
        index = parsed.filter(
          (entry): entry is LibraryEntry =>
            typeof entry === 'object' && entry !== null && 'id' in entry,
        );
      }
    } catch {
      index = [];
    }

    const entry: LibraryEntry = {
      id: book.id,
      title: book.title,
      classLabel: book.classLabel,
      language: book.language,
      preparedPath: `/prepared/${book.id}.json`,
    };
    index = [...index.filter((existing) => existing.id !== book.id), entry];
    await fs.writeFile(indexPath, JSON.stringify(index, null, 2));

    return book;
  } finally {
    await loadingTask.destroy();
  }
}
