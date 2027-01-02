// EMBERLINE — Night Bonspiel. Match state machine: menu → aim → charge →
// slide & sweep → next stone → score the end → hammer passes. AI or hot-seat.
import { SHEET, TEAMS, RIVALS, SHOT_CALLS, VIEW, weightName } from './config.js';
import { makeStone, deliverStone, stepStones, anyMoving, previewPath, speedOf } from './physics.js';
import { applyOutOfPlay, countingStones, scoreEnd, freeGuardViolation, snapshotStones, restoreStones } from './rules.js';
import { chooseAiShot } from './ai.js';
import { drawGame } from './render.js';
import { setupShotScene } from './scenes.js';
import { ensureAudio, playClack, setRumble, playBrush, playChime, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const g = {
  state: 'menu', mode: 'ai', rivalIdx: 0, totalEnds: 4,
  end: 1, hammer: 0, turnTeam: 1, stones: [], thrown: null,
  thrownCount: [0, 0], score: [0, 0],
  endScores: [Array(8).fill(null), Array(8).fill(null)],
  aimAngle: 0, aimPower: 6.85, spin: 0.8, callId: 'draw',
  charging: false, chargeDir: 1, sweeping: false,
  message: 'Welcome to the night sheet', subMessage: 'Pick a rival and slide out.',
  particles: [], brushTrail: [], lanes: [], snow: [], buttons: [],
  time: 0, paused: false, help: false, muted: false,
  counting: null, preview: null, lastEnd: null, winner: -1,
  aiTimer: 0, beforeShot: null, shotNumber: 0, brushTimer: 0, demo: false,
  coach: 0, coachDone: false, shake: 0, sweepGlow: 0, throwsMade: 0,
};
for (let i = 0; i < 70; i++) g.snow.push({ x: Math.random() * VIEW.w, y: Math.random() * VIEW.h,
  r: 0.8 + Math.random() * 1.8, v: 12 + Math.random() * 26, sway: Math.random() * 6.28 });

const isAiTurn = () => g.mode === 'ai' && g.turnTeam === 1 && g.state !== 'menu';
const say = (m, s) => { g.message = m; g.subMessage = s; if (statusEl) statusEl.textContent = m + '. ' + s; };

function startMatch() {
  g.score = [0, 0]; g.end = 1; g.hammer = 0; g.lanes = []; g.coach = 0; g.throwsMade = 0;
  g.endScores = [Array(g.totalEnds).fill(null), Array(g.totalEnds).fill(null)];
  startEnd();
}
function startEnd() {
  g.stones = []; g.thrown = null; g.thrownCount = [0, 0]; g.shotNumber = 0;
  g.brushTrail = []; g.turnTeam = 1 - g.hammer; // hammer throws last
  beginAim();
  say(`End ${g.end} — ${TEAMS[g.turnTeam].name} leads off`,
      `${TEAMS[g.hammer].name} holds the hammer 🔨 and throws last. ${g.mode === 'ai' ? 'You are EMBER.' : 'Hot-seat: pass the mouse.'}`);
}
function beginAim() {
  g.state = 'aim'; g.charging = false; g.sweeping = false;
  const call = SHOT_CALLS.find((c) => c.id === g.callId) ?? SHOT_CALLS[1];
  g.aimPower = call.power;
  g.aimAngle = Math.atan2(g.spin > 0 ? -0.9 : 0.9, SHEET.teeX - SHEET.hackX);
  updatePreview();
  if (isAiTurn()) { g.aiTimer = 0.85; say(`${RIVALS[g.rivalIdx].name} studies the house…`,
    `${TEAMS[1].skip} weighs guard, draw and takeout against the count.`); }
}
function updatePreview() {
  g.preview = g.state === 'aim' && !isAiTurn()
    ? previewPath(g.stones, g.aimAngle, g.aimPower, g.spin) : null;
}
function applyCall(id) {
  const call = SHOT_CALLS.find((c) => c.id === id); if (!call) return;
  g.callId = id; g.aimPower = call.power;
  const cnt = countingStones(g.stones);
  if (id === 'takeout' && cnt.shotStone && cnt.team !== g.turnTeam)
    g.aimAngle = Math.atan2(cnt.shotStone.y - g.spin * 0.35, cnt.shotStone.x - SHEET.hackX);
  else if (id === 'guard') g.aimAngle = Math.atan2(-g.spin * 0.4, SHEET.teeX - 3.4 - SHEET.hackX);
  else g.aimAngle = Math.atan2(-g.spin * 1.05, SHEET.teeX - SHEET.hackX);
  say(`Skip calls the ${call.label}`, `${call.blurb}. ${weightName(call.power)} — adjust line, handle and weight, then throw.`);
  updatePreview();
}
function throwStone(angle, power, spin) {
  ensureAudio();
  g.beforeShot = snapshotStones(g.stones);
  const stone = makeStone(g.turnTeam, SHEET.hackX, 0);
  deliverStone(stone, angle, power, spin);
  g.stones.push(stone); g.thrown = stone;
  g.thrownCount[g.turnTeam]++; g.shotNumber++;
  g.state = 'sliding'; g.charging = false; g.preview = null; g.throwsMade++;
  if (!g.coachDone && g.turnTeam === 0) g.coach = 3;
  g.lanes.push({ pts: [[SHEET.hackX, 0]], wear: 0.1 });
  say(`${TEAMS[g.turnTeam].name} delivers — ${weightName(power).toLowerCase()}`,
      'Hold SPACE or mouse to sweep: straighter line, more carry.');
}
function finishShot() {
  setRumble(0);
  const thrown = g.thrown;
  // Free-guard zone protection.
  const victim = freeGuardViolation(g.stones, g.beforeShot ?? new Map(), thrown, g.shotNumber);
  if (victim) {
    restoreStones(g.stones, g.beforeShot);
    thrown.out = true;
    say('Free-guard zone! Guard restored',
        `Before the sixth stone a guard cannot be removed — the ${TEAMS[thrown.team].name} stone comes off.`);
    playChime(false);
  } else {
    const notes = applyOutOfPlay(g.stones, thrown);
    if (notes.includes('hog')) say('Hogged! Stone removed', 'It never crossed the hog line — more weight next time.');
    else if (notes.includes('back')) say('Through the house', 'Past the back line and out of play. Sweep less, or ease the weight.');
    else if (notes.includes('side')) say('Off the sheet', 'That one curled away into the boards.');
    else {
      const cnt = countingStones(g.stones);
      say(cnt.team >= 0 ? `${TEAMS[cnt.team].name} counts ${cnt.count}` : 'House still empty',
          cnt.team === g.turnTeam ? 'Shot stone sits pretty. Protect it with a guard.'
          : cnt.team >= 0 ? 'Chase it: draw around, freeze to it, or take it out.'
          : 'First stone in the house sets the count.');
    }
  }
  g.counting = countingStones(g.stones);
  if (g.throwsMade >= 1 && thrown.team === 0) { g.coachDone = true; g.coach = 4; }
  if (g.thrownCount[0] >= 8 && g.thrownCount[1] >= 8) return finishEnd();
  g.turnTeam = 1 - g.turnTeam;
  beginAim();
}
function finishEnd() {
  const result = scoreEnd(g.stones, g.hammer);
  g.lastEnd = result;
  g.endScores[0][g.end - 1] = result.team === 0 ? result.points : 0;
  g.endScores[1][g.end - 1] = result.team === 1 ? result.points : 0;
  if (result.team >= 0) g.score[result.team] += result.points;
  g.hammer = result.nextHammer;
  if (result.team === 0 || g.mode === '2p') for (let i = 0; i < 70; i++) burst(240 + Math.random() * 800, 170 + Math.random() * 60, ['rgba(255,179,92,.95)','rgba(127,212,242,.95)','rgba(255,255,255,.95)'][i % 3], 1);
  playChime(result.team === 0 || g.mode === '2p');
  if (g.end >= g.totalEnds && g.score[0] !== g.score[1]) {
    g.winner = g.score[0] > g.score[1] ? 0 : 1; g.state = 'matchEnd';
    say(`${TEAMS[g.winner].name} wins the bonspiel`, `Final: EMBER ${g.score[0]} — ${g.score[1]} GLACIER.`);
  } else if (g.end >= g.totalEnds) { // tied: extra end, hammer decides
    g.totalEnds++; g.endScores[0].push(null); g.endScores[1].push(null);
    g.state = 'endScore';
    say('Tied — extra end!', 'One more end settles the bonspiel. Hammer is gold now.');
  } else {
    g.state = 'endScore';
    say(`End ${g.end}: ${result.headline}`,
        result.team >= 0 ? `${TEAMS[result.team].name} +${result.points}. Hammer to ${TEAMS[g.hammer].name}.`
                         : 'Blank end — hammer stays.');
  }
}
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = 30 + Math.random() * 130;
    g.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      r: 1.6 + Math.random() * 2.6, life: 0.9, color });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!g.paused) update(dt);
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  if (g.shake > 0.2) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawGame(ctx, g);
  ctx.restore();
  requestAnimationFrame(frame);
}
function update(dt) {
  g.time += dt; g.shake = Math.max(0, g.shake - dt * 26);
  g.sweepGlow += ((g.sweeping && g.state === 'sliding' ? 1 : 0) - g.sweepGlow) * Math.min(1, dt * 9);
  for (const f of g.snow) { f.y += f.v * dt; f.x += Math.sin(g.time + f.sway) * 9 * dt;
    if (f.y > VIEW.h) { f.y = -4; f.x = Math.random() * VIEW.w; } }
  for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt * 1.1; }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const p of g.brushTrail) p.alpha -= dt * 0.028;
  g.brushTrail = g.brushTrail.filter((p) => p.alpha > 0.03);

  if (g.state === 'aim' && isAiTurn() && !g.demo) {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) {
      const baseRival = RIVALS[g.rivalIdx];
      const ease = g.end <= 1 ? 1.45 : g.end === 2 ? 1.2 : 1;
      const rival = { ...baseRival, angleErr: baseRival.angleErr * ease, powerErr: baseRival.powerErr * ease };
      const shot = chooseAiShot(g.stones, 1, rival, {
        hammerMine: g.hammer === 1, leftMine: 8 - g.thrownCount[1], leftTheirs: 8 - g.thrownCount[0] });
      g.spin = shot.spin;
      say(`${RIVALS[g.rivalIdx].name} ${shot.call}`, 'Sweepers ready — watch the line bend.');
      throwStone(shot.angle, shot.power, shot.spin);
      g.sweeping = shot.power < 6.75 && Math.random() < 0.6; // rival sweepers work draws
    }
  }
  if (g.charging && g.state === 'aim') { if (!g.coachDone) g.coach = Math.max(g.coach, 2);
    g.aimPower += g.chargeDir * dt * 3.4;
    if (g.aimPower > 9.8) { g.aimPower = 9.8; g.chargeDir = -1; }
    if (g.aimPower < 5.4) { g.aimPower = 5.4; g.chargeDir = 1; }
    updatePreview();
  }
  if (g.state === 'sliding' && !g.demo) {
    const events = stepStones(g.stones, dt * 1.12, g.sweeping, g.thrown?.id);
    for (const e of events) {
      playClack(e.impact);
      const [sx, sy] = [VIEW.ox + e.b.x * VIEW.scale, VIEW.oy + e.b.y * VIEW.scale];
      burst(sx, sy, 'rgba(255,225,170,0.9)', Math.min(22, 6 + e.impact * 4));
      if (e.impact > 2.2) { g.shake = Math.min(7, e.impact * 1.7); say('Granite on granite!', 'Takeout pace — stones scatter across the house.'); }
    }
    const s = g.thrown;
    if (s && !s.out) {
      setRumble(speedOf(s));
      const lane = g.lanes[g.lanes.length - 1];
      if (lane && Math.hypot(s.x - lane.pts[lane.pts.length - 1][0], s.y - lane.pts[lane.pts.length - 1][1]) > 0.8) {
        lane.pts.push([s.x, s.y]); lane.wear = Math.min(0.36, lane.wear + 0.03);
      }
      if (g.sweeping && speedOf(s) > 0.6) {
        g.brushTrail.push({ x: s.x + s.vx * 0.09, y: s.y + s.vy * 0.09, alpha: 0.95,
                            rot: Math.atan2(s.vy, s.vx) });
        g.brushTimer -= dt;
        if (g.brushTimer <= 0) { playBrush(); g.brushTimer = 0.24; }
        const [spx, spy] = [VIEW.ox + (s.x + s.vx * 0.09) * VIEW.scale, VIEW.oy + (s.y + s.vy * 0.09) * VIEW.scale];
        burst(spx, spy, 'rgba(210,240,255,.9)', 2);
      }
    }
    g.counting = countingStones(g.stones);
    if (!anyMoving(g.stones)) finishShot();
  }
}

// ---- input ---------------------------------------------------------------
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return [(ev.clientX - r.left) * VIEW.w / r.width, (ev.clientY - r.top) * VIEW.h / r.height];
}
function pressButton(id) {
  ensureAudio();
  if (id.startsWith('call:')) { if (g.state === 'aim' && !isAiTurn()) applyCall(id.slice(5)); }
  else if (id.startsWith('mode:')) g.mode = id.slice(5);
  else if (id.startsWith('rival:')) { g.rivalIdx = +id.slice(6); g.mode = 'ai'; }
  else if (id.startsWith('ends:')) { g.totalEnds = +id.slice(5);
    g.endScores = [Array(g.totalEnds).fill(null), Array(g.totalEnds).fill(null)]; }
  else if (id === 'start' || id === 'restart') startMatch();
  else if (id === 'nextEnd') { g.end++; startEnd(); }
  else if (id === 'help') g.help = !g.help;
  else if (id === 'mute') g.muted = toggleMute();
  else if (id === 'aimL') { g.aimAngle -= 0.004; updatePreview(); }
  else if (id === 'aimR') { g.aimAngle += 0.004; updatePreview(); }
  else if (id === 'spinL') { g.spin = Math.max(-1, g.spin - 0.2); updatePreview(); }
  else if (id === 'spinR') { g.spin = Math.min(1, g.spin + 0.2); updatePreview(); }
  else if (id === 'powD') { g.aimPower = Math.max(5.4, g.aimPower - 0.08); updatePreview(); }
  else if (id === 'powU') { g.aimPower = Math.min(9.8, g.aimPower + 0.08); updatePreview(); }
}
canvas.addEventListener('pointermove', (ev) => {
  if (g.state !== 'aim' || isAiTurn() || g.charging) return;
  if (ev.pointerType === 'touch' && ev.buttons === 0) return;
  const [mx, my] = canvasPos(ev);
  const wx = (mx - VIEW.ox) / VIEW.scale, wy = (my - VIEW.oy) / VIEW.scale;
  if (wx > SHEET.hackX + 1) {
    g.aimAngle = Math.max(-0.16, Math.min(0.16, Math.atan2(wy, wx - SHEET.hackX)));
    updatePreview();
  }
});
canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  const [mx, my] = canvasPos(ev);
  const btn = g.buttons.find((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  if (btn && btn.id === 'charge' && g.state === 'aim' && !isAiTurn()) { g.charging = true; g.chargeDir = 1; return; }
  if (btn && btn.id === 'sweepBtn' && g.state === 'sliding' && !isAiTurn()) { g.sweeping = true; return; }
  if (btn) return pressButton(btn.id);
  if (ev.pointerType === 'touch') return; // touch drags aim; CHARGE button throws
  if (g.state === 'aim' && !isAiTurn()) { g.charging = true; g.chargeDir = 1; }
  else if (g.state === 'sliding' && !isAiTurn()) g.sweeping = true;
});
window.addEventListener('pointerup', () => {
  if (g.charging && g.state === 'aim' && !isAiTurn()) throwStone(g.aimAngle, g.aimPower, g.spin);
  g.charging = false;
  if (!isAiTurn()) g.sweeping = false;
});
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === ' ') { ev.preventDefault(); ensureAudio();
    if (g.state === 'aim' && !isAiTurn() && !g.charging) { g.charging = true; g.chargeDir = 1; }
    else if (g.state === 'sliding' && !isAiTurn()) g.sweeping = true; }
  else if (k === 'a' || k === 'arrowleft') { g.aimAngle -= 0.0016; updatePreview(); }
  else if (k === 'd' || k === 'arrowright') { g.aimAngle += 0.0016; updatePreview(); }
  else if (k === 'q') { g.spin = Math.max(-1, g.spin - 0.2); updatePreview(); }
  else if (k === 'e') { g.spin = Math.min(1, g.spin + 0.2); updatePreview(); }
  else if (k === 'w') { g.aimPower = Math.min(9.8, g.aimPower + 0.06); updatePreview(); }
  else if (k === 's') { g.aimPower = Math.max(5.4, g.aimPower - 0.06); updatePreview(); }
  else if (['1', '2', '3', '4'].includes(k) && g.state === 'aim' && !isAiTurn())
    applyCall(SHOT_CALLS[+k - 1].id);
  else if (k === 'h') g.help = !g.help;
  else if (k === 'm') g.muted = toggleMute();
  else if (k === 'p') g.paused = !g.paused;
  else if (k === 'r') { g.state = 'menu'; say('Back to the clubhouse', 'Pick a rival and slide out again.'); }
  else if (k === 'enter') {
    if (g.state === 'menu' || g.state === 'matchEnd') startMatch();
    else if (g.state === 'endScore') { g.end++; startEnd(); }
  }
});
window.addEventListener('keyup', (ev) => {
  if (ev.key !== ' ') return;
  if (g.charging && g.state === 'aim' && !isAiTurn()) throwStone(g.aimAngle, g.aimPower, g.spin);
  g.charging = false;
  if (!isAiTurn()) g.sweeping = false;
});

// Screenshot scenes / deep links: ?shot=cover|aim|sweep|score, ?play=1 skips menu.
const params = new URLSearchParams(location.search);
if (params.get('shot')) { g.demo = true; setupShotScene(g, params.get('shot')); updatePreview(); }
else if (params.get('play')) startMatch();
g.muted = isMuted();
requestAnimationFrame(frame);
