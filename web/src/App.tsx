import { useEffect, useState } from 'react';
import LibraryPage from './components/LibraryPage';
import ReaderPage from './components/ReaderPage';

const readerRoute = /^#\/read\/([^/]+)$/;

function currentBookId() {
  const match = window.location.hash.match(readerRoute);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const [bookId, setBookId] = useState(currentBookId);

  useEffect(() => {
    const updateRoute = () => setBookId(currentBookId());
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  return (
    <div className="app-shell">
      {bookId ? <ReaderPage bookId={bookId} /> : <LibraryPage />}
    </div>
  );
}
