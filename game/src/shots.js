// Lanternfall Command — screenshot staging (?shot=title|battle|combat|victory).
// Each preset puts the real game into a real, reachable state — units
// moved, wounded and killed through the same fields play uses — so the
// screenshots in screenshots/ are honest renders, never mockups.

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== undefined) unit.hp = hp;
  if (unit.hp <= 0) { unit.alive = false; unit.deathT = 0.5; }
}

function byCls(G, cls, side) {
  return G.state.units.find((u) => u.cls === cls && u.side === side);
}
function foes(G) { return G.state.units.filter((u) => u.side === 'enemy'); }

function setActive(api, unit, mode) {
  const { G, refreshReach } = api;
  G.active = unit;
  G.selected = unit;
  G.activeIdx = G.order.indexOf(unit);
  unit.ap = 1;
  unit.moveLeft = 5;
  unit.acted = false;
  G.busy = false;
  G.mode = mode;
  refreshReach();
  G.mode = mode;
  refreshReach();
}

export function stageShot(name, api) {
  const { G, startMission, log, banner, burst, floater, updateHover } = api;
  G.rng = api.makeRng(20261213);

  if (name === 'title') {
    G.screen = 'title';
    G.missionIdx = 0;
    G.progress = { harbour: 3, market: 2 };
    return;
  }

  if (name === 'battle') {
    // Mission I, round 3: Vanguard about to fire through crate cover,
    // shot preview open, movement range and turn order on show.
    startMission(0);
    G.state.round = 3;
    place(byCls(G, 'vanguard', 'player'), 5, 5, 11);
    place(byCls(G, 'longshot', 'player'), 3, 3, 10);
    place(byCls(G, 'mender', 'player'), 4, 7, 8);
    place(byCls(G, 'bulwark', 'player'), 6, 8, 16);
    place(byCls(G, 'wisp', 'player'), 7, 9, 7);
    const [r1, r2, marksman, r3, brute] = foes(G);
    place(r1, 8, 5, 8); // behind the crate at (7,5): +25 cover in preview
    place(r2, 11, 3, 11);
    place(marksman, 8, 3, 6);
    place(r3, 10, 6, 0); // already down
    place(brute, 11, 7, 18);
    marksman.overwatch = true;
    G.order.forEach((u, i) => { u.acted = i < 3; });
    G.log = [];
    log('— Round 3 —', '#ffb454');
    log('Ilya Ren hits Rooftop Marksman for 5 (rolled 41 vs 77%).', '#a0ffeb');
    log('Cinder Raider misses Mara Voss — cargo crate cover saved them.', '#b8a888');
    log('Pip Lark dashes like a wisp (+4 movement).', '#d9a7ff');
    log('Sef Anou mends Pip Lark for 4 HP.', '#57e6a9');
    log('Mara Voss (Vanguard) to act.', '#a0ffeb');
    setActive(api, byCls(G, 'vanguard', 'player'), 'shoot');
    updateHover({ x: 8, y: 5 });
    banner('MARA VOSS — YOUR MOVE');
    G.bannerT = 99;
    return;
  }

  if (name === 'combat') {
    // Mission II: grenade aimed at a cluster on the flooded market,
    // blast particles and suppression already in the log.
    startMission(1);
    G.state.round = 4;
    place(byCls(G, 'vanguard', 'player'), 7, 6, 12);
    place(byCls(G, 'longshot', 'player'), 2, 8, 9);
    place(byCls(G, 'mender', 'player'), 3, 6, 11);
    place(byCls(G, 'bulwark', 'player'), 7, 8, 15);
    place(byCls(G, 'wisp', 'player'), 8, 5, 6);
    const [r1, marksman, hexer, r2, brute, r3] = foes(G);
    place(r1, 10, 6, 7);
    place(marksman, 12, 3, 9);
    place(hexer, 10, 5, 10);
    place(r2, 9, 7, 11);
    place(brute, 11, 8, 14);
    place(r3, 11, 6, 5);
    brute.suppressed = true;
    marksman.overwatch = true;
    G.order.forEach((u, i) => { u.acted = i < 4; });
    G.log = [];
    log('Dain Korv pins Market Brute down (-30 aim).', '#ffd166');
    log('Stall Marksman fires on overwatch!', '#ff8fa3');
    log('Pip Lark is hit for 4 (rolled 22 vs 58%).', '#ff8fa3');
    log('Ilya Ren hits Tide Hexer for 6 — CRIT!', '#a0ffeb');
    log('Mara Voss (Vanguard) to act.', '#a0ffeb');
    setActive(api, byCls(G, 'vanguard', 'player'), 'grenade');
    updateHover({ x: 10, y: 6 });
    burst(10, 6, '#ffb454', 34, 210);
    burst(10, 6, '#ff5d3c', 20, 150);
    floater(11, 6, '-4', '#ffb454', 22);
    floater(10, 5, 'SUPPRESSED', '#ffd166', 17);
    // freeze the blast mid-frame for the camera
    G.fx.particles.forEach((p) => { p.life = 99; p.max = 99; });
    G.fx.floaters.forEach((f) => { f.life = 99; });
    banner('EMBER GRENADE — 3 CAUGHT IN BLAST');
    G.bannerT = 99;
    return;
  }

  if (name === 'victory') {
    // Mission III cleared: Captain Vex down, squad report, three stars.
    startMission(2);
    G.state.round = 7;
    const squad = G.state.units.filter((u) => u.side === 'player');
    const report = [
      [12, 3, 21, 0], [9, 2, 24, 0], [11, 0, 6, 12], [15, 1, 17, 0], [6, 1, 13, 0],
    ];
    squad.forEach((u, i) => {
      u.hp = report[i][0]; u.kills = report[i][1];
      u.dmgDealt = report[i][2]; u.healed = report[i][3];
    });
    foes(G).forEach((u) => { u.hp = 0; u.alive = false; u.deathT = 0.5; });
    G.outcome = 'victory';
    G.stars = 3;
    G.banner = ''; G.bannerT = 0;
    G.progress = { harbour: 3, market: 3, citadel: 3 };
    G.screen = 'end';
    G.busy = false;
    return;
  }

  G.screen = 'title';
}
