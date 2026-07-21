import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareLibrary } from './prepareLibrary.js';

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith('--')) {
    console.error(`Missing value for --${name}`);
    process.exit(1);
  }
  return value;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const booksDir = path.resolve(arg('books', path.join(repoRoot, 'books'))!);
const publicBooksDir = path.resolve(
  arg('public-books', path.join(repoRoot, 'web/public/books'))!,
);
const outDir = path.resolve(arg('out', path.join(repoRoot, 'web/public/prepared'))!);
const catalogPath = arg('catalog', path.join(booksDir, 'catalog.json'));
const onlyClass = arg('class');
const maxPagesRaw = arg('max-pages');
let maxPages: number | undefined;
if (maxPagesRaw !== undefined) {
  maxPages = Number(maxPagesRaw);
  if (!Number.isInteger(maxPages) || maxPages <= 0) {
    console.error('--max-pages must be a positive integer');
    process.exit(1);
  }
}

const prepared = await prepareLibrary({
  booksDir,
  publicBooksDir,
  outDir,
  onlyClass,
  skipExisting: hasFlag('skip-existing'),
  maxPages,
  catalogPath,
});

console.log(`Prepared ${prepared.length} book(s).`);
for (const book of prepared) {
  console.log(` - ${book.id}: ${book.classLabel} / ${book.title} (${book.language})`);
}
