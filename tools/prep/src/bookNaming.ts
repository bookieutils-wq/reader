export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

/** Turn "English_2024_Edition.pdf" into "English". */
export function titleFromPdfFilename(filename: string): string {
  const raw = filename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
  const cleaned = raw
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/\b(edition|ed)\b/gi, ' ')
    .replace(/\btr\.?\b/gi, ' ')
    .replace(/\b(resource|book)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned.split(/\s+/).filter(Boolean);
  // Drop a trailing language tag when a subject word remains ("Mathematics English" -> "Mathematics").
  if (words.length > 1 && /^(english|tamil)$/i.test(words[words.length - 1]!)) {
    words.pop();
  }

  const title = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
  return title || raw.trim();
}

export function languageFromPdfFilename(filename: string): string {
  if (/tamil/i.test(filename)) return 'ta-IN';
  return 'en-IN';
}

export function bookIdFromPaths(classFolder: string, pdfFilename: string): string {
  const classSlug = slugify(classFolder);
  const titleSlug = slugify(titleFromPdfFilename(pdfFilename));
  return `${classSlug}-${titleSlug}`;
}

export function publicPdfPath(classFolder: string, pdfFilename: string): string {
  const encodedClass = encodeURIComponent(classFolder).replace(/%20/g, '%20');
  const encodedFile = encodeURIComponent(pdfFilename);
  return `/books/${encodedClass}/${encodedFile}`;
}

export interface DiscoveredBook {
  classLabel: string;
  pdfPath: string;
  pdfFilename: string;
  id: string;
  title: string;
  language: string;
  publicPdfPath: string;
}

export interface CatalogOverride {
  pdf: string; // relative to books/, e.g. "Class 7/English.pdf"
  id?: string;
  title?: string;
  classLabel?: string;
  language?: string;
}

/** Apply optional catalog overrides onto an auto-discovered book. */
export function applyCatalogOverride(
  book: DiscoveredBook,
  override: CatalogOverride | undefined,
): DiscoveredBook {
  if (!override) return book;
  return {
    ...book,
    id: override.id ?? book.id,
    title: override.title ?? book.title,
    classLabel: override.classLabel ?? book.classLabel,
    language: override.language ?? book.language,
  };
}
