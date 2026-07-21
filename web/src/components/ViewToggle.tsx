import type { ReaderView } from '../lib/progress';

interface ViewToggleProps {
  view: ReaderView;
  onChange: (view: ReaderView) => void;
  showLabels: boolean;
}

export default function ViewToggle({ view, onChange, showLabels }: ViewToggleProps) {
  return (
    <div className="dock-picker" aria-label="Reader view" role="group">
      {showLabels ? <span className="dock-picker__label">Show</span> : null}
      <div className="dock-picker__choices">
        <button
          aria-label="Easy text"
          aria-pressed={view === 'easy'}
          className="dock-chip"
          onClick={() => onChange('easy')}
          type="button"
        >
          {showLabels ? 'Easy text' : 'Aa'}
        </button>
        <button
          aria-label="Book page"
          aria-pressed={view === 'book'}
          className="dock-chip"
          onClick={() => onChange('book')}
          type="button"
        >
          {showLabels ? 'Book page' : '\uD83D\uDCD6'}
        </button>
      </div>
    </div>
  );
}
