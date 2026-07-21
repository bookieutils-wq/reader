import type { ReaderView } from '../lib/progress';

interface ViewToggleProps {
  view: ReaderView;
  onChange: (view: ReaderView) => void;
}

export default function ViewToggle({ view, onChange }: ViewToggleProps) {
  return (
    <div className="dock-picker" aria-label="Reader view" role="group">
      <span className="dock-picker__label">Show</span>
      <div className="dock-picker__choices">
        <button
          aria-label="Easy text"
          aria-pressed={view === 'easy'}
          className="dock-chip"
          onClick={() => onChange('easy')}
          type="button"
        >
          Easy text
        </button>
        <button
          aria-label="Book page"
          aria-pressed={view === 'book'}
          className="dock-chip"
          onClick={() => onChange('book')}
          type="button"
        >
          Book page
        </button>
      </div>
    </div>
  );
}
