import type { HighlightMode } from '../types/book';

interface HighlightModePickerProps {
  mode: HighlightMode;
  onChange: (mode: HighlightMode) => void;
}

const options: Array<{ value: HighlightMode; label: string }> = [
  { value: 'sentence', label: 'Sentence' },
  { value: 'line', label: 'Line' },
  { value: 'word', label: 'Word' },
];

export default function HighlightModePicker({ mode, onChange }: HighlightModePickerProps) {
  return (
    <div className="dock-picker" aria-label="Highlight mode" role="group">
      <span className="dock-picker__label">Follow by</span>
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
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
