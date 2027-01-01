// Stone physics: pebble friction, handle curl that grows as the stone slows,
// sweeping that polishes a lane, and elastic granite collisions.
import { SHEET, PHYSICS } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return { id: nextId++, team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28,
           moving: false, out: false, touched: false, thrown: false, trail: [] };
}
export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const cloneStones = (stones) => stones.map((s) => ({ ...s, trail: [] }));

/** Launch a stone from the hack. spin: -1 (in-turn) … +1 (out-turn). */
export function deliverStone(stone, aimAngle, power, spin) {
  stone.x = SHEET.hackX; stone.y = 0;
  stone.vx = Math.cos(aimAngle) * power;
  stone.vy = Math.sin(aimAngle) * power;
  stone.spin = spin; stone.moving = true; stone.thrown = true; stone.touched = false;
  stone.trail = [];
}

/**
 * Advance every stone by dt seconds. `sweeping` polishes the ice just ahead of
 * the thrown stone. Returns collision events [{a,b,impact}] for sound/particles.
 */
export function stepStones(stones, dt, sweeping, thrownId) {
  const events = [];
  const sub = 3, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const v = speedOf(s);
      if (v < PHYSICS.stopSpeed) { s.vx = s.vy = 0; s.moving = false; continue; }
      const swept = sweeping && s.id === thrownId;
      // Curl: lateral push perpendicular to travel, stronger as speed bleeds off.
      const curl = s.spin * PHYSICS.curlBase * (1 + 2.6 / (v + 0.9)) * (swept ? PHYSICS.sweepCurl : 1);
      const px = -s.vy / v, py = s.vx / v;
      s.vx += px * curl * h; s.vy += py * curl * h;
      // Friction opposes travel; a swept lane lets the stone carry ~2 m farther.
      const drag = PHYSICS.friction * (swept ? PHYSICS.sweepFriction : 1);
      const nv = Math.max(0, v - drag * h);
      const v2 = speedOf(s) || 1;
      s.vx *= nv / v2; s.vy *= nv / v2;
      s.x += s.vx * h; s.y += s.vy * h;
      s.angle += s.spin * h * 1.7;
      if (nv === 0) s.moving = false;
    }
    // Pairwise elastic collisions (equal mass).
    for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = SHEET.stoneR * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + PHYSICS.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit steals a little handle.
      b.spin += a.spin * 0.18; a.spin *= 0.82;
      a.moving = b.moving = true; a.touched = b.touched = true;
      events.push({ a, b, impact: rel });
    }
  }
  return events;
}

export const anyMoving = (stones) => stones.some((s) => s.moving && !s.out);

/** Fast-forward a cloned position to rest — the AI's crystal ball. */
export function simulateToRest(stones, thrownId, sweepPlan = null) {
  let t = 0;
  while (anyMoving(stones) && t < 16) {
    const sweeping = sweepPlan ? sweepPlan(stones.find((s) => s.id === thrownId), t) : false;
    stepStones(stones, 1 / 60, sweeping, thrownId);
    t += 1 / 60;
  }
  return stones;
}

/** Dotted aim preview: where this line, weight and handle would finish. */
export function previewPath(stones, aimAngle, power, spin) {
  const ghost = makeStone(-1, SHEET.hackX, 0);
  deliverStone(ghost, aimAngle, power, spin);
  const world = [...cloneStones(stones.filter((s) => !s.out)), ghost];
  const pts = [];
  let t = 0;
  while (anyMoving(world) && t < 16) {
    stepStones(world, 1 / 50, false, ghost.id);
    if (pts.length === 0 || Math.hypot(ghost.x - pts[pts.length - 1][0], ghost.y - pts[pts.length - 1][1]) > 0.55)
      pts.push([ghost.x, ghost.y]);
    t += 1 / 50;
    if (ghost.x > SHEET.backX + 1) break;
  }
  return { pts, rest: [ghost.x, ghost.y], hits: ghost.touched };
}
