import fs from 'node:fs/promises';
import path from 'node:path';
import {
  applyCatalogOverride,
  bookIdFromPaths,
  languageFromPdfFilename,
  publicPdfPath,
  titleFromPdfFilename,
  type CatalogOverride,
  type DiscoveredBook,
} from './bookNaming.js';
import { prepareBook } from './prepareBook.js';

export interface PrepareLibraryOptions {
  booksDir: string;
  publicBooksDir: string;
  outDir: string;
  /** Only prepare this class folder name, e.g. "Class 7". */
  onlyClass?: string;
  /** Skip books that already have prepared JSON. */
  skipExisting?: boolean;
  maxPages?: number;
  /** Optional catalog path for metadata overrides. */
  catalogPath?: string;
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function loadCatalog(catalogPath: string | undefined): Promise<Map<string, CatalogOverride>> {
  const map = new Map<string, CatalogOverride>();
  if (!catalogPath || !(await pathExists(catalogPath))) return map;
  const raw: unknown = JSON.parse(await fs.readFile(catalogPath, 'utf8'));
  if (!Array.isArray(raw)) return map;
  for (const entry of raw) {
    if (typeof entry === 'object' && entry !== null && 'pdf' in entry) {
      const override = entry as CatalogOverride;
      map.set(override.pdf.replace(/\\/g, '/'), override);
    }
  }
  return map;
}

export async function discoverBooks(
  booksDir: string,
  onlyClass?: string,
): Promise<DiscoveredBook[]> {
  const entries = await fs.readdir(booksDir, { withFileTypes: true });
  const books: DiscoveredBook[] = [];

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.')) continue;
    if (onlyClass && entry.name !== onlyClass) continue;

    const classDir = path.join(booksDir, entry.name);
    const files = await fs.readdir(classDir);
    for (const file of files.sort((a, b) => a.localeCompare(b))) {
      if (!file.toLowerCase().endsWith('.pdf')) continue;
      books.push({
        classLabel: entry.name,
        pdfPath: path.join(classDir, file),
        pdfFilename: file,
        id: bookIdFromPaths(entry.name, file),
        title: titleFromPdfFilename(file),
        language: languageFromPdfFilename(file),
        publicPdfPath: publicPdfPath(entry.name, file),
      });
    }
  }

  return books;
}

/** Create a relative symlink from publicBooksDir/Class/X.pdf -> books/Class/X.pdf */
export async function ensurePublicPdfSymlink(
  booksDir: string,
  publicBooksDir: string,
  book: DiscoveredBook,
): Promise<void> {
  const destDir = path.join(publicBooksDir, book.classLabel);
  await fs.mkdir(destDir, { recursive: true });
  const dest = path.join(destDir, book.pdfFilename);

  const relativeTarget = path.relative(destDir, book.pdfPath);

  try {
    const existing = await fs.lstat(dest);
    if (existing.isSymbolicLink()) {
      const current = await fs.readlink(dest);
      if (current === relativeTarget) return;
      await fs.unlink(dest);
    } else {
      // Real file already present — leave it alone.
      return;
    }
  } catch {
    // does not exist
  }

  await fs.symlink(relativeTarget, dest);
}

export async function prepareLibrary(opts: PrepareLibraryOptions): Promise<DiscoveredBook[]> {
  const catalog = await loadCatalog(opts.catalogPath);
  let books = await discoverBooks(opts.booksDir, opts.onlyClass);

  books = books.map((book) => {
    const key = path.posix.join(book.classLabel, book.pdfFilename);
    return applyCatalogOverride(book, catalog.get(key));
  });

  const prepared: DiscoveredBook[] = [];

  for (const book of books) {
    const outFile = path.join(opts.outDir, `${book.id}.json`);
    if (opts.skipExisting && (await pathExists(outFile))) {
      console.log(`Skip existing ${book.id}`);
      prepared.push(book);
      continue;
    }

    await ensurePublicPdfSymlink(opts.booksDir, opts.publicBooksDir, book);
    console.log(`Preparing ${book.id} (${book.classLabel} / ${book.title})...`);
    await prepareBook({
      pdfPath: book.pdfPath,
      id: book.id,
      title: book.title,
      classLabel: book.classLabel,
      language: book.language,
      publicPdfPath: book.publicPdfPath,
      outDir: opts.outDir,
      maxPages: opts.maxPages,
    });
    prepared.push(book);
  }

  return prepared;
}
