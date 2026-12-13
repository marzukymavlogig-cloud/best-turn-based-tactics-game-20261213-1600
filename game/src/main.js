// Lanternfall Command — game state, turn flow, input and animation.
// Rules live in combat.js, the enemy brain in ai.js, drawing in
// render.js; this file conducts them.

import {
  ABILITIES, BOARD_X, BOARD_Y, CLASSES, COLS, DIFFICULTIES, PLAYER_SQUAD, ROWS, TILE,
} from './config.js';
import { MISSIONS } from './maps.js';
import {
  applyDamage, battleOutcome, createUnit, dist, grenadeBlast, hasLineOfSight,
  healUnit, makeRng, pathTo, reachableTiles, resolveShot, shotPreview,
  starRating, tileAt, turnOrder, unitAt,
} from './combat.js';
import { planEnemyActivation } from './ai.js';
import { draw, cellCenter } from './render.js';
import { isMuted, setMuted, sfx, startDrone, stopDrone } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export const G = {
  screen: 'title', // title | battle | help | end
  helpReturn: 'title',
  missionIdx: 0,
  difficultyIdx: 1,
  progress: loadProgress(),
  state: { tiles: [], units: [], round: 1 },
  order: [], activeIdx: -1, active: null, selected: null,
  mode: 'move', reach: null, path: null, targets: [],
  hover: null, cursor: { x: 1, y: 8 },
  preview: null, previewTarget: null,
  log: [], buttons: [], busy: false,
  banner: '', bannerT: 0, outcome: null, stars: 0,
  fx: { tracers: [], particles: [], floaters: [] },
  time: 0, rng: makeRng((Date.now() % 2147483647) || 12345),
  shake: 0,
};

function loadProgress() {
  try { return JSON.parse(localStorage.getItem('lanternfall-progress') || '{}'); }
  catch { return {}; }
}
function saveProgress() {
  try { localStorage.setItem('lanternfall-progress', JSON.stringify(G.progress)); } catch { /* private mode */ }
}

export function log(str, color) {
  G.log.push({ str, color });
  if (G.log.length > 40) G.log.shift();
}
function banner(str) { G.banner = str; G.bannerT = 2.2; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function burst(x, y, color, n = 16, speed = 130) {
  const { cx, cy } = cellCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    G.fx.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
      life: 0.55 + Math.random() * 0.4, max: 0.9, size: 2 + Math.random() * 3, color,
    });
  }
}
export function floater(x, y, str, color = '#ffe9b0', size = 21) {
  const { cx, cy } = cellCenter(x, y);
  G.fx.floaters.push({ x: cx, y: cy - 52, str, color, size, life: 1.25 });
}
function tracer(from, to) {
  const a = cellCenter(from.px, from.py);
  const b = cellCenter(to.px, to.py);
  G.fx.tracers.push({
    x1: a.cx + (from.side === 'player' ? 18 : -18), y1: a.cy - 10,
    x2: b.cx, y2: b.cy - 8, life: 0.28, max: 0.28,
  });
}

// ---------- mission setup ----------
export function startMission(idx) {
  G.missionIdx = idx;
  const mission = MISSIONS[idx];
  const diff = DIFFICULTIES[G.difficultyIdx];
  G.state = {
    tiles: mission.map.map((row) => row.split('')),
    units: [],
    round: 1,
  };
  PLAYER_SQUAD.forEach((s, i) => {
    const [x, y] = mission.playerSpawns[i];
    G.state.units.push(createUnit(s.cls, s.name, 'player', x, y));
  });
  for (const e of mission.enemies) {
    G.state.units.push(createUnit(e.cls, e.name, 'enemy', e.x, e.y, diff.enemyHp));
  }
  G.log = [];
  G.fx = { tracers: [], particles: [], floaters: [] };
  G.outcome = null; G.stars = 0;
  G.screen = 'battle';
  stopDrone();
  log(mission.chapter + ': ' + mission.name, '#ffe9b0');
  log(mission.objective, '#7fe3ff');
  banner(mission.name.toUpperCase());
  G.order = turnOrder(G.state.units);
  G.activeIdx = -1;
  nextActivation();
}

function refreshReach() {
  const u = G.active;
  G.reach = u && u.side === 'player' && u.moveLeft > 0
    ? reachableTiles(G.state, u, u.moveLeft) : null;
  G.path = null;
  updateTargets();
}

function updateTargets() {
  const u = G.active;
  G.targets = [];
  if (!u || u.side !== 'player') return;
  const c = CLASSES[u.cls];
  if (G.mode === 'shoot' || (G.mode === 'ability' && ['pierce', 'suppress'].includes(c.ability))) {
    G.targets = G.state.units.filter((t) => t.alive && t.side === 'enemy'
      && dist(u, t) >= 1 && dist(u, t) <= c.range && hasLineOfSight(G.state, u, t));
  } else if (G.mode === 'ability' && c.ability === 'heal') {
    G.targets = G.state.units.filter((t) => t.alive && t.side === 'player'
      && dist(u, t) <= ABILITIES.heal.range);
  }
}

function nextActivation() {
  if (checkOutcome()) return;
  for (;;) {
    G.activeIdx += 1;
    if (G.activeIdx >= G.order.length) {
      G.state.round += 1;
      G.order = turnOrder(G.state.units);
      G.order.forEach((u) => { u.acted = false; });
      G.activeIdx = 0;
      banner('ROUND ' + G.state.round);
      log('— Round ' + G.state.round + ' —', '#ffb454');
      if (!G.order.length) { checkOutcome(); return; }
    }
    const u = G.order[G.activeIdx];
    if (u && u.alive) { beginActivation(u); return; }
  }
}

function beginActivation(u) {
  G.active = u;
  G.selected = u;
  u.ap = 1;
  u.moveLeft = CLASSES[u.cls].move;
  u.overwatch = false;
  u.dashed = false;
  if (u.cooldown > 0) u.cooldown -= 1;
  G.mode = 'move';
  G.preview = null; G.previewTarget = null;
  if (u.side === 'player') {
    G.busy = false;
    banner(u.name.toUpperCase() + ' — YOUR MOVE');
    sfx.turn();
    log(u.name + ' (' + CLASSES[u.cls].title + ') to act.', '#a0ffeb');
    refreshReach();
  } else {
    G.busy = true;
    G.reach = null;
    log(u.name + ' (' + CLASSES[u.cls].title + ') moves…', '#ff8fa3');
    runEnemy(u);
  }
}

function endActivation(u) {
  if (u.alive && tileAt(G.state, u.x, u.y) === '*') {
    applyDamage(G.state, null, u, 2);
    floater(u.x, u.y, 'EMBER BURN -2', '#ff9a3c', 18);
    burst(u.x, u.y, '#ff9a3c', 14);
    log(u.name + ' ends on an ember vent and burns for 2.', '#ff9a3c');
    sfx.hit();
  }
  u.suppressed = false;
  u.acted = true;
  G.preview = null; G.previewTarget = null;
  if (checkOutcome()) return;
  nextActivation();
}

function checkOutcome() {
  const outcome = battleOutcome(G.state);
  if (!outcome || G.screen === 'end') return !!outcome;
  G.outcome = outcome;
  G.busy = true;
  if (outcome === 'victory') {
    G.stars = starRating(G.state, MISSIONS[G.missionIdx]);
    const id = MISSIONS[G.missionIdx].id;
    G.progress[id] = Math.max(G.progress[id] || 0, G.stars);
    saveProgress();
    sfx.victory();
    log('Victory! The dock lanterns are lit again.', '#57e6a9');
  } else {
    sfx.defeat();
    log('The squad has fallen. The harbour goes dark.', '#ff5d73');
  }
  setTimeout(() => { G.screen = 'end'; G.busy = false; }, 1100);
  return true;
}

// ---------- shared combat actions ----------
async function animateMove(u, path) {
  for (const step of path.slice(1)) {
    u.x = step.x; u.y = step.y;
    sfx.move();
    await sleep(150);
    if (!u.alive) return;
    await reactionShots(u);
    if (!u.alive || checkOutcome()) return;
  }
}

async function reactionShots(mover) {
  for (const watcher of G.state.units) {
    if (!watcher.alive || !watcher.overwatch || watcher.side === mover.side) continue;
    const c = CLASSES[watcher.cls];
    if (dist(watcher, mover) > c.range || dist(watcher, mover) < 1) continue;
    if (!hasLineOfSight(G.state, watcher, mover)) continue;
    watcher.overwatch = false;
    log(watcher.name + ' fires on overwatch!', '#7fe3ff');
    await fireShot(watcher, mover, { aimDelta: -15, aimLabel: 'Overwatch' });
    if (!mover.alive) return;
  }
}

async function fireShot(shooter, target, opts = {}) {
  const diffAim = shooter.side === 'enemy' ? DIFFICULTIES[G.difficultyIdx].enemyAim : 0;
  tracer(shooter, target);
  if (opts.pierce) sfx.pierce(); else sfx.shoot();
  await sleep(190);
  const r = resolveShot(G.state, shooter, target, G.rng, {
    aimDelta: (opts.aimDelta || 0) + diffAim,
    aimLabel: opts.aimLabel,
    ignoreCover: !!opts.pierce,
    dmgBonus: opts.pierce ? 2 : 0,
  });
  if (r.hit) {
    burst(target.x, target.y, r.crit ? '#ffd166' : '#ff8fa3', r.crit ? 26 : 16);
    floater(target.x, target.y, (r.crit ? 'CRIT ' : '') + '-' + r.dmg, r.crit ? '#ffd166' : '#ff5d73', r.crit ? 27 : 22);
    if (r.crit) { sfx.crit(); G.shake = 6; } else sfx.hit();
    log(shooter.name + ' hits ' + target.name + ' for ' + r.dmg
      + ' (rolled ' + r.roll + ' vs ' + r.chance + '%'
      + (r.cover ? ', through ' + r.coverLabel + ' cover' : '') + ').',
    target.side === 'player' ? '#ff8fa3' : '#a0ffeb');
    if (!target.alive) {
      floater(target.x, target.y, 'DOWN', '#ffffff', 24);
      log(target.name + ' is down!', '#ffd166');
      sfx.death();
    }
  } else {
    floater(target.x, target.y, 'MISS', '#b8a888', 19);
    burst(target.x, target.y, '#8a84ad', 7, 80);
    sfx.miss();
    const why = r.cover ? ' — ' + r.coverLabel + ' cover saved them'
      : shooter.suppressed ? ' — suppression threw the aim off' : '';
    log(shooter.name + ' misses ' + target.name + ' (rolled ' + r.roll
      + ' vs ' + r.chance + '%)' + why + '.', '#b8a888');
  }
  await sleep(260);
  return r;
}

async function throwGrenade(thrower, cx, cy) {
  const a = cellCenter(thrower.px, thrower.py);
  const b = cellCenter(cx, cy);
  G.fx.tracers.push({ x1: a.cx, y1: a.cy - 16, x2: b.cx, y2: b.cy, life: 0.3, max: 0.3 });
  await sleep(280);
  const hits = grenadeBlast(G.state, thrower, cx, cy, 4);
  burst(cx, cy, '#ffb454', 42, 220);
  burst(cx, cy, '#ff5d3c', 26, 160);
  G.shake = 9;
  sfx.grenade();
  for (const h of hits) {
    floater(h.x, h.y, '-4', '#ffb454', 22);
    if (!h.alive) log(h.name + ' is down in the blast!', '#ffd166');
  }
  log(thrower.name + ' lobs an ember grenade'
    + (hits.length ? ' — ' + hits.map((h) => h.name).join(', ') + ' caught for 4.' : ' — nobody caught.'),
  '#ffb454');
  await sleep(420);
}

// ---------- player actions ----------
async function playerMoveTo(x, y) {
  const u = G.active;
  if (!G.reach) return;
  const node = G.reach.get(x + ',' + y);
  if (!node || node.cost === 0 || node.stoppable === false) return;
  const path = pathTo(G.reach, x, y);
  G.busy = true;
  u.moveLeft -= node.cost;
  await animateMove(u, path);
  G.busy = false;
  if (!u.alive) { endActivation(u); return; }
  if (checkOutcome()) return;
  G.mode = u.ap > 0 ? 'move' : 'move';
  refreshReach();
  if (u.ap <= 0 && u.moveLeft <= 0) endActivation(u);
}

async function playerShoot(target, pierce = false) {
  const u = G.active;
  G.busy = true;
  u.ap -= 1;
  if (pierce) u.cooldown = ABILITIES.pierce.cooldown + 1;
  await fireShot(u, target, { pierce });
  G.busy = false;
  if (checkOutcome()) return;
  G.mode = 'move';
  refreshReach();
  if (u.moveLeft <= 0) endActivation(u);
}

async function playerAbilityAt(x, y) {
  const u = G.active;
  const ability = CLASSES[u.cls].ability;
  const target = unitAt(G.state, x, y);
  if (ability === 'grenade') {
    if (dist(u, { x, y }) > ABILITIES.grenade.range || dist(u, { x, y }) < 1) return;
    G.busy = true; u.ap -= 1; u.cooldown = ABILITIES.grenade.cooldown + 1;
    await throwGrenade(u, x, y);
    G.busy = false;
  } else if (ability === 'heal') {
    if (!target || target.side !== 'player' || dist(u, target) > ABILITIES.heal.range) return;
    G.busy = true; u.ap -= 1; u.cooldown = ABILITIES.heal.cooldown + 1;
    const healed = healUnit(u, target, 6);
    burst(target.x, target.y, '#57e6a9', 22, 90);
    floater(target.x, target.y, '+' + healed + ' HP', '#57e6a9', 23);
    log(u.name + ' mends ' + target.name + ' for ' + healed + ' HP.', '#57e6a9');
    sfx.heal();
    await sleep(420);
    G.busy = false;
  } else if (ability === 'suppress') {
    if (!target || target.side !== 'enemy') return;
    G.busy = true; u.ap -= 1; u.cooldown = ABILITIES.suppress.cooldown + 1;
    tracer(u, target); tracer(u, target);
    sfx.suppress();
    target.suppressed = true;
    floater(target.x, target.y, 'SUPPRESSED', '#ffd166', 18);
    burst(target.x, target.y, '#ffd166', 12, 90);
    log(u.name + ' pins ' + target.name + ' down (-30 aim).', '#ffd166');
    await sleep(450);
    G.busy = false;
  } else if (ability === 'pierce') {
    if (!target || target.side !== 'enemy') return;
    await playerShoot(target, true);
    return;
  }
  if (checkOutcome()) return;
  G.mode = 'move';
  refreshReach();
  if (u.ap <= 0 && u.moveLeft <= 0) endActivation(u);
}

function playerDash() {
  const u = G.active;
  u.moveLeft += 4;
  u.cooldown = ABILITIES.dash.cooldown + 1;
  u.dashed = true;
  burst(u.x, u.y, '#d9a7ff', 18, 110);
  floater(u.x, u.y, 'DASH +4 MOVE', '#d9a7ff', 18);
  log(u.name + ' dashes like a wisp (+4 movement).', '#d9a7ff');
  sfx.dash();
  G.mode = 'move';
  refreshReach();
}

function playerOverwatch() {
  const u = G.active;
  u.ap -= 1;
  u.overwatch = true;
  floater(u.x, u.y, 'OVERWATCH', '#7fe3ff', 18);
  log(u.name + ' settles into overwatch.', '#7fe3ff');
  sfx.overwatch();
  endActivation(u);
}

// ---------- enemy turn ----------
async function runEnemy(u) {
  await sleep(520);
  if (!u.alive || G.screen !== 'battle') { if (u.alive) endActivation(u); return; }
  const plan = planEnemyActivation(G.state, u, DIFFICULTIES[G.difficultyIdx].enemyAim);
  if (plan.moveTo) {
    const reach = reachableTiles(G.state, u, CLASSES[u.cls].move);
    const path = pathTo(reach, plan.moveTo.x, plan.moveTo.y);
    if (path.length > 1) await animateMove(u, path);
    u.moveLeft = 0;
  }
  if (!u.alive) { endActivation(u); return; }
  if (checkOutcome()) return;
  await sleep(240);
  if (plan.action === 'shoot' || plan.action === 'pierce') {
    if (plan.target && plan.target.alive
      && dist(u, plan.target) <= CLASSES[u.cls].range
      && hasLineOfSight(G.state, u, plan.target)) {
      u.ap -= 1;
      if (plan.action === 'pierce') u.cooldown = ABILITIES.pierce.cooldown + 1;
      await fireShot(u, plan.target, { pierce: plan.action === 'pierce' });
    }
  } else if (plan.action === 'grenade' && plan.cell) {
    u.ap -= 1; u.cooldown = ABILITIES.grenade.cooldown + 1;
    await throwGrenade(u, plan.cell.x, plan.cell.y);
  } else if (plan.action === 'heal' && plan.target && plan.target.alive) {
    u.ap -= 1; u.cooldown = ABILITIES.heal.cooldown + 1;
    const healed = healUnit(u, plan.target, 6);
    burst(plan.target.x, plan.target.y, '#c86bff', 20, 90);
    floater(plan.target.x, plan.target.y, '+' + healed + ' HP', '#e0aaff', 21);
    log(u.name + ' hex-mends ' + plan.target.name + ' for ' + healed + ' HP.', '#e0aaff');
    sfx.heal();
    await sleep(420);
  } else if (plan.action === 'suppress' && plan.target && plan.target.alive) {
    u.ap -= 1; u.cooldown = ABILITIES.suppress.cooldown + 1;
    tracer(u, plan.target);
    sfx.suppress();
    plan.target.suppressed = true;
    floater(plan.target.x, plan.target.y, 'SUPPRESSED', '#ffd166', 18);
    log(u.name + ' pins ' + plan.target.name + ' down (-30 aim).', '#ffd166');
    await sleep(450);
  } else {
    u.overwatch = true;
    floater(u.x, u.y, 'OVERWATCH', '#ff8fa3', 17);
    log(u.name + ' watches the lane (overwatch).', '#ff8fa3');
    sfx.overwatch();
    await sleep(360);
  }
  G.busy = false;
  endActivation(u);
}

// ---------- input ----------
function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (1280 / rect.width),
    y: (ev.clientY - rect.top) * (720 / rect.height),
  };
}
function cellFromPos(p) {
  const x = Math.floor((p.x - BOARD_X) / TILE);
  const y = Math.floor((p.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

function updateHover(cell) {
  G.hover = cell;
  G.preview = null; G.previewTarget = null;
  G.path = null;
  if (!cell || G.screen !== 'battle') return;
  const u = G.active;
  if (G.mode === 'move' && G.reach && G.reach.has(cell.x + ',' + cell.y)) {
    G.path = pathTo(G.reach, cell.x, cell.y);
  }
  const target = unitAt(G.state, cell.x, cell.y);
  if (target && u && u.side === 'player' && target.side === 'enemy' && !G.busy
    && G.mode !== 'grenade') {
    const c = CLASSES[u.cls];
    if (dist(u, target) <= c.range && hasLineOfSight(G.state, u, target)) {
      const pierce = G.mode === 'ability' && c.ability === 'pierce';
      G.preview = shotPreview(G.state, u, target, {
        ignoreCover: pierce, dmgBonus: pierce ? 2 : 0,
      });
      G.previewTarget = target;
      G.selected = target;
    }
  }
}

function pressButton(id) {
  sfx.ui();
  if (id.startsWith('mission')) { G.missionIdx = Number(id.slice(7)); return; }
  if (id.startsWith('diff')) { G.difficultyIdx = Number(id.slice(4)); return; }
  if (id === 'start') { startMission(G.missionIdx); return; }
  if (id === 'help') { G.helpReturn = G.screen === 'battle' ? 'battle' : 'title'; G.screen = 'help'; return; }
  if (id === 'close-help') { G.screen = G.helpReturn; return; }
  if (id === 'next') { startMission(Math.min(MISSIONS.length - 1, G.missionIdx + 1)); return; }
  if (id === 'retry') { startMission(G.missionIdx); return; }
  if (id === 'title') { G.screen = 'title'; startDrone(); return; }
  const u = G.active;
  if (!u || u.side !== 'player' || G.busy) return;
  if (id === 'move') { G.mode = 'move'; refreshReach(); }
  if (id === 'shoot' && u.ap > 0) { G.mode = 'shoot'; updateTargets(); }
  if (id === 'ability' && u.cooldown <= 0) {
    const ability = CLASSES[u.cls].ability;
    if (ability === 'dash') playerDash();
    else if (ability === 'grenade') G.mode = 'grenade';
    else { G.mode = 'ability'; updateTargets(); }
  }
  if (id === 'overwatch' && u.ap > 0) playerOverwatch();
  if (id === 'end') endActivation(u);
}

function clickCell(cell) {
  if (G.screen !== 'battle' || G.busy || !cell) return;
  const u = G.active;
  if (!u || u.side !== 'player') return;
  const target = unitAt(G.state, cell.x, cell.y);
  if (G.mode === 'shoot') {
    if (target && G.targets.includes(target)) { playerShoot(target); return; }
    G.mode = 'move'; refreshReach(); return;
  }
  if (G.mode === 'grenade') { playerAbilityAt(cell.x, cell.y); return; }
  if (G.mode === 'ability') {
    if (target && G.targets.includes(target)) { playerAbilityAt(cell.x, cell.y); return; }
    G.mode = 'move'; refreshReach(); return;
  }
  // move mode: inspect units, otherwise walk
  if (target && target !== u) {
    G.selected = target;
    sfx.select();
    updateHover(cell);
    return;
  }
  if (G.reach && G.reach.has(cell.x + ',' + cell.y)) playerMoveTo(cell.x, cell.y);
}

canvas.addEventListener('mousemove', (ev) => {
  const p = canvasPos(ev);
  updateHover(cellFromPos(p));
});
canvas.addEventListener('click', (ev) => {
  const p = canvasPos(ev);
  for (const b of G.buttons) {
    if (b.enabled !== false && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  clickCell(cellFromPos(p));
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { setMuted(!isMuted()); log(isMuted() ? 'Sound off.' : 'Sound on.', '#b8a888'); return; }
  if (G.screen === 'title') {
    if (k === 'enter' || k === ' ') startMission(G.missionIdx);
    if (k === 'h') pressButton('help');
    if (['1', '2', '3'].includes(k)) G.missionIdx = Number(k) - 1;
    return;
  }
  if (G.screen === 'help') { if (k === 'h' || k === 'escape' || k === 'enter') pressButton('close-help'); return; }
  if (G.screen === 'end') {
    if (k === 'enter') pressButton(G.outcome === 'victory' && G.missionIdx < MISSIONS.length - 1 ? 'next' : 'retry');
    if (k === 'escape') pressButton('title');
    return;
  }
  if (k === 'h') { pressButton('help'); return; }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    ev.preventDefault();
    G.cursor = {
      x: Math.max(0, Math.min(COLS - 1, G.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(ROWS - 1, G.cursor.y + moves[k][1])),
    };
    updateHover(G.cursor);
    return;
  }
  if (k === 'enter') { clickCell(G.cursor); return; }
  if (k === 'tab') {
    ev.preventDefault();
    const alive = G.state.units.filter((u) => u.alive);
    const i = alive.indexOf(G.selected);
    G.selected = alive[(i + 1) % alive.length];
    G.cursor = { x: G.selected.x, y: G.selected.y };
    updateHover(G.cursor);
    return;
  }
  if (G.busy || !G.active || G.active.side !== 'player') return;
  if (k === '1') pressButton('move');
  if (k === 'f') pressButton('shoot');
  if (k === '2') pressButton('ability');
  if (k === '3') pressButton('overwatch');
  if (k === ' ') { ev.preventDefault(); pressButton('end'); }
  if (k === 'escape') { G.mode = 'move'; refreshReach(); }
});

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  for (const u of G.state.units) {
    u.px += (u.x - u.px) * Math.min(1, dt * 9);
    u.py += (u.y - u.py) * Math.min(1, dt * 9);
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 5);
    if (!u.alive && u.deathT > 0) u.deathT = Math.max(0.35, u.deathT - dt * 0.5);
  }
  G.fx.tracers = G.fx.tracers.filter((t) => (t.life -= dt) > 0);
  G.fx.particles = G.fx.particles.filter((p) => {
    if (p.life > 10) return true; // frozen mid-blast for a screenshot preset
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    return p.life > 0;
  });
  G.fx.floaters = G.fx.floaters.filter((f) => {
    if (f.life > 10) return true;
    f.life -= dt; f.y -= 34 * dt;
    return f.life > 0;
  });
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    G.shake = Math.max(0, G.shake - dt * 26);
  }
  draw(ctx, G);
  ctx.restore();
  requestAnimationFrame(frame);
}

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  stageShot(shotName, {
    G, startMission, log, banner, burst, floater, refreshReach, updateHover,
    shotPreview, unitAt, makeRng,
  });
} else {
  document.addEventListener('pointerdown', () => { if (G.screen === 'title') startDrone(); }, { once: true });
}
requestAnimationFrame(frame);

// Exposed for the headless play-test (tools/playtest.mjs) — read/act
// through the same public paths a player uses.
window.__lanternfall = { G, startMission, pressButton, clickCell, updateHover };
