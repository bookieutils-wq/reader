import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { discoverBooks, ensurePublicPdfSymlink } from '../src/prepareLibrary.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

async function makeTempBooks(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'studybook-books-'));
  tempDirs.push(root);
  const classDir = path.join(root, 'Class 7');
  await fs.mkdir(classDir, { recursive: true });
  await fs.writeFile(path.join(classDir, 'English_2024_Edition.pdf'), '%PDF-fake');
  await fs.writeFile(path.join(classDir, 'notes.txt'), 'ignore');
  return root;
}

describe('discoverBooks', () => {
  it('finds pdfs under class folders', async () => {
    const booksDir = await makeTempBooks();
    const books = await discoverBooks(booksDir);
    expect(books).toHaveLength(1);
    expect(books[0]).toMatchObject({
      classLabel: 'Class 7',
      id: 'class-7-english',
      title: 'English',
      language: 'en-IN',
    });
  });

  it('filters by --class folder name', async () => {
    const booksDir = await makeTempBooks();
    expect(await discoverBooks(booksDir, 'Class 8')).toEqual([]);
    expect(await discoverBooks(booksDir, 'Class 7')).toHaveLength(1);
  });
});

describe('ensurePublicPdfSymlink', () => {
  it('creates a relative symlink into public books', async () => {
    const booksDir = await makeTempBooks();
    const publicBooksDir = await fs.mkdtemp(path.join(os.tmpdir(), 'studybook-public-'));
    tempDirs.push(publicBooksDir);
    const [book] = await discoverBooks(booksDir);
    await ensurePublicPdfSymlink(booksDir, publicBooksDir, book!);
    const link = path.join(publicBooksDir, 'Class 7', 'English_2024_Edition.pdf');
    const target = await fs.readlink(link);
    expect(path.isAbsolute(target)).toBe(false);
    expect(await fs.realpath(link)).toBe(await fs.realpath(book!.pdfPath));
  });
});
