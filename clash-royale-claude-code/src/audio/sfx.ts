import type { GameEngine } from '@/engine/GameEngine';
import { audio } from './AudioEngine';

/**
 * The game's entire sound palette, built from oscillators and noise bursts.
 *
 * Each function is a tiny bit of sound design rather than a sample playback
 * call, which is what lets the project ship with zero binary assets.
 */
export const sfx = {
  /** Card lifted off the hand. */
  cardPickup(): void {
    audio.tone({ freq: 420, freqEnd: 620, duration: 0.1, type: 'sine', gain: 0.16 });
  },

  /** Illegal drop / not enough elixir. */
  denied(): void {
    audio.tone({ freq: 200, freqEnd: 120, duration: 0.18, type: 'square', gain: 0.14 });
  },

  /** Troops hitting the ground. A thump plus a rising chime. */
  deploy(): void {
    audio.noise({ duration: 0.22, gain: 0.3, freq: 900, freqEnd: 140 });
    audio.tone({ freq: 300, freqEnd: 520, duration: 0.16, type: 'triangle', gain: 0.2 });
  },

  /** Melee swing — a short filtered whoosh. */
  swing(): void {
    if (!audio.allow('swing', 0.07)) return;
    audio.noise({ duration: 0.13, gain: 0.13, filter: 'bandpass', freq: 1800, freqEnd: 700, q: 1.6 });
  },

  /** Bow/musket shot. */
  shoot(): void {
    if (!audio.allow('shoot', 0.06)) return;
    audio.noise({ duration: 0.09, gain: 0.11, filter: 'highpass', freq: 2200 });
    audio.tone({ freq: 900, freqEnd: 1500, duration: 0.07, type: 'sawtooth', gain: 0.07 });
  },

  /** Generic impact. `heavy` is used for big single hits. */
  hit(heavy: boolean): void {
    if (!audio.allow(heavy ? 'hitBig' : 'hit', heavy ? 0.08 : 0.05)) return;
    audio.noise({
      duration: heavy ? 0.2 : 0.09,
      gain: heavy ? 0.26 : 0.12,
      freq: heavy ? 900 : 1600,
      freqEnd: heavy ? 120 : 400,
    });
    if (heavy) audio.tone({ freq: 150, freqEnd: 70, duration: 0.22, type: 'sine', gain: 0.22 });
  },

  /** Unit death — a descending blip and a puff. */
  death(): void {
    if (!audio.allow('death', 0.05)) return;
    audio.tone({ freq: 380, freqEnd: 150, duration: 0.18, type: 'triangle', gain: 0.13 });
    audio.noise({ duration: 0.16, gain: 0.1, freq: 800, freqEnd: 200 });
  },

  /** Spell detonation — layered noise with a low boom. */
  explosion(): void {
    audio.noise({ duration: 0.55, gain: 0.34, freq: 1400, freqEnd: 90 });
    audio.tone({ freq: 110, freqEnd: 42, duration: 0.55, type: 'sine', gain: 0.32 });
    audio.tone({ freq: 240, freqEnd: 80, duration: 0.3, type: 'sawtooth', gain: 0.12, delay: 0.02 });
  },

  /** A tower collapsing: rumble, debris, and a mournful fall. */
  towerFall(): void {
    audio.noise({ duration: 1.1, gain: 0.38, freq: 700, freqEnd: 60 });
    audio.tone({ freq: 90, freqEnd: 34, duration: 1.0, type: 'sine', gain: 0.34 });
    audio.melody(
      [
        { freq: 392, at: 0.0, dur: 0.18 },
        { freq: 330, at: 0.14, dur: 0.2 },
        { freq: 262, at: 0.3, dur: 0.34 },
      ],
      'triangle',
    );
  },

  /** Elixir bar reaching maximum. */
  elixirFull(): void {
    audio.melody(
      [
        { freq: 784, at: 0, dur: 0.09, gain: 0.13 },
        { freq: 1046, at: 0.07, dur: 0.12, gain: 0.13 },
      ],
      'sine',
    );
  },

  /** Double / triple elixir kicking in. */
  phaseChange(): void {
    audio.melody(
      [
        { freq: 523, at: 0, dur: 0.14 },
        { freq: 659, at: 0.1, dur: 0.14 },
        { freq: 784, at: 0.2, dur: 0.24 },
      ],
      'square',
    );
  },

  /** Countdown ticks and the FIGHT! sting. */
  countdownTick(): void {
    audio.tone({ freq: 660, duration: 0.12, type: 'square', gain: 0.18 });
  },

  fight(): void {
    audio.melody(
      [
        { freq: 523, at: 0, dur: 0.12, gain: 0.3 },
        { freq: 784, at: 0.1, dur: 0.12, gain: 0.3 },
        { freq: 1046, at: 0.2, dur: 0.3, gain: 0.32 },
      ],
      'square',
    );
  },

  victory(): void {
    audio.melody(
      [
        { freq: 523, at: 0.0, dur: 0.16 },
        { freq: 659, at: 0.14, dur: 0.16 },
        { freq: 784, at: 0.28, dur: 0.16 },
        { freq: 1046, at: 0.42, dur: 0.5 },
      ],
      'triangle',
    );
  },

  defeat(): void {
    audio.melody(
      [
        { freq: 523, at: 0.0, dur: 0.2 },
        { freq: 466, at: 0.18, dur: 0.2 },
        { freq: 392, at: 0.36, dur: 0.2 },
        { freq: 311, at: 0.54, dur: 0.6 },
      ],
      'triangle',
    );
  },

  draw(): void {
    audio.melody(
      [
        { freq: 440, at: 0, dur: 0.25 },
        { freq: 440, at: 0.28, dur: 0.45 },
      ],
      'triangle',
    );
  },

  uiClick(): void {
    audio.tone({ freq: 620, freqEnd: 880, duration: 0.07, type: 'square', gain: 0.12 });
  },
};

/**
 * Subscribes the sound palette to engine events.
 *
 * Returns an unsubscribe function. Keeping this wiring in one place means the
 * engine never imports audio, and audio never reads game state.
 */
export function connectAudio(engine: GameEngine): () => void {
  const offs: Array<() => void> = [];

  offs.push(
    engine.bus.on('deploy', () => sfx.deploy()),
    engine.bus.on('attack', (e) => (e.melee ? sfx.swing() : sfx.shoot())),
    engine.bus.on('hit', (e) => sfx.hit(e.crit)),
    engine.bus.on('death', () => sfx.death()),
    engine.bus.on('spellImpact', () => sfx.explosion()),
    engine.bus.on('towerDestroyed', () => sfx.towerFall()),
    engine.bus.on('elixirFull', (e) => {
      if (e.team === 'player') sfx.elixirFull();
    }),
    engine.bus.on('phaseChange', (e) => {
      if (e.phase === 'normal') sfx.fight();
      else if (e.phase === 'double' || e.phase === 'overtime') sfx.phaseChange();
    }),
    engine.bus.on('matchEnd', (e) => {
      if (e.result === 'player') sfx.victory();
      else if (e.result === 'enemy') sfx.defeat();
      else sfx.draw();
    }),
  );

  return () => {
    for (const off of offs) off();
  };
}
