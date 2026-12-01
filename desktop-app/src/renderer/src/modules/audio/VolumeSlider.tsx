import { useEffect, useState, type ReactNode } from 'react';

export function VolumeSlider({ value, label, disabled, onChange }: {
  value: number; label: string; disabled?: boolean; onChange(value: number): void;
}): ReactNode {
  const [draft, setDraft] = useState<number | null>(null);
  useEffect(() => { setDraft(null); }, [value]);
  return (
    <label className="audio-level">
      <span className="lbl-mono">{label}</span>
      <span className="ligne">
        <input type="range" min={0} max={100} value={draft ?? value} aria-label={label} disabled={disabled}
          onChange={(event) => setDraft(Number(event.target.value))}
          onPointerUp={(event) => { if (draft !== null) onChange(Number(event.currentTarget.value)); }}
          onKeyUp={(event) => {
            if (draft !== null && ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
              onChange(Number(event.currentTarget.value));
            }
          }}
          onPointerCancel={() => setDraft(null)}
        />
        <output className="mono">{draft ?? value} %</output>
      </span>
    </label>
  );
}
