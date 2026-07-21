import { useEffect, useMemo, useState } from 'react';
import { usePlayback } from '../lib/playback/usePlayback';
import { WebSpeechEngine } from '../lib/speech/WebSpeechEngine';
import type { LibraryEntry, PreparedBook } from '../types/book';
import CleanReader from './CleanReader';
import ControlDock from './ControlDock';

interface ReaderPageProps {
  bookId: string;
}

function LoadedReader({ book }: { book: PreparedBook }) {
  const engine = useMemo(() => new WebSpeechEngine(), []);
  const playback = usePlayback(book, engine);

  return (
    <>
      <header className="reader-header">
        <a href="#/" className="reader-header__back" aria-label="Back to library">
          &larr; Back to library
        </a>
        <div>
          <p>{book.classLabel}</p>
          <h1>{book.title}</h1>
        </div>
      </header>

      {playback.view === 'easy' ? (
        <CleanReader
          book={book}
          currentRange={playback.currentRange}
          jumpToWordId={playback.jumpToWordId}
        />
      ) : (
        <section className="book-page-stub" aria-labelledby="book-page-heading">
          <span aria-hidden="true">?</span>
          <h2 id="book-page-heading">Book page coming soon</h2>
          <p>Your reading place is safe while we finish this view.</p>
        </section>
      )}

      <ControlDock
        isPlaying={playback.isPlaying}
        mode={playback.mode}
        onFaster={playback.faster}
        onModeChange={playback.setMode}
        onNext={playback.next}
        onPause={playback.pause}
        onPlay={playback.play}
        onPrev={playback.prev}
        onSlower={playback.slower}
        onViewChange={playback.setView}
        rate={playback.rate}
        view={playback.view}
      />
    </>
  );
}

export default function ReaderPage({ bookId }: ReaderPageProps) {
  const [book, setBook] = useState<PreparedBook | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    setBook(null);
    setStatus('loading');

    async function loadBook() {
      try {
        const indexResponse = await fetch('/prepared/index.json', {
          signal: controller.signal,
        });
        if (!indexResponse.ok) throw new Error(`Index request failed: ${indexResponse.status}`);
        const entries = (await indexResponse.json()) as LibraryEntry[];
        const entry = entries.find((candidate) => candidate.id === bookId);
        if (!entry) throw new Error(`Unknown book: ${bookId}`);

        const bookResponse = await fetch(entry.preparedPath, { signal: controller.signal });
        if (!bookResponse.ok) throw new Error(`Book request failed: ${bookResponse.status}`);
        setBook((await bookResponse.json()) as PreparedBook);
        setStatus('ready');
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setStatus('error');
      }
    }

    void loadBook();
    return () => controller.abort();
  }, [bookId]);

  if (status === 'ready' && book) {
    return (
      <main className="reader-page">
        <LoadedReader book={book} />
      </main>
    );
  }

  return (
    <main className="reader-page reader-page--message">
      <a href="#/" className="reader-header__back" aria-label="Back to library">
        &larr; Back to library
      </a>
      {status === 'loading' ? (
        <p className="reader-message">Opening your book&hellip;</p>
      ) : (
        <p className="reader-message" role="alert">
          We couldn't open this book. Please go back and try again.
        </p>
      )}
    </main>
  );
}
