// Rendering: a lantern-lit night rink seen from above — pebbled ice, painted
// house, granite stones with coloured handles, brush trails and the scoreboard.
import { SHEET, VIEW, TEAMS, RIVALS, SHOT_CALLS, weightName, worldToScreen } from './config.js';
import { countingStones } from './rules.js';

const S = VIEW.scale;
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const text = (c, s, x, y, font, color, align = 'left') => {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
};

// Deterministic pebble/crowd scatter so the rink never flickers.
function seeded(n) { let x = n * 2654435761 % 4294967296; return () => ((x = x * 1664525 + 1013904223 % 4294967296) / 4294967296); }
const pebbles = (() => { const r = seeded(7); return Array.from({ length: 900 }, () => [r() * SHEET.length, (r() * 2 - 1) * SHEET.halfWidth, r()]); })();
const crowd = (() => { const r = seeded(21); return Array.from({ length: 520 }, () => [r(), r(), r()]); })();

export function drawGame(c, g) {
  g.buttons = [];
  drawArena(c, g);
  drawSheet(c, g);
  drawBrushTrail(c, g);
  if (g.state === 'aim') drawAimPreview(c, g);
  for (const s of g.stones) if (!s.out) drawStone(c, s, g);
  if (g.state === 'sliding' && g.thrown && !g.thrown.out) drawSweepers(c, g);
  drawParticles(c, g);
  drawScoreboard(c, g);
  drawControlDeck(c, g);
  if (g.state === 'menu') drawMenu(c, g);
  if (g.state === 'endScore' || g.state === 'matchEnd') drawEndBanner(c, g);
  drawTouchControls(c, g);
  if (!g.coachDone && !g.demo && g.state !== 'menu' && !(g.mode === 'ai' && g.turnTeam === 1)) drawCoach(c, g);
  if (g.help) drawHelp(c, g);
  if (g.paused) { c.fillStyle = 'rgba(4,10,20,.55)'; c.fillRect(0, 0, VIEW.w, VIEW.h);
    text(c, 'PAUSED — P to resume', 640, 360, '700 34px system-ui', '#fff', 'center'); }
}

function drawArena(c, g) {
  const grad = c.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#0a1626'); grad.addColorStop(0.45, '#10233c'); grad.addColorStop(1, '#081120');
  c.fillStyle = grad; c.fillRect(0, 0, VIEW.w, VIEW.h);
  // Crowd stands, top and bottom, as warm dotted silhouettes.
  for (const [x, y, k] of crowd) {
    const top = y < 0.5, yy = top ? 8 + y * 110 : 612 + (y - 0.5) * 190;
    c.fillStyle = ['#27405e', '#3a5578', '#5b4a3a', '#71543a', '#2e6b7a'][Math.floor(k * 5)];
    c.beginPath(); c.arc(14 + x * 1252, yy, 3.4 + k * 2.4, 0, 6.29); c.fill();
  }
  // Hanging paper lanterns with a soft glow, swaying gently.
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 138, sway = Math.sin(g.time * 0.7 + i * 1.7) * 5, y = 128 + (i % 2) * 16;
    c.strokeStyle = 'rgba(180,200,230,.35)'; c.beginPath(); c.moveTo(x, 58); c.lineTo(x + sway, y - 14); c.stroke();
    const glow = c.createRadialGradient(x + sway, y, 2, x + sway, y, 46);
    glow.addColorStop(0, i % 2 ? 'rgba(255,170,80,.5)' : 'rgba(90,200,240,.42)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(x + sway, y, 46, 0, 6.29); c.fill();
    c.fillStyle = i % 2 ? '#ffb35c' : '#7fd4f2';
    c.beginPath(); c.ellipse(x + sway, y, 11, 14, 0, 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(60,30,10,.45)'; c.beginPath(); c.ellipse(x + sway, y, 6, 14, 0, 0, 6.29); c.stroke();
  }
  // Falling snow motes in the light.
  c.fillStyle = 'rgba(230,244,255,.5)';
  for (const f of g.snow) { c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.29); c.fill(); }
}

function drawSheet(c, g) {
  const [x0, yTop] = worldToScreen(0, -SHEET.halfWidth);
  const [x1, yBot] = worldToScreen(SHEET.length, SHEET.halfWidth);
  // Boards with the bonspiel name, above and below the ice.
  for (const [by, flip] of [[yTop - 30, 0], [yBot + 4, 1]]) {
    c.fillStyle = '#132c47'; rr(c, x0 - 8, by, x1 - x0 + 16, 26, 6); c.fill();
    c.fillStyle = '#1d4266'; c.fillRect(x0 - 8, by + (flip ? 0 : 22), x1 - x0 + 16, 4);
    text(c, 'EMBERLINE  NIGHT  BONSPIEL', 640, by + 13, '700 15px system-ui', 'rgba(190,220,250,.75)', 'center');
    text(c, 'EST. TONIGHT', 130, by + 13, '700 11px system-ui', 'rgba(255,179,92,.8)', 'center');
    text(c, 'SWEEP HARD', 1150, by + 13, '700 11px system-ui', 'rgba(127,212,242,.8)', 'center');
  }
  // Ice with a centre sheen.
  const ice = c.createLinearGradient(0, yTop, 0, yBot);
  ice.addColorStop(0, '#b9d9ea'); ice.addColorStop(0.5, '#e8f4fa'); ice.addColorStop(1, '#a9cde4');
  c.fillStyle = ice; rr(c, x0, yTop, x1 - x0, yBot - yTop, 10); c.fill();
  c.save(); rr(c, x0, yTop, x1 - x0, yBot - yTop, 10); c.clip();
  c.fillStyle = 'rgba(255,255,255,.35)';
  for (const [px, py, k] of pebbles) { const [sx, sy] = worldToScreen(px, py);
    c.beginPath(); c.arc(sx, sy, 0.8 + k * 1.5, 0, 6.29); c.fill(); }
  // Lane wear: polished bands where stones have travelled this match.
  for (const lane of g.lanes) {
    c.strokeStyle = `rgba(255,255,255,${Math.min(0.34, lane.wear)})`; c.lineWidth = 15; c.lineCap = 'round';
    c.beginPath();
    lane.pts.forEach(([px, py], i) => { const [sx, sy] = worldToScreen(px, py); i ? c.lineTo(sx, sy) : c.moveTo(sx, sy); });
    c.stroke();
  }
  text(c, 'EMBERLINE', ...worldToScreen(9.5, 1.85), '900 30px system-ui', 'rgba(70,130,175,.16)', 'center');
  c.strokeStyle = 'rgba(70,130,175,.22)'; c.lineWidth = 7;
  c.beginPath(); c.arc(...worldToScreen(SHEET.hackX + 0.4, 0), SHEET.houseR * S * 0.8, 0, 6.29); c.stroke();
  drawHouse(c);
  // Lines: hog (red), tee, back, centre.
  const line = (wx, color, w = 3) => { const [sx] = worldToScreen(wx, 0);
    c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(sx, yTop); c.lineTo(sx, yBot); c.stroke(); };
  line(SHEET.hogX, '#d64541', 5); line(SHEET.teeX, 'rgba(30,60,90,.55)', 2); line(SHEET.backX, 'rgba(30,60,90,.55)', 3);
  c.strokeStyle = 'rgba(30,60,90,.4)'; c.lineWidth = 2; c.setLineDash([8, 8]);
  c.beginPath(); c.moveTo(x0, VIEW.oy); c.lineTo(x1, VIEW.oy); c.stroke(); c.setLineDash([]);
  text(c, 'HOG', ...worldToScreen(SHEET.hogX, -SHEET.halfWidth + 0.32), '700 12px system-ui', '#b2320f', 'center');
  text(c, 'BACK', ...worldToScreen(SHEET.backX, -SHEET.halfWidth + 0.32), '700 12px system-ui', '#33506e', 'center');
  // The hack.
  const [hx, hy] = worldToScreen(SHEET.hackX, 0);
  c.fillStyle = '#33506e'; rr(c, hx - 16, hy - 5, 12, 10, 3); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(140,190,225,.8)'; c.lineWidth = 2; rr(c, x0, yTop, x1 - x0, yBot - yTop, 10); c.stroke();
}

function drawHouse(c) {
  const [cx, cy] = worldToScreen(SHEET.teeX, 0);
  const rings = [[SHEET.houseR, '#1f7fb8'], [SHEET.houseR * 0.66, '#f4fafd'],
                 [SHEET.houseR * 0.4, '#e2483a'], [SHEET.houseR * 0.16, '#f4fafd']];
  for (const [r, col] of rings) { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r * S, 0, 6.29); c.fill(); }
  c.strokeStyle = 'rgba(20,50,80,.35)'; c.lineWidth = 1.5;
  for (const [r] of rings) { c.beginPath(); c.arc(cx, cy, r * S, 0, 6.29); c.stroke(); }
  c.fillStyle = '#173a56'; c.beginPath(); c.arc(cx, cy, 3.2, 0, 6.29); c.fill();
}

/** The polished brush trail left by sweeping — it fades as the pebble refreezes. */
function drawBrushTrail(c, g) {
  for (const p of g.brushTrail) {
    const [sx, sy] = worldToScreen(p.x, p.y);
    c.fillStyle = `rgba(255,255,255,${p.alpha * 0.5})`;
    c.beginPath(); c.ellipse(sx, sy, 17, 8, p.rot, 0, 6.29); c.fill();
    c.strokeStyle = `rgba(120,180,220,${p.alpha * 0.55})`; c.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) { c.beginPath();
      c.moveTo(sx - 13, sy + i * 3.4); c.lineTo(sx + 13, sy + i * 3.4 + Math.sin(p.rot) * 6); c.stroke(); }
  }
}

function drawStone(c, s, g) {
  const [x, y] = worldToScreen(s.x, s.y), r = SHEET.stoneR * S, team = TEAMS[s.team];
  const counting = g.counting?.stones?.some((k) => k.id === s.id);
  c.fillStyle = 'rgba(20,45,70,.35)'; c.beginPath(); c.ellipse(x + 3, y + 6, r, r * 0.82, 0, 0, 6.29); c.fill();
  if (counting) { c.strokeStyle = 'rgba(255,205,80,.95)'; c.lineWidth = 3;
    c.beginPath(); c.arc(x, y, r + 4.5 + Math.sin(g.time * 4) * 1.2, 0, 6.29); c.stroke(); }
  const granite = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.2, x, y, r);
  granite.addColorStop(0, '#8d99a6'); granite.addColorStop(0.65, '#5c6875'); granite.addColorStop(1, '#39434e');
  c.fillStyle = granite; c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill();
  c.strokeStyle = 'rgba(15,25,35,.6)'; c.lineWidth = 1.6; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(x, y, r * 0.72, 0, 6.29); c.fill();
  // Coloured handle, rotating with the stone's handle turn.
  c.save(); c.translate(x, y); c.rotate(s.angle);
  c.fillStyle = team.main; rr(c, -r * 0.62, -r * 0.24, r * 1.24, r * 0.48, r * 0.24); c.fill();
  c.fillStyle = team.light; rr(c, -r * 0.62, -r * 0.24, r * 1.24, r * 0.2, r * 0.1); c.fill();
  c.fillStyle = team.dark; c.beginPath(); c.arc(0, 0, r * 0.2, 0, 6.29); c.fill();
  c.restore();
}

/** Two sweepers working the brushes ahead of the travelling stone. */
function drawSweepers(c, g) {
  const s = g.thrown, [x, y] = worldToScreen(s.x, s.y);
  const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
  const team = TEAMS[s.team], work = g.sweeping ? 1 : 0.35;
  for (const side of [-1, 1]) {
    const bx = x + ux * 40 - uy * side * 20, by = y + uy * 40 + ux * side * 20;
    const scrub = Math.sin(g.time * (g.sweeping ? 26 : 7) + side * 2) * 8 * work;
    const px = bx + scrub * -uy, py = by + scrub * ux;
    const bodyX = bx - ux * 34 - uy * side * 6, bodyY = by - uy * 34 + ux * side * 6;
    // Brush shaft from hands to the polished lane, brush head on the ice.
    c.strokeStyle = '#8a6238'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(bodyX, bodyY); c.lineTo(px, py); c.stroke();
    c.save(); c.translate(px, py); c.rotate(Math.atan2(uy, ux));
    c.fillStyle = team.main; rr(c, -5, -17, 10, 34, 4); c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-5, -17, 3, 34);
    c.restore();
    // Sweeper: team jacket, head and cap, leaning into the work.
    c.fillStyle = 'rgba(20,45,70,.3)'; c.beginPath();
    c.ellipse(bodyX + 2, bodyY + 12, 13, 6, 0, 0, 6.29); c.fill();
    c.fillStyle = team.dark; c.beginPath(); c.ellipse(bodyX, bodyY, 11, 14, Math.atan2(uy, ux), 0, 6.29); c.fill();
    c.fillStyle = team.main; c.beginPath(); c.ellipse(bodyX, bodyY - 3, 10, 10, 0, 0, 6.29); c.fill();
    c.fillStyle = '#f4c99b'; c.beginPath(); c.arc(bodyX + ux * 6, bodyY - 9 + uy * 6, 6.4, 0, 6.29); c.fill();
    c.fillStyle = team.dark; c.beginPath(); c.arc(bodyX + ux * 6, bodyY - 11 + uy * 6, 6.4, 3.3, 6.1); c.fill();
  }
  const spd = Math.hypot(s.vx, s.vy);
  if (g.sweepGlow > 0.05) { const gr = c.createRadialGradient(x, y, 6, x, y, 92);
    gr.addColorStop(0, `rgba(190,235,255,${0.4 * g.sweepGlow})`); gr.addColorStop(1, 'rgba(190,235,255,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, 92, 0, 6.29); c.fill(); }
  text(c, `${spd.toFixed(1)} m/s${g.sweeping ? ' · CARRYING +' : ''}`, x, y + 44, '800 13px system-ui', 'rgba(23,58,86,.85)', 'center');
  if (g.sweeping) { text(c, 'SWEEP!', x + 1.5, y - 46.5, '900 19px system-ui', 'rgba(255,255,255,.92)', 'center');
    text(c, 'SWEEP!', x, y - 48, '900 19px system-ui', team.dark, 'center'); }
}

function drawAimPreview(c, g) {
  const team = TEAMS[g.turnTeam];
  const [hx, hy] = worldToScreen(SHEET.hackX, 0);
  // Ghost stone at the hack with the chosen handle.
  drawStone(c, { x: SHEET.hackX, y: 0, team: g.turnTeam, angle: g.spin * 0.7, id: -9 }, g);
  if (g.preview) {
    g.preview.pts.forEach(([px, py], i) => {
      const [sx, sy] = worldToScreen(px, py);
      c.fillStyle = team.glow.replace(/[\d.]+\)$/, `${Math.max(0.3, 0.95 - i * 0.035)})`);
      c.beginPath(); c.arc(sx, sy, 4.4 - Math.min(2.4, i * 0.14), 0, 6.29); c.fill();
    });
    const [rx, ry] = worldToScreen(...g.preview.rest);
    c.strokeStyle = team.main; c.lineWidth = 2.4; c.setLineDash([5, 4]);
    c.beginPath(); c.arc(rx, ry, SHEET.stoneR * S, 0, 6.29); c.stroke(); c.setLineDash([]);
    const dRest = Math.hypot(g.preview.rest[0] - SHEET.teeX, g.preview.rest[1]);
    const verdict = g.preview.rest[0] < SHEET.hogX ? '⚠ SHORT — hogged!'
      : g.preview.rest[0] > SHEET.backX ? '⚠ THROUGH — too much weight'
      : dRest <= SHEET.houseR ? `✓ IN THE HOUSE · ${dRest.toFixed(1)}m from button`
      : g.preview.hits ? '💥 CONTACT!' : 'Guard zone — sits in front';
    const pulse = 0.75 + Math.sin(g.time * 5) * 0.25;
    const vx = Math.max(126, Math.min(1154, rx));
    c.fillStyle = `rgba(8,20,36,${0.72 + pulse * 0.2})`; rr(c, vx - 118, ry - 58, 236, 30, 8); c.fill();
    text(c, verdict, vx, ry - 43, '800 13.5px system-ui', '#ffe1b0', 'center');
  }
  // Aim line and handle-turn arrow.
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(hx, hy);
  c.lineTo(hx + Math.cos(g.aimAngle) * 120, hy + Math.sin(g.aimAngle) * 120); c.stroke();
  const dir = g.spin >= 0 ? 1 : -1;
  c.strokeStyle = team.main; c.lineWidth = 3.4; c.beginPath();
  c.arc(hx, hy, 30, dir > 0 ? -0.4 : 2.7, dir > 0 ? 1.5 : 4.6, dir < 0); c.stroke();
  text(c, g.spin === 0 ? 'NO TURN' : g.spin > 0 ? 'OUT-TURN ↷' : '↶ IN-TURN', hx, hy - 52,
       '700 13px system-ui', team.dark, 'center');
}

function drawParticles(c, g) {
  for (const p of g.particles) {
    c.fillStyle = p.color.replace(/[\d.]+\)$/, `${Math.max(0, p.life)})`);
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.29); c.fill();
  }
}

function drawScoreboard(c, g) {
  // Title block, top-left.
  text(c, 'EMBERLINE', 36, 34, '900 30px system-ui', '#ffd9a8');
  text(c, 'NIGHT BONSPIEL · CURLING', 37, 60, '700 12px system-ui', 'rgba(170,205,240,.9)');
  // Centre scoreboard: end, hammer, per-end scores, totals.
  const bx = 330, bw = 620;
  c.fillStyle = 'rgba(8,20,36,.88)'; rr(c, bx, 12, bw, 104, 12); c.fill();
  c.strokeStyle = 'rgba(255,179,92,.55)'; c.lineWidth = 1.6; rr(c, bx, 12, bw, 104, 12); c.stroke();
  text(c, `END ${Math.min(g.end, g.totalEnds)} / ${g.totalEnds}`, bx + 118, 30,
       '800 17px system-ui', '#ffffff', 'center');
  const colW = Math.min(30, 240 / Math.max(4, g.totalEnds));
  const gridX = bx + 296;
  for (let e = 0; e < g.totalEnds; e++)
    text(c, String(e + 1), gridX + e * colW + colW / 2, 30, '700 12px system-ui', 'rgba(170,205,240,.8)', 'center');
  text(c, 'TOTAL', bx + bw - 44, 30, '800 12px system-ui', '#ffd9a8', 'center');
  TEAMS.forEach((team, t) => {
    const y = 58 + t * 34;
    c.fillStyle = team.main; c.beginPath(); c.arc(bx + 26, y, 10, 0, 6.29); c.fill();
    text(c, team.name, bx + 44, y, '800 17px system-ui', '#ffffff');
    if (g.hammer === t) text(c, '🔨 HAMMER', bx + 132, y, '700 12px system-ui', '#ffd35c');
    for (let e = 0; e < g.totalEnds; e++) {
      const v = g.endScores[t][e];
      text(c, v == null ? '·' : String(v), gridX + e * colW + colW / 2, y,
           '700 15px system-ui', e === g.end - 1 ? '#ffffff' : 'rgba(200,225,250,.75)', 'center');
    }
    text(c, String(g.score[t]), bx + bw - 44, y, '900 24px system-ui', team.light, 'center');
    // Stones remaining as pips.
    const left = 8 - g.thrownCount[t];
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i < left ? team.main : 'rgba(120,150,180,.3)';
      c.beginPath(); c.arc(bx + 48 + i * 15, y + 13, 4.6, 0, 6.29); c.fill();
    }
  });
  // Counting indicator, top-right.
  const cnt = g.counting ?? countingStones(g.stones);
  c.fillStyle = 'rgba(8,20,36,.88)'; rr(c, 978, 12, 266, 104, 12); c.fill();
  c.strokeStyle = 'rgba(127,212,242,.5)'; rr(c, 978, 12, 266, 104, 12); c.stroke();
  text(c, 'COUNTING', 1111, 32, '800 13px system-ui', 'rgba(170,205,240,.9)', 'center');
  if (cnt.team >= 0) {
    text(c, `${TEAMS[cnt.team].name}  × ${cnt.count}`, 1111, 64, '900 27px system-ui', TEAMS[cnt.team].light, 'center');
    text(c, 'gold ring = scoring stone', 1111, 94, '600 12px system-ui', 'rgba(200,225,250,.8)', 'center');
  } else {
    text(c, 'HOUSE EMPTY', 1111, 64, '900 22px system-ui', '#ffffff', 'center');
    text(c, 'first stone in sets the count', 1111, 94, '600 12px system-ui', 'rgba(200,225,250,.8)', 'center');
  }
}

function button(c, g, id, x, y, w, h, label, active, sub = '') {
  g.buttons.push({ id, x, y, w, h });
  c.fillStyle = active ? '#ffb35c' : 'rgba(20,44,70,.92)'; rr(c, x, y, w, h, 9); c.fill();
  c.strokeStyle = active ? '#ffe1b0' : 'rgba(140,190,225,.55)'; c.lineWidth = 1.5; rr(c, x, y, w, h, 9); c.stroke();
  text(c, label, x + w / 2, y + (sub ? h / 2 - 8 : h / 2), '800 15px system-ui', active ? '#3a2005' : '#eaf4fd', 'center');
  if (sub) text(c, sub, x + w / 2, y + h / 2 + 12, '600 10.5px system-ui', active ? '#6b4210' : 'rgba(180,210,240,.85)', 'center');
}

function drawControlDeck(c, g) {
  c.fillStyle = 'rgba(8,20,36,.9)'; rr(c, 24, 532, 1232, 172, 14); c.fill();
  c.strokeStyle = 'rgba(140,190,225,.4)'; rr(c, 24, 532, 1232, 172, 14); c.stroke();
  const team = TEAMS[g.turnTeam];
  // Skip's call + commentary.
  text(c, g.message, 48, 560, '800 21px system-ui', '#ffffff');
  text(c, g.subMessage, 48, 588, '600 14.5px system-ui', 'rgba(190,220,250,.92)');
  // Shot-call buttons.
  SHOT_CALLS.forEach((call, i) =>
    button(c, g, 'call:' + call.id, 48 + i * 148, 618, 136, 52, `${call.key} ${call.label}`,
           g.callId === call.id, call.blurb));
  // Weight meter with named zones.
  const mx = 668, mw = 330, my = 632;
  text(c, `WEIGHT  ${weightName(g.aimPower)}  ·  ${g.aimPower.toFixed(2)} m/s`, mx, 612,
       '800 14px system-ui', '#ffd9a8');
  const zones = [[5.4, 6.5, '#3d7ea6', 'GUARD'], [6.5, 7.1, '#57b06a', 'DRAW'],
                 [7.1, 7.9, '#e0a83c', 'FIRM'], [7.9, 9.8, '#e2483a', 'TAKEOUT']];
  for (const [a, b, col, label] of zones) {
    const zx = mx + (a - 5.4) / 4.4 * mw, zw = (b - a) / 4.4 * mw;
    c.fillStyle = col; rr(c, zx + 1, my, zw - 2, 26, 5); c.fill();
    text(c, label, zx + zw / 2, my + 13, '800 11px system-ui', 'rgba(255,255,255,.95)', 'center');
  }
  const needle = mx + (Math.min(9.8, Math.max(5.4, g.aimPower)) - 5.4) / 4.4 * mw;
  c.fillStyle = '#fff'; c.beginPath();
  c.moveTo(needle, my - 7); c.lineTo(needle - 7, my - 18); c.lineTo(needle + 7, my - 18); c.fill();
  c.fillRect(needle - 1.6, my - 4, 3.2, 34);
  text(c, g.state === 'sliding' ? 'HOLD SPACE / MOUSE TO SWEEP — straighter & farther'
       : g.state === 'aim' ? 'Mouse aims · A/D fine · Q/E handle · HOLD to charge, release to throw'
       : 'Sweeping bends the line less and carries the stone farther',
       mx, 682, '600 13px system-ui', 'rgba(190,220,250,.9)');
  // Turn + handle readout.
  c.fillStyle = team.main; c.beginPath(); c.arc(1052, 560, 13, 0, 6.29); c.fill();
  text(c, g.state === 'menu' ? 'READY' : `${team.name} TO THROW`, 1074, 560, '900 18px system-ui', '#ffffff');
  text(c, `Handle ${g.spin > 0 ? 'out-turn' : g.spin < 0 ? 'in-turn' : 'none'} ${Math.abs(g.spin).toFixed(2)}`,
       1052, 592, '700 14px system-ui', team.light);
  button(c, g, 'help', 1052, 618, 86, 52, 'H HELP', g.help);
  button(c, g, 'mute', 1148, 618, 86, 52, g.muted ? 'SOUND OFF' : 'SOUND ON', false);
}

function drawMenu(c, g) {
  c.fillStyle = 'rgba(5,13,24,.72)'; c.fillRect(0, 150, VIEW.w, 382);
  const tg = c.createLinearGradient(420, 0, 860, 0);
  tg.addColorStop(0, '#ffb35c'); tg.addColorStop(0.55, '#ffe9c4'); tg.addColorStop(1, '#7fd4f2');
  text(c, 'EMBERLINE', 640, 192, '900 62px system-ui', tg, 'center');
  text(c, 'A lantern-lit night bonspiel. Eight stones a side, hammer tactics,', 640, 238, '600 19px system-ui', '#eaf4fd', 'center');
  text(c, 'sweeping that visibly bends the line — closest to the button scores.', 640, 264, '600 19px system-ui', '#eaf4fd', 'center');
  button(c, g, 'mode:ai', 370, 292, 250, 54, 'PLAY THE SKIP', g.mode === 'ai', RIVALS[g.rivalIdx].name);
  button(c, g, 'mode:2p', 660, 292, 250, 54, 'TWO PLAYERS', g.mode === '2p', 'same keyboard, hot-seat');
  RIVALS.forEach((r, i) =>
    button(c, g, 'rival:' + i, 370 + i * 186, 360, 176, 50, r.name.toUpperCase(), g.rivalIdx === i && g.mode === 'ai', r.blurb));
  [4, 8].forEach((n, i) =>
    button(c, g, 'ends:' + n, 520 + i * 130, 416, 120, 42, n + ' ENDS', g.totalEnds === n));
  text(c, '① AIM with mouse / drag    ·    ② HOLD to charge weight    ·    ③ RELEASE, then HOLD to sweep',
       640, 472, '700 13px system-ui', 'rgba(255,225,176,.95)', 'center');
  button(c, g, 'start', 500, 486, 280, 42, '▶  SLIDE OUT', true);
}

function drawEndBanner(c, g) {
  c.fillStyle = 'rgba(5,13,24,.42)'; c.fillRect(0, 212, VIEW.w, 205);
  const last = g.lastEnd;
  if (g.state === 'matchEnd') {
    text(c, g.winner >= 0 ? `${TEAMS[g.winner].name} WINS THE BONSPIEL` : 'A TIED BONSPIEL',
         640, 272, '900 44px system-ui', g.winner >= 0 ? TEAMS[g.winner].light : '#fff', 'center');
    text(c, `Final score  EMBER ${g.score[0]} — ${g.score[1]} GLACIER`, 640, 322,
         '700 24px system-ui', '#eaf4fd', 'center');
    button(c, g, 'restart', 520, 356, 240, 52, 'PLAY AGAIN', true);
  } else if (last) {
    text(c, last.headline.toUpperCase(), 640, 268, '900 42px system-ui',
         last.team >= 0 ? TEAMS[last.team].light : '#fff', 'center');
    text(c, last.team >= 0
      ? `${TEAMS[last.team].name} scores ${last.points} · hammer passes to ${TEAMS[last.nextHammer].name}`
      : 'No score · the hammer stays put', 640, 312, '700 21px system-ui', '#eaf4fd', 'center');
    button(c, g, 'nextEnd', 520, 344, 240, 52, `END ${g.end + 1} →`, true);
  }
}

function drawHelp(c, g) {
  c.fillStyle = 'rgba(5,13,24,.88)'; rr(c, 300, 150, 680, 420, 16); c.fill();
  c.strokeStyle = 'rgba(255,179,92,.6)'; rr(c, 300, 150, 680, 420, 16); c.stroke();
  text(c, 'HOW TO CURL', 640, 186, '900 28px system-ui', '#ffd9a8', 'center');
  const lines = [
    'Aim with the mouse (A/D for fine line). Q/E sets the handle turn —',
    'the stone curls toward the turn, more as it slows.',
    'Hold SPACE or mouse to charge weight, release to deliver.',
    'While it slides, HOLD to sweep: less curl, more carry. Watch the brush trail.',
    '1 Guard · 2 Draw · 3 Freeze · 4 Takeout — the skip\'s called shots.',
    'Stones short of the hog line, past the back line or off the side are removed.',
    'Guards in the free-guard zone are protected until the sixth stone.',
    'Closest stone scores one for each stone nearer than the rival\'s best.',
    'Scoring team throws first next end — the other side holds the hammer 🔨.',
    'P pause · M mute · R restart · H help',
  ];
  lines.forEach((l, i) => text(c, l, 640, 228 + i * 30, '600 16.5px system-ui', '#eaf4fd', 'center'));
}

/** First-stone coaching: one clear instruction at a time, gone after stone one. */
function drawCoach(c, g) {
  const steps = [
    '👉  STEP 1 · AIM — move the mouse (or drag) to set your line. The dotted path shows where it rests.',
    '👉  STEP 2 · HOLD mouse / SPACE to charge weight — release inside the green DRAW zone.',
    '👉  STEP 3 · RELEASE to throw! Watch the curl bend it toward the button.',
    '🧹  NOW HOLD to SWEEP — straighter line, more carry. Sweep hard as it slows!',
  ];
  const idx = g.state === 'sliding' ? 3 : Math.min(g.coach, 2);
  const label = steps[idx];
  const w = 860, x = 640 - w / 2, y = 140;
  const pulse = 0.5 + Math.sin(g.time * 4) * 0.5;
  c.fillStyle = 'rgba(8,20,36,.92)'; rr(c, x, y, w, 40, 12); c.fill();
  c.strokeStyle = `rgba(255,179,92,${0.55 + pulse * 0.45})`; c.lineWidth = 2.2; rr(c, x, y, w, 40, 12); c.stroke();
  text(c, label, 640, y + 20, '800 15.5px system-ui', '#ffe9c4', 'center');
}

/** Big tap targets so the game is fully playable by touch. */
function drawTouchControls(c, g) {
  if (g.demo || g.state === 'menu') return;
  const aiTurn = g.mode === 'ai' && g.turnTeam === 1;
  if (g.state === 'aim' && !aiTurn) {
    button(c, g, 'aimL', 36, 448, 62, 62, '◀', false, 'LINE');
    button(c, g, 'aimR', 106, 448, 62, 62, '▶', false, 'LINE');
    button(c, g, 'spinL', 176, 448, 62, 62, '↺', false, 'HANDLE');
    button(c, g, 'spinR', 246, 448, 62, 62, '↻', false, 'HANDLE');
    button(c, g, 'charge', 1052, 440, 182, 78, g.charging ? 'RELEASE!' : 'HOLD: CHARGE', g.charging, 'release to throw');
  }
  if (g.state === 'sliding' && !aiTurn)
    button(c, g, 'sweepBtn', 1022, 432, 212, 88, g.sweeping ? '🧹 SWEEPING!' : 'HOLD: SWEEP', g.sweeping, 'straighter · farther');
}
