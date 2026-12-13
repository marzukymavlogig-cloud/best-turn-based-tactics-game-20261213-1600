// Lanternfall Command — the three-mission campaign.
// Maps are ASCII so a reader can see the battlefield at a glance:
//   . plaza   F grove   ^ high   ~ canal   # ruin wall
//   C crate   * ember vent   B bridge

export const MISSIONS = [
  {
    id: 'harbour',
    chapter: 'Mission I',
    name: 'Harbour of Dusk',
    brief: 'The Cinder gang seized the lower harbour at dusk. Take it back, '
      + 'crate by crate, and relight the dock lanterns.',
    objective: 'Defeat every Cinder raider in the harbour.',
    par: 6,
    map: [
      '..............',
      '.FF....CC...F.',
      '.FF..#....#...',
      '.....#..^^....',
      '..C.....^^..C.',
      '......CC......',
      '..C...~~...C..',
      '......~~..FF..',
      '.FF...BB...FF.',
      '..............',
    ],
    playerSpawns: [[1, 8], [2, 9], [1, 9], [3, 8], [0, 7]],
    enemies: [
      { cls: 'raider', name: 'Cinder Raider', x: 11, y: 1 },
      { cls: 'raider', name: 'Cinder Raider', x: 12, y: 3 },
      { cls: 'marksman', name: 'Rooftop Marksman', x: 8, y: 3 },
      { cls: 'raider', name: 'Cinder Raider', x: 10, y: 6 },
      { cls: 'brute', name: 'Harbour Brute', x: 12, y: 7 },
    ],
  },
  {
    id: 'market',
    chapter: 'Mission II',
    name: 'The Flooded Market',
    brief: 'Spring tide drowned the market square and the gang holds both '
      + 'bridges. Cross the canals, use the groves, and break their line.',
    objective: 'Clear the flooded market. Mind the ember vents.',
    par: 8,
    map: [
      '....~~....FF..',
      '.C..~~..#.....',
      '.FF.BB..#..C..',
      '....~~.....^^.',
      '..#.*~~..C.^^.',
      '..#..~~.......',
      '.C...BB..FF...',
      '....~~...FF.C.',
      '.^^.~~....#...',
      '.^^....*..#...',
    ],
    playerSpawns: [[0, 4], [2, 7], [0, 6], [1, 8], [0, 2]],
    enemies: [
      { cls: 'raider', name: 'Market Raider', x: 9, y: 1 },
      { cls: 'marksman', name: 'Stall Marksman', x: 12, y: 3 },
      { cls: 'hexer', name: 'Tide Hexer', x: 10, y: 5 },
      { cls: 'raider', name: 'Market Raider', x: 8, y: 7 },
      { cls: 'brute', name: 'Market Brute', x: 11, y: 8 },
      { cls: 'raider', name: 'Market Raider', x: 12, y: 6 },
    ],
  },
  {
    id: 'citadel',
    chapter: 'Mission III',
    name: 'The Ninth Lantern',
    brief: 'Captain Vex waits on the citadel steps beneath the snuffed Ninth '
      + 'Lantern. End the Cinder gang and light the harbour again.',
    objective: 'Defeat Captain Vex and her guard.',
    par: 9,
    map: [
      '^^..........^^',
      '^^..#....#..^^',
      '....#....#....',
      '.FF...CC...FF.',
      '.FF..*..*..FF.',
      '.....####.....',
      '..C........C..',
      '....FF..FF....',
      '.C..........C.',
      '..............',
    ],
    playerSpawns: [[5, 9], [3, 9], [6, 9], [8, 9], [10, 9]],
    enemies: [
      { cls: 'captain', name: 'Captain Vex', x: 7, y: 1 },
      { cls: 'marksman', name: 'Citadel Marksman', x: 1, y: 0 },
      { cls: 'raider', name: 'Citadel Raider', x: 12, y: 2 },
      { cls: 'hexer', name: 'Lantern Hexer', x: 5, y: 3 },
      { cls: 'brute', name: 'Citadel Brute', x: 7, y: 6 },
      { cls: 'raider', name: 'Citadel Raider', x: 10, y: 4 },
    ],
  },
];

export function terrainAt(mission, x, y) {
  if (y < 0 || y >= mission.map.length) return '#';
  const row = mission.map[y];
  if (x < 0 || x >= row.length) return '#';
  return row[x];
}
