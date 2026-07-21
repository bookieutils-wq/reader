import type { LibraryEntry } from '../types/book';

interface BookTileProps {
  book: LibraryEntry;
}

export default function BookTile({ book }: BookTileProps) {
  return (
    <a className="book-tile" href={`#/read/${encodeURIComponent(book.id)}`}>
      <span className="book-tile__tape" aria-hidden="true" />
      <span className="book-tile__eyebrow">{book.classLabel}</span>
      <h2 className="book-tile__title">{book.title}</h2>
      <span className="book-tile__action">
        Open book <span aria-hidden="true">&rarr;</span>
      </span>
    </a>
  );
}
