import { useEffect, useMemo, useRef } from 'react';
import type { PreparedBook, RangeUnit, WordUnit } from '../types/book';

interface CleanReaderProps {
  book: PreparedBook;
  currentRange: RangeUnit | null;
  currentWordId: number;
  jumpToWordId: (wordId: number) => void;
}

export default function CleanReader({
  book,
  currentRange,
  currentWordId,
  jumpToWordId,
}: CleanReaderProps) {
  const readerRef = useRef<HTMLDivElement>(null);
  const wordsByPage = useMemo(() => {
    const grouped = new Map<number, WordUnit[]>();
    for (const word of book.words) {
      const words = grouped.get(word.page) ?? [];
      words.push(word);
      grouped.set(word.page, words);
    }
    return grouped;
  }, [book.words]);
  const currentPage =
    currentRange?.page ?? book.words.find((word) => word.id === currentWordId)?.page ?? 1;
  const words = wordsByPage.get(currentPage) ?? [];

  useEffect(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!currentRange || prefersReducedMotion) return;
    const activeWord = readerRef.current?.querySelector<HTMLElement>(
      `[data-word-id="${currentRange.startWordId}"]`,
    );
    activeWord?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [currentRange]);

  return (
    <div className="clean-reader" ref={readerRef}>
      {words.length > 0 && (
        <section
          className="clean-reader__page"
          aria-labelledby={`clean-page-${currentPage}`}
        >
          <h2 id={`clean-page-${currentPage}`}>Page {currentPage}</h2>
          <p>
            {words.map((word) => {
              const isActive = currentRange
                ? word.id >= currentRange.startWordId && word.id <= currentRange.endWordId
                : false;

              return (
                <span
                  className={`clean-reader__word${isActive ? ' is-active' : ''}`}
                  data-word-id={word.id}
                  key={word.id}
                  onClick={() => jumpToWordId(word.id)}
                  role="button"
                  tabIndex={-1}
                >
                  {word.text}
                </span>
              );
            })}
          </p>
        </section>
      )}
    </div>
  );
}
