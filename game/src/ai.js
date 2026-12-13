// Lanternfall Command — enemy commander.
// Each enemy activation is planned as data ({moveTo, action, target})
// so the UI can animate it step by step and Node tests can audit it.
// The AI scores every reachable tile for cover, height, range and
// expected damage, heals wounded allies, lobs grenades at clusters,
// and never stands on an ember vent on purpose.

import { CLASSES, TERRAIN } from './config.js';
import {
  cheb, coverBonus, dist, hasLineOfSight, reachableTiles, shotPreview, tileAt,
} from './combat.js';

function bestShotFrom(state, unit, from, aimDelta) {
  const c = CLASSES[unit.cls];
  let best = null;
  for (const foe of state.units) {
    if (!foe.alive || foe.side === unit.side) continue;
    const ghost = { ...unit, x: from.x, y: from.y };
    const d = dist(ghost, foe);
    if (d < 1 || d > c.range) continue;
    if (!hasLineOfSight(state, ghost, foe)) continue;
    const p = shotPreview(state, ghost, foe, { aimDelta });
    const expected = (p.chance / 100) * ((p.dmgLo + p.dmgHi) / 2 + (p.crit / 100) * 3);
    // Finish wounded targets; prefer the medic and the sniper.
    const value = expected
      + (foe.hp <= p.dmgHi ? 2.2 : 0)
      + (foe.cls === 'mender' ? 0.7 : 0)
      + (foe.cls === 'longshot' ? 0.5 : 0)
      + (1 - foe.hp / foe.maxHp) * 0.8;
    if (!best || value > best.value) best = { target: foe, preview: p, value, expected };
  }
  return best;
}

function tileScore(state, unit, tile, aimDelta) {
  const t = TERRAIN[tileAt(state, tile.x, tile.y)];
  let score = -tile.cost * 0.08;
  if (t.hazard) score -= 6;
  if (t.high) score += 1.6;
  if (t.conceal) score += 1.2;
  // Cover against the nearest visible foe.
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  const ghost = { ...unit, x: tile.x, y: tile.y };
  let nearest = 99;
  let bestCover = 0;
  for (const foe of foes) {
    nearest = Math.min(nearest, dist(ghost, foe));
    bestCover = Math.max(bestCover, coverBonus(state, foe, ghost).bonus);
  }
  score += bestCover / 22;
  const c = CLASSES[unit.cls];
  // Marksmen keep their distance; brutes want to be close enough to swing.
  // Everyone advances until a foe is in weapon range: a unit that cannot
  // shoot this turn must end closer than it started, never camp forever.
  if (unit.cls === 'marksman' || unit.cls === 'longshot') {
    score -= Math.max(0, 5 - nearest) * 0.9;
    score -= Math.max(0, nearest - c.range) * 1.1;
  } else if (unit.cls === 'brute') {
    score -= nearest * 0.6;
  } else {
    score -= Math.max(0, nearest - c.range) * 1.15;
    score -= nearest * 0.12;
    score -= Math.max(0, 2 - nearest) * 0.4;
  }
  const shot = bestShotFrom(state, unit, tile, aimDelta);
  if (shot) score += shot.value * 1.35;
  return { score, shot };
}

export function planEnemyActivation(state, unit, aimDelta = 0) {
  const c = CLASSES[unit.cls];
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  if (!foes.length) return { moveTo: null, action: 'wait' };

  // Healers mend first when a friend is badly hurt and in reach.
  if (c.ability === 'heal' && unit.cooldown <= 0) {
    const hurt = state.units
      .filter((u) => u.alive && u.side === unit.side && u.hp <= u.maxHp - 5)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt && dist(unit, hurt) <= 5) {
      return { moveTo: null, action: 'heal', target: hurt };
    }
  }

  // Grenadiers punish a cluster of two or more foes.
  if (c.ability === 'grenade' && unit.cooldown <= 0) {
    let bestCell = null;
    for (const foe of foes) {
      if (dist(unit, foe) > 6 || dist(unit, foe) < 2) continue;
      const caught = foes.filter((f) => cheb(f, foe) <= 1).length;
      const friendly = state.units.filter(
        (u) => u.alive && u.side === unit.side && cheb(u, foe) <= 1,
      ).length;
      if (caught >= 2 && friendly === 0 && (!bestCell || caught > bestCell.caught)) {
        bestCell = { x: foe.x, y: foe.y, caught };
      }
    }
    if (bestCell) return { moveTo: null, action: 'grenade', cell: bestCell };
  }

  // Otherwise: walk to the best tile, then shoot / suppress / watch.
  const reach = reachableTiles(state, unit, c.move);
  let best = null;
  for (const tile of reach.values()) {
    if (tile.stoppable === false) continue;
    const { score, shot } = tileScore(state, unit, tile, aimDelta);
    if (!best || score > best.score) best = { tile, score, shot };
  }
  const moveTo = best && (best.tile.x !== unit.x || best.tile.y !== unit.y)
    ? { x: best.tile.x, y: best.tile.y } : null;
  const shot = best ? best.shot : bestShotFrom(state, unit, unit, aimDelta);

  if (shot && shot.preview.chance >= 28) {
    if (c.ability === 'suppress' && unit.cooldown <= 0
        && shot.preview.chance < 45 && !shot.target.suppressed) {
      return { moveTo, action: 'suppress', target: shot.target };
    }
    const pierce = c.ability === 'pierce' && unit.cooldown <= 0
      && shot.preview.cover >= 20;
    return { moveTo, action: pierce ? 'pierce' : 'shoot', target: shot.target };
  }
  // Nothing worth shooting: advance already chosen; watch the lane.
  return { moveTo, action: 'overwatch' };
}
