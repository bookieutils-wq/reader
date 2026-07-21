import type { HighlightMode } from '../types/book';
import type { ReaderView } from '../lib/progress';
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
}: ControlDockProps) {
  return (
    <aside className="control-dock" aria-label="Reading controls">
      <div className="control-dock__playback">
        <button
          aria-label="Previous"
          className="dock-button"
          onClick={onPrev}
          type="button"
        >
          <span aria-hidden="true">&larr;</span> Previous
        </button>
        <button
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="dock-button dock-button--play"
          onClick={isPlaying ? onPause : onPlay}
          type="button"
        >
          <span aria-hidden="true">{isPlaying ? '\u23F8' : '\u25B6'}</span>
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <button aria-label="Next" className="dock-button" onClick={onNext} type="button">
          Next <span aria-hidden="true">&rarr;</span>
        </button>
      </div>

      <div className="control-dock__speed" aria-label="Reading speed" role="group">
        <button aria-label="Slow" className="dock-button" onClick={onSlower} type="button">
          Slow
        </button>
        <output aria-label="Current speed">{rate.toFixed(1)}&times;</output>
        <button aria-label="Faster" className="dock-button" onClick={onFaster} type="button">
          Faster
        </button>
      </div>

      <HighlightModePicker mode={mode} onChange={onModeChange} />
      <ViewToggle view={view} onChange={onViewChange} />
    </aside>
  );
}
