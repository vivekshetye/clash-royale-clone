import type { Difficulty } from '@/data/decks';
import type { PersistedState } from '@/utils/storage';

interface SettingsPanelProps {
  settings: PersistedState;
  onChange: (patch: Partial<PersistedState>) => void;
  /** Difficulty is locked mid-match to avoid changing the rules underfoot. */
  difficultyLocked?: boolean;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

/** Volume sliders, mute, and difficulty. Shared by the menu and pause screen. */
export function SettingsPanel({ settings, onChange, difficultyLocked }: SettingsPanelProps) {
  return (
    <div>
      <label className="setting">
        <span>Master volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.masterVolume}
          onChange={(e) => onChange({ masterVolume: Number(e.target.value) })}
        />
      </label>

      <label className="setting">
        <span>Sound effects</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.sfxVolume}
          onChange={(e) => onChange({ sfxVolume: Number(e.target.value) })}
        />
      </label>

      <label className="setting">
        <span>Mute all</span>
        <input
          type="checkbox"
          checked={settings.muted}
          onChange={(e) => onChange({ muted: e.target.checked })}
        />
      </label>

      <div className="setting">
        <span>Difficulty</span>
        <div className="segmented" role="group" aria-label="Difficulty">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              aria-pressed={settings.difficulty === d}
              disabled={difficultyLocked}
              onClick={() => onChange({ difficulty: d })}
              style={difficultyLocked ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
