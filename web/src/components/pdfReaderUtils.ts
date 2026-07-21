import type { BBox, PreparedBook, RangeUnit } from '../types/book';

export function getHighlightStyle(
  bbox: BBox,
  scale: number,
  pageHeightCss: number,
): { left: number; top: number; width: number; height: number } {
  return {
    left: bbox.x * scale,
    top: pageHeightCss - (bbox.y + bbox.h) * scale,
    width: bbox.w * scale,
    height: bbox.h * scale,
  };
}

export function resolvePdfPage(
  book: PreparedBook,
  currentRange: RangeUnit | null,
  currentWordId: number,
  lastKnownPage: number,
): number {
  const availablePages = new Set(book.pages.map((page) => page.pageNumber));
  const wordPage = book.words.find((word) => word.id === currentWordId)?.page;
  const candidate = currentRange?.page ?? wordPage;

  if (candidate !== undefined && availablePages.has(candidate)) return candidate;
  if (availablePages.has(lastKnownPage)) return lastKnownPage;
  return book.pages[0]?.pageNumber ?? 1;
}
