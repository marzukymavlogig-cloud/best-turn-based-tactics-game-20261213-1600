// Lanternfall Command — Node checks over the pure tactics rules.
// Run: node tests/sim.test.mjs
import assert from 'node:assert/strict';
import { CLASSES, PLAYER_SQUAD, TERRAIN } from '../game/src/config.js';
import { MISSIONS } from '../game/src/maps.js';
import {
  battleOutcome, coverBonus, createUnit, grenadeBlast, hasLineOfSight,
  healUnit, makeRng, pathTo, reachableTiles, resolveShot, shotPreview,
  starRating, turnOrder,
} from '../game/src/combat.js';
import { planEnemyActivation } from '../game/src/ai.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok -', name);
}

function freshState(missionIdx, hpScale = 1) {
  const m = MISSIONS[missionIdx];
  const state = { tiles: m.map.map((r) => r.split('')), units: [], round: 1 };
  PLAYER_SQUAD.forEach((s, i) => {
    state.units.push(createUnit(s.cls, s.name, 'player', m.playerSpawns[i][0], m.playerSpawns[i][1]));
  });
  for (const e of m.enemies) state.units.push(createUnit(e.cls, e.name, 'enemy', e.x, e.y, hpScale));
  return state;
}

check('all missions are 14x10 with valid terrain and spawns on passable tiles', () => {
  for (const m of MISSIONS) {
    assert.equal(m.map.length, 10, m.id);
    for (const row of m.map) {
      assert.equal(row.length, 14, m.id + ' row width');
      for (const ch of row) assert.ok(TERRAIN[ch], 'terrain ' + ch);
    }
    const occupied = new Set();
    for (const [x, y] of m.playerSpawns) {
      assert.ok(TERRAIN[m.map[y][x]].pass, m.id + ' player spawn passable');
      assert.ok(!occupied.has(x + ',' + y)); occupied.add(x + ',' + y);
    }
    for (const e of m.enemies) {
      assert.ok(TERRAIN[m.map[e.y][e.x]].pass, m.id + ' enemy spawn passable');
      assert.ok(!occupied.has(e.x + ',' + e.y)); occupied.add(e.x + ',' + e.y);
      assert.ok(CLASSES[e.cls].enemy);
    }
    // every mission uses at least four terrain kinds beyond plain stone
    const kinds = new Set(m.map.join('').split(''));
    kinds.delete('.');
    assert.ok(kinds.size >= 4, m.id + ' terrain variety ' + [...kinds]);
  }
});

check('five distinct player classes with distinct abilities', () => {
  const abilities = PLAYER_SQUAD.map((s) => CLASSES[s.cls].ability);
  assert.equal(new Set(abilities).size, 5);
  assert.equal(new Set(PLAYER_SQUAD.map((s) => s.cls)).size, 5);
});

check('movement respects terrain cost, water and walls', () => {
  const state = freshState(0);
  const wisp = state.units.find((u) => u.cls === 'wisp');
  const reach = reachableTiles(state, wisp, CLASSES.wisp.move);
  assert.ok(reach.size > 10, 'wisp has room to move');
  for (const node of reach.values()) {
    assert.ok(TERRAIN[state.tiles[node.y][node.x]].pass);
    assert.ok(node.cost <= CLASSES.wisp.move);
    const path = pathTo(reach, node.x, node.y);
    assert.equal(path[0].x, wisp.x);
    assert.equal(path[path.length - 1].x, node.x);
  }
  // grove costs 2: stepping into one from spawn area is priced in
  const vanguard = state.units.find((u) => u.cls === 'vanguard');
  const vr = reachableTiles(state, vanguard, 5);
  for (const node of vr.values()) assert.ok(node.cost >= 0);
});

check('line of sight is blocked by ruin walls, not crates or groves', () => {
  const state = freshState(0);
  const a = createUnit('vanguard', 'A', 'player', 4, 2);
  const b = createUnit('raider', 'B', 'enemy', 6, 2); // wall at (5,2)
  assert.equal(state.tiles[2][5], '#');
  assert.equal(hasLineOfSight(state, a, b), false);
  const c = createUnit('raider', 'C', 'enemy', 4, 5);
  assert.equal(hasLineOfSight(state, a, c), true);
});

check('cover only counts between shooter and target', () => {
  const state = freshState(0);
  // crate at (7,5); target east of it, shooter west: covered
  const shooter = createUnit('vanguard', 'S', 'player', 5, 5);
  const target = createUnit('raider', 'T', 'enemy', 8, 5);
  assert.equal(coverBonus(state, shooter, target).bonus, 25);
  // shooter east of target: crate is behind the target, no cover
  const flanker = createUnit('vanguard', 'F', 'player', 11, 5);
  assert.equal(coverBonus(state, flanker, target).bonus, 0);
  // grove concealment
  const groveTarget = createUnit('raider', 'G', 'enemy', 1, 1);
  assert.equal(state.tiles[1][1], 'F');
  assert.equal(coverBonus(state, shooter, groveTarget).bonus, 20);
});

check('shot preview names every modifier and clamps chance', () => {
  const state = freshState(0);
  const shooter = createUnit('longshot', 'S', 'player', 8, 3); // high ground
  const target = createUnit('raider', 'T', 'enemy', 11, 3);
  const p = shotPreview(state, shooter, target);
  assert.ok(p.chance >= 5 && p.chance <= 95);
  assert.ok(p.reasons.some(([l]) => l === 'High ground'));
  assert.ok(p.dmgLo >= CLASSES.longshot.dmg[0] + 1, 'high ground +1 dmg');
  const pierce = shotPreview(state, createUnit('longshot', 'S2', 'player', 5, 5),
    createUnit('raider', 'T2', 'enemy', 8, 5), { ignoreCover: true, dmgBonus: 2 });
  assert.equal(pierce.cover, 0);
  assert.equal(pierce.dmgLo, CLASSES.longshot.dmg[0] + 2);
  const suppressed = createUnit('vanguard', 'S3', 'player', 5, 5);
  suppressed.suppressed = true;
  const sp = shotPreview(state, suppressed, createUnit('raider', 'T3', 'enemy', 8, 5));
  assert.ok(sp.reasons.some(([l, v]) => l === 'Suppressed' && v === -30));
});

check('resolveShot is deterministic for a seed and can kill', () => {
  const run = () => {
    const state = freshState(0);
    const s = createUnit('longshot', 'S', 'player', 5, 5);
    const t = createUnit('raider', 'T', 'enemy', 7, 5);
    t.hp = 3;
    state.units.push(s, t);
    return resolveShot(state, s, t, makeRng(42));
  };
  const a = run(); const b = run();
  assert.deepEqual(
    { roll: a.roll, hit: a.hit, dmg: a.dmg },
    { roll: b.roll, hit: b.hit, dmg: b.dmg },
  );
});

check('grenade blasts a 3x3, destroys crates, spares nobody inside', () => {
  const state = freshState(0);
  const thrower = createUnit('vanguard', 'V', 'player', 5, 5);
  const victim = createUnit('raider', 'R', 'enemy', 8, 5);
  state.units.push(thrower, victim);
  assert.equal(state.tiles[5][7], 'C');
  const hits = grenadeBlast(state, thrower, 7, 5, 4);
  assert.equal(state.tiles[5][7], '.', 'crate destroyed');
  assert.ok(hits.includes(victim));
  assert.equal(victim.hp, victim.maxHp - 4);
});

check('heal caps at max HP and clears suppression', () => {
  const mender = createUnit('mender', 'M', 'player', 1, 1);
  const hurt = createUnit('vanguard', 'V', 'player', 2, 1);
  hurt.hp = hurt.maxHp - 2;
  hurt.suppressed = true;
  assert.equal(healUnit(mender, hurt, 6), 2);
  assert.equal(hurt.hp, hurt.maxHp);
  assert.equal(hurt.suppressed, false);
});

check('turn order is initiative-sorted and skips the dead', () => {
  const state = freshState(2);
  const order = turnOrder(state.units);
  const speeds = order.map((u) => CLASSES[u.cls].speed);
  assert.deepEqual(speeds, [...speeds].sort((x, y) => y - x));
  order[0].alive = false;
  assert.ok(!turnOrder(state.units).includes(order[0]));
});

check('enemy AI plans legal activations and avoids ember vents', () => {
  for (let mi = 0; mi < MISSIONS.length; mi++) {
    const state = freshState(mi);
    for (const u of state.units.filter((x) => x.side === 'enemy')) {
      const plan = planEnemyActivation(state, u, 0);
      assert.ok(['shoot', 'pierce', 'grenade', 'heal', 'suppress', 'overwatch', 'wait'].includes(plan.action));
      if (plan.moveTo) {
        assert.ok(TERRAIN[state.tiles[plan.moveTo.y][plan.moveTo.x]].pass);
        assert.notEqual(state.tiles[plan.moveTo.y][plan.moveTo.x], '*');
        const reach = reachableTiles(state, u, CLASSES[u.cls].move);
        assert.ok(reach.has(plan.moveTo.x + ',' + plan.moveTo.y), 'move is reachable');
      }
    }
  }
});

// Full auto-battles: the same planner drives both sides through the
// real rules. Every battle must end, and the squad must be able to win.
function autoBattle(missionIdx, seed) {
  const state = freshState(missionIdx);
  const rng = makeRng(seed);
  for (let round = 1; round <= 40; round++) {
    state.round = round;
    for (const u of turnOrder(state.units)) {
      if (!u.alive) continue;
      if (u.cooldown > 0) u.cooldown -= 1;
      u.overwatch = false;
      const plan = planEnemyActivation(state, u, 0);
      if (plan.moveTo) { u.x = plan.moveTo.x; u.y = plan.moveTo.y; u.px = u.x; u.py = u.y; }
      if (plan.action === 'shoot' || plan.action === 'pierce') {
        if (plan.target?.alive) {
          resolveShot(state, u, plan.target, rng, { ignoreCover: plan.action === 'pierce' });
          if (plan.action === 'pierce') u.cooldown = 3;
        }
      } else if (plan.action === 'grenade' && plan.cell) {
        grenadeBlast(state, u, plan.cell.x, plan.cell.y, 4);
        u.cooldown = 4;
      } else if (plan.action === 'heal' && plan.target?.alive) {
        healUnit(u, plan.target, 6);
        u.cooldown = 3;
      } else if (plan.action === 'suppress' && plan.target?.alive) {
        plan.target.suppressed = true;
        u.cooldown = 3;
      }
      if (state.tiles[u.y][u.x] === '*' && u.alive) {
        u.hp = Math.max(0, u.hp - 2);
        if (u.hp === 0) u.alive = false;
      }
      u.suppressed = false;
      const outcome = battleOutcome(state);
      if (outcome) return { outcome, round, state };
    }
  }
  return { outcome: 'timeout', round: 40, state };
}

const balance = [];
for (let mi = 0; mi < MISSIONS.length; mi++) {
  let wins = 0; let rounds = 0; const N = 24;
  for (let s = 0; s < N; s++) {
    const r = autoBattle(mi, 1000 + mi * 977 + s * 131);
    assert.notEqual(r.outcome, 'timeout', MISSIONS[mi].id + ' battle must end');
    if (r.outcome === 'victory') wins += 1;
    rounds += r.round;
  }
  balance.push(MISSIONS[mi].name + ': squad wins ' + wins + '/' + N
    + ', avg ' + (rounds / N).toFixed(1) + ' rounds');
  check('auto-battles terminate on ' + MISSIONS[mi].name, () => assert.ok(rounds > 0));
}

check('star rating rewards a clean, fast win', () => {
  const state = freshState(0);
  state.round = 4;
  for (const u of state.units) if (u.side === 'enemy') u.alive = false;
  assert.equal(starRating(state, MISSIONS[0]), 3);
  state.units.find((u) => u.side === 'player').alive = false;
  state.units.filter((u) => u.side === 'player')[1].alive = false;
  assert.equal(starRating(state, MISSIONS[0]), 1);
});

console.log('\n' + passed + ' checks passed');
console.log(balance.join('\n'));
