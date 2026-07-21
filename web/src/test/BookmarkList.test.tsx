import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BookmarkList from '../components/BookmarkList';
import type { Bookmark } from '../lib/bookmarks';

const bookmark: Bookmark = {
  id: 'b1',
  bookId: 'english',
  wordId: 10,
  page: 2,
  label: 'Page 2 - Hello',
  createdAt: 1,
};

afterEach(cleanup);

describe('BookmarkList', () => {
  it('opens, renames inline, and confirms remove', () => {
    const onOpen = vi.fn();
    const onRename = vi.fn();
    const onRemove = vi.fn();

    render(
      <BookmarkList
        bookmarks={[bookmark]}
        titleForBook={() => 'English'}
        onOpen={onOpen}
        onRename={onRename}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.getByText('Page 2 - Hello')).toBeInTheDocument();
    expect(screen.queryByText(/Page 2 - Page 2/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Page 2 - Hello' }));
    expect(onOpen).toHaveBeenCalledWith(bookmark);

    fireEvent.click(screen.getByRole('button', { name: 'Rename Page 2 - Hello' }));
    fireEvent.change(screen.getByLabelText('Bookmark name'), {
      target: { value: 'Pond' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(onRename).toHaveBeenCalledWith('b1', 'Pond');

    fireEvent.click(screen.getByRole('button', { name: 'Remove Page 2 - Hello' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm remove Page 2 - Hello' }));
    expect(onRemove).toHaveBeenCalledWith('b1');
  });
});
