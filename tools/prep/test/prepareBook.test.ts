import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { prepareBook } from '../src/prepareBook.js';
import { writeFixturePdf } from './makeFixturePdf.js';

let tempDir: string;
let fixture: string;
let outDir: string;

beforeEach(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'studybook-prep-'));
  fixture = path.join(tempDir, 'fixture.pdf');
  outDir = path.join(tempDir, 'prepared');
  await writeFixturePdf(fixture);
});

afterEach(async () => {
  await fs.rm(tempDir, { recursive: true, force: true });
});

describe('prepareBook', () => {
  it('writes a prepared book and adds its library index entry', async () => {
    const book = await prepareBook({
      pdfPath: fixture,
      id: 'fixture-book',
      title: 'Fixture Book',
      classLabel: 'Class 8',
      language: 'en-IN',
      publicPdfPath: '/books/fixture.pdf',
      outDir,
      maxPages: 1,
    });

    expect(book).toMatchObject({
      id: 'fixture-book',
      title: 'Fixture Book',
      classLabel: 'Class 8',
      language: 'en-IN',
      pdfPath: '/books/fixture.pdf',
    });
    expect(book.pages).toHaveLength(1);
    expect(book.words.map((word) => word.id)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(book.lines.length).toBeGreaterThan(0);
    expect(book.sentences.length).toBeGreaterThan(0);

    const writtenBook = JSON.parse(
      await fs.readFile(path.join(outDir, 'fixture-book.json'), 'utf8'),
    );
    expect(writtenBook).toEqual(book);

    const index = JSON.parse(await fs.readFile(path.join(outDir, 'index.json'), 'utf8'));
    expect(index).toEqual([
      {
        id: 'fixture-book',
        title: 'Fixture Book',
        classLabel: 'Class 8',
        language: 'en-IN',
        preparedPath: '/prepared/fixture-book.json',
      },
    ]);
  });

  it('replaces an existing index entry for the same book', async () => {
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(
      path.join(outDir, 'index.json'),
      JSON.stringify([
        { id: 'other', title: 'Other' },
        { id: 'fixture-book', title: 'Old title' },
      ]),
    );

    await prepareBook({
      pdfPath: fixture,
      id: 'fixture-book',
      title: 'New title',
      classLabel: 'Class 8',
      language: 'en-IN',
      publicPdfPath: '/books/fixture.pdf',
      outDir,
    });

    const index = JSON.parse(await fs.readFile(path.join(outDir, 'index.json'), 'utf8'));
    expect(index.map((entry: { id: string }) => entry.id)).toEqual(['other', 'fixture-book']);
    expect(index[1].title).toBe('New title');
  });
});
