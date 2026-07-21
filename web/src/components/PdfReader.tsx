import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentProxy,
  type RenderTask,
} from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { BBox, PreparedBook, RangeUnit } from '../types/book';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfReaderProps {
  book: PreparedBook;
  currentRange: RangeUnit | null;
  currentWordId: number;
}

interface PageSize {
  width: number;
  height: number;
}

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

export default function PdfReader({ book, currentRange, currentWordId }: PdfReaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(() =>
    resolvePdfPage(book, currentRange, currentWordId, 1),
  );
  const [scale, setScale] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    setPageNumber((lastKnownPage) =>
      resolvePdfPage(book, currentRange, currentWordId, lastKnownPage),
    );
  }, [book, currentRange, currentWordId]);

  useEffect(() => {
    const preparedPage = book.pages.find((page) => page.pageNumber === pageNumber);
    const pageWidth = preparedPage?.width ?? 1;
    const updateScale = () => {
      const availableWidth = pageContainerRef.current?.clientWidth ?? pageWidth;
      setScale(Math.min(1.5, availableWidth > 0 ? availableWidth / pageWidth : 1));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    if (pageContainerRef.current) observer.observe(pageContainerRef.current);
    return () => observer.disconnect();
  }, [book.pages, pageNumber]);

  useEffect(() => {
    let active = true;
    const loadingTask = getDocument({ url: book.pdfPath });
    setStatus('loading');
    setPdfDocument(null);

    void loadingTask.promise
      .then((document) => {
        if (!active) return;
        setPdfDocument(document);
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
      void loadingTask.destroy();
    };
  }, [book.pdfPath]);

  useEffect(() => {
    if (!pdfDocument) return;

    let active = true;
    let renderTask: RenderTask | null = null;
    setStatus('loading');

    void pdfDocument
      .getPage(pageNumber)
      .then((page) => {
        if (!active) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !context) throw new Error('Canvas is unavailable');

        const outputScale = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        setPageSize({ width: viewport.width, height: viewport.height });

        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0],
        });
        return renderTask.promise;
      })
      .then(() => {
        if (active) setStatus('ready');
      })
      .catch((error: unknown) => {
        if (active && !(error instanceof Error && error.name === 'RenderingCancelledException')) {
          setStatus('error');
        }
      });

    return () => {
      active = false;
      renderTask?.cancel();
    };
  }, [pdfDocument, pageNumber, scale]);

  const highlightedWords = useMemo(() => {
    if (!currentRange) return [];
    return book.words.filter(
      (word) =>
        word.page === pageNumber &&
        word.id >= currentRange.startWordId &&
        word.id <= currentRange.endWordId,
    );
  }, [book.words, currentRange, pageNumber]);

  return (
    <section className="pdf-reader" aria-label="Book page">
      <p className="pdf-reader__page-label">
        Page {pageNumber} of {book.pages.length}
      </p>
      <div ref={pageContainerRef} className="pdf-reader__viewport">
        <div
          className="pdf-reader__page"
          style={pageSize ? { width: pageSize.width, height: pageSize.height } : undefined}
        >
          <canvas ref={canvasRef} aria-label={`Page ${pageNumber} of ${book.title}`} role="img" />
          {pageSize &&
            highlightedWords.map((word) => (
              <span
                key={word.id}
                className="pdf-reader__highlight"
                style={getHighlightStyle(word.bbox, scale, pageSize.height)}
                aria-hidden="true"
              />
            ))}
        </div>
        {status === 'loading' && (
          <p className="pdf-reader__status" role="status">
            Rendering page&hellip;
          </p>
        )}
        {status === 'error' && (
          <p className="pdf-reader__status pdf-reader__status--error" role="alert">
            This book page could not be displayed.
          </p>
        )}
      </div>
    </section>
  );
}
