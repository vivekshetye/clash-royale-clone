import { SettingsPanel } from './SettingsPanel';
import type { PersistedState } from '@/utils/storage';

interface PauseOverlayProps {
  settings: PersistedState;
  onChangeSettings: (patch: Partial<PersistedState>) => void;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

/** Freezes play and exposes settings without leaving the match. */
export function PauseOverlay({
  settings,
  onChangeSettings,
  onResume,
  onRestart,
  onQuit,
}: PauseOverlayProps) {
  return (
    <div className="overlay">
      <div className="panel">
        <h2 className="panel__title">Paused</h2>
        <p className="panel__subtitle">The battle is frozen.</p>

        {/* Difficulty is locked here: changing it mid-match would be unfair. */}
        <SettingsPanel settings={settings} onChange={onChangeSettings} difficultyLocked />

        <div className="panel__actions">
          <button className="btn btn--primary" onClick={onResume}>
            Resume
          </button>
          <button className="btn btn--ghost" onClick={onRestart}>
            Restart match
          </button>
          <button className="btn btn--ghost" onClick={onQuit}>
            Quit to menu
          </button>
        </div>
      </div>
    </div>
  );
}
