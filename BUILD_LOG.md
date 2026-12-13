# BUILD_LOG — Lanternfall Command

- Bounty: best-turn-based-tactics-game-20261213-1600 ($100, free, entryFeeUsd null)
- Opens 2026-12-13T16:00:00Z, deadline 2026-12-14T16:00:00Z (Mon 14 Dec 2026 23:00 WIB)
- Game title: **Lanternfall Command**
- Repo: https://github.com/marzukymavlogig-cloud/best-turn-based-tactics-game-20261213-1600
  (public, created 2026-12-13T16:15:38Z — after opening; homepage = bounty URL; topic `makefun`)
- Anchor: `makefun anchor e81978969beafc4667c2f31a7de996f970f00c5f round 34791539`
  (init with `--keypair`, account check `on_account`)
- License: MIT (OSI), created by `makefun init`
- Playable: `node serve.ts` → http://localhost:8080, or any static server over `game/`
  (`game/index.html`, desktop Chrome, no network, keyboard + mouse)

## What was built

Turn-based squad tactics: 5 player classes (Vanguard/grenade, Longshot/pierce,
Mender/heal, Bulwark/suppress, Wisp/dash) + overwatch for all; 5 enemy kinds
incl. boss Captain Vex; 3 campaign missions (Harbour of Dusk, The Flooded
Market, The Ninth Lantern), 3 difficulties, star ratings, saved progress.
14×10 grid, initiative turn-order ribbon, movement-range + path preview,
target brackets, full shot preview (chance/damage/crit/every modifier named),
HP bars, combat log with rolls vs chance, terrain: plaza, lantern grove
(concealment), high ground, canal water + bridges, ruin walls (block sight,
+40 cover), cargo crates (+25 cover, destructible), ember vents (hazard).
Enemy AI scores reachable tiles for cover/height/range/expected damage,
focuses wounded medics/snipers, heals, grenades clusters, suppresses,
keeps marksmen back, charges with brutes, avoids ember vents.
Canvas art + WebAudio synth only; no external assets.

Files: `game/index.html`, `game/src/{config,maps,combat,ai,audio,render,shots,main}.js`,
`main.ts` (Node 22 entry, dossier via unchanged `vendor/makefun-game.ts`),
`serve.ts`, `tests/sim.test.mjs`, `tools/{cdp,shots,playtest}.mjs`, `README.md`
(3 live make.fun badges + bounty link).

## How to play

Click a mission card + difficulty, DEPLOY SQUAD. On a unit's activation:
click teal tiles to move, F/click enemy to shoot (hover previews the shot),
2 = class ability, 3 = overwatch, Space = end turn, arrows/WASD + Enter =
keyboard cursor, Tab = inspect, H = field manual, M = mute, Esc = cancel.

## Tests (all run this session)

- `node tests/sim.test.mjs` — **15/15 checks passed**: mission/terrain/spawn
  validity, distinct classes/abilities, movement costs, LOS blocking, cover
  geometry (only between shooter and target), shot-preview modifiers +
  clamping, deterministic shot resolution, grenade 3×3 + crate destruction,
  heal cap + suppression clear, initiative order, AI plan legality +
  ember-vent avoidance, star rating. Plus **72 AI-vs-AI auto-battles**
  (24 seeds × 3 missions, all terminate): Harbour squad wins 12/24 avg 5.3
  rounds; Flooded Market 9/24 avg 6.7; Ninth Lantern 2/24 avg 4.9 (boss
  finale is hard for the AI pilot; Story difficulty −8 enemy aim / 0.85× HP
  is the gentler path, and a human uses dash/focus-fire the pilot does not).
- `node tools/playtest.mjs` — **22/22 checks passed** in headless Chromium
  with real mouse/keyboard: title, mission select, deploy, turn order,
  Wisp first, movement range, dash +4, click-to-move, shoot mode, Esc,
  help open/close, enemy AI activations, round 2 reached, combat log,
  victory screen buttons, **zero external network requests, zero
  console/page errors**.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` twice — dossier.json 911,028 bytes,
  **byte-identical** across runs (`diff -r` clean). No `http` anywhere in
  `game/`.
- Bugs found & fixed while testing: market spawn on a crate tile; movement
  paths through allies breaking (occupied tiles now flagged non-stoppable
  instead of deleted); AI camping in distant cover (advance incentive +
  capped cover bonus); Mission III overtuned 0/24 → captain 20 HP, one
  fewer enemy, squad HP buffs; shot preview showing in grenade mode;
  screenshot floaters/particles drifting before capture.

## Screenshots (real renders, 1280×720 JPEG, each < 256 KiB)

- `screenshots/1-battle.jpg` (177,081 B) — cover: Mission I round 3, grid,
  movement range, target brackets, 53% shot preview through crate cover,
  turn-order ribbon, combat log.
- `screenshots/2-title.jpg` (132,117 B) — title/briefing: mission cards,
  difficulty, deploy, squad silhouettes.
- `screenshots/3-grenade.jpg` (184,092 B) — Mission II ember-grenade 3×3
  blast aimed at a cluster, suppressed brute, terrain card, log.
- `screenshots/4-victory.jpg` (112,507 B) — Mission III victory, 3 stars,
  squad report, campaign-complete/replay.

Taken by `tools/shots.mjs` from `?shot=` presets in `game/src/shots.js`
(reachable game states staged through the game's own fields).

## Status

Build complete, committed and pushed. NOT bundled, NOT submitted —
coordinator bundles + kit-checks + submits. No claim code exists yet.
