import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const library = [
  {
    id: 'class-8-english',
    title: 'English',
    classLabel: 'Class 8',
    language: 'en-IN',
    preparedPath: '/prepared/class-8-english.json',
  },
];

afterEach(() => {
  cleanup();
  window.location.hash = '';
  vi.restoreAllMocks();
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

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('class-8-english')).toBeInTheDocument();
    });
  });
});
