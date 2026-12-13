// Lanternfall Command — balance tables: terrain, unit classes, abilities.
// Every number the combat model uses lives here so missions stay declarative.

export const COLS = 14;
export const ROWS = 10;
export const TILE = 56;
export const BOARD_X = 24;
export const BOARD_Y = 92;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Terrain legend used by the ASCII maps in maps.js.
//  .  plaza stone        F  lantern grove (concealment, slow)
//  ^  rooftop / high     ~  canal water (impassable)
//  #  ruin wall (blocks sight + movement, full cover beside it)
//  C  cargo crate (impassable, half cover beside it, can be blown up)
//  *  ember vent (hazard: burns whoever ends an activation on it)
//  B  bridge planks over water
export const TERRAIN = {
  '.': { name: 'Plaza stone', cost: 1, pass: true, cover: 0, sight: true },
  F: { name: 'Lantern grove', cost: 2, pass: true, cover: 20, sight: true, conceal: true },
  '^': { name: 'High ground', cost: 2, pass: true, cover: 0, sight: true, high: true },
  '~': { name: 'Canal water', cost: 99, pass: false, cover: 0, sight: true, water: true },
  '#': { name: 'Ruin wall', cost: 99, pass: false, cover: 40, sight: false, wall: true },
  C: { name: 'Cargo crate', cost: 99, pass: false, cover: 25, sight: true, crate: true },
  '*': { name: 'Ember vent', cost: 1, pass: true, cover: 0, sight: true, hazard: 2 },
  B: { name: 'Bridge planks', cost: 1, pass: true, cover: 0, sight: true, bridge: true },
};

export const CLASSES = {
  vanguard: {
    title: 'Vanguard', role: 'Assault', hp: 15, move: 5, range: 5, dmg: [3, 5],
    aim: 78, crit: 10, speed: 7, color: '#ffb454', dark: '#8a4b16', glyph: 'V',
    weapon: 'Scatter carbine', ability: 'grenade',
    blurb: 'Front-line carbine. Carries the squad\u2019s ember grenades.',
  },
  longshot: {
    title: 'Longshot', role: 'Sniper', hp: 10, move: 4, range: 9, dmg: [4, 7],
    aim: 82, crit: 25, speed: 6, color: '#7fe3ff', dark: '#1d5f78', glyph: 'L',
    weapon: 'Glass rifle', ability: 'pierce',
    blurb: 'One patient shot. Piercing rounds ignore cover entirely.',
  },
  mender: {
    title: 'Mender', role: 'Medic', hp: 11, move: 5, range: 4, dmg: [2, 4],
    aim: 74, crit: 5, speed: 8, color: '#8dffb0', dark: '#1e6b3a', glyph: 'M',
    weapon: 'Spark pistol', ability: 'heal',
    blurb: 'Keeps the lantern lit: restores 6 HP and clears suppression.',
  },
  bulwark: {
    title: 'Bulwark', role: 'Heavy', hp: 22, move: 3, range: 6, dmg: [3, 6],
    aim: 72, crit: 8, speed: 4, color: '#ff7d6b', dark: '#7c2a1e', glyph: 'B',
    weapon: 'Choir repeater', ability: 'suppress',
    blurb: 'A walking barricade. Suppression pins enemies at \u221230 aim.',
  },
  wisp: {
    title: 'Wisp', role: 'Scout', hp: 10, move: 7, range: 4, dmg: [2, 5],
    aim: 80, crit: 20, speed: 10, color: '#d9a7ff', dark: '#5b2a86', glyph: 'W',
    weapon: 'Twin darts', ability: 'dash',
    blurb: 'Fastest feet in the harbour. Dashes, flanks, vanishes.',
  },
  raider: {
    title: 'Raider', role: 'Enemy assault', hp: 11, move: 5, range: 5, dmg: [2, 4],
    aim: 70, crit: 8, speed: 7, color: '#ff5d73', dark: '#6e1626', glyph: 'R',
    weapon: 'Rust carbine', ability: 'grenade', enemy: true,
    blurb: 'Cinder gang gunner.',
  },
  marksman: {
    title: 'Marksman', role: 'Enemy sniper', hp: 9, move: 4, range: 8, dmg: [3, 6],
    aim: 76, crit: 18, speed: 6, color: '#ff8fa3', dark: '#6e2436', glyph: 'K',
    weapon: 'Long rust rifle', ability: 'pierce', enemy: true,
    blurb: 'Waits on rooftops.',
  },
  brute: {
    title: 'Brute', role: 'Enemy heavy', hp: 22, move: 4, range: 3, dmg: [4, 7],
    aim: 74, crit: 10, speed: 5, color: '#ff4d4d', dark: '#5c1111', glyph: 'U',
    weapon: 'Furnace maul', ability: 'suppress', enemy: true,
    blurb: 'Charges the nearest lantern.',
  },
  hexer: {
    title: 'Hexer', role: 'Enemy support', hp: 10, move: 5, range: 6, dmg: [2, 4],
    aim: 72, crit: 5, speed: 8, color: '#c86bff', dark: '#4a166e', glyph: 'H',
    weapon: 'Ember hex', ability: 'heal', enemy: true,
    blurb: 'Mends the gang and hexes your aim.',
  },
  captain: {
    title: 'Captain Vex', role: 'Cinder captain', hp: 20, move: 5, range: 6, dmg: [4, 7],
    aim: 78, crit: 15, speed: 9, color: '#ffd166', dark: '#7c1111', glyph: 'X',
    weapon: 'Gilded repeater', ability: 'grenade', enemy: true, boss: true,
    blurb: 'The hand that snuffed the Ninth Lantern.',
  },
};

export const ABILITIES = {
  grenade: {
    name: 'Ember Grenade', key: '2', ap: 1, range: 6, radius: 1, cooldown: 3,
    desc: 'Lobbed blast: 4 dmg to every unit in a 3\u00d73, blows crates apart. No hit roll.',
  },
  pierce: {
    name: 'Piercing Shot', key: '2', ap: 1, cooldown: 2,
    desc: 'A glass round through cover: ignores cover and concealment, +2 damage.',
  },
  heal: {
    name: 'Lantern Mend', key: '2', ap: 1, range: 5, cooldown: 2,
    desc: 'Restore 6 HP to an ally in range and clear suppression.',
  },
  suppress: {
    name: 'Suppressive Choir', key: '2', ap: 1, cooldown: 2,
    desc: 'A wall of fire: target takes \u221230 aim until its next activation ends.',
  },
  dash: {
    name: 'Wisp Dash', key: '2', ap: 0, cooldown: 2,
    desc: 'Free burst of speed: +4 movement this activation.',
  },
  overwatch: {
    name: 'Overwatch', key: '3', ap: 1, cooldown: 0,
    desc: 'End activation watching: shoot the first enemy that moves in range (\u221215 aim).',
  },
};

export const DIFFICULTIES = [
  { id: 'story', name: 'Story', enemyAim: -8, enemyHp: 0.85, note: 'A gentler harbour.' },
  { id: 'commander', name: 'Commander', enemyAim: 0, enemyHp: 1, note: 'The intended fight.' },
  { id: 'iron', name: 'Iron Lantern', enemyAim: 7, enemyHp: 1.2, note: 'No mercy, bright glory.' },
];

export const PLAYER_SQUAD = [
  { cls: 'vanguard', name: 'Mara Voss' },
  { cls: 'longshot', name: 'Ilya Ren' },
  { cls: 'mender', name: 'Sef Anou' },
  { cls: 'bulwark', name: 'Dain Korv' },
  { cls: 'wisp', name: 'Pip Lark' },
];
