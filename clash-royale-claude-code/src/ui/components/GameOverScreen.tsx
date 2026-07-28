import type { MatchResult, ReadonlyGameState } from '@/engine/types';

interface GameOverScreenProps {
  result: MatchResult;
  state: ReadonlyGameState;
  onRematch: () => void;
  onQuit: () => void;
}

const COPY: Record<MatchResult, { title: string; subtitle: string; className: string }> = {
  player: {
    title: '🏆 Victory!',
    subtitle: 'The arena is yours.',
    className: 'panel__title panel__title--win',
  },
  enemy: {
    title: 'Defeat',
    subtitle: 'Your towers have fallen. Try a different push next time.',
    className: 'panel__title panel__title--lose',
  },
  draw: {
    title: 'Draw',
    subtitle: 'Neither side could break through.',
    className: 'panel__title',
  },
};

/** End-of-match summary with the stats that actually decided the game. */
export function GameOverScreen({ result, state, onRematch, onQuit }: GameOverScreenProps) {
  const copy = COPY[result];

  return (
    <div className="overlay">
      <div className="panel">
        <h2 className={copy.className}>{copy.title}</h2>
        <p className="panel__subtitle">{copy.subtitle}</p>

        <div className="stats">
          <StatRow
            label="Crowns"
            player={state.player.crowns}
            enemy={state.enemy.crowns}
          />
          <StatRow
            label="Tower damage"
            player={Math.round(state.player.towerDamage)}
            enemy={Math.round(state.enemy.towerDamage)}
          />
          <StatRow
            label="Elixir spent"
            player={Math.round(state.player.elixirSpent)}
            enemy={Math.round(state.enemy.elixirSpent)}
          />
        </div>

        <div className="panel__actions">
          <button className="btn btn--gold" onClick={onRematch}>
            Rematch
          </button>
          <button className="btn btn--ghost" onClick={onQuit}>
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, player, enemy }: { label: string; player: number; enemy: number }) {
  return (
    <>
      <span className="stats__player">{player}</span>
      <span className="stats__label">{label}</span>
      <span className="stats__enemy">{enemy}</span>
    </>
  );
}
