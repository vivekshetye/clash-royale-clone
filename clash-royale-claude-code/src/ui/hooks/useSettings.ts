import { useCallback, useEffect, useState } from 'react';
import { audio } from '@/audio/AudioEngine';
import { loadSettings, saveSettings, type PersistedState } from '@/utils/storage';

/**
 * Settings + lifetime record, persisted to localStorage and mirrored into the
 * audio engine so volume changes take effect immediately.
 */
export function useSettings() {
  const [settings, setSettings] = useState<PersistedState>(() => loadSettings());

  // Push audio-related settings into the engine whenever they change.
  useEffect(() => {
    audio.setMasterVolume(settings.masterVolume);
    audio.setSfxVolume(settings.sfxVolume);
    audio.setMuted(settings.muted);
  }, [settings.masterVolume, settings.sfxVolume, settings.muted]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const update = useCallback((patch: Partial<PersistedState>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleMute = useCallback(() => {
    setSettings((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  /** Records a finished match into the lifetime tally. */
  const recordResult = useCallback((result: 'player' | 'enemy' | 'draw') => {
    setSettings((prev) => ({
      ...prev,
      wins: prev.wins + (result === 'player' ? 1 : 0),
      losses: prev.losses + (result === 'enemy' ? 1 : 0),
      draws: prev.draws + (result === 'draw' ? 1 : 0),
    }));
  }, []);

  return { settings, update, toggleMute, recordResult };
}
