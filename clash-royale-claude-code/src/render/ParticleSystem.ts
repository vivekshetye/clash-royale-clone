/**
 * Pooled particle system.
 *
 * Particles are pre-allocated once and recycled forever, so a busy fight never
 * triggers a GC pause mid-frame. Positions are in TILE space, matching the
 * engine, and the renderer applies the tile→pixel transform.
 */

export type ParticleShape = 'spark' | 'puff' | 'ring' | 'shard' | 'text';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Drag applied per second: velocity *= (1 - friction * dt). */
  friction: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  /** Size multiplier at end of life; > 1 grows, < 1 shrinks. */
  sizeEnd: number;
  color: string;
  shape: ParticleShape;
  rotation: number;
  spin: number;
  /** Only used by `text` particles (damage numbers). */
  text: string;
}

const POOL_SIZE = 600;

const makeParticle = (): Particle => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  friction: 0,
  gravity: 0,
  life: 0,
  maxLife: 1,
  size: 0.1,
  sizeEnd: 1,
  color: '#fff',
  shape: 'spark',
  rotation: 0,
  spin: 0,
  text: '',
});

export type ParticleOptions = Partial<Omit<Particle, 'active' | 'maxLife'>> & {
  x: number;
  y: number;
  life?: number;
};

export class ParticleSystem {
  private pool: Particle[] = Array.from({ length: POOL_SIZE }, makeParticle);
  private cursor = 0;

  /** Screen shake, in tiles. Decays exponentially. */
  private shake = 0;

  get shakeAmount(): number {
    return this.shake;
  }

  /**
   * Grabs the next free particle. When the pool is saturated the oldest slot is
   * reused rather than allocating — dropping a spark is always preferable to a
   * frame hitch.
   */
  private acquire(): Particle {
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.pool[(this.cursor + i) % POOL_SIZE];
      if (!p.active) {
        this.cursor = (this.cursor + i + 1) % POOL_SIZE;
        return p;
      }
    }
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    return p;
  }

  emit(o: ParticleOptions): void {
    const p = this.acquire();
    p.active = true;
    p.x = o.x;
    p.y = o.y;
    p.vx = o.vx ?? 0;
    p.vy = o.vy ?? 0;
    p.friction = o.friction ?? 1.5;
    p.gravity = o.gravity ?? 0;
    p.life = o.life ?? 0.6;
    p.maxLife = p.life;
    p.size = o.size ?? 0.1;
    p.sizeEnd = o.sizeEnd ?? 0;
    p.color = o.color ?? '#ffffff';
    p.shape = o.shape ?? 'spark';
    p.rotation = o.rotation ?? 0;
    p.spin = o.spin ?? 0;
    p.text = o.text ?? '';
  }

  /** Radial burst — the workhorse behind hits, deaths, and explosions. */
  burst(
    x: number,
    y: number,
    count: number,
    opts: { color: string; speed?: number; size?: number; life?: number; shape?: ParticleShape; gravity?: number },
  ): void {
    const speed = opts.speed ?? 3;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.emit({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: opts.color,
        size: (opts.size ?? 0.09) * (0.6 + Math.random() * 0.8),
        life: (opts.life ?? 0.5) * (0.7 + Math.random() * 0.6),
        shape: opts.shape ?? 'spark',
        gravity: opts.gravity ?? 0,
        friction: 2.4,
        spin: (Math.random() - 0.5) * 12,
      });
    }
  }

  /** Expanding ring, used for deploys and spell impacts. */
  ring(x: number, y: number, radius: number, color: string, life = 0.5): void {
    this.emit({
      x,
      y,
      size: radius * 0.25,
      sizeEnd: radius * 1.2,
      color,
      shape: 'ring',
      life,
      friction: 0,
    });
  }

  /** Floating damage number. */
  damageNumber(x: number, y: number, amount: number, color: string): void {
    this.emit({
      x,
      y,
      vy: -1.6,
      friction: 1.8,
      color,
      shape: 'text',
      text: String(Math.round(amount)),
      // Tile units; the renderer converts to pixels. Big hits read bigger.
      size: amount >= 300 ? 0.62 : 0.46,
      sizeEnd: amount >= 300 ? 0.78 : 0.58,
      life: 0.7,
    });
  }

  addShake(amount: number): void {
    this.shake = Math.min(0.6, this.shake + amount);
  }

  update(dt: number): void {
    this.shake *= Math.pow(0.001, dt);
    if (this.shake < 0.002) this.shake = 0;

    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      const drag = Math.max(0, 1 - p.friction * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
    }
  }

  /** Iterates live particles without allocating an intermediate array. */
  forEach(fn: (p: Particle) => void): void {
    for (const p of this.pool) {
      if (p.active) fn(p);
    }
  }

  clear(): void {
    for (const p of this.pool) p.active = false;
    this.shake = 0;
  }
}
