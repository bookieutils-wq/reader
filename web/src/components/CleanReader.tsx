import { useEffect, useMemo, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import type { PreparedBook, RangeUnit, WordUnit } from '../types/book';

interface CleanReaderProps {
  book: PreparedBook;
  currentRange: RangeUnit | null;
  jumpToWordId: (wordId: number) => void;
}

export default function CleanReader({
  book,
  currentRange,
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

  function handleWordKeyDown(event: KeyboardEvent<HTMLSpanElement>, wordId: number) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    jumpToWordId(wordId);
  }

  return (
    <div className="clean-reader" ref={readerRef}>
      {book.pages.map((page) => {
        const words = wordsByPage.get(page.pageNumber) ?? [];
        if (words.length === 0) return null;

        return (
          <section
            className="clean-reader__page"
            key={page.pageNumber}
            aria-labelledby={`clean-page-${page.pageNumber}`}
          >
            <h2 id={`clean-page-${page.pageNumber}`}>Page {page.pageNumber}</h2>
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
                    onKeyDown={(event) => handleWordKeyDown(event, word.id)}
                    role="button"
                    tabIndex={0}
                  >
                    {word.text}
                  </span>
                );
              })}
            </p>
          </section>
        );
      })}
    </div>
  );
}
