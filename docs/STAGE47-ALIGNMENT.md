# Stage 47: alignment by kind of new lines (Draft, not published)

Round `kfm-stage47-alignment-20261217-01` (central-intake Issue #7). Branch `claude/stage47-route-alignment-20261217`, from `9d795a3` (the Stage 46d flake-fix candidate; CI success). Draft PR base = `claude/s46d-flake-fix-candidate`.
Request: ordinary roads and railways get **more curves** than now; expressways and 新幹線 get **longer straights**; リニア is **much straighter**. Not meaningless wiggle, not a ruler line across the terrain. The Stage 46d bridge/tunnel display and everything else stay.

## What changed (new code only: `src/sim/align47.ts`; small hooks in `planning.ts`, `engine.ts`, `types.ts`, `save2.ts`)
- `pathfindAligned(w, from, to, opts, kind, keep?)` wraps the existing `pathfind`. Kinds:
  - **curvy** (ordinary road / railway): one waypoint (two, S-shaped, on a long line) 15 % of the line's length beside the chord, on whichever side has the easier ground (relief, river, drawn range); the legs are found by the normal path finder with a mild smooth-noise cost so they do not run ruler-straight. Then the existing Chaikin smoothing draws it round.
  - **straight** (expressway = highgrade road, 新幹線 = highgrade rail): chords of the found path are replaced by straight grid lines up to 30 cells (150 km) long when the line costs at most 1.2x the path it replaces (same cost terms as `pathfind`: slope, river, drawn-range barrier) and crosses no higher barrier. Forward-backward-forward passes.
  - **maglev** (highgrade rail, year >= 2000, tech year >= 2030, `dials.hsr > 0.45`, end points >= 120 km: the same conditions `engine.ts` uses to open a line as リニア): 80 cells reach, cost tolerance 2.2x, barrier slack: the straightest.
- Applied where the yearly planner lays NEW lines: new railway, new road, and the bypass (where an expressway is laid). Cost, time and tech checks (`techCheck`, `affordable`, `mtnCost`) work on the resulting path as before, so a longer curvy line costs more and a straight line through high ground is refused if the tunnel is beyond the year's technology.
- A path that would visit a cell twice, or fail to reach its end, is dropped for the plain path. A chord never replaces a stretch that uses existing track.
- **Switch `sim.a47`** (saved, validated in `save2.ts`): set only for a NEW game that asks for it (`createSim` opt `align47`, which the app's new-game call passes; a test or a save never does). A game saved before keeps planning exactly as it did; nothing in a saved game is rewritten on load. Without the switch `alignKind` returns `plain` = the old `pathfind`, so every earlier test of the simulation is unchanged.
- Not touched: the starting network (seed*.ts), the ceremony, 特殊0/1号線 and every hand-drawn special line (`special*.ts`, `specialDraw41.ts`), render code, bridge/tunnel grouping, terrain editing, ferries, construction history, ledger, save format apart from the one flag. The random stream is not used (the noise is a hash of the cell), so determinism is kept.

## Comparison (same world = real Japan, same end points, same code; 4 plain pairs and 4 mountain pairs; `tests/unit/align47.test.ts`)
bend = heading change between successive ~20 km chords per km (the 5 km grid staircase is not counted); straight-run = longest stretch within 5 km of its own chord; sin = length / end-to-end.
- plain road: old bend/km 0.0105 turn/km 0.037 straight-run 93km len 148km sin 1.064 | new bend/km 0.0149 turn/km 0.049 straight-run 64km len 160km sin 1.151
- plain hwy: old bend/km 0.0105 turn/km 0.037 straight-run 93km len 148km sin 1.064 | new bend/km 0.0049 turn/km 0.064 straight-run 113km len 147km sin 1.057
- plain rail: old bend/km 0.0107 turn/km 0.036 straight-run 79km len 152km sin 1.080 | new bend/km 0.0156 turn/km 0.054 straight-run 58km len 162km sin 1.162
- plain hsr: old bend/km 0.0107 turn/km 0.036 straight-run 79km len 152km sin 1.080 | new bend/km 0.0056 turn/km 0.063 straight-run 111km len 147km sin 1.057
- plain maglev: old bend/km 0.0107 turn/km 0.036 straight-run 79km len 152km sin 1.080 | new bend/km 0.0054 turn/km 0.064 straight-run 133km len 147km sin 1.057
- mountain road: old bend/km 0.0086 turn/km 0.040 straight-run 58km len 138km sin 1.074 | new bend/km 0.0151 turn/km 0.033 straight-run 56km len 151km sin 1.157
- mountain hwy: old bend/km 0.0086 turn/km 0.040 straight-run 58km len 138km sin 1.074 | new bend/km 0.0044 turn/km 0.095 straight-run 128km len 138km sin 1.074
- mountain rail: old bend/km 0.0081 turn/km 0.038 straight-run 70km len 141km sin 1.091 | new bend/km 0.0152 turn/km 0.042 straight-run 54km len 156km sin 1.184
- mountain hsr: old bend/km 0.0081 turn/km 0.038 straight-run 70km len 141km sin 1.091 | new bend/km 0.0053 turn/km 0.091 straight-run 122km len 138km sin 1.074
- mountain maglev: old bend/km 0.0081 turn/km 0.038 straight-run 70km len 141km sin 1.091 | new bend/km 0.0044 turn/km 0.096 straight-run 128km len 138km sin 1.074

Reading: ordinary road/rail bend 1.4-1.9x more (and are ~8-10 % longer); expressway/新幹線 bend ~half as much with a longer straight run on plain and mountain; リニア is straight at least as much as 新幹線 (plain: 133 vs 111 km straight run) -- on the mountain pairs both reach the same ceiling, since the 新幹線 tolerance already straightens those. Numbers are tunables in `ALIGN47` (candidates; the owner gave none).
A 40-year played game (`stage3Sim` seed 7, a47 on / off): the per-edge sinuosity of the new lines is not clearly different (road 1.161 vs 1.141, rail 1.137 vs 1.159) because planner edges are short and few; this is **inconclusive**, not a confirmation. The strong evidence is the controlled path comparison above.

## Not checked / hand-over
- Visual check on a map and on the Pixel 7a (all above is numeric, headless). Nothing here was looked at by eye.
- The starting 1800/1950 network (seed roads and railways) is unchanged by design, so the visible effect is on lines the planner adds in a new game. Applying the look to the seed network would change every start and was not done.
- The first expressway the player's game builds usually arrives by `improve` (the existing road is upgraded in place: its shape is kept); only bypass / new highgrade lines are straightened. Same for ordinary-road upgrades.
- E2E suites (Playwright) were left to CI; see the PR for results.
- No publication, no merge, no Draft release. Publishing a Stage 47 trial would follow `STAGE46D-PUBLISH-RUNBOOK.md` and needs its own permission.

---
## Round 2 (`kfm-stage47-alignment-20261217-02`, central-intake Issue #8): リニア判定の一致と実ゲーム描画の確認

### リニア判定 (planner vs opening)
- Before: `planning.ts` shaped a line as リニア when the **end points** were >= 120 km apart (planning year/tech/policy); `engine.ts` opened it as リニア by the **sum of the new edges' km** (>= 120) at the **opening** year/tech/policy. They differ when part of the way is existing track (new km < 120), or year/tech/policy change during construction.
- Now one rule, `maglevOpens(sim, year, km)` (engine.ts), used by both. The Stage 9 opening result is unchanged (same conditions); games without `a47` are untouched (`alignKind` still returns `plain`, `m47` is never set).
- Planner (a47 only): the shape is chosen with the rule asked about the end-point distance; if the found path has < 120 km of NEW track (the rest is existing line) it is re-laid as 新幹線 shape. After laying, `SimProject.m47` ("maglev" | "hsr") records the prediction from the real new-edge km (saved, validated in save2.ts).
- Opening: the real rule decides. If it differs from `m47` (year/technology/policy moved during construction), each edge's history says so ("計画時は…想定だったが…"). **Unavoidable trade-off:** the future opening year and technology cannot be known at planning, so the prediction is made for the planning year; a difference is recorded, not hidden, and the line is not re-shaped after being built.
- Tests `tests/unit/maglev47.test.ts` (6): boundaries (1999/2000, 119.9/120 km, hsr 0.45/0.46, tech year), save round trip + bad value dropped, no `m47` without a47, and three **fixture** integration cases (late-era game, startYear shifted to 2030, lines laid like the planner and opened by the real monthly engine): long 新幹線 -> リニア as predicted; tech lowered after planning -> opens 新幹線 with the history note; 48 km 新幹線 and an ordinary railway are never リニア. Honest limit: in natural 130-year plays the planner laid no new high-speed line after 1990 (seeds 7, 11) and in a 2020-start fixture its projects were abolished unfunded, so a **natural** play-through opening of a リニア was not obtained.

### 実ゲーム描画 (real renderer, `tools/stage47-visual.mjs`, evidence in `docs/stage47-evidence/`)
Real game (Vite dev server + Chromium/SwiftShader), new 1800 game, same world/seed. Five lines per pair laid like the planner (pathfindAligned + layPath, built/open), once with a47 off (= Stage 46d path finder) and once on. Plain pair 東京〜名古屋市, mountain pair 長野市〜名古屋市. Views: phone portrait 412x915 (Chromium emulation, **not** a Pixel 7a) and wide 1280x800. This is a **fixture**, not natural play.
Measured (`report.json`): 
- plain 46d: road=hwy 261 km, bend/km 0.0074, straight-run 110; rail=hsr=maglev 282 km, 0.0124, 80 (all five kinds identical per mode)
- plain 47: road 281 km 0.0145 / 90; hwy 261 km 0.0037 / 143; rail 285 km 0.0150 / 70; hsr 261 km 0.0069 / 134; maglev 261 km 0.0059 / 242
- mountain 46d: road=hwy 222 km 0.0118 / 50; rail=hsr=maglev 231 km 0.0131 / 86
- mountain 47: road 235 km 0.0098 / 110; hwy 222 km 0.0021 / 206; rail 241 km 0.0130 / 110; hsr 222 km 0.0054 / 181; maglev 222 km 0.0021 / 206
Seen by eye (`s46d-*` vs `s47-*` png): in 46d the five kinds collapse onto one path per mode; in 47 they separate: ordinary road/rail wave, expressway/新幹線 run long straights, リニア is the straightest (plain). **On the mountain pair リニア = 高速道路 (same 206 km straight-run, 222 km): リニア and 新幹線 differ only modestly there; no coefficient change was made** (no evidence a minimal change helps without ignoring terrain). Mountain ordinary road bend/km is slightly *lower* than 46d (0.0098 vs 0.0118) though straight-run is longer: the "more curves" aim is not clearly met on that pair. Line colours were not matched one by one against the legend in the screenshots.

### Not verified
Pixel 7a real device; Playwright E2E (left to CI); full unit suite locally (run in background, result in the Issue/PR if finished); natural-play リニア opening; multiple seeds for the visual comparison (one seed, two pairs); starting network, saved games and hand-drawn special lines are out of scope and untouched.
### Publication
No publication/merge/Draft release. Conditions to consider: CI green, E2E, mountain-pair result above reviewed, owner's eye on the screenshots.
