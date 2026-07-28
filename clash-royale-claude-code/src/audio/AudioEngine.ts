/**
 * Thin wrapper over a single Web Audio graph.
 *
 * Browsers refuse to start an AudioContext until a user gesture, so the context
 * is created lazily on the first `unlock()` (wired to the first pointer/key
 * event) rather than at import time. Every sound in the game is synthesized —
 * no audio files ship with the project.
 *
 *   destination <- masterGain <- sfxGain <- individual voices
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private _masterVolume = 0.7;
  private _sfxVolume = 0.8;
  private _muted = false;

  /** Rate-limits identical sounds so a big fight does not turn into a wall. */
  private lastPlayed = new Map<string, number>();

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  get muted(): boolean {
    return this._muted;
  }

  get masterVolume(): number {
    return this._masterVolume;
  }

  get sfxVolume(): number {
    return this._sfxVolume;
  }

  /** Must be called from inside a user-gesture handler. Safe to call often. */
  unlock(): void {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private init(): void {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return; // Audio simply stays off on unsupported browsers.

    this.ctx = new Ctor();
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.applyGains();
    this.noiseBuffer = this.createNoiseBuffer();
  }

  setMasterVolume(v: number): void {
    this._masterVolume = clamp01(v);
    this.applyGains();
  }

  setSfxVolume(v: number): void {
    this._sfxVolume = clamp01(v);
    this.applyGains();
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    this.applyGains();
  }

  toggleMuted(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  private applyGains(): void {
    if (!this.masterGain || !this.sfxGain) return;
    this.masterGain.gain.value = this._muted ? 0 : this._masterVolume;
    this.sfxGain.gain.value = this._sfxVolume;
  }

  /** One second of white noise, reused by every percussive sound. */
  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, rate, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /**
   * Returns false when the same `key` played within `minGap` seconds. Used to
   * stop twenty simultaneous sword hits from clipping the output.
   */
  private throttle(key: string, minGap: number): boolean {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    const last = this.lastPlayed.get(key);
    if (last !== undefined && now - last < minGap) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  // -------------------------------------------------------------------------
  // Voice primitives
  // -------------------------------------------------------------------------

  /** A pitched tone with an exponential decay envelope. */
  tone(opts: {
    freq: number;
    /** Optional end frequency for a sweep. */
    freqEnd?: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    delay?: number;
    /** Attack time as a fraction of duration. */
    attack?: number;
  }): void {
    if (!this.ctx || !this.sfxGain || this._muted) return;
    const t0 = this.ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.duration;
    const peak = opts.gain ?? 0.3;

    const osc = this.ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), t0 + dur);
    }

    const env = this.ctx.createGain();
    const attack = Math.max(0.004, dur * (opts.attack ?? 0.05));
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Filtered noise burst — the basis of impacts, explosions, and whooshes. */
  noise(opts: {
    duration: number;
    gain?: number;
    delay?: number;
    filter?: BiquadFilterType;
    freq?: number;
    freqEnd?: number;
    q?: number;
  }): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this._muted) return;
    const t0 = this.ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.duration;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.filter ?? 'lowpass';
    filter.frequency.setValueAtTime(opts.freq ?? 1200, t0);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t0 + dur);
    }
    filter.Q.value = opts.q ?? 1;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(opts.gain ?? 0.25, t0 + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  /** Plays a short melody as a sequence of tones. */
  melody(
    notes: Array<{ freq: number; at: number; dur: number; gain?: number }>,
    type: OscillatorType = 'triangle',
  ): void {
    for (const n of notes) {
      this.tone({ freq: n.freq, duration: n.dur, delay: n.at, type, gain: n.gain ?? 0.28 });
    }
  }

  /** Exposed so `sfx.ts` can rate-limit without reaching into internals. */
  allow(key: string, minGap: number): boolean {
    return this.throttle(key, minGap);
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
  }
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Single shared instance — there is only ever one audio output. */
export const audio = new AudioEngine();
