import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CleanReader from '../components/CleanReader';
import ControlDock from '../components/ControlDock';
import { getHighlightStyle, resolvePdfPage } from '../components/pdfReaderUtils';
import type { Bookmark } from '../lib/bookmarks';
import type { PreparedBook } from '../types/book';

const book: PreparedBook = {
  id: 'test-book',
  title: 'A Bright Story',
  classLabel: 'Class 1',
  language: 'en-US',
  pdfPath: '/test.pdf',
  pages: [
    { pageNumber: 1, width: 100, height: 100 },
    { pageNumber: 2, width: 100, height: 100 },
  ],
  words: [
    { id: 0, text: 'One', page: 1, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 1, text: 'two.', page: 1, bbox: { x: 10, y: 0, w: 10, h: 10 } },
    { id: 2, text: 'Three.', page: 2, bbox: { x: 0, y: 10, w: 10, h: 10 } },
  ],
  lines: [],
  sentences: [],
};

afterEach(cleanup);

describe('CleanReader', () => {
  it('renders only the current range page and marks its range active', () => {
    render(
      <CleanReader
        book={book}
        currentRange={{ id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'One two.' }}
        currentWordId={0}
        jumpToWordId={vi.fn()}
      />,
    );

    expect(screen.getByText('Page 1')).toBeInTheDocument();
    expect(screen.queryByText('Page 2')).not.toBeInTheDocument();
    expect(screen.getByText('One')).toHaveClass('is-active');
    expect(screen.getByText('two.')).toHaveClass('is-active');
    expect(screen.queryByText('Three.')).not.toBeInTheDocument();
    expect(screen.getByText('One')).toHaveAttribute('data-word-id', '0');
    expect(screen.getByText('One')).toHaveAttribute('tabindex', '-1');
  });

  it('uses the current word page and jumps to a clicked word', () => {
    const jumpToWordId = vi.fn();
    render(
      <CleanReader
        book={book}
        currentRange={null}
        currentWordId={2}
        jumpToWordId={jumpToWordId}
      />,
    );

    expect(screen.queryByText('Page 1')).not.toBeInTheDocument();
    expect(screen.getByText('Page 2')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Three.'));

    expect(jumpToWordId).toHaveBeenCalledWith(2);
  });
});

describe('PdfReader helpers', () => {
  it('converts bottom-left PDF coordinates into CSS highlight coordinates', () => {
    expect(
      getHighlightStyle({ x: 10, y: 20, w: 30, h: 8 }, 2, 200),
    ).toEqual({
      left: 20,
      top: 144,
      width: 60,
      height: 16,
    });
  });

  it('prefers the current range page, then the current word page, then the last page', () => {
    expect(
      resolvePdfPage(
        book,
        { id: 0, page: 1, startWordId: 0, endWordId: 1, text: 'One two.' },
        2,
        2,
      ),
    ).toBe(1);
    expect(resolvePdfPage(book, null, 2, 1)).toBe(2);
    expect(resolvePdfPage(book, null, 99, 2)).toBe(2);
  });
});

describe('ControlDock', () => {
  const dockProps = {
    isPlaying: false,
    onPlay: vi.fn(),
    onPause: vi.fn(),
    onSlower: vi.fn(),
    onFaster: vi.fn(),
    onPrev: vi.fn(),
    onNext: vi.fn(),
    mode: 'sentence' as const,
    onModeChange: vi.fn(),
    view: 'easy' as const,
    onViewChange: vi.fn(),
    rate: 0.9,
    currentPage: 1,
    pageCount: 2,
    onGoToPage: vi.fn(),
    showLabels: true,
    onShowLabelsChange: vi.fn(),
    bookmarks: [] as Bookmark[],
    onSaveBookmark: vi.fn(),
    onOpenBookmark: vi.fn(),
    onRenameBookmark: vi.fn(),
    onRemoveBookmark: vi.fn(),
  };

  it('shows only main page and play controls until More is opened', () => {
    render(<ControlDock {...dockProps} />);

    for (const name of ['Previous page', 'Next page', 'Play', 'More controls']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getByLabelText('Page number')).toHaveValue(1);
    expect(screen.getByText('of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveTextContent('Play');

    for (const name of [
      'Slow',
      'Faster',
      'Previous',
      'Next',
      'Sentence',
      'Easy text',
      'Icons only',
    ]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('reveals secondary controls when More is opened and can hide them again', () => {
    render(<ControlDock {...dockProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'More controls' }));

    for (const name of [
      'Slow',
      'Faster',
      'Previous',
      'Next',
      'Sentence',
      'Line',
      'Word',
      'Easy text',
      'Book page',
      'Save bookmark',
      'Icons only',
      'Hide controls',
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }

    expect(screen.getByRole('group', { name: 'Navigate' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Speed' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Highlight mode' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Reader view' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Bookmarks' })).toBeInTheDocument();
    expect(screen.getByText('Navigate')).toBeInTheDocument();
    expect(screen.getByText('Speed')).toBeInTheDocument();

    const more = screen.getByLabelText('Reading controls').querySelector('.control-dock__more-grid');
    expect(more).not.toBeNull();
    expect(more!.querySelectorAll('.control-dock__card')).toHaveLength(4);

    const showGroup = screen.getByRole('group', { name: 'Reader view' }).closest('.control-dock__card');
    expect(showGroup).not.toBeNull();
    expect(showGroup!.contains(screen.getByRole('button', { name: 'Icons only' }))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Hide controls' }));
    expect(screen.queryByRole('button', { name: 'Slow' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More controls' })).toBeInTheDocument();
  });

  it('hides visible labels in icons-only mode while keeping accessible names', () => {
    render(<ControlDock {...dockProps} showLabels={false} />);

    fireEvent.click(screen.getByRole('button', { name: 'More controls' }));

    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show labels' })).toBeInTheDocument();
    expect(screen.queryByText('Play')).not.toBeInTheDocument();
    expect(screen.queryByText('Previous page')).not.toBeInTheDocument();
  });

  it('jumps to a typed page number', () => {
    const onGoToPage = vi.fn();
    render(<ControlDock {...dockProps} onGoToPage={onGoToPage} />);

    const input = screen.getByLabelText('Page number');
    fireEvent.change(input, { target: { value: '2' } });
    fireEvent.submit(input.closest('form')!);

    expect(onGoToPage).toHaveBeenCalledWith(2);
  });

  it('saves and lists bookmarks inside More', () => {
    const onSaveBookmark = vi.fn();
    const onOpenBookmark = vi.fn();
    render(
      <ControlDock
        {...dockProps}
        bookmarks={[
          {
            id: 'b1',
            bookId: 'test-book',
            wordId: 0,
            page: 1,
            label: 'Page 1 - One two.',
            createdAt: 1,
          },
        ]}
        onSaveBookmark={onSaveBookmark}
        onOpenBookmark={onOpenBookmark}
        onRenameBookmark={vi.fn()}
        onRemoveBookmark={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More controls' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save bookmark' }));
    expect(onSaveBookmark).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open Page 1 - One two.' }));
    expect(onOpenBookmark).toHaveBeenCalled();
  });
});
