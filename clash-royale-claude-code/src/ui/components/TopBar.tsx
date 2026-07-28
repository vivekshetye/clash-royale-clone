import { memo } from 'react';
import type { MatchPhase } from '@/engine/types';

/** Formats seconds as m:ss, never negative. */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const PHASE_LABEL: Record<MatchPhase, string> = {
  countdown: 'Get ready',
  normal: 'Battle',
  double: 'Double elixir',
  overtime: 'Sudden death',
  finished: 'Match over',
};

interface TopBarProps {
  playerCrowns: number;
  enemyCrowns: number;
  timeRemaining: number;
  phase: MatchPhase;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

/** Crown pips, clock, and the pause/mute controls. */
export const TopBar = memo(function TopBar({
  playerCrowns,
  enemyCrowns,
  timeRemaining,
  phase,
  muted,
  onPause,
  onToggleMute,
}: TopBarProps) {
  const urgent = phase !== 'countdown' && phase !== 'finished' && timeRemaining <= 60;

  return (
    <header className="topbar">
      <div className="crowns crowns--enemy">
        <Pips count={enemyCrowns} />
        <span>{enemyCrowns}</span>
      </div>

      <div className="timer">
        <div className={`timer__value${urgent ? ' timer__value--urgent' : ''}`}>
          {formatTime(timeRemaining)}
        </div>
        <div
          className={`timer__phase${phase === 'double' || phase === 'overtime' ? ' timer__phase--hot' : ''}`}
        >
          {PHASE_LABEL[phase]}
        </div>
      </div>

      <div className="crowns crowns--player">
        <div className="topbar__actions">
          <button
            className="icon-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute (M)' : 'Mute (M)'}
            title={muted ? 'Unmute (M)' : 'Mute (M)'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button className="icon-btn" onClick={onPause} aria-label="Pause (Esc)" title="Pause (Esc)">
            ❚❚
          </button>
        </div>
        <span>{playerCrowns}</span>
        <Pips count={playerCrowns} />
      </div>
    </header>
  );
});

function Pips({ count }: { count: number }) {
  return (
    <div className="crowns__pips" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`crowns__pip${i < count ? ' crowns__pip--on' : ''}`} />
      ))}
    </div>
  );
}
