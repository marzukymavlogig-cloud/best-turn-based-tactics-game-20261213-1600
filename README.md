# Lanternfall Command

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/marzukymavlogig-cloud/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/marzukymavlogig-cloud/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

The Cinder gang snuffed the Ninth Lantern and took the drowning harbour
with it. **Lanternfall Command** is a turn-based squad tactics game built
for the make.fun bounty
**[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)**:
five heroes, three missions, and a grid where every crate, grove, rooftop
and canal changes the plan — and every shot shows its exact hit chance,
damage, crit and cover maths *before* you fire.

![Mid-battle: movement range, turn-order ribbon, and a 53% shot preview through crate cover](screenshots/1-battle.jpg)

Everything runs offline in a desktop browser from this repo's own files:
vanilla JavaScript and canvas, no libraries, no network requests. Every
pixel (dusk sky, drifting sky lanterns, canal water, class silhouettes) is
drawn in code and every sound is synthesised with WebAudio.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Node 22+ for
`serve.ts` / `main.ts`; the game itself is plain static files.

| Input | Action |
| --- | --- |
| Click teal tile | Move (path previewed, terrain costs apply) |
| F / Shoot, click enemy | Fire — hover first for the full shot preview |
| 2 | Class ability (grenade / pierce / mend / suppress / dash) |
| 3 | Overwatch (reaction shot at −15 aim) |
| Space | End turn |
| Arrows / WASD + Enter | Keyboard cursor and confirm |
| Tab | Inspect next unit |
| H | Field manual |
| M | Mute |
| Esc | Cancel targeting |

## The campaign

- **Three missions, one harbour** — Harbour of Dusk (crate-by-crate
  street fight), The Flooded Market (canals, bridges, ember vents), and
  The Ninth Lantern (Captain Vex and her guard on the citadel steps).
  Three difficulties, par rounds, star ratings and saved progress.
- **Five classes, five silhouettes** — Vanguard (ember grenade, 3×3, no
  hit roll, blows crates apart), Longshot (piercing shot ignores cover),
  Mender (heals 6, clears suppression), Bulwark (suppression: −30 aim),
  Wisp (free dash). Anyone can overwatch.
- **Initiative turn order** — fastest acts first, the ribbon up top shows
  who is next, who has acted and who is down; your move and your action
  can be split in any order.
- **Terrain that matters** — cargo crates (+25 cover) and ruin walls
  (+40, block sight) only protect you from the side they stand on;
  lantern groves conceal (−20 to be hit, slow to cross); high ground
  grants +15 aim, +1 damage, +10 crit; canals force bridge chokepoints;
  ember vents burn whoever ends a turn on them. Flanking a target with
  no cover is easier to hit and crit.
- **An enemy commander, not a dice cup** — the AI scores every reachable
  tile for cover, height, range and expected damage, focuses wounded
  medics and snipers, heals its own, grenades clusters, suppresses when
  a shot is poor, keeps marksmen at distance, charges with brutes, and
  never camps on an ember vent.
- **Feedback that explains itself** — the combat log records every roll
  against its chance ("rolled 41 vs 77%") and why shots missed ("cargo
  crate cover saved them"), with tracers, damage numbers, crits, screen
  shake and a squad report at the end.

![Title screen: mission cards, difficulty, the squad on a rooftop](screenshots/2-title.jpg)
![Ember grenade aimed at a cluster in the flooded market](screenshots/3-grenade.jpg)
![Victory: three stars and the squad report](screenshots/4-victory.jpg)

## Layout

- `game/` — the playable game (`index.html` + `src/` ES modules:
  `config` balance tables, `maps` ASCII missions, `combat` pure rules,
  `ai` enemy commander, `audio` WebAudio synth, `render` all drawing,
  `shots` screenshot staging, `main` state/input/animation). No network,
  no libraries.
- `main.ts` — the make.fun entry program: copies `game/` + `screenshots/`
  to `MAKEFUN_OUTPUT_DIR ?? /output` and writes `dossier.json` via
  `vendor/makefun-game.ts` (kit copy, unchanged). Two runs write
  identical bytes.
- `screenshots/` — four real renders (1280×720) from `?shot=` presets in
  `game/src/shots.js`, taken by `tools/shots.mjs` in Chromium.
- `tests/sim.test.mjs` — Node checks over the pure rules (movement, sight
  lines, cover geometry, previews, grenades, AI legality) plus 72
  AI-vs-AI auto-battles across the three missions.
- `tools/playtest.mjs` — browser checks driving the real game in Chromium
  (title → deploy → dash → move → aim → help → enemy turns → round 2 →
  victory), zero console errors, zero external network requests.

## Verify

```sh
node tests/sim.test.mjs
node tools/playtest.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
