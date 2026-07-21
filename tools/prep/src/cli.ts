import path from 'node:path';
import { prepareBook } from './prepareBook.js';

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1];
}

const pdf = arg('pdf');
if (!pdf) {
  console.error(
    'Usage: --pdf <path> --id <id> --title <title> --lang <bcp47> --out <dir> [--max-pages N]',
  );
  process.exit(1);
}

const id = arg('id', 'book')!;
const maxPagesIndex = process.argv.indexOf('--max-pages');
let maxPages: number | undefined;
if (maxPagesIndex !== -1) {
  const maxPagesRaw = process.argv[maxPagesIndex + 1];
  if (maxPagesRaw === undefined || maxPagesRaw.startsWith('--')) {
    console.error(
      'Usage: --pdf <path> --id <id> --title <title> --lang <bcp47> --out <dir> [--max-pages N]',
    );
    process.exit(1);
  }
  maxPages = Number(maxPagesRaw);
  if (!Number.isInteger(maxPages) || maxPages <= 0) {
    console.error('--max-pages must be a positive integer');
    process.exit(1);
  }
}

await prepareBook({
  pdfPath: path.resolve(pdf),
  id,
  title: arg('title', 'Book')!,
  classLabel: arg('class', 'Class 8')!,
  language: arg('lang', 'en-IN')!,
  publicPdfPath: arg('public-pdf', `/books/${path.basename(pdf)}`)!,
  outDir: path.resolve(arg('out', '../../web/public/prepared')!),
  maxPages,
});

console.log('Prepared', id);
