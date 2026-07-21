import { useEffect, useState, type FormEvent } from 'react';
import type { HighlightMode } from '../types/book';
import type { Bookmark } from '../lib/bookmarks';
import type { ReaderView } from '../lib/progress';
import BookmarkList from './BookmarkList';
import HighlightModePicker from './HighlightModePicker';
import ViewToggle from './ViewToggle';

interface ControlDockProps {
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onSlower: () => void;
  onFaster: () => void;
  onPrev: () => void;
  onNext: () => void;
  mode: HighlightMode;
  onModeChange: (mode: HighlightMode) => void;
  view: ReaderView;
  onViewChange: (view: ReaderView) => void;
  rate: number;
  currentPage: number;
  pageCount: number;
  onGoToPage: (page: number) => void;
  showLabels: boolean;
  onShowLabelsChange: (showLabels: boolean) => void;
  bookmarks: Bookmark[];
  onSaveBookmark: () => void;
  onOpenBookmark: (bookmark: Bookmark) => void;
  onRenameBookmark: (id: string, label: string) => void;
  onRemoveBookmark: (id: string) => void;
}

function DockLabel({ show, children }: { show: boolean; children: string }) {
  if (!show) return null;
  return <span className="dock-button__label">{children}</span>;
}

export default function ControlDock({
  isPlaying,
  onPlay,
  onPause,
  onSlower,
  onFaster,
  onPrev,
  onNext,
  mode,
  onModeChange,
  view,
  onViewChange,
  rate,
  currentPage,
  pageCount,
  onGoToPage,
  showLabels,
  onShowLabelsChange,
  bookmarks,
  onSaveBookmark,
  onOpenBookmark,
  onRenameBookmark,
  onRemoveBookmark,
}: ControlDockProps) {
  const [draftPage, setDraftPage] = useState(String(currentPage));
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setDraftPage(String(currentPage));
  }, [currentPage]);

  function submitPage(event: FormEvent) {
    event.preventDefault();
    const nextPage = Number.parseInt(draftPage, 10);
    if (!Number.isInteger(nextPage)) {
      setDraftPage(String(currentPage));
      return;
    }
    onGoToPage(nextPage);
  }

  return (
    <aside
      className={`control-dock${showLabels ? '' : ' control-dock--icons-only'}${
        moreOpen ? ' control-dock--more-open' : ''
      }`}
      aria-label="Reading controls"
    >
      {moreOpen ? (
        <div className="control-dock__more" id="control-dock-more">
          <div className="control-dock__more-grid">
            <div className="dock-picker control-dock__card" aria-label="Navigate" role="group">
              {showLabels ? <span className="dock-picker__label">Navigate</span> : null}
              <div className="dock-picker__choices control-dock__playback">
                <button
                  aria-label="Previous"
                  className="dock-button"
                  onClick={onPrev}
                  type="button"
                >
                  <span aria-hidden="true">{'\u23EE'}</span>
                  <DockLabel show={showLabels}>Previous</DockLabel>
                </button>
                <button aria-label="Next" className="dock-button" onClick={onNext} type="button">
                  <span aria-hidden="true">{'\u23ED'}</span>
                  <DockLabel show={showLabels}>Next</DockLabel>
                </button>
              </div>
            </div>

            <div className="dock-picker control-dock__card" aria-label="Speed" role="group">
              {showLabels ? <span className="dock-picker__label">Speed</span> : null}
              <div className="dock-picker__choices control-dock__speed">
                <button aria-label="Slow" className="dock-button" onClick={onSlower} type="button">
                  <span aria-hidden="true">{'\uD83D\uDC22'}</span>
                  <DockLabel show={showLabels}>Slow</DockLabel>
                </button>
                <output aria-label="Current speed">{rate.toFixed(1)}&times;</output>
                <button
                  aria-label="Faster"
                  className="dock-button"
                  onClick={onFaster}
                  type="button"
                >
                  <span aria-hidden="true">{'\uD83D\uDC07'}</span>
                  <DockLabel show={showLabels}>Faster</DockLabel>
                </button>
              </div>
            </div>

            <div className="control-dock__card">
              <HighlightModePicker mode={mode} onChange={onModeChange} showLabels={showLabels} />
            </div>

            <div className="control-dock__show-group control-dock__card">
              <ViewToggle view={view} onChange={onViewChange} showLabels={showLabels} />
              <div className="control-dock__prefs">
                <button
                  aria-label={showLabels ? 'Icons only' : 'Show labels'}
                  aria-pressed={!showLabels}
                  className="dock-button dock-button--prefs"
                  onClick={() => onShowLabelsChange(!showLabels)}
                  type="button"
                >
                  <span aria-hidden="true">{showLabels ? '\u25A1' : '\u2630'}</span>
                  <DockLabel show={showLabels}>Icons only</DockLabel>
                </button>
              </div>
            </div>
          </div>

          <div className="control-dock__bookmarks" aria-label="Bookmarks" role="group">
            <button
              type="button"
              className="dock-button"
              aria-label="Save bookmark"
              onClick={onSaveBookmark}
            >
              <span aria-hidden="true">{'\u2605'}</span>
              <DockLabel show={showLabels}>Save bookmark</DockLabel>
            </button>
            <BookmarkList
              bookmarks={bookmarks}
              onOpen={onOpenBookmark}
              onRename={onRenameBookmark}
              onRemove={onRemoveBookmark}
            />
          </div>
        </div>
      ) : null}

      <div className="control-dock__primary">
        <button
          aria-label="Previous page"
          className="dock-button"
          disabled={currentPage <= 1}
          onClick={() => onGoToPage(currentPage - 1)}
          type="button"
        >
          <span aria-hidden="true">{'\u25C0'}</span>
          <DockLabel show={showLabels}>Previous page</DockLabel>
        </button>

        <form className="control-dock__page-jump" onSubmit={submitPage}>
          <label className="control-dock__page-jump-label" htmlFor="page-number-input">
            Page
          </label>
          <input
            aria-label="Page number"
            id="page-number-input"
            inputMode="numeric"
            min={1}
            max={pageCount}
            onChange={(event) => setDraftPage(event.target.value)}
            type="number"
            value={draftPage}
          />
          <span className="control-dock__page-total">of {pageCount}</span>
        </form>

        <button
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="dock-button dock-button--play"
          onClick={isPlaying ? onPause : onPlay}
          type="button"
        >
          <span aria-hidden="true">{isPlaying ? '\u23F8' : '\u25B6'}</span>
          <DockLabel show={showLabels}>{isPlaying ? 'Pause' : 'Play'}</DockLabel>
        </button>

        <button
          aria-label="Next page"
          className="dock-button"
          disabled={currentPage >= pageCount}
          onClick={() => onGoToPage(currentPage + 1)}
          type="button"
        >
          <DockLabel show={showLabels}>Next page</DockLabel>
          <span aria-hidden="true">{'\u25B6'}</span>
        </button>

        <button
          aria-controls="control-dock-more"
          aria-expanded={moreOpen}
          aria-label={moreOpen ? 'Hide controls' : 'More controls'}
          className="dock-button dock-button--more"
          onClick={() => setMoreOpen((open) => !open)}
          type="button"
        >
          <span aria-hidden="true">{moreOpen ? '\u25BC' : '\u25B2'}</span>
          <DockLabel show={showLabels}>{moreOpen ? 'Hide' : 'More'}</DockLabel>
        </button>
      </div>
    </aside>
  );
}
