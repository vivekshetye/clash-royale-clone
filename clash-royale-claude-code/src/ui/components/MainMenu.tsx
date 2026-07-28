import { SettingsPanel } from './SettingsPanel';
import type { PersistedState } from '@/utils/storage';

interface MainMenuProps {
  settings: PersistedState;
  onChangeSettings: (patch: Partial<PersistedState>) => void;
  onStart: () => void;
}

/** Title screen: start the match, tune settings, review the lifetime record. */
export function MainMenu({ settings, onChangeSettings, onStart }: MainMenuProps) {
  return (
    <div className="overlay" style={{ position: 'fixed' }}>
      <div className="panel">
        <h1 className="menu-title">CLASH ARENA</h1>
        <p className="menu-tagline">
          Drag cards to deploy. Destroy more towers than your rival before the clock runs out.
        </p>

        <button className="btn btn--gold" style={{ width: '100%' }} onClick={onStart}>
          ⚔️ Battle
        </button>

        <div className="record">
          <div>
            <b>{settings.wins}</b>
            Wins
          </div>
          <div>
            <b>{settings.losses}</b>
            Losses
          </div>
          <div>
            <b>{settings.draws}</b>
            Draws
          </div>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '20px 0' }} />

        <SettingsPanel settings={settings} onChange={onChangeSettings} />

        <p className="hint">
          <kbd>1</kbd>–<kbd>4</kbd> select a card · <kbd>Esc</kbd> pause · <kbd>M</kbd> mute ·{' '}
          <kbd>R</kbd> restart
          <br />
          On touch devices, drag a card onto your half of the arena.
        </p>
      </div>
    </div>
  );
}
