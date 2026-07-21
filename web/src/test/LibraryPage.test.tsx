import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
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

afterEach(() => {
  cleanup();
  window.location.hash = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('LibraryPage', () => {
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
});
