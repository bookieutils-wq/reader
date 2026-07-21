import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { addBookmark, setPendingJump } from '../lib/bookmarks';
import type { PreparedBook } from '../types/book';

const library = [
  {
    id: 'class-8-english',
    title: 'English',
    classLabel: 'Class 8',
    language: 'en-IN',
    preparedPath: '/prepared/class-8-english.json',
  },
];

const preparedBook: PreparedBook = {
  id: 'class-8-english',
  title: 'English',
  classLabel: 'Class 8',
  language: 'en-IN',
  pdfPath: '/books/class-8-english.pdf',
  pages: [{ pageNumber: 1, width: 100, height: 100 }],
  words: [{ id: 0, text: 'Welcome', page: 1, bbox: { x: 0, y: 0, w: 10, h: 10 } }],
  lines: [{ id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Welcome' }],
  sentences: [{ id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Welcome' }],
};

const twoSentenceBook: PreparedBook = {
  ...preparedBook,
  pages: [
    { pageNumber: 1, width: 100, height: 100 },
    { pageNumber: 2, width: 100, height: 100 },
  ],
  words: [
    { id: 0, text: 'Welcome', page: 1, bbox: { x: 0, y: 0, w: 10, h: 10 } },
    { id: 1, text: 'Later.', page: 2, bbox: { x: 0, y: 0, w: 10, h: 10 } },
  ],
  lines: [
    { id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Welcome' },
    { id: 1, page: 2, startWordId: 1, endWordId: 1, text: 'Later.' },
  ],
  sentences: [
    { id: 0, page: 1, startWordId: 0, endWordId: 0, text: 'Welcome' },
    { id: 1, page: 2, startWordId: 1, endWordId: 1, text: 'Later.' },
  ],
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  window.location.hash = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('LibraryPage', () => {
  it('shows My bookmarks and opens with a pending jump', async () => {
    localStorage.clear();
    sessionStorage.clear();
    addBookmark({
      bookId: 'class-8-english',
      wordId: 0,
      page: 1,
      text: 'Welcome to reading',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(library)));

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'My bookmarks' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Open Page 1/ }));

    expect(window.location.hash).toBe('#/read/class-8-english');
    expect(JSON.parse(sessionStorage.getItem('studybook.pendingJump') || 'null')).toEqual({
      bookId: 'class-8-english',
      wordId: 0,
    });
  });

  it('loads the prepared index and links each book to its reader route', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(library)));

    render(<App />);

    expect(screen.getByRole('heading', { name: 'Studybook' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'English' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /English/ })).toHaveAttribute(
      'href',
      '#/read/class-8-english',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/prepared/index.json',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('shows the reader route for the selected book', async () => {
    window.location.hash = '#/read/class-8-english';
    const cancel = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      return Promise.resolve(
        new Response(JSON.stringify(url.endsWith('index.json') ? library : preparedBook)),
      );
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'English' })).toBeInTheDocument();
    });
    expect(screen.getByText('Welcome')).toHaveClass('is-active');
    expect(fetchMock).toHaveBeenCalledWith(
      '/prepared/class-8-english.json',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('applies a pending bookmark jump to a second sentence when opening the reader', async () => {
    setPendingJump('class-8-english', 1);
    window.location.hash = '#/read/class-8-english';
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn() });
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      return Promise.resolve(
        new Response(JSON.stringify(url.endsWith('index.json') ? library : twoSentenceBook)),
      );
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Later.')).toHaveClass('is-active');
    });
    expect(screen.queryByText('Welcome')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('studybook.pendingJump')).toBeNull();
  });
});
