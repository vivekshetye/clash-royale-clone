import type { GameEngine } from '@/engine/GameEngine';
import type { Team } from '@/engine/types';
import { drawArena, invalidateArenaCache } from './layers/arena';
import { drawDeployZone, drawFlash, drawParticles, type DragPreview } from './layers/effects';
import { drawEntities } from './layers/entities';
import { ParticleSystem } from './ParticleSystem';
import { teamColors } from './theme';
import { computeViewport, pxToTile, type Viewport } from './viewport';
import type { Vec2 } from '@/engine/types';

/**
 * Owns the canvas, the requestAnimationFrame loop, and the particle system.
 *
 * The renderer drives the engine (`engine.advance`) rather than the other way
 * around, so there is exactly one clock in the app. It subscribes to engine
 * events to spawn particles and shake, which is why `engine/` needs no
 * knowledge of the presentation layer.
 */
export class ArenaRenderer {
  readonly particles = new ParticleSystem();

  private ctx: CanvasRenderingContext2D;
  private viewport: Viewport;
  private rafId = 0;
  private lastTime = 0;
  private time = 0;
  private dpr = 1;
  private running = false;

  /** Full-screen tint that fires when a tower falls. */
  private flash = 0;
  private flashTeam: Team = 'player';

  private drag: DragPreview | null = null;
  private unsubscribers: Array<() => void> = [];
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private engine: GameEngine,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;

    this.viewport = computeViewport(canvas.clientWidth || 1, canvas.clientHeight || 1);
    this.observeResize();
    this.subscribeToEngine();
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  destroy(): void {
    this.stop();
    this.resizeObserver?.disconnect();
    for (const off of this.unsubscribers) off();
    this.unsubscribers = [];
  }

  /** Clears transient visuals; called on restart. */
  reset(): void {
    this.particles.clear();
    this.flash = 0;
  }

  setDrag(drag: DragPreview | null): void {
    this.drag = drag;
  }

  /** Converts a pointer event's client coords into arena tile space. */
  clientToTile(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return pxToTile(this.viewport, clientX - rect.left, clientY - rect.top);
  }

  // -------------------------------------------------------------------------
  // Frame loop
  // -------------------------------------------------------------------------

  private frame = (now: number): void => {
    if (!this.running) return;

    // Cap dt so a backgrounded tab does not teleport the simulation forward.
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    this.time += dt;

    this.engine.advance(dt);
    this.particles.update(dt);
    this.flash = Math.max(0, this.flash - dt * 2.2);

    this.draw();
    this.rafId = requestAnimationFrame(this.frame);
  };

  private draw(): void {
    const { ctx } = this;
    const v = this.viewport;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Backdrop behind the letterboxed arena.
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, v.width, v.height);

    // Screen shake displaces the whole world, not the HUD.
    const shake = this.particles.shakeAmount;
    if (shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * shake * v.tile,
        (Math.random() - 0.5) * shake * v.tile,
      );
    }

    drawArena(ctx, v, this.time);

    if (this.drag) drawDeployZone(ctx, v, this.engine.state, this.drag, this.time);

    drawEntities(ctx, v, this.engine.state, this.time);
    drawParticles(ctx, v, this.particles);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    drawFlash(ctx, v, this.flash, this.flashTeam);
  }

  // -------------------------------------------------------------------------
  // Sizing
  // -------------------------------------------------------------------------

  private observeResize(): void {
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
  }

  private resize(): void {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;

    // Cap DPR at 2: beyond that the pixel cost outweighs any visible gain.
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    const bw = Math.max(1, Math.round(w * this.dpr));
    const bh = Math.max(1, Math.round(h * this.dpr));
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
      invalidateArenaCache();
    }

    this.viewport = computeViewport(w, h);
  }

  // -------------------------------------------------------------------------
  // Engine event -> visual effect
  // -------------------------------------------------------------------------

  private subscribeToEngine(): void {
    const { bus } = this.engine;
    const track = (off: () => void) => this.unsubscribers.push(off);

    track(bus.on('deploy', (e) => {
      const c = teamColors(e.team);
      this.particles.ring(e.pos.x, e.pos.y, 1.4, c.light, 0.55);
      this.particles.burst(e.pos.x, e.pos.y, 14, {
        color: c.light,
        speed: 3.5,
        size: 0.08,
        life: 0.5,
      });
    }));

    track(bus.on('hit', (e) => {
      const c = teamColors(e.team);
      this.particles.burst(e.pos.x, e.pos.y, e.crit ? 12 : 6, {
        color: e.crit ? '#ffd166' : c.light,
        speed: e.crit ? 4.5 : 2.6,
        size: 0.06,
        life: 0.32,
      });
      this.particles.damageNumber(e.pos.x, e.pos.y - 0.5, e.damage, e.crit ? '#ffd166' : '#ffffff');
      if (e.crit) this.particles.addShake(0.05);
    }));

    track(bus.on('death', (e) => {
      const c = teamColors(e.team);
      this.particles.burst(e.pos.x, e.pos.y, 18, {
        color: c.primary,
        speed: 3.2,
        size: e.radius * 0.3,
        life: 0.6,
        shape: 'shard',
        gravity: 3,
      });
      this.particles.burst(e.pos.x, e.pos.y, 8, {
        color: 'rgba(220,220,230,0.9)',
        speed: 1.4,
        size: e.radius * 0.5,
        life: 0.8,
        shape: 'puff',
      });
    }));

    track(bus.on('spellImpact', (e) => {
      this.particles.ring(e.pos.x, e.pos.y, e.radius, '#ffcf7a', 0.5);
      this.particles.burst(e.pos.x, e.pos.y, 26, {
        color: '#ff9a3d',
        speed: e.radius * 2.2,
        size: 0.12,
        life: 0.55,
      });
      this.particles.addShake(0.08);
    }));

    track(bus.on('towerDestroyed', (e) => {
      const c = teamColors(e.team);
      this.particles.burst(e.pos.x, e.pos.y, 60, {
        color: '#e6dfcc',
        speed: 5,
        size: 0.16,
        life: 1.1,
        shape: 'shard',
        gravity: 5,
      });
      this.particles.burst(e.pos.x, e.pos.y, 24, {
        color: c.primary,
        speed: 3,
        size: 0.2,
        life: 0.9,
        shape: 'puff',
      });
      this.particles.ring(e.pos.x, e.pos.y, 3.5, '#fff3c4', 0.8);
      this.particles.addShake(0.35);

      // Flash in the colour of whoever *scored*, not whoever lost the tower.
      this.flashTeam = e.team === 'player' ? 'enemy' : 'player';
      this.flash = 1;
    }));

    track(bus.on('matchEnd', (e) => {
      if (e.result === 'draw') return;
      // Confetti rains from the top of the arena for the winner.
      const color = e.result === 'player' ? '#7dd3fc' : '#fca5a5';
      for (let i = 0; i < 80; i++) {
        this.particles.emit({
          x: Math.random() * 18,
          y: -1 - Math.random() * 4,
          vx: (Math.random() - 0.5) * 2,
          vy: 2 + Math.random() * 3,
          color: Math.random() < 0.5 ? color : '#ffd166',
          size: 0.14,
          sizeEnd: 0.14,
          life: 3,
          shape: 'shard',
          gravity: 1.5,
          friction: 0.3,
          spin: (Math.random() - 0.5) * 14,
        });
      }
    }));
  }
}
