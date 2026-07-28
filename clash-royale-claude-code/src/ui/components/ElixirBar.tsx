import { memo } from 'react';
import { ELIXIR_MAX } from '@/engine/constants';
import type { MatchPhase } from '@/engine/types';

/**
 * The elixir meter.
 *
 * Elixir is a continuous float in the engine, so each pip is filled
 * proportionally — the bar animates smoothly instead of snapping between
 * whole numbers.
 */
interface ElixirBarProps {
  elixir: number;
  phase: MatchPhase;
}

export const ElixirBar = memo(function ElixirBar({ elixir, phase }: ElixirBarProps) {
  const boosted = phase === 'double' || phase === 'overtime';
  const pips = Array.from({ length: ELIXIR_MAX }, (_, i) => {
    // Fraction of this pip that is filled: 1 for fully charged, 0 for empty.
    const fill = Math.max(0, Math.min(1, elixir - i));
    return fill;
  });

  return (
    <div
      className={`elixir${boosted ? ' elixir--boosted' : ''}`}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={ELIXIR_MAX}
      aria-valuenow={Math.floor(elixir)}
      aria-label="Elixir"
    >
      <span className="elixir__count">{Math.floor(elixir)}</span>
      <div className="elixir__track">
        {pips.map((fill, i) => (
          <div className="elixir__pip" key={i}>
            <div className="elixir__pip-fill" style={{ width: `${fill * 100}%` }} />
          </div>
        ))}
      </div>
      {boosted && (
        <span className="elixir__boost">{phase === 'overtime' ? '×3' : '×2'}</span>
      )}
    </div>
  );
});
