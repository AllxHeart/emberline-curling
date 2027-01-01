// Curling rules: hog/back/side lines, the free-guard zone, and end scoring.
import { SHEET } from './config.js';

export const distToButton = (s) => Math.hypot(s.x - SHEET.teeX, s.y);
export const inHouse = (s) => !s.out && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
export const inFreeGuardZone = (s) =>
  !s.out && !inHouse(s) && s.x > SHEET.hogX && s.x < SHEET.teeX && Math.abs(s.y) < SHEET.halfWidth;

/** Remove stones that have left play. Returns human-readable removals. */
export function applyOutOfPlay(stones, thrown) {
  const notes = [];
  for (const s of stones) {
    if (s.out) continue;
    if (Math.abs(s.y) > SHEET.halfWidth + SHEET.stoneR * 0.4) { s.out = true; notes.push('side'); }
    else if (s.x - SHEET.stoneR > SHEET.backX) { s.out = true; notes.push('back'); }
  }
  // Hog line: the thrown stone must fully cross it (unless it struck a stone in play).
  if (thrown && !thrown.out && !thrown.touched && thrown.x - SHEET.stoneR < SHEET.hogX) {
    thrown.out = true; notes.push('hog');
  }
  return notes;
}

/** Who is counting right now, and by how much. */
export function countingStones(stones) {
  const live = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, count: 0, stones: [] };
  const team = live[0].team;
  const bestOther = live.find((s) => s.team !== team);
  const limit = bestOther ? distToButton(bestOther) : Infinity;
  const scoring = live.filter((s) => s.team === team && distToButton(s) < limit);
  return { team, count: scoring.length, stones: scoring, shotStone: live[0] };
}

/** Score a finished end. Blank ends keep the hammer where it is. */
export function scoreEnd(stones, hammerTeam) {
  const { team, count } = countingStones(stones);
  if (team === -1 || count === 0)
    return { team: -1, points: 0, nextHammer: hammerTeam, headline: 'Blank end — hammer stays' };
  return {
    team, points: count, nextHammer: 1 - team,
    headline: count >= 3 ? `A big ${count}!` : count === 2 ? 'A deuce' : 'One point',
  };
}

/**
 * Free-guard zone: before the sixth stone of the end, an opponent guard in the
 * zone may not be removed. If it was, restore the pre-shot position and take
 * the thrown stone off. `before` is a snapshot map id → {x,y,out}.
 */
export function freeGuardViolation(stones, before, thrown, stonesThrownThisEnd) {
  if (stonesThrownThisEnd > 5) return null;
  for (const s of stones) {
    if (s.team === thrown.team || s.id === thrown.id) continue;
    const was = before.get(s.id);
    if (!was || was.out) continue;
    const wasGuard = !inHouse({ ...s, x: was.x, y: was.y, out: false }) &&
      was.x > SHEET.hogX && was.x < SHEET.teeX;
    if (wasGuard && (s.out || Math.abs(s.y) > SHEET.halfWidth)) return s;
  }
  return null;
}
export const snapshotStones = (stones) =>
  new Map(stones.map((s) => [s.id, { x: s.x, y: s.y, out: s.out }]));
export function restoreStones(stones, snap) {
  for (const s of stones) { const p = snap.get(s.id); if (p) { s.x = p.x; s.y = p.y; s.out = p.out; s.vx = s.vy = 0; s.moving = false; } }
}
