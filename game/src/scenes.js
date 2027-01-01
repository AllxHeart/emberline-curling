// Deterministic showcase scenes (?shot=cover|aim|sweep|score) so screenshots
// are real renders of the game's own code at its most complete.
import { SHEET } from './config.js';
import { makeStone } from './physics.js';

function place(g, team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y); s.angle = angle; g.stones.push(s); return s;
}
function brushLane(g, fromX, toX, y0, bend) {
  for (let x = fromX; x < toX; x += 0.42) {
    const t = (x - fromX) / (toX - fromX);
    g.brushTrail.push({ x, y: y0 + bend * t * t, alpha: 0.35 + t * 0.6, rot: bend * 0.4 });
  }
  g.lanes.push({ pts: [[SHEET.hackX, 0], [(fromX + toX) / 2, y0 + bend * 0.3], [toX, y0 + bend]], wear: 0.3 });
}
function base(g, end, score, hammer) {
  g.end = end; g.totalEnds = 8; g.score = score; g.hammer = hammer;
  g.endScores = [Array(8).fill(null), Array(8).fill(null)];
  g.endScores[0][0] = 2; g.endScores[1][0] = 0;
  if (end > 2) { g.endScores[0][1] = 0; g.endScores[1][1] = 1; }
  g.thrownCount = [5, 5];
}

export function setupShotScene(g, name) {
  g.stones = []; g.brushTrail = []; g.lanes = []; g.particles = [];
  if (name === 'cover' || name === 'sweep') {
    base(g, 3, [2, 1], 1);
    place(g, 1, SHEET.teeX + 0.25, -0.35, 1.2);          // glacier counting
    place(g, 0, SHEET.teeX - 0.75, 0.85, 2.4);           // ember second
    place(g, 0, SHEET.teeX + 1.15, 0.95, 0.3);
    place(g, 1, SHEET.teeX - 1.5, -1.25, 1.9);
    place(g, 0, SHEET.teeX - 3.3, 0.3, 0.9);             // guard
    place(g, 1, SHEET.teeX - 4.4, -0.55, 2.8);           // guard
    place(g, 1, SHEET.teeX + 1.7, -1.15, 1.5);
    const thrown = place(g, 0, name === 'cover' ? 19.6 : 22.3, name === 'cover' ? -0.85 : -0.55, 0.4);
    thrown.vx = 3.1; thrown.vy = 0.34; thrown.spin = 0.85; thrown.moving = true; thrown.thrown = true;
    g.thrown = thrown; g.turnTeam = 0; g.state = 'sliding'; g.sweeping = true; g.spin = 0.85;
    g.aimPower = 6.85; g.callId = 'draw';
    brushLane(g, 9, thrown.x - 0.4, -1.25, 0.55);
    g.message = 'EMBER draws around the guard — SWEEP!';
    g.subMessage = 'Sweeping straightens the curl and carries it to the button. Glacier counts one.';
    g.thrownCount = [6, 5];
  } else if (name === 'aim') {
    base(g, 2, [2, 0], 1);
    place(g, 1, SHEET.teeX + 0.1, 0.3, 1.1);
    place(g, 0, SHEET.teeX - 1.0, -0.9, 2.2);
    place(g, 1, SHEET.teeX - 3.6, 1.05, 0.7);
    place(g, 0, SHEET.teeX + 1.3, -1.0, 1.6);
    g.turnTeam = 0; g.state = 'aim'; g.spin = -0.8; g.aimPower = 8.7; g.callId = 'takeout';
    g.aimAngle = Math.atan2(0.55, SHEET.teeX - SHEET.hackX);
    brushLane(g, 12, 20.5, 0.9, -0.5);
    g.message = 'Skip Rowan calls the TAKEOUT';
    g.subMessage = 'In-turn handle, hit weight — remove the Glacier shot stone and roll to the button.';
    g.thrownCount = [4, 5];
  } else if (name === 'score') {
    base(g, 4, [4, 2], 0);
    g.endScores[0][2] = 2; g.endScores[1][2] = 0;
    place(g, 0, SHEET.teeX + 0.18, -0.2, 0.8);
    place(g, 0, SHEET.teeX - 0.72, 0.62, 2.0);
    place(g, 1, SHEET.teeX + 1.05, 0.75, 1.4);
    place(g, 1, SHEET.teeX - 1.55, -1.1, 2.6);
    place(g, 0, SHEET.teeX - 3.2, -0.25, 0.5);
    g.turnTeam = 1; g.state = 'endScore'; g.spin = 0.6; g.aimPower = 6.85; g.callId = 'draw';
    g.lastEnd = { team: 0, points: 2, nextHammer: 1, headline: 'A deuce' };
    g.thrownCount = [8, 8];
    brushLane(g, 10, 23.8, -0.9, 0.6);
    g.message = 'End 4 complete — EMBER takes two';
    g.subMessage = 'Gold rings mark the counting stones. Hammer passes to GLACIER.';
  }
  g.counting = null; // render recomputes
}
