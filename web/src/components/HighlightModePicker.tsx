import type { HighlightMode } from '../types/book';

interface HighlightModePickerProps {
  mode: HighlightMode;
  onChange: (mode: HighlightMode) => void;
  showLabels: boolean;
}

const options: Array<{ value: HighlightMode; label: string; icon: string }> = [
  { value: 'sentence', label: 'Sentence', icon: 'S' },
  { value: 'line', label: 'Line', icon: 'L' },
  { value: 'word', label: 'Word', icon: 'W' },
];

export default function HighlightModePicker({
  mode,
  onChange,
  showLabels,
}: HighlightModePickerProps) {
  return (
    <div className="dock-picker" aria-label="Highlight mode" role="group">
      {showLabels ? <span className="dock-picker__label">Follow by</span> : null}
      <div className="dock-picker__choices">
        {options.map((option) => (
          <button
            aria-label={option.label}
            aria-pressed={mode === option.value}
            className="dock-chip"
            key={option.value}
            onClick={() => onChange(option.value)}
            type="button"
          >
            {showLabels ? option.label : option.icon}
          </button>
        ))}
      </div>
    </div>
  );
}
