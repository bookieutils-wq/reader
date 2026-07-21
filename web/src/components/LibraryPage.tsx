import { useEffect, useState } from 'react';
import { withBasePath } from '../lib/assetUrl';
import type { LibraryEntry } from '../types/book';
import BookTile from './BookTile';

export default function LibraryPage() {
  const [books, setBooks] = useState<LibraryEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();

    fetch(withBasePath('/prepared/index.json'), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Library request failed: ${response.status}`);
        }
        return response.json() as Promise<LibraryEntry[]>;
      })
      .then((entries) => {
        setBooks(entries);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setStatus('error');
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="library-page">
      <header className="library-hero">
        <span className="library-hero__doodle" aria-hidden="true">&#10022;</span>
        <p className="library-hero__label">Your reading shelf</p>
        <h1 className="brand">Studybook</h1>
        <p className="library-hero__tagline">Pick a book. Read along. Grow brighter.</p>
      </header>

      <section className="library-shelf" aria-labelledby="library-title">
        <div className="library-shelf__heading">
          <h2 id="library-title">Choose your book</h2>
          <span aria-hidden="true">&#8600;</span>
        </div>

        {status === 'loading' && <p className="library-message">Finding your books&hellip;</p>}
        {status === 'error' && (
          <p className="library-message" role="alert">
            We couldn't find the bookshelf. Please refresh and try again.
          </p>
        )}
        {status === 'ready' && books.length === 0 && (
          <p className="library-message">New books are coming soon!</p>
        )}
        <div className="book-grid">
          {books.map((book) => <BookTile key={book.id} book={book} />)}
        </div>
      </section>
    </main>
  );
}
