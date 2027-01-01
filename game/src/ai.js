// The rival skip: searches real physics simulations for the shot that leaves
// the best house — draws behind guards, freezes, and takeouts all emerge.
import { SHEET } from './config.js';
import { makeStone, deliverStone, cloneStones, simulateToRest } from './physics.js';
import { countingStones, distToButton, inHouse, applyOutOfPlay } from './rules.js';

/** How good is this resting position for `team`? Higher is better. */
export function evaluateHouse(stones, team, hammerMine, stonesLeftMine, stonesLeftTheirs) {
  const c = countingStones(stones);
  let score = 0;
  if (c.team === team) score += 3.2 + c.count * 1.9;
  else if (c.team !== -1) score -= 3.2 + c.count * 1.9;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s), sign = s.team === team ? 1 : -1;
    if (inHouse(s)) score += sign * Math.max(0, 2.4 - d) * 0.85;         // buried counters
    else if (s.x > SHEET.hogX && s.x < SHEET.teeX - 0.6)                 // guards
      score += sign * (Math.abs(s.y) < 1.15 ? 0.62 : 0.3);
    if (d < 0.55) score += sign * 0.9;                                   // on the button
  }
  // With hammer, one is fine and two is gold; without, stealing is everything.
  if (hammerMine && c.team === team && c.count >= 2) score += 1.6;
  if (!hammerMine && c.team === team) score += 1.1;
  if (stonesLeftMine === 0 && stonesLeftTheirs > 0 && c.team === team) score -= 0.4;
  return score;
}

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/**
 * Pick a shot by simulating a fan of lines, weights and handles.
 * Returns { angle, power, spin, call } with difficulty noise applied.
 */
export function chooseAiShot(stones, team, rival, ctx) {
  const live = stones.filter((s) => !s.out);
  const theirs = live.filter((s) => s.team !== team && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const targets = [];
  // Candidate aim points: button, either side of it, their shot stone, guard spots.
  targets.push([SHEET.teeX, 0], [SHEET.teeX - 0.5, 0.75], [SHEET.teeX - 0.5, -0.75],
               [SHEET.teeX + 0.7, 0.5], [SHEET.teeX + 0.7, -0.5],
               [SHEET.teeX - 3.4, 0.35], [SHEET.teeX - 3.4, -0.35], [SHEET.teeX - 4.6, 0]);
  if (theirs[0]) targets.push([theirs[0].x, theirs[0].y], [theirs[0].x - 0.4, theirs[0].y]);
  if (theirs[1]) targets.push([theirs[1].x, theirs[1].y]);

  let best = null;
  const budget = rival.candidates;
  for (let i = 0; i < budget; i++) {
    const [tx, ty] = targets[i % targets.length];
    const baseAngle = Math.atan2(ty, tx - SHEET.hackX);
    const angle = baseAngle + (Math.random() - 0.5) * 0.045;
    const takeout = theirs.length && Math.random() < 0.42;
    const power = takeout ? 7.9 + Math.random() * 1.7
                          : 6.05 + Math.random() * 1.35;
    const spin = [-1, -0.55, 0.55, 1][Math.floor(Math.random() * 4)];
    const ghost = makeStone(team, SHEET.hackX, 0);
    deliverStone(ghost, angle, power, spin);
    const world = [...cloneStones(live), ghost];
    simulateToRest(world, ghost.id);
    applyOutOfPlay(world, ghost);
    const value = evaluateHouse(world, team, ctx.hammerMine, ctx.leftMine, ctx.leftTheirs)
      + (ghost.out ? -1.4 : 0);
    if (!best || value > best.value) best = { angle, power, spin, value, takeout };
  }
  // Human hands: noise scaled by the rival's class.
  best.angle += gauss() * rival.angleErr;
  best.power = Math.max(5.4, best.power + gauss() * rival.powerErr);
  best.call = best.power > 7.9 ? 'calls the takeout' : best.power < 6.5 ? 'calls a guard' : 'calls the draw';
  return best;
}
