import { useState } from 'react';
import type { Bookmark } from '../lib/bookmarks';

interface BookmarkListProps {
  bookmarks: Bookmark[];
  titleForBook?: (bookId: string) => string;
  onOpen: (bookmark: Bookmark) => void;
  onRename: (id: string, label: string) => void;
  onRemove: (id: string) => void;
}

export default function BookmarkList({
  bookmarks,
  titleForBook,
  onOpen,
  onRename,
  onRemove,
}: BookmarkListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  if (bookmarks.length === 0) return null;

  return (
    <ul className="bookmark-list">
      {bookmarks.map((bookmark) => {
        const title = titleForBook?.(bookmark.bookId);
        const isEditing = editingId === bookmark.id;
        const isConfirming = confirmId === bookmark.id;

        return (
          <li className="bookmark-list__item" key={bookmark.id}>
            {title ? <p className="bookmark-list__book">{title}</p> : null}
            {isEditing ? (
              <form
                className="bookmark-list__rename"
                onSubmit={(event) => {
                  event.preventDefault();
                  onRename(bookmark.id, draft);
                  setEditingId(null);
                }}
              >
                <label className="visually-hidden" htmlFor={`bookmark-name-${bookmark.id}`}>
                  Bookmark name
                </label>
                <input
                  id={`bookmark-name-${bookmark.id}`}
                  aria-label="Bookmark name"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <button type="submit">Save name</button>
                <button type="button" onClick={() => setEditingId(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <p className="bookmark-list__label">
                  <span className="bookmark-list__page">Page {bookmark.page}</span>
                  {' — '}
                  {bookmark.label}
                </p>
                <div className="bookmark-list__actions">
                  <button
                    type="button"
                    aria-label={`Open ${bookmark.label}`}
                    onClick={() => onOpen(bookmark)}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${bookmark.label}`}
                    onClick={() => {
                      setEditingId(bookmark.id);
                      setDraft(bookmark.label);
                      setConfirmId(null);
                    }}
                  >
                    Rename
                  </button>
                  {isConfirming ? (
                    <button
                      type="button"
                      aria-label={`Confirm remove ${bookmark.label}`}
                      onClick={() => {
                        onRemove(bookmark.id);
                        setConfirmId(null);
                      }}
                    >
                      Confirm remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remove ${bookmark.label}`}
                      onClick={() => setConfirmId(bookmark.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
