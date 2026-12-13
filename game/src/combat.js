// Lanternfall Command — pure tactics rules: movement, sight lines,
// cover, hit chances and damage. No DOM, no canvas: Node tests import
// this file directly and play whole battles headlessly.

import { CLASSES, COLS, ROWS, TERRAIN } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return state.tiles[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function createUnit(cls, name, side, x, y, hpScale = 1) {
  const c = CLASSES[cls];
  const hp = Math.max(1, Math.round(c.hp * hpScale));
  return {
    id: side + '-' + name.replace(/\W+/g, '-').toLowerCase() + '-' + x + '-' + y,
    cls, name, side, x, y,
    hp, maxHp: hp,
    ap: 0, moveLeft: 0, alive: true,
    cooldown: 0, overwatch: false, suppressed: false, dashed: false,
    acted: false, kills: 0, dmgDealt: 0, healed: 0,
    px: x, py: y, flash: 0, deathT: 0,
  };
}

// Dijkstra over terrain costs; occupied tiles block, enemies block harder
// (you may not path through a foe, but may slip past an ally).
export function reachableTiles(state, unit, budget) {
  const out = new Map();
  const start = key(unit.x, unit.y);
  out.set(start, { x: unit.x, y: unit.y, cost: 0, prev: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > out.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx; const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const t = TERRAIN[tileAt(state, nx, ny)];
      if (!t.pass) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (!out.has(k) || cost < out.get(k).cost) {
        out.set(k, { x: nx, y: ny, cost, prev: key(cur.x, cur.y) });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // You may path through an ally but cannot end a move on an occupied
  // tile; those nodes stay in the map (paths run through them) flagged
  // stoppable=false so the UI and AI never choose them as a destination.
  for (const v of out.values()) {
    const occ = unitAt(state, v.x, v.y);
    v.stoppable = !occ || occ === unit;
  }
  return out;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && reach.has(k)) {
    const node = reach.get(k);
    path.unshift({ x: node.x, y: node.y });
    k = node.prev;
  }
  return path;
}

// Bresenham sight line; ruin walls block, crates and groves do not.
export function hasLineOfSight(state, a, b) {
  let x = a.x; let y = a.y;
  const dx = Math.abs(b.x - a.x); const dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1; const sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === b.x && y === b.y) return true;
    if (!(x === a.x && y === a.y)) {
      if (!TERRAIN[tileAt(state, x, y)].sight) return false;
    }
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

// Cover only counts when the cover object sits between shooter and target:
// a crate/wall adjacent to the target on the shooter's side.
export function coverBonus(state, shooter, target) {
  let best = 0; let label = '';
  const grove = TERRAIN[tileAt(state, target.x, target.y)];
  if (grove.conceal) { best = Math.max(best, grove.cover); label = 'lantern grove'; }
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const cx = target.x + dx; const cy = target.y + dy;
    const t = TERRAIN[tileAt(state, cx, cy)];
    if (!t.cover || t.conceal) continue;
    // The cover tile must be closer to the shooter than the target is.
    const toward = Math.abs(shooter.x - cx) + Math.abs(shooter.y - cy)
      < Math.abs(shooter.x - target.x) + Math.abs(shooter.y - target.y);
    if (toward && t.cover > best) {
      best = t.cover;
      label = t.wall ? 'ruin wall' : 'cargo crate';
    }
  }
  return { bonus: best, label };
}

// The full shot preview the UI shows before you commit: every modifier
// named, so a miss always explains itself.
export function shotPreview(state, shooter, target, opts = {}) {
  const c = CLASSES[shooter.cls];
  const d = dist(shooter, target);
  const reasons = [];
  let chance = c.aim + (opts.aimDelta || 0);
  reasons.push(['Base aim', c.aim]);
  if (opts.aimDelta) reasons.push([opts.aimLabel || 'Modifier', opts.aimDelta]);
  const cover = opts.ignoreCover ? { bonus: 0, label: '' } : coverBonus(state, shooter, target);
  if (cover.bonus) { chance -= cover.bonus; reasons.push(['Cover: ' + cover.label, -cover.bonus]); }
  if (TERRAIN[tileAt(state, shooter.x, shooter.y)].high
      && !TERRAIN[tileAt(state, target.x, target.y)].high) {
    chance += 15; reasons.push(['High ground', 15]);
  }
  if (TERRAIN[tileAt(state, target.x, target.y)].high
      && !TERRAIN[tileAt(state, shooter.x, shooter.y)].high) {
    chance -= 10; reasons.push(['Target above you', -10]);
  }
  if (d <= 2) { chance += 12; reasons.push(['Point blank', 12]); }
  if (d > c.range - 2) { const p = (d - (c.range - 2)) * 6; chance -= p; reasons.push(['Long range', -p]); }
  if (shooter.suppressed) { chance -= 30; reasons.push(['Suppressed', -30]); }
  const flanked = cover.bonus === 0 && d <= 3;
  if (flanked) { chance += 10; reasons.push(['Flanked, no cover', 10]); }
  chance = Math.max(5, Math.min(95, Math.round(chance)));
  const crit = Math.min(60, c.crit + (flanked ? 15 : 0)
    + (TERRAIN[tileAt(state, shooter.x, shooter.y)].high ? 10 : 0));
  let [lo, hi] = c.dmg;
  if (opts.dmgBonus) { lo += opts.dmgBonus; hi += opts.dmgBonus; }
  if (TERRAIN[tileAt(state, shooter.x, shooter.y)].high) { lo += 1; hi += 1; }
  return {
    chance, crit, dmgLo: lo, dmgHi: hi, distance: d,
    cover: cover.bonus, coverLabel: cover.label, reasons,
    inRange: d <= c.range && d >= 1,
    los: hasLineOfSight(state, shooter, target),
  };
}

export function resolveShot(state, shooter, target, rng, opts = {}) {
  const p = shotPreview(state, shooter, target, opts);
  const roll = Math.floor(rng() * 100) + 1;
  const hit = roll <= p.chance;
  let dmg = 0; let crit = false;
  if (hit) {
    crit = rng() * 100 < p.crit;
    dmg = p.dmgLo + Math.floor(rng() * (p.dmgHi - p.dmgLo + 1));
    if (crit) dmg += 3;
    applyDamage(state, shooter, target, dmg);
  }
  return { ...p, roll, hit, crit, dmg };
}

export function applyDamage(state, source, target, dmg) {
  target.hp = Math.max(0, target.hp - dmg);
  target.flash = 1;
  if (source) source.dmgDealt += dmg;
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.deathT = 1;
    target.overwatch = false;
    if (source) source.kills += 1;
    return true;
  }
  return false;
}

export function healUnit(healer, target, amount = 6) {
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  target.suppressed = false;
  if (healer) healer.healed += target.hp - before;
  return target.hp - before;
}

// Grenade: fixed damage in a 3x3, destroys crates, never rolls to hit.
export function grenadeBlast(state, thrower, cx, cy, dmg = 4) {
  const hits = [];
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      if (state.tiles[y][x] === 'C') state.tiles[y][x] = '.';
      const u = unitAt(state, x, y);
      if (u) { applyDamage(state, thrower, u, dmg); hits.push(u); }
    }
  }
  return hits;
}

// Initiative: fastest first, ties broken by side then name, dead skipped.
// Recomputed each round so suppression/death reshape the ribbon.
export function turnOrder(units) {
  return units
    .filter((u) => u.alive)
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed
      || (a.side === b.side ? a.name.localeCompare(b.name) : a.side === 'player' ? -1 : 1));
}

export function battleOutcome(state) {
  const players = state.units.some((u) => u.alive && u.side === 'player');
  const enemies = state.units.some((u) => u.alive && u.side === 'enemy');
  if (!enemies) return 'victory';
  if (!players) return 'defeat';
  return null;
}

export function starRating(state, mission) {
  const alive = state.units.filter((u) => u.alive && u.side === 'player').length;
  let stars = 1;
  if (alive >= 4) stars += 1;
  if (state.round <= mission.par && alive === 5) stars += 1;
  return stars;
}
