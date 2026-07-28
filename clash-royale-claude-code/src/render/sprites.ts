import type { Team, Unit } from '@/engine/types';
import { teamColors } from './theme';

/**
 * Procedural unit art.
 *
 * Every sprite is drawn with plain canvas paths — no image assets ship with the
 * game. Each `draw*` receives a context already translated to the unit's
 * position and scaled so that 1 unit = 1 tile, which lets the shapes be
 * authored at a comfortable ~1.0 scale and reused at any zoom.
 */

export interface SpriteContext {
  ctx: CanvasRenderingContext2D;
  /** 0..1 sine used for idle bob and wing flap. */
  bob: number;
  /** 0..1, ramps up while the unit is mid-swing. */
  swing: number;
  team: Team;
  /** Horizontal facing: 1 = right, -1 = left. */
  flip: 1 | -1;
}

type Drawer = (s: SpriteContext) => void;

const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, r);
  ctx.fill();
};

/** Shared humanoid base: legs, torso in team colour, head. Returns head y. */
function humanoid(
  s: SpriteContext,
  opts: { scale: number; skin: string; torso: string; legs: string },
): number {
  const { ctx, bob } = s;
  const k = opts.scale;
  const lift = bob * 0.03 * k;

  ctx.fillStyle = opts.legs;
  roundRect(ctx, -0.13 * k, 0.26 * k - lift, 0.13 * k, 0.3 * k, 0.05 * k);
  roundRect(ctx, 0.13 * k, 0.26 * k + lift, 0.13 * k, 0.3 * k, 0.05 * k);

  ctx.fillStyle = opts.torso;
  roundRect(ctx, 0, -0.02 * k - lift, 0.42 * k, 0.44 * k, 0.14 * k);

  ctx.fillStyle = opts.skin;
  const headY = -0.38 * k - lift;
  circle(ctx, 0, headY, 0.19 * k);
  return headY;
}

const SKIN = '#f2c49b';

const drawKnight: Drawer = (s) => {
  const { ctx, swing } = s;
  const c = teamColors(s.team);
  const headY = humanoid(s, { scale: 1, skin: SKIN, torso: c.primary, legs: '#4a4a55' });

  // Helmet with a visor slit.
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.arc(0, headY, 0.21, Math.PI, 0);
  ctx.fill();
  roundRect(ctx, 0, headY + 0.05, 0.4, 0.14, 0.04);
  ctx.fillStyle = '#2a2f3a';
  roundRect(ctx, 0, headY + 0.05, 0.3, 0.05, 0.02);

  // Shield on the trailing arm.
  ctx.fillStyle = c.dark;
  roundRect(ctx, -0.28, 0.0, 0.2, 0.34, 0.06);

  // Sword swings forward on attack.
  ctx.save();
  ctx.translate(0.24, -0.02);
  ctx.rotate(-0.5 + swing * 1.7);
  ctx.fillStyle = '#e2e6ee';
  roundRect(ctx, 0, -0.24, 0.08, 0.5, 0.03);
  ctx.fillStyle = '#8a6a3a';
  roundRect(ctx, 0, 0.04, 0.18, 0.06, 0.02);
  ctx.restore();
};

const drawGiant: Drawer = (s) => {
  const { ctx, swing } = s;
  const c = teamColors(s.team);
  const k = 1.55;
  const headY = humanoid(s, { scale: k, skin: '#e8b183', torso: c.primary, legs: '#5b4632' });

  // Beard + topknot to read as "big friendly bruiser".
  ctx.fillStyle = '#4a3a2a';
  ctx.beginPath();
  ctx.arc(0, headY + 0.06 * k, 0.2 * k, 0, Math.PI);
  ctx.fill();
  circle(ctx, 0, headY - 0.2 * k, 0.08 * k);

  // Oversized fists.
  ctx.fillStyle = '#e8b183';
  circle(ctx, -0.34 * k, 0.06 * k, 0.14 * k);
  circle(ctx, 0.34 * k, 0.06 * k - swing * 0.18 * k, 0.15 * k);
};

const drawPekka: Drawer = (s) => {
  const { ctx, swing } = s;
  const c = teamColors(s.team);
  const k = 1.35;

  ctx.fillStyle = '#3a3f66';
  roundRect(ctx, -0.15 * k, 0.3 * k, 0.16 * k, 0.32 * k, 0.05 * k);
  roundRect(ctx, 0.15 * k, 0.3 * k, 0.16 * k, 0.32 * k, 0.05 * k);

  // Armoured torso with a glowing team-coloured core.
  ctx.fillStyle = '#4a4fa8';
  roundRect(ctx, 0, -0.02 * k, 0.5 * k, 0.5 * k, 0.12 * k);
  ctx.fillStyle = c.light;
  circle(ctx, 0, -0.02 * k, 0.09 * k);

  // Horned helm, glowing eye slit.
  ctx.fillStyle = '#2d3160';
  roundRect(ctx, 0, -0.4 * k, 0.34 * k, 0.3 * k, 0.08 * k);
  ctx.fillStyle = '#6f76d8';
  roundRect(ctx, 0, -0.4 * k, 0.24 * k, 0.06 * k, 0.02 * k);
  ctx.fillStyle = '#2d3160';
  ctx.beginPath();
  ctx.moveTo(-0.17 * k, -0.5 * k);
  ctx.lineTo(-0.34 * k, -0.78 * k);
  ctx.lineTo(-0.08 * k, -0.56 * k);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.17 * k, -0.5 * k);
  ctx.lineTo(0.34 * k, -0.78 * k);
  ctx.lineTo(0.08 * k, -0.56 * k);
  ctx.closePath();
  ctx.fill();

  // Greatsword.
  ctx.save();
  ctx.translate(0.3 * k, 0);
  ctx.rotate(-0.7 + swing * 2.1);
  ctx.fillStyle = '#c9cee8';
  roundRect(ctx, 0, -0.3 * k, 0.11 * k, 0.72 * k, 0.03 * k);
  ctx.restore();
};

const drawValkyrie: Drawer = (s) => {
  const { ctx, swing } = s;
  const c = teamColors(s.team);
  const headY = humanoid(s, { scale: 1.05, skin: SKIN, torso: c.primary, legs: '#6b4a3a' });

  // Ponytail.
  ctx.fillStyle = '#e2622f';
  circle(ctx, -0.14, headY - 0.04, 0.13);
  circle(ctx, -0.24, headY + 0.12, 0.09);

  // The double axe sweeps a full circle while attacking.
  ctx.save();
  ctx.rotate(swing * Math.PI * 2);
  ctx.fillStyle = '#8a6a3a';
  roundRect(ctx, 0, 0, 0.06, 0.9, 0.02);
  ctx.fillStyle = '#d7dbe4';
  roundRect(ctx, 0, -0.42, 0.3, 0.16, 0.05);
  roundRect(ctx, 0, 0.42, 0.3, 0.16, 0.05);
  ctx.restore();
};

const drawArcher: Drawer = (s) => {
  const { ctx, swing } = s;
  const c = teamColors(s.team);
  const k = 0.85;
  const headY = humanoid(s, { scale: k, skin: SKIN, torso: c.primary, legs: '#4d5a3a' });

  // Hood.
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.arc(0, headY, 0.21 * k, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  // Bow, drawn back as the shot charges.
  ctx.save();
  ctx.translate(0.22 * k, -0.04 * k);
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 0.05 * k;
  ctx.beginPath();
  ctx.arc(0, 0, 0.28 * k, -1.1, 1.1);
  ctx.stroke();
  ctx.strokeStyle = '#efeee8';
  ctx.lineWidth = 0.022 * k;
  const pull = 0.16 * k * swing;
  ctx.beginPath();
  ctx.moveTo(0.13 * k, -0.25 * k);
  ctx.lineTo(0.13 * k - pull, 0);
  ctx.lineTo(0.13 * k, 0.25 * k);
  ctx.stroke();
  ctx.restore();
};

const drawMusketeer: Drawer = (s) => {
  const { ctx, swing } = s;
  const c = teamColors(s.team);
  const headY = humanoid(s, { scale: 0.95, skin: SKIN, torso: c.primary, legs: '#3f3a4a' });

  // Wide-brimmed hat.
  ctx.fillStyle = '#5a3f6b';
  roundRect(ctx, 0, headY - 0.12, 0.46, 0.07, 0.03);
  roundRect(ctx, 0, headY - 0.22, 0.26, 0.16, 0.05);

  // Musket, with a muzzle flash on the frame she fires.
  ctx.save();
  ctx.translate(0.14, -0.02);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#4a3a2a';
  roundRect(ctx, 0.24, 0, 0.66, 0.08, 0.03);
  if (swing > 0.6) {
    ctx.fillStyle = 'rgba(255, 214, 120, 0.95)';
    circle(ctx, 0.6, 0, 0.16 * (swing - 0.6) * 2.5);
  }
  ctx.restore();
};

const drawMinion: Drawer = (s) => {
  const { ctx, bob } = s;
  const c = teamColors(s.team);
  const flap = Math.sin(bob * Math.PI * 2) * 0.18;

  // Wings behind the body.
  ctx.fillStyle = 'rgba(190, 210, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(-0.3, -0.12 + flap, 0.24, 0.1, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0.3, -0.12 - flap, 0.24, 0.1, 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = c.primary;
  circle(ctx, 0, 0, 0.3);
  ctx.fillStyle = c.dark;
  circle(ctx, 0, 0.14, 0.2);

  // Eyes + horn.
  ctx.fillStyle = '#ffffff';
  circle(ctx, -0.1, -0.06, 0.07);
  circle(ctx, 0.1, -0.06, 0.07);
  ctx.fillStyle = '#1a1a2a';
  circle(ctx, -0.09, -0.05, 0.035);
  circle(ctx, 0.11, -0.05, 0.035);
  ctx.fillStyle = c.light;
  ctx.beginPath();
  ctx.moveTo(-0.05, -0.28);
  ctx.lineTo(0.05, -0.28);
  ctx.lineTo(0, -0.44);
  ctx.closePath();
  ctx.fill();
};

const drawSkeleton: Drawer = (s) => {
  const { ctx, bob, swing } = s;
  const lift = bob * 0.03;

  ctx.fillStyle = '#e8e4d8';
  // Ribcage.
  roundRect(ctx, 0, 0.0 - lift, 0.22, 0.26, 0.06);
  ctx.fillStyle = '#c4bfae';
  for (let i = 0; i < 3; i++) {
    roundRect(ctx, 0, -0.07 + i * 0.07 - lift, 0.22, 0.02, 0.01);
  }
  // Legs.
  ctx.fillStyle = '#e8e4d8';
  roundRect(ctx, -0.07, 0.22, 0.05, 0.2, 0.02);
  roundRect(ctx, 0.07, 0.22, 0.05, 0.2, 0.02);
  // Skull.
  circle(ctx, 0, -0.26 - lift, 0.15);
  ctx.fillStyle = '#2a2a30';
  circle(ctx, -0.05, -0.28 - lift, 0.045);
  circle(ctx, 0.05, -0.28 - lift, 0.045);

  // Bone club.
  ctx.save();
  ctx.translate(0.15, -0.02);
  ctx.rotate(-0.4 + swing * 1.6);
  ctx.fillStyle = '#e8e4d8';
  roundRect(ctx, 0, -0.12, 0.05, 0.28, 0.02);
  ctx.restore();
};

const drawBabyDragon: Drawer = (s) => {
  const { ctx, bob, swing } = s;
  const c = teamColors(s.team);
  const flap = Math.sin(bob * Math.PI * 2) * 0.22;

  // Wings.
  ctx.fillStyle = c.dark;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 0.16, -0.1);
    ctx.quadraticCurveTo(dir * 0.62, -0.34 + flap * dir, dir * 0.7, 0.04 + flap * dir);
    ctx.quadraticCurveTo(dir * 0.42, 0.02, dir * 0.16, 0.14);
    ctx.closePath();
    ctx.fill();
  }

  // Tail.
  ctx.strokeStyle = '#5fd0c2';
  ctx.lineWidth = 0.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.16, 0.16);
  ctx.quadraticCurveTo(-0.5, 0.3, -0.42, 0.02);
  ctx.stroke();

  // Body + head.
  ctx.fillStyle = '#5fd0c2';
  ctx.beginPath();
  ctx.ellipse(0, 0.04, 0.3, 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fe0d4';
  circle(ctx, 0.14, -0.2, 0.21);

  // Snout + eye.
  ctx.fillStyle = '#5fd0c2';
  roundRect(ctx, 0.34, -0.17, 0.18, 0.13, 0.05);
  ctx.fillStyle = '#1a2a30';
  circle(ctx, 0.18, -0.24, 0.04);

  // Fire breath on attack.
  if (swing > 0.5) {
    const t = (swing - 0.5) * 2;
    ctx.fillStyle = `rgba(255, 150, 60, ${0.9 * (1 - t * 0.4)})`;
    circle(ctx, 0.5 + t * 0.16, -0.16, 0.12 * (0.5 + t));
  }
};

const drawCannon: Drawer = (s) => {
  const { ctx, swing } = s;
  const c = teamColors(s.team);

  // Wooden base.
  ctx.fillStyle = '#7a5a34';
  roundRect(ctx, 0, 0.3, 0.9, 0.24, 0.07);
  ctx.fillStyle = '#5e451f';
  circle(ctx, -0.28, 0.36, 0.13);
  circle(ctx, 0.28, 0.36, 0.13);

  // Barrel recoils on fire.
  ctx.save();
  ctx.translate(-swing * 0.12, 0);
  ctx.fillStyle = '#4a4f57';
  roundRect(ctx, 0.06, 0.02, 0.86, 0.3, 0.12);
  ctx.fillStyle = '#33373d';
  circle(ctx, 0.5, 0.02, 0.16);
  ctx.restore();

  // Team band so ownership is readable at a glance.
  ctx.fillStyle = c.primary;
  roundRect(ctx, -0.12, 0.02, 0.12, 0.32, 0.04);
};

/** Fallback so a new card without art still renders as a readable blob. */
const drawGeneric: Drawer = (s) => {
  const { ctx } = s;
  const c = teamColors(s.team);
  ctx.fillStyle = c.primary;
  circle(ctx, 0, 0, 0.36);
  ctx.fillStyle = c.light;
  circle(ctx, 0, -0.1, 0.16);
};

const DRAWERS: Record<string, Drawer> = {
  knight: drawKnight,
  giant: drawGiant,
  pekka: drawPekka,
  valkyrie: drawValkyrie,
  archers: drawArcher,
  musketeer: drawMusketeer,
  minions: drawMinion,
  skeletons: drawSkeleton,
  babyDragon: drawBabyDragon,
  cannon: drawCannon,
};

export const spriteFor = (cardId: string): Drawer => DRAWERS[cardId] ?? drawGeneric;

/** Convenience used by the card faces in the DOM-free canvas preview. */
export function drawUnitSprite(ctx: CanvasRenderingContext2D, unit: Unit, time: number): void {
  const drawer = spriteFor(unit.cardId);
  drawer({
    ctx,
    bob: (time * 2 + unit.id * 0.37) % 1,
    swing: unit.attackAnim > 0 ? 1 - unit.attackAnim / 0.25 : 0,
    team: unit.team,
    flip: Math.cos(unit.facing) < 0 ? -1 : 1,
  });
}
