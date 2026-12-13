// Lanternfall Command — all drawing. Canvas 2D, no images, no fonts
// beyond the system stack: dusk harbour, lantern groves, canal water,
// distinct silhouettes per class, and a HUD built to stay readable
// when a screenshot shrinks to a contact sheet.

import {
  ABILITIES, BOARD_X, BOARD_Y, CLASSES, COLS, DIFFICULTIES, ROWS, TERRAIN, TILE,
} from './config.js';
import { MISSIONS } from './maps.js';
import { key, tileAt } from './combat.js';

export const PANEL_X = 824;
export const PANEL_W = 432;

const INK = '#f4ead8';
const DIM = '#b8a888';
const PANEL = 'rgba(16,18,38,0.92)';
const EDGE = 'rgba(255,180,84,0.45)';

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill = PANEL) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
}

export function cellCenter(x, y) {
  return { cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 };
}

function drawSky(ctx, t, horizon = 720) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, '#0b1026');
  g.addColorStop(0.45, '#23204a');
  g.addColorStop(0.78, '#5c2e4d');
  g.addColorStop(1, '#b45a32');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, horizon);
  // stars
  ctx.fillStyle = 'rgba(255,244,214,0.8)';
  for (let i = 0; i < 90; i++) {
    const sx = hash(i, 7) * 1280; const sy = hash(i, 13) * 300;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.globalAlpha = tw * (1 - sy / 340);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon
  const mg = ctx.createRadialGradient(1120, 96, 8, 1120, 96, 90);
  mg.addColorStop(0, 'rgba(255,236,190,0.95)');
  mg.addColorStop(0.35, 'rgba(255,214,150,0.35)');
  mg.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(1120, 96, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffeec4';
  ctx.beginPath(); ctx.arc(1120, 96, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(230,200,150,0.5)';
  ctx.beginPath(); ctx.arc(1108, 86, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1132, 106, 4, 0, Math.PI * 2); ctx.fill();
  // drifting sky lanterns
  for (let i = 0; i < 16; i++) {
    const lx = ((hash(i, 21) * 1400 + t * (6 + hash(i, 3) * 10)) % 1400) - 60;
    const ly = 60 + hash(i, 31) * 260 + Math.sin(t * 0.6 + i * 1.7) * 9;
    const s = 3 + hash(i, 41) * 5;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, s * 4);
    lg.addColorStop(0, 'rgba(255,190,90,0.85)');
    lg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, s * 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffcf87';
    rr(ctx, lx - s / 2, ly - s * 0.7, s, s * 1.4, s / 3); ctx.fill();
  }
}

function drawHarbourSilhouette(ctx, t) {
  // rooftops, towers and the great unlit Ninth Lantern
  ctx.fillStyle = '#141233';
  const roofs = [[0, 470, 150, 250], [130, 520, 120, 200], [240, 450, 90, 270],
    [920, 480, 140, 240], [1040, 430, 110, 290], [1130, 510, 150, 210]];
  for (const [x, y, w, h] of roofs) {
    ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x - 8, y); ctx.lineTo(x + w / 2, y - 42); ctx.lineTo(x + w + 8, y);
    ctx.closePath(); ctx.fill();
  }
  // lit windows
  for (let i = 0; i < 70; i++) {
    const wx = hash(i, 51) * 1280; const wy = 470 + hash(i, 61) * 210;
    if (wx > 340 && wx < 920) continue;
    ctx.fillStyle = hash(i, 71) > 0.3 ? 'rgba(255,190,100,0.85)' : 'rgba(140,220,255,0.6)';
    ctx.fillRect(wx, wy, 7, 10);
  }
  // Ninth Lantern tower, centre distance
  ctx.fillStyle = '#1b1745';
  ctx.fillRect(612, 300, 56, 330);
  ctx.beginPath(); ctx.moveTo(596, 300); ctx.lineTo(640, 238); ctx.lineTo(684, 300); ctx.closePath(); ctx.fill();
  const pulse = 0.55 + 0.2 * Math.sin(t * 1.4);
  const lg = ctx.createRadialGradient(640, 330, 2, 640, 330, 70);
  lg.addColorStop(0, 'rgba(255,205,110,' + pulse + ')');
  lg.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(640, 330, 70, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffcf87'; ctx.lineWidth = 3;
  rr(ctx, 618, 306, 44, 52, 14); ctx.stroke();
  ctx.fillStyle = '#ffe2a8';
  rr(ctx, 630, 318, 20, 28, 8); ctx.fill();
  // canal reflection
  ctx.fillStyle = 'rgba(10,16,44,0.85)';
  ctx.fillRect(0, 640, 1280, 80);
  for (let i = 0; i < 46; i++) {
    const rx = hash(i, 81) * 1280;
    const ry = 648 + hash(i, 91) * 62;
    const w = 14 + hash(i, 97) * 44 * (0.7 + 0.3 * Math.sin(t * 2 + i));
    ctx.fillStyle = i % 3 ? 'rgba(255,170,90,0.35)' : 'rgba(130,210,255,0.3)';
    ctx.fillRect(rx, ry, w, 2.5);
  }
}

// ---------- unit silhouettes ----------
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1, ghost = false) {
  const c = CLASSES[unit.cls];
  const dir = unit.side === 'player' ? 1 : -1;
  const s = scale * (unit.cls === 'brute' || unit.cls === 'bulwark' ? 1.18 : unit.cls === 'captain' ? 1.12 : 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir * s, s);
  if (ghost) ctx.globalAlpha = 0.55;
  // shadow + team ring base
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#57e6c9' : '#ff5d73';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 20, 18, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
  const flash = unit.flash > 0;
  const body = flash ? '#ffffff' : c.color;
  const dark = flash ? '#ffd9d9' : c.dark;
  // boots / legs
  ctx.fillStyle = '#241d3d';
  rr(ctx, -9, 12, 7, 9, 2); ctx.fill();
  rr(ctx, 3, 12, 7, 9, 2); ctx.fill();
  // cloak / coat, wide shoulders so the silhouette reads at a glance
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-13, 20); ctx.quadraticCurveTo(-16, -6, -8, -13);
  ctx.lineTo(9, -13); ctx.quadraticCurveTo(15, 0, 13, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-10, 20); ctx.quadraticCurveTo(-12, -4, -5, -12);
  ctx.lineTo(8, -12); ctx.quadraticCurveTo(12, 2, 10, 20);
  ctx.closePath(); ctx.fill();
  // shoulder pads + arm reaching for the weapon
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(-8, -10, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -10, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = body; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(15, -4); ctx.stroke();
  ctx.strokeStyle = dark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-13, 3); ctx.stroke();
  // belt + chest light
  ctx.fillStyle = 'rgba(20,16,40,0.55)';
  ctx.fillRect(-10, 6, 20, 4);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(1, -3, 2.8, 0, Math.PI * 2); ctx.fill();
  // head with a visor band
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(1, -18, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(24,20,48,0.85)';
  ctx.fillRect(-4, -20, 11, 3.5);
  // class headgear + weapon: the silhouette tells the class at a glance
  ctx.strokeStyle = dark; ctx.fillStyle = dark; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (unit.cls === 'vanguard' || unit.cls === 'raider') {
    ctx.beginPath(); ctx.arc(1, -19, 7, Math.PI, 0); ctx.fill(); // helmet
    ctx.fillStyle = body; ctx.fillRect(-2, -30, 4, 6); // crest
    ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(20, -8); ctx.stroke(); // carbine
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(16, -7); ctx.lineTo(19, -2); ctx.stroke();
  } else if (unit.cls === 'longshot' || unit.cls === 'marksman') {
    ctx.beginPath(); ctx.moveTo(-6, -12); ctx.quadraticCurveTo(0, -30, 8, -20);
    ctx.quadraticCurveTo(4, -13, -6, -12); ctx.fill(); // hood
    ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(27, -12); ctx.stroke(); // long rifle
    ctx.fillStyle = '#bdf3ff'; ctx.beginPath(); ctx.arc(12, -11, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'mender' || unit.cls === 'hexer') {
    ctx.beginPath(); ctx.arc(1, -20, 7.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    ctx.strokeStyle = '#4a3560'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, 18); ctx.lineTo(13, -22); ctx.stroke(); // staff
    const orb = unit.cls === 'mender' ? '#a8ffc4' : '#e0aaff';
    const og = ctx.createRadialGradient(13, -25, 0, 13, -25, 12);
    og.addColorStop(0, orb); og.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(13, -25, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(13, -25, 3.6, 0, Math.PI * 2); ctx.fill();
    if (unit.cls === 'mender') {
      ctx.fillStyle = '#eaffef'; ctx.fillRect(-3, -8, 8, 3); ctx.fillRect(-0.5, -10.5, 3, 8);
    }
  } else if (unit.cls === 'bulwark') {
    ctx.beginPath(); ctx.arc(1, -19, 7.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = dark; rr(ctx, 8, -16, 13, 34, 5); ctx.fill(); // tower shield
    ctx.strokeStyle = body; ctx.lineWidth = 2.5; rr(ctx, 8, -16, 13, 34, 5); ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(14.5, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(12, -10); ctx.stroke();
  } else if (unit.cls === 'wisp') {
    ctx.fillStyle = body; // scarf streaming behind
    ctx.beginPath(); ctx.moveTo(-4, -14); ctx.quadraticCurveTo(-22, -18, -26, -8);
    ctx.quadraticCurveTo(-14, -8, -5, -9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(19, -7); ctx.stroke(); // darts
    ctx.beginPath(); ctx.moveTo(6, 3); ctx.lineTo(17, 5); ctx.stroke();
  } else if (unit.cls === 'brute') {
    ctx.beginPath(); ctx.arc(1, -19, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = body; // horned helm
    ctx.beginPath(); ctx.moveTo(-7, -22); ctx.lineTo(-14, -30); ctx.lineTo(-4, -26); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -22); ctx.lineTo(16, -30); ctx.lineTo(6, -26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(20, -14); ctx.stroke(); // maul haft
    ctx.fillStyle = '#5c4a3a'; rr(ctx, 15, -24, 13, 13, 3); ctx.fill();
    ctx.fillStyle = '#ffb454'; ctx.beginPath(); ctx.arc(21, -17, 3, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'captain') {
    ctx.fillStyle = '#8c1d2f'; // cape
    ctx.beginPath(); ctx.moveTo(-6, -12); ctx.quadraticCurveTo(-24, 4, -18, 21);
    ctx.lineTo(-6, 21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; // crown spikes
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(1 + i * 6 - 3, -23); ctx.lineTo(1 + i * 6, -33); ctx.lineTo(1 + i * 6 + 3, -23);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(23, -9); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(12, -11, 6, 3);
  }
  ctx.restore();
}

function drawHpBar(ctx, unit, cx, cy) {
  const w = 42; const h = 6;
  const x = cx - w / 2; const y = cy - 42;
  ctx.fillStyle = 'rgba(8,8,24,0.85)';
  rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 3); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'player'
    ? (frac > 0.35 ? '#57e6a9' : '#ffb454')
    : (frac > 0.35 ? '#ff5d73' : '#ff2e4d');
  if (frac > 0) { rr(ctx, x, y, w * frac, h, 2); ctx.fill(); }
  // class glyph chip
  ctx.fillStyle = CLASSES[unit.cls].dark;
  ctx.beginPath(); ctx.arc(cx - w / 2 - 9, y + 3, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = CLASSES[unit.cls].color; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, CLASSES[unit.cls].glyph, cx - w / 2 - 9, y + 7, 10, '#fff', 'center', 800);
  if (unit.overwatch) text(ctx, '\u25CE', cx + w / 2 + 10, y + 8, 14, '#7fe3ff', 'center', 800);
  if (unit.suppressed) text(ctx, '\u25BC', cx + w / 2 + 10, y + 22, 11, '#ffd166', 'center', 800);
}

// ---------- board ----------
function drawTile(ctx, G, x, y) {
  const t = tileAt(G.state, x, y);
  const px = BOARD_X + x * TILE; const py = BOARD_Y + y * TILE;
  const v = hash(x, y);
  if (t === '~' || t === 'B') {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, '#14406e'); g.addColorStop(1, '#0a2a52');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(140,220,255,0.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 12 + i * 16 + Math.sin(G.time * 1.6 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6 + v * 10, wy);
      ctx.quadraticCurveTo(px + 24, wy - 4, px + 42, wy);
      ctx.stroke();
    }
    if (t === 'B') {
      ctx.fillStyle = '#8a5a33'; ctx.fillRect(px + 3, py + 6, TILE - 6, TILE - 12);
      ctx.fillStyle = '#a06a3c';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 5, py + 9 + i * 11, TILE - 10, 7);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 5, py + 16 + i * 11, TILE - 10, 2);
    }
    return;
  }
  // stone base, chequered dusk plaza
  const light = (x + y) % 2 === 0;
  ctx.fillStyle = light ? '#3a3560' : '#332f57';
  if (t === '^') ctx.fillStyle = light ? '#5c4a63' : '#54435e';
  if (t === 'F') ctx.fillStyle = light ? '#274d43' : '#22453c';
  if (t === '*') ctx.fillStyle = '#4a2c3a';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = 'rgba(255,220,170,' + (0.03 + v * 0.05) + ')';
  ctx.fillRect(px + 4 + v * 20, py + 6 + hash(y, x) * 30, 14, 3);
  if (t === '^') {
    // rooftop: parapet edge + planks + up chevrons
    ctx.fillStyle = '#7a5c48'; ctx.fillRect(px, py + TILE - 9, TILE, 9);
    ctx.fillStyle = '#97755a'; ctx.fillRect(px, py + TILE - 9, TILE, 3);
    ctx.strokeStyle = 'rgba(255,214,150,0.75)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 18, py + 20 + i * 10);
      ctx.lineTo(px + 28, py + 12 + i * 10);
      ctx.lineTo(px + 38, py + 20 + i * 10);
      ctx.stroke();
    }
  }
  if (t === 'F') {
    // lantern grove: canopy blobs + hanging lanterns
    for (let i = 0; i < 5; i++) {
      const gx = px + 10 + hash(x * 9 + i, y) * 36;
      const gy = py + 12 + hash(x, y * 9 + i) * 30;
      ctx.fillStyle = i % 2 ? '#2f7a5c' : '#37936c';
      ctx.beginPath(); ctx.arc(gx, gy, 11 - i, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      const lx = px + 14 + i * 15 + Math.sin(G.time * 1.3 + x + i) * 1.5;
      const ly = py + 18 + hash(i, x + y) * 22;
      const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 13);
      lg.addColorStop(0, 'rgba(255,200,110,0.9)'); lg.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98f'; rr(ctx, lx - 3, ly - 4, 6, 8, 2); ctx.fill();
    }
  }
  if (t === '#') {
    ctx.fillStyle = '#66598c'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = '#7d6ea6'; ctx.fillRect(px + 2, py + 2, TILE - 4, 12);
    ctx.strokeStyle = 'rgba(16,12,36,0.7)'; ctx.lineWidth = 2;
    for (let rI = 0; rI < 3; rI++) {
      ctx.beginPath(); ctx.moveTo(px + 4, py + 18 + rI * 13); ctx.lineTo(px + TILE - 4, py + 18 + rI * 13); ctx.stroke();
      const off = rI % 2 ? 14 : 28;
      ctx.beginPath(); ctx.moveTo(px + off, py + 6 + rI * 13); ctx.lineTo(px + off, py + 18 + rI * 13); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,180,84,0.5)';
    ctx.fillRect(px + 8 + v * 30, py + 8, 5, 5); // a lit crack
  }
  if (t === 'C') {
    ctx.fillStyle = '#8a5a33'; rr(ctx, px + 7, py + 9, TILE - 14, TILE - 16, 3); ctx.fill();
    ctx.fillStyle = '#a06a3c'; rr(ctx, px + 10, py + 12, TILE - 20, TILE - 22, 2); ctx.fill();
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 12); ctx.lineTo(px + TILE - 10, py + TILE - 10);
    ctx.moveTo(px + TILE - 10, py + 12); ctx.lineTo(px + 10, py + TILE - 10);
    ctx.stroke();
    ctx.strokeStyle = '#c98d54'; ctx.lineWidth = 2;
    rr(ctx, px + 7, py + 9, TILE - 14, TILE - 16, 3); ctx.stroke();
  }
  if (t === '*') {
    const pulse = 0.6 + 0.4 * Math.sin(G.time * 3 + x * 2 + y);
    const eg = ctx.createRadialGradient(px + 28, py + 30, 2, px + 28, py + 30, 30);
    eg.addColorStop(0, 'rgba(255,150,60,' + 0.75 * pulse + ')');
    eg.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(px + 28, py + 30, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b1a24';
    ctx.beginPath(); ctx.ellipse(px + 28, py + 34, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9a3c';
    for (let i = 0; i < 4; i++) {
      const fx = px + 18 + hash(i, x * y + 1) * 20;
      const fh = 10 + hash(i, x + 3) * 14 * pulse;
      ctx.beginPath();
      ctx.moveTo(fx - 4, py + 34); ctx.quadraticCurveTo(fx, py + 34 - fh, fx + 4, py + 34);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawBoard(ctx, G) {
  // frame
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  ctx.fillStyle = 'rgba(12,12,34,0.9)'; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, G, x, y);
  // grid lines
  ctx.strokeStyle = 'rgba(10,10,30,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) { ctx.moveTo(BOARD_X + x * TILE, BOARD_Y); ctx.lineTo(BOARD_X + x * TILE, BOARD_Y + ROWS * TILE); }
  for (let y = 0; y <= ROWS; y++) { ctx.moveTo(BOARD_X, BOARD_Y + y * TILE); ctx.lineTo(BOARD_X + COLS * TILE, BOARD_Y + y * TILE); }
  ctx.stroke();

  const active = G.active;
  // movement range (kept faintly visible while aiming: you may still move)
  if (G.reach && active && active.side === 'player' && !G.busy) {
    for (const node of G.reach.values()) {
      if (node.x === active.x && node.y === active.y) continue;
      if (node.stoppable === false) continue;
      const px = BOARD_X + node.x * TILE; const py = BOARD_Y + node.y * TILE;
      ctx.fillStyle = G.mode === 'move' ? 'rgba(87,230,201,0.22)' : 'rgba(87,230,201,0.10)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = G.mode === 'move' ? 'rgba(160,255,235,0.9)' : 'rgba(160,255,235,0.45)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    if (G.path && G.path.length > 1) {
      ctx.strokeStyle = '#a0ffeb'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      ctx.beginPath();
      G.path.forEach((p, i) => {
        const { cx, cy } = cellCenter(p.x, p.y);
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }
  }
  // attack / ability targeting
  if ((G.mode === 'shoot' || G.mode === 'ability') && active && !G.busy) {
    for (const u of G.state.units) {
      if (!u.alive || u === active) continue;
      const isTarget = G.targets && G.targets.includes(u);
      if (!isTarget) continue;
      const { cx, cy } = cellCenter(u.x, u.y);
      const col = u.side === 'enemy' ? '#ff5d73' : '#57e6a9';
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      const r = 24 + Math.sin(G.time * 5) * 2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * r, cy + sy * r - sy * 12);
        ctx.lineTo(cx + sx * r, cy + sy * r);
        ctx.lineTo(cx + sx * r - sx * 12, cy + sy * r);
        ctx.stroke();
      }
    }
  }
  if (G.mode === 'grenade' && G.hover && !G.busy) {
    for (let y = G.hover.y - 1; y <= G.hover.y + 1; y++) {
      for (let x = G.hover.x - 1; x <= G.hover.x + 1; x++) {
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        ctx.fillStyle = 'rgba(255,140,60,0.42)';
        ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(255,190,100,0.9)'; ctx.lineWidth = 2;
        ctx.strokeRect(BOARD_X + x * TILE + 3, BOARD_Y + y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
  }
  // hover / keyboard cursor
  const cursor = G.hover || G.cursor;
  if (cursor && cursor.x >= 0 && cursor.x < COLS && cursor.y >= 0 && cursor.y < ROWS) {
    ctx.strokeStyle = 'rgba(255,233,176,0.95)'; ctx.lineWidth = 2.5;
    rr(ctx, BOARD_X + cursor.x * TILE + 2, BOARD_Y + cursor.y * TILE + 2, TILE - 4, TILE - 4, 6);
    ctx.stroke();
  }
  // corpses first, then living units sorted by row
  const units = [...G.state.units].sort((a, b) => (a.alive - b.alive) || a.py - b.py);
  for (const u of units) {
    const { cx, cy } = cellCenter(u.px, u.py);
    if (!u.alive) {
      ctx.save(); ctx.globalAlpha = Math.max(0.25, u.deathT * 0.6);
      ctx.translate(cx, cy + 14); ctx.rotate(u.side === 'player' ? -1.35 : 1.35);
      ctx.translate(-cx, -cy);
      drawUnitFigure(ctx, u, cx, cy, 0.92, true);
      ctx.restore();
      continue;
    }
    if (u === active) {
      const pulse = 26 + Math.sin(G.time * 4) * 3;
      ctx.strokeStyle = u.side === 'player' ? '#ffe9b0' : '#ff8fa3';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy + 20, pulse, pulse * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
      // bobbing chevron
      const bob = Math.sin(G.time * 4) * 3;
      ctx.fillStyle = u.side === 'player' ? '#ffe9b0' : '#ff8fa3';
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 62 + bob); ctx.lineTo(cx + 9, cy - 62 + bob); ctx.lineTo(cx, cy - 50 + bob);
      ctx.closePath(); ctx.fill();
    }
    if (u === G.selected && u !== active) {
      ctx.strokeStyle = 'rgba(127,227,255,0.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(cx, cy + 20, 24, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    drawUnitFigure(ctx, u, cx, cy + 2);
    drawHpBar(ctx, u, cx, cy + 2);
  }
  drawFx(ctx, G);
}

function drawFx(ctx, G) {
  for (const tr of G.fx.tracers) {
    const a = Math.max(0, tr.life / tr.max);
    ctx.strokeStyle = 'rgba(255,230,160,' + a + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,150,70,' + a * 0.7 + ')';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,200,' + a + ')';
    ctx.beginPath(); ctx.arc(tr.x1, tr.y1, 7 * a + 2, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of G.fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.fx.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.5);
    text(ctx, f.str, f.x, f.y, f.size, f.color, 'center', 900);
    ctx.strokeStyle = 'rgba(10,8,28,0.8)'; ctx.lineWidth = 3;
  }
  ctx.globalAlpha = 1;
}

// ---------- HUD ----------
function drawTopBar(ctx, G) {
  panel(ctx, 16, 12, 1248, 68);
  const mission = MISSIONS[G.missionIdx];
  text(ctx, 'LANTERNFALL COMMAND', 36, 42, 21, '#ffe9b0', 'left', 900);
  text(ctx, mission.chapter + ' \u00b7 ' + mission.name + ' \u00b7 Round ' + G.state.round
    + ' \u00b7 ' + DIFFICULTIES[G.difficultyIdx].name, 36, 66, 14.5, DIM);
  // turn-order ribbon
  text(ctx, 'TURN ORDER', 430, 34, 11, DIM, 'left', 800);
  let rx = 430;
  G.order.forEach((u, i) => {
    const w = 52;
    const isActive = u === G.active;
    rr(ctx, rx, 40, w - 6, 32, 8);
    ctx.fillStyle = isActive ? (u.side === 'player' ? '#ffe9b0' : '#ff8fa3')
      : !u.alive ? 'rgba(40,36,60,0.5)'
        : u.acted ? 'rgba(70,66,110,0.55)' : 'rgba(40,40,80,0.9)';
    ctx.fill();
    ctx.strokeStyle = u.alive ? CLASSES[u.cls].color : '#554e78'; ctx.lineWidth = 2; ctx.stroke();
    const ink = isActive ? '#241a10' : u.alive ? INK : '#6f6a94';
    text(ctx, CLASSES[u.cls].glyph, rx + 13, 62, 16, ink, 'center', 900);
    text(ctx, u.alive ? u.hp + '' : '\u2715', rx + 32, 62, 13, ink, 'center', 800);
    ctx.fillStyle = u.side === 'player' ? '#57e6c9' : '#ff5d73';
    ctx.fillRect(rx + 4, 66, (w - 14) * Math.max(0, u.hp / u.maxHp), 3);
    rx += w;
    void i;
  });
  const foes = G.state.units.filter((u) => u.alive && u.side === 'enemy').length;
  const squad = G.state.units.filter((u) => u.alive && u.side === 'player').length;
  text(ctx, 'Squad ' + squad + '/5', 1244, 42, 16, '#57e6c9', 'right', 800);
  text(ctx, 'Enemies left ' + foes, 1244, 66, 14.5, '#ff8fa3', 'right', 700);
}

function statLine(ctx, label, value, x, y, w) {
  text(ctx, label, x, y, 12.5, DIM, 'left', 700);
  text(ctx, value, x + w, y, 13.5, INK, 'right', 800);
}

function drawSidePanel(ctx, G) {
  panel(ctx, PANEL_X, BOARD_Y - 8, PANEL_W, ROWS * TILE + 16);
  const x = PANEL_X + 18; const w = PANEL_W - 36;
  let y = BOARD_Y + 22;
  const focus = G.previewTarget || G.selected || G.active;
  if (focus) {
    const c = CLASSES[focus.cls];
    // portrait chip
    rr(ctx, x, y - 18, 64, 64, 10);
    ctx.fillStyle = 'rgba(30,28,66,0.95)'; ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.stroke();
    const mini = { ...focus, px: 0, py: 0, flash: 0 };
    ctx.save();
    rr(ctx, x, y - 18, 64, 64, 10); ctx.clip();
    drawUnitFigure(ctx, mini, x + 32, y + 26, 0.82);
    ctx.restore();
    text(ctx, focus.name, x + 78, y + 2, 21, INK, 'left', 900);
    text(ctx, c.title + ' \u00b7 ' + c.role + ' \u00b7 ' + c.weapon, x + 78, y + 24, 13.5, c.color, 'left', 700);
    const status = [
      focus.overwatch ? 'OVERWATCH' : '',
      focus.suppressed ? 'SUPPRESSED \u221230 aim' : '',
      focus.cooldown > 0 ? ABILITIES[c.ability].name + ' in ' + focus.cooldown : '',
    ].filter(Boolean).join('  \u00b7  ');
    text(ctx, status || c.blurb, x + 78, y + 44, 12, status ? '#ffd166' : DIM);
    y += 58;
    // HP bar big
    ctx.fillStyle = 'rgba(8,8,24,0.9)'; rr(ctx, x, y, w, 16, 5); ctx.fill();
    const frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = focus.side === 'player' ? '#57e6a9' : '#ff5d73';
    if (frac > 0) { rr(ctx, x, y, w * frac, 16, 5); ctx.fill(); }
    text(ctx, 'HP ' + focus.hp + ' / ' + focus.maxHp, x + w / 2, y + 13, 12.5, '#10102a', 'center', 900);
    y += 28;
    const half = (w - 16) / 2;
    statLine(ctx, 'Move', c.move + '', x, y, half);
    statLine(ctx, 'Range', c.range + '', x + half + 16, y, half); y += 19;
    statLine(ctx, 'Damage', c.dmg[0] + '\u2013' + c.dmg[1], x, y, half);
    statLine(ctx, 'Aim / Crit', c.aim + ' / ' + c.crit + '%', x + half + 16, y, half); y += 19;
    statLine(ctx, 'Speed (initiative)', c.speed + '', x, y, half);
    statLine(ctx, 'Kills', focus.kills + '', x + half + 16, y, half); y += 12;
  }

  // shot preview / terrain card
  y += 8;
  rr(ctx, x, y, w, G.preview ? 132 : 74, 10);
  ctx.fillStyle = 'rgba(24,22,56,0.95)'; ctx.fill();
  ctx.strokeStyle = G.preview ? 'rgba(255,93,115,0.65)' : 'rgba(127,227,255,0.4)';
  ctx.lineWidth = 1.5; ctx.stroke();
  if (G.preview && G.active) {
    const p = G.preview;
    text(ctx, 'SHOT PREVIEW', x + 14, y + 24, 12, DIM, 'left', 800);
    text(ctx, p.chance + '%', x + 14, y + 66, 44, p.chance >= 65 ? '#57e6a9' : p.chance >= 40 ? '#ffd166' : '#ff5d73', 'left', 900);
    text(ctx, 'to hit', x + 118, y + 66, 15, DIM);
    text(ctx, 'DMG ' + p.dmgLo + '\u2013' + p.dmgHi, x + w - 14, y + 40, 17, INK, 'right', 900);
    text(ctx, 'CRIT ' + p.crit + '% (+3)', x + w - 14, y + 62, 14, '#ffd166', 'right', 800);
    const reasons = p.reasons.map(([label, v]) => label + ' ' + (v > 0 ? '+' : '') + v).join('  \u00b7  ');
    wrapText(ctx, reasons, x + 14, y + 90, w - 28, 13, DIM, 2);
    y += 142;
  } else {
    const cur = G.hover || G.cursor;
    const t = cur ? TERRAIN[tileAt(G.state, cur.x, cur.y)] : null;
    text(ctx, t ? 'TERRAIN: ' + t.name.toUpperCase() : 'OBJECTIVE', x + 14, y + 24, 12.5, '#7fe3ff', 'left', 800);
    const desc = t ? terrainDesc(t) : MISSIONS[G.missionIdx].objective;
    wrapText(ctx, desc, x + 14, y + 46, w - 28, 13.5, INK, 2);
    y += 84;
  }

  // action buttons (rects recorded for input)
  G.buttons = [];
  const active = G.active;
  const mine = active && active.side === 'player' && !G.busy && G.screen === 'battle';
  const ability = active ? ABILITIES[CLASSES[active.cls].ability] : null;
  const defs = [
    { id: 'move', label: 'Move', sub: mine ? active.moveLeft + ' left' : '', key: '1', on: G.mode === 'move', enabled: mine && active.moveLeft > 0 },
    { id: 'shoot', label: 'Shoot', sub: mine ? active.ap + ' AP' : '', key: 'F', on: G.mode === 'shoot', enabled: mine && active.ap > 0 },
    {
      id: 'ability', label: ability ? ability.name : 'Ability',
      sub: mine ? (active.cooldown > 0 ? 'ready in ' + active.cooldown : ability.desc.split(':')[0].slice(0, 26)) : '',
      key: '2', on: G.mode === 'ability' || G.mode === 'grenade',
      enabled: mine && active.cooldown <= 0 && active.ap >= (ability ? ability.ap : 1),
    },
    { id: 'overwatch', label: 'Overwatch', sub: '\u221215 aim reaction', key: '3', on: false, enabled: mine && active.ap > 0 },
    { id: 'end', label: 'End Turn', sub: 'Space', key: '', on: false, enabled: mine },
    { id: 'help', label: 'Help', sub: 'H', key: '', on: false, enabled: true },
  ];
  const bw = (w - 10) / 2; const bh = 46;
  defs.forEach((b, i) => {
    const bx = x + (i % 2) * (bw + 10);
    const by = y + Math.floor(i / 2) * (bh + 8);
    G.buttons.push({ ...b, x: bx, y: by, w: bw, h: bh });
    rr(ctx, bx, by, bw, bh, 9);
    ctx.fillStyle = b.on ? '#ffe9b0' : b.enabled ? 'rgba(52,48,102,0.95)' : 'rgba(34,32,66,0.6)';
    ctx.fill();
    ctx.strokeStyle = b.on ? '#ffb454' : EDGE; ctx.lineWidth = 1.5; ctx.stroke();
    const ink = b.on ? '#241a10' : b.enabled ? INK : '#6f6a94';
    text(ctx, b.label, bx + 12, by + 20, 15.5, ink, 'left', 850);
    text(ctx, b.sub, bx + 12, by + 37, 11, b.on ? '#6b4a1e' : DIM);
    if (b.key) text(ctx, '[' + b.key + ']', bx + bw - 10, by + 20, 12, ink, 'right', 800);
  });
  y += 3 * (bh + 8) + 4;

  // combat log
  text(ctx, 'COMBAT LOG', x, y + 4, 11.5, DIM, 'left', 800);
  y += 12;
  const lines = G.log.slice(-5);
  lines.forEach((line, i) => {
    ctx.globalAlpha = 0.45 + 0.55 * ((i + 1) / Math.max(1, lines.length));
    text(ctx, line.str, x, y + 15 + i * 16, 12, line.color || INK);
  });
  ctx.globalAlpha = 1;
}

function terrainDesc(t) {
  if (t.wall) return 'Blocks movement and sight. Stand beside it for +40 cover against shots from the other side.';
  if (t.crate) return 'Half cover (+25) for a unit beside it. Grenades blow crates apart.';
  if (t.conceal) return 'Concealment: \u221220 to be hit, but crossing costs 2 movement.';
  if (t.high) return 'High ground: +15 aim, +1 damage, +10 crit shooting down. Costs 2 to climb.';
  if (t.water) return 'Canal water. Nobody swims in armour: impassable.';
  if (t.bridge) return 'Bridge planks over the canal. A chokepoint: watch it with overwatch.';
  if (t.hazard) return 'Ember vent: ending an activation here burns for 2 damage.';
  return 'Open plaza stone. No cover: keep moving or find a crate.';
}

export function wrapText(ctx, str, x, y, maxW, size, color, maxLines = 4, align = 'left') {
  ctx.font = '600 ' + size + 'px "Segoe UI", system-ui, sans-serif';
  const words = String(str).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => {
    text(ctx, l, align === 'center' ? x + maxW / 2 : x, y + i * (size + 5), size, color, align);
  });
  return Math.min(lines.length, maxLines) * (size + 5);
}

function drawBottomBar(ctx, G) {
  panel(ctx, 16, 664, 1248, 44);
  const mission = MISSIONS[G.missionIdx];
  text(ctx, '\u2691 ' + mission.objective, 36, 692, 14.5, '#ffe9b0', 'left', 700);
  const hint = G.busy ? 'Enemy acting\u2026'
    : G.mode === 'move' ? 'Click a teal tile to move \u00b7 F shoot \u00b7 2 ability \u00b7 3 overwatch \u00b7 Space end turn'
      : G.mode === 'shoot' ? 'Click a bracketed enemy to fire \u00b7 hover shows hit chance \u00b7 Esc cancels'
        : G.mode === 'grenade' ? 'Click a tile to lob the grenade (3\u00d73 blast) \u00b7 Esc cancels'
          : 'Click a bracketed target \u00b7 Esc cancels';
  text(ctx, hint, 1244, 692, 13.5, DIM, 'right');
  if (G.banner && G.bannerT > 0) {
    ctx.globalAlpha = Math.min(1, G.bannerT);
    const bw = 470;
    rr(ctx, 416 - bw / 2, 104, bw, 46, 12);
    ctx.fillStyle = 'rgba(14,14,38,0.88)'; ctx.fill();
    ctx.strokeStyle = '#ffb454'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, G.banner, 416, 134, 21, '#ffe9b0', 'center', 900);
    ctx.globalAlpha = 1;
  }
}

// ---------- title / help / end ----------
function drawTitle(ctx, G) {
  drawSky(ctx, G.time);
  drawHarbourSilhouette(ctx, G.time);
  // squad silhouettes on a rooftop ledge
  ctx.fillStyle = '#100e2c';
  ctx.fillRect(0, 596, 1280, 46);
  ctx.fillStyle = 'rgba(255,180,84,0.5)';
  ctx.fillRect(0, 596, 1280, 3);
  const squad = ['wisp', 'longshot', 'vanguard', 'mender', 'bulwark'];
  squad.forEach((cls, i) => {
    drawUnitFigure(ctx, { cls, side: 'player', flash: 0 }, 470 + i * 86, 560, 1.5);
  });
  text(ctx, 'LANTERNFALL', 640, 150, 92, '#ffe9b0', 'center', 900);
  text(ctx, 'C O M M A N D', 640, 202, 40, '#7fe3ff', 'center', 900);
  text(ctx, 'Turn-based squad tactics in a drowning harbour of lanterns', 640, 238, 19, INK, 'center', 600);
  text(ctx, '5 heroes \u00b7 3 missions \u00b7 cover, high ground, grenades, overwatch \u00b7 every shot previewed',
    640, 266, 15, DIM, 'center', 600);

  G.buttons = [];
  // mission cards
  MISSIONS.forEach((m, i) => {
    const cx = 150 + i * 340; const cy = 300; const cw = 310; const ch = 150;
    const selected = G.missionIdx === i;
    G.buttons.push({ id: 'mission' + i, x: cx, y: cy, w: cw, h: ch, enabled: true });
    panel(ctx, cx, cy, cw, ch, selected ? 'rgba(52,40,84,0.96)' : 'rgba(16,18,42,0.88)');
    if (selected) { ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3; rr(ctx, cx, cy, cw, ch, 12); ctx.stroke(); }
    text(ctx, m.chapter.toUpperCase(), cx + 18, cy + 30, 12, '#ffb454', 'left', 900);
    const stars = G.progress[m.id] || 0;
    text(ctx, '\u2605'.repeat(stars) + '\u2606'.repeat(3 - stars), cx + cw - 18, cy + 30, 16, '#ffd166', 'right', 800);
    text(ctx, m.name, cx + 18, cy + 60, 23, INK, 'left', 900);
    wrapText(ctx, m.brief, cx + 18, cy + 84, cw - 36, 13, DIM, 3);
    text(ctx, 'Par ' + m.par + ' rounds \u00b7 ' + m.enemies.length + ' enemies', cx + 18, cy + ch - 14, 12.5, '#7fe3ff', 'left', 700);
  });
  // difficulty + start row
  DIFFICULTIES.forEach((d, i) => {
    const bx = 300 + i * 170; const by = 472;
    G.buttons.push({ id: 'diff' + i, x: bx, y: by, w: 156, h: 42, enabled: true });
    rr(ctx, bx, by, 156, 42, 9);
    ctx.fillStyle = G.difficultyIdx === i ? '#ffe9b0' : 'rgba(30,28,66,0.9)';
    ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, d.name, bx + 78, by + 27, 15, G.difficultyIdx === i ? '#241a10' : INK, 'center', 850);
  });
  const start = { id: 'start', x: 830, y: 464, w: 220, h: 58, enabled: true };
  G.buttons.push(start);
  rr(ctx, start.x, start.y, start.w, start.h, 12);
  const sg = ctx.createLinearGradient(start.x, start.y, start.x, start.y + start.h);
  sg.addColorStop(0, '#ffb454'); sg.addColorStop(1, '#e06a2c');
  ctx.fillStyle = sg; ctx.fill();
  ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '\u25B6  DEPLOY SQUAD', start.x + start.w / 2, start.y + 38, 21, '#2a1408', 'center', 900);
  const help = { id: 'help', x: 150, y: 472, w: 130, h: 42, enabled: true };
  G.buttons.push(help);
  rr(ctx, help.x, help.y, help.w, help.h, 9);
  ctx.fillStyle = 'rgba(30,28,66,0.9)'; ctx.fill(); ctx.strokeStyle = EDGE; ctx.stroke();
  text(ctx, 'How to play', help.x + help.w / 2, help.y + 27, 15, INK, 'center', 800);
  text(ctx, 'Mouse + keyboard \u00b7 works fully offline \u00b7 M mute', 640, 700, 13, 'rgba(244,234,216,0.75)', 'center');
}

function drawHelp(ctx, G) {
  drawSky(ctx, G.time, 720);
  panel(ctx, 190, 60, 900, 600, 'rgba(13,14,38,0.97)');
  text(ctx, 'FIELD MANUAL', 640, 112, 34, '#ffe9b0', 'center', 900);
  const cols = [
    ['YOUR ACTIVATION', [
      'Units act in initiative order (the ribbon up top).',
      'On your turn: move up to your Move, and take one',
      'action \u2014 shoot, use your ability, or overwatch.',
      'Move first or act first; split the move if you like.',
      '',
      'Click teal tiles to move (path previewed).',
      'F / Shoot, then click a bracketed enemy.',
      'Hover any enemy to see the exact hit chance,',
      'damage, crit and every modifier before firing.',
    ]],
    ['TERRAIN WINS FIGHTS', [
      'Cargo crate beside you: +25 cover. Ruin wall: +40.',
      'Lantern grove: \u221220 to be hit, slow to cross.',
      'High ground: +15 aim, +1 damage shooting down.',
      'Canal water blocks movement; bridges choke.',
      'Ember vents burn whoever ends a turn on them.',
      'Flanked targets (no cover, close) are easier to',
      'hit and crit. Grenades ignore cover and blow',
      'crates apart \u2014 including your own, so aim well.',
    ]],
    ['THE SQUAD', [
      'Vanguard \u2014 Ember Grenade (3\u00d73, no hit roll).',
      'Longshot \u2014 Piercing Shot ignores all cover.',
      'Mender \u2014 Lantern Mend heals 6, clears pin.',
      'Bulwark \u2014 Suppression: \u221230 enemy aim.',
      'Wisp \u2014 Dash: +4 movement, free.',
      'Anyone \u2014 Overwatch: reaction shot at \u221215.',
      '',
      'Keys: 1 move \u00b7 F shoot \u00b7 2 ability \u00b7 3 watch',
      'Space end turn \u00b7 Tab inspect \u00b7 Arrows cursor',
      'Enter confirm \u00b7 Esc cancel \u00b7 H help \u00b7 M mute',
    ]],
  ];
  cols.forEach(([head, lines], i) => {
    const x = 240 + i * 290;
    text(ctx, head, x, 158, 15, '#7fe3ff', 'left', 900);
    lines.forEach((l, j) => text(ctx, l, x, 186 + j * 24, 13.5, INK));
  });
  // class roster strip
  const roster = ['vanguard', 'longshot', 'mender', 'bulwark', 'wisp'];
  roster.forEach((cls, i) => {
    const x = 300 + i * 150;
    drawUnitFigure(ctx, { cls, side: 'player', flash: 0 }, x, 520, 1.25);
    text(ctx, CLASSES[cls].title, x, 566, 14, CLASSES[cls].color, 'center', 850);
    text(ctx, 'HP ' + CLASSES[cls].hp + ' \u00b7 MV ' + CLASSES[cls].move + ' \u00b7 RNG ' + CLASSES[cls].range,
      x, 586, 11.5, DIM, 'center');
  });
  G.buttons = [{ id: 'close-help', x: 540, y: 604, w: 200, h: 44, enabled: true }];
  rr(ctx, 540, 604, 200, 44, 10);
  ctx.fillStyle = '#ffb454'; ctx.fill();
  text(ctx, 'BACK TO THE HARBOUR', 640, 632, 15, '#2a1408', 'center', 900);
}

function drawEnd(ctx, G) {
  // board stays visible behind a dim veil
  ctx.fillStyle = 'rgba(6,6,24,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const win = G.outcome === 'victory';
  panel(ctx, 340, 110, 600, 500, 'rgba(15,16,42,0.97)');
  if (win) {
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      const lx = 640 + side * (215 + hash(i, 3) * 55);
      const ly = 140 + ((hash(i, 5) * 300 + G.time * 24) % 330);
      ctx.fillStyle = 'rgba(255,200,110,0.9)';
      rr(ctx, lx, ly, 7, 10, 3); ctx.fill();
    }
  }
  text(ctx, win ? 'THE LANTERN BURNS AGAIN' : 'THE HARBOUR GOES DARK',
    640, 178, 33, win ? '#ffe9b0' : '#ff8fa3', 'center', 900);
  text(ctx, MISSIONS[G.missionIdx].name + ' \u00b7 ' + (win ? 'Victory' : 'Defeat')
    + ' in ' + G.state.round + ' rounds (par ' + MISSIONS[G.missionIdx].par + ')',
    640, 208, 16, DIM, 'center');
  if (win) {
    text(ctx, '\u2605'.repeat(G.stars) + '\u2606'.repeat(3 - G.stars), 640, 262, 52, '#ffd166', 'center', 900);
  }
  // squad report
  let y = 300;
  text(ctx, 'SQUAD REPORT', 420, y, 12.5, '#7fe3ff', 'left', 900);
  text(ctx, 'HP', 700, y, 12.5, DIM, 'right', 800);
  text(ctx, 'KILLS', 770, y, 12.5, DIM, 'right', 800);
  text(ctx, 'DAMAGE', 860, y, 12.5, DIM, 'right', 800);
  y += 10;
  for (const u of G.state.units.filter((u2) => u2.side === 'player')) {
    y += 30;
    drawUnitFigure(ctx, { ...u, flash: 0 }, 448, y - 4, 0.52, !u.alive);
    text(ctx, u.name + ' \u00b7 ' + CLASSES[u.cls].title, 478, y, 15, u.alive ? INK : '#8a84ad', 'left', 750);
    text(ctx, u.alive ? u.hp + '/' + u.maxHp : 'DOWN', 700, y, 14, u.alive ? '#57e6a9' : '#ff5d73', 'right', 800);
    text(ctx, u.kills + '', 770, y, 14, INK, 'right', 800);
    text(ctx, u.dmgDealt + (u.healed ? ' (+' + u.healed + ' heal)' : ''), 860, y, 14, INK, 'right', 800);
  }
  G.buttons = [];
  const defs = [];
  if (win && G.missionIdx < MISSIONS.length - 1) defs.push({ id: 'next', label: '\u25B6 NEXT MISSION' });
  if (win && G.missionIdx === MISSIONS.length - 1) defs.push({ id: 'title', label: '\u2605 CAMPAIGN COMPLETE' });
  defs.push({ id: 'retry', label: 'REPLAY MISSION' });
  if (!(win && G.missionIdx === MISSIONS.length - 1)) defs.push({ id: 'title', label: 'TITLE' });
  defs.forEach((b, i) => {
    const bw = 240; const bx = 640 - (defs.length * bw + (defs.length - 1) * 16) / 2 + i * (bw + 16);
    const by = 522;
    G.buttons.push({ ...b, x: bx, y: by, w: bw, h: 52, enabled: true });
    rr(ctx, bx, by, bw, 52, 11);
    ctx.fillStyle = i === 0 ? '#ffb454' : 'rgba(52,48,102,0.95)';
    ctx.fill(); ctx.strokeStyle = EDGE; ctx.stroke();
    text(ctx, b.label, bx + bw / 2, by + 33, 16, i === 0 ? '#2a1408' : INK, 'center', 900);
  });
}

export function draw(ctx, G) {
  ctx.clearRect(0, 0, 1280, 720);
  if (G.screen === 'title') { drawTitle(ctx, G); return; }
  if (G.screen === 'help') { drawHelp(ctx, G); return; }
  drawSky(ctx, G.time);
  ctx.fillStyle = 'rgba(8,8,28,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, G);
  drawBoard(ctx, G);
  drawSidePanel(ctx, G);
  drawBottomBar(ctx, G);
  if (G.screen === 'end') drawEnd(ctx, G);
}
