import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  addBookmark,
  consumePendingJump,
  getBookmarksForBook,
  removeBookmark,
  renameBookmark,
  type Bookmark,
} from '../lib/bookmarks';
import { withBasePath } from '../lib/assetUrl';
import { usePlayback } from '../lib/playback/usePlayback';
import { WebSpeechEngine } from '../lib/speech/WebSpeechEngine';
import type { LibraryEntry, PreparedBook } from '../types/book';
import CleanReader from './CleanReader';
import ControlDock from './ControlDock';

const PdfReader = lazy(() => import('./PdfReader'));

interface ReaderPageProps {
  bookId: string;
}

function LoadedReader({ book }: { book: PreparedBook }) {
  const engine = useMemo(() => new WebSpeechEngine(), []);
  const playback = usePlayback(book, engine);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => getBookmarksForBook(book.id));

  function refreshBookmarks() {
    setBookmarks(getBookmarksForBook(book.id));
  }

  const playbackRef = useRef(playback);
  playbackRef.current = playback;

  useEffect(() => {
    const wordId = consumePendingJump(book.id);
    if (wordId == null) return;
    playbackRef.current.pause();
    playbackRef.current.jumpToWordId(wordId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount for this book
  }, [book.id]);

  function openBookmark(bookmark: Bookmark) {
    playback.pause();
    playback.jumpToWordId(bookmark.wordId);
  }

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
          currentWordId={playback.currentWordId}
          jumpToWordId={playback.jumpToWordId}
        />
      ) : (
        <Suspense fallback={<p className="reader-message">Opening book page&hellip;</p>}>
          <PdfReader
            book={book}
            currentRange={playback.currentRange}
            currentWordId={playback.currentWordId}
          />
        </Suspense>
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
        currentPage={playback.currentPage}
        pageCount={playback.pageCount}
        onGoToPage={playback.goToPage}
        showLabels={playback.showLabels}
        onShowLabelsChange={playback.setShowLabels}
        bookmarks={bookmarks}
        onSaveBookmark={() => {
          addBookmark({
            bookId: book.id,
            wordId: playback.currentWordId,
            page: playback.currentPage,
            text: playback.currentRange?.text ?? '',
          });
          refreshBookmarks();
        }}
        onOpenBookmark={openBookmark}
        onRenameBookmark={(id, label) => {
          renameBookmark(id, label);
          refreshBookmarks();
        }}
        onRemoveBookmark={(id) => {
          removeBookmark(id);
          refreshBookmarks();
        }}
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
        const indexResponse = await fetch(withBasePath('/prepared/index.json'), {
          signal: controller.signal,
        });
        if (!indexResponse.ok) throw new Error(`Index request failed: ${indexResponse.status}`);
        const entries = (await indexResponse.json()) as LibraryEntry[];
        const entry = entries.find((candidate) => candidate.id === bookId);
        if (!entry) throw new Error(`Unknown book: ${bookId}`);

        const bookResponse = await fetch(withBasePath(entry.preparedPath), {
          signal: controller.signal,
        });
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
