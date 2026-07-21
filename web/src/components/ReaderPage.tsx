interface ReaderPageProps {
  bookId: string;
}

export default function ReaderPage({ bookId }: ReaderPageProps) {
  return (
    <main className="reader-placeholder">
      <a href="#/" className="reader-placeholder__back">&larr; Back to library</a>
      <p className="reader-placeholder__label">Opening book</p>
      <h1>{bookId}</h1>
    </main>
  );
}
