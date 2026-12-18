# Stage 48: ordinary railway x3, straighter 新幹線 / リニア (Draft, not published)

Round `kfm-stage48-rail-network-alignment-20261218-01` (central-intake Issue #13). Branch `claude/stage48-rail-network-alignment-20261218`, from Stage 47 head `c95dd19` (PR #120). Draft PR base = `claude/stage47-route-alignment-20261217`. `/stage47/` and every saved game are untouched.

## Switch
`sim.a48` (new games only: `createSim` opt `align48`, set by the app's new-game call together with `align47`; validated in `save2.ts`, dropped without `a47`). Without it every code path is the Stage 47 one (`rail66` pinned figures and the whole unit suite pass unchanged).

## 1. Ordinary railway x3 (rail-first = 鉄道重視 era in force; `RAIL_FIRST48`, planning.ts)
Condition measured: new 1800 game, first era AND the era kept at 鉄道重視 (era86 stance `shoka`, kept at every era change), policy windows on auto, seeds 7/11/17/23, same seed/start/terrain/settings for Stage 47 and Stage 48.
Findings (planning.ts): (a) the planner's candidate list was full of corridors already joined by track (route search ends with < 15 km NEW track) and of corridors cooling down after a technology failure; they took the ranked places and the search quota every year, so after ~1850 hardly any new line was found. (b) Quotas and the "unserved" thresholds were small.
Changes (only with `a48` + 鉄道重視): corridors found already joined are remembered (`railShort48`, 12 years); cooling corridors no longer occupy ranked places; wider quotas / thresholds (`RAIL_FIRST48`); lower score floor. Paid from the same rail purse, same path finder, cost and speed. 新幹線/リニア keep Stage 45's "unserved" test and a quota of their own (`HG_LIVE48` = 3 live, 1 a year). Roads, expressway planning, other policies: not changed.
Metric: ordinary railway route-book entries (rail grade, no highgrade edge, any edge built), not edge splits. Result (`docs/stage48-evidence/count-*.json`, Stage 47 -> Stage 48):

| year | mean x (4 seeds) | min–max |
|---|---|---|
| 1830 | 1.80 | 1.57–2.18 |
| 1870 | 2.72 | 2.40–3.18 |
| 1900 | 3.18 | 2.64–3.91 |
| 1950 | 3.21 | 2.80–3.77 |
| 2000 | 3.75 | 2.57–5.23 |
| 2050 | 3.87 | 3.00–4.59 |

1870–2050 mean x3.34 (target band 2.5–3.5; above the band at 2000/2050 because the Stage 47 count itself falls then). Open ordinary railway km is x1.9–2.9 (routes are shorter branches). Road km x0.98–1.04; expressway km within ±8 %. Absolute route counts: Stage 47 72–149 (1870–1950) -> Stage 48 224–417.
Cost: simulation time of a 250-year game 52 s -> 87 s (+65 %).
Not met / caveats: **新幹線/リニア km is not constant**: highgrade km at 2000 is 8–31 % lower in 3 of 4 seeds (fewer congestion upgrades once ordinary lines share the traffic), and the number of OPENED new high-speed lines in a natural game rises (seed 7: 3 -> ~11, seed 17: 5 -> ~10 by 2050) also with Stage 47 geometry, so it comes from the denser network, not from the geometry. Not resolved. The 2010+ railBuild decline was not touched.

## 2. 新幹線 / リニア: continuous centre line
Edges keep the 5 km cell chain (terrain, tunnels, bridges, routes, tap). New highgrade railways of an a48 game also keep `sel48`: the corner cells of the chain (RDP, tolerance 0.8 cell; `align48.ts`). `edgePoints` -> `edgeLengthKm` -> `lengthKm` (cost, building time), `edgeShape` (drawing) and tap distance all use it, so picture, length and price agree. Splitting an edge splits `sel48`. Save: kept only when `a48` and a valid subsequence of the cells with both ends. Old edges, roads, ordinary railways: unchanged.
Shape (`ALIGN48`): 新幹線 tol 1.6 / reach 50 / slack 0.5; リニア tol 3.4 / reach 160 / slack 8 (Stage 47: 1.2/30/0 and 2.2/80/3). Technology check and tunnel cost still decide.
Controlled comparison, same end points (`tests/unit/align48.test.ts`, `path-comparison.txt`; corners = turns > 8° of the drawn line per path): 東京〜名古屋 新幹線 27 -> 1 corner, 261 -> 244 km; リニア 30 -> 0; 東京〜大阪 33 -> 2 / 40 -> 1; 長野〜名古屋 31 -> 0 (both kinds); 仙台〜東京 39 -> 0. Natural play to 2050 (2 seeds): new highgrade edges 5.6–6.0 -> 0.03–0.05 corners / 100 km, length -4 %.
リニア vs 新幹線: clearly different on plain / diagonal pairs (longest straight 東京〜大阪 293 vs 387 km); on the mountain pairs both reach the same straight line (as in Stage 47).
In-game screenshots (`s47-*` vs `s48-*`, phone 412x915 Chromium emulation, wide 1280x800): the staircase is gone on the diagonal. The in-game numbers in `report.json` are polluted because the five kinds are laid over each other and share cells; use the controlled table.

## Not done (honest)
- **Seabed / long undersea リニア** and dedicated tunnel depth rules: not implemented. リニア still only crosses land (through mountains as tunnels at the year's technology); no sea cell is used. Needs its own design (facility, depth cost, port/sea rules).
- 新幹線/リニア tunnel facility display for the centre line is the existing cell-based one.
- Playwright E2E, CI, Pixel 7a device: not run locally (browser build mismatch); CI on the PR. Phone view is Chromium emulation.
- Only 4 seeds; 1800 start only; no run beyond 2050.
- 3 fix iterations were not needed beyond the ones recorded above (cooled-corridor fix, high-speed quota).

## Tools
`tests/unit/rail48.probe.test.ts` (S48_PROBE=1 …), `tools/stage48-visual.mjs`.

---
# Round 2 (`kfm-stage48-rail-network-alignment-20261218-02`, central-intake Issue #15)
Same Draft PR / branch. Results of this round, honest and partial.

## Done
1. **Policy separation (defect fixed).** `shortCooling48` (check) and the `railShort48` write (planning.ts) used only `sim.a48`, so in an a48 game under any other policy a corridor found already-joined was put on a 12-year memory and no longer planned: new ordinary lines were suppressed outside 鉄道重視. Both now need `railFirst48(sim)` (a48 + rail-first stance in force). A stored memory is inert when the stance is not 鉄道重視. Regression test in `tests/unit/rail48.test.ts`. The memory never recorded anything in non-a48 games (unchanged).
2. **Late-years taper of the widened rail quotas** (`RAIL_LATE48`, from 1950; only rail-first a48). Metric = `routesActive` (route opened and `active`, ordinary railway, no highgrade edge; not a guarantee that every section is in service), same seed/start/settings, Stage 47 baseline `count-baseline-s47.json`, seeds 7/11/17/23 (`docs/stage48-evidence/round2/`):

| year | before (Round 1) mean x | after mean x | per seed (after) |
|---|---|---|---|
| 1830 | 1.80 | 1.80 | - |
| 1870 | 2.83 | 2.83 | - |
| 1900 | 3.34 | 3.34 | - |
| 1950 | 3.27 | 3.27 | 3.75 / 3.03 / 2.84 / 3.45 |
| 2000 | 3.83 | 3.56 | 4.65 / 2.63 / 3.42 / 3.53 |
| 2050 | 4.14 | 3.43 | 3.70 / 2.97 / 2.68 / 4.39 |
(1830-1900 unchanged by construction.) 1870-2050 mean ~3.3. Seeds 7 (2000) and 23 (2050) are still above 3.5; not forced. A milder taper (middle candidate) gave 3.57 / 3.64; further tightening shows diminishing returns (the count at 2000+ is mostly the network built before 1950). 新幹線/リニア km relative to Stage 47 at 2000/2050: 0.64 / 0.81 (4-seed mean) -- the reduction seen in Round 1 is **not fixed** (fewer congestion upgrades with a denser ordinary network); no change was made to highgrade planning.
3. Performance, same machine, seed 7 to 2050, single process: Stage 47 52.1 s, Stage 48 Round 2 81.9 s (+57 %; Round 1 reported +65 % on another run). No further optimisation was made.

## Not done (honest)
- **Seabed / deep-underground リニア, tunnel facility types, depth/length/cost rules: not implemented.** It needs sea cells in the path finder for one line kind, a new facility class, technology/cost/construction-time rules, connection and save format, drawing and tap handling; the change would touch crossing.ts, network.ts, engine.ts, renderer and save2.ts and could not be verified safely (no in-game screenshots / real-device check here). Design notes: keep it as a separate `sea tunnel` facility on `sel48` runs only for maglev at a48 + technology tunnelKm, cost = existing tunnel cost x depth factor, never convert sea cells to land, never planned as 新幹線; the 120 km opening rule (`maglevOpens`) must be evaluated on the real centre-line km.
- Section 4 checks (centre line vs original-cell facilities/length mismatch, 120 km boundary measured on cell chain vs centre line, splitEdge adding off-line cells, post-sanitize `sel48` consistency) were not examined this round.
- Playwright E2E, Pixel 7a and phone check were not run locally; rely on CI of this PR. No new seeds beyond 4, no run beyond 2050.
- Other policies: verified by the new unit test (memory inert) and by code reading; no multi-policy count comparison was run.

---
# Round 3 (`kfm-stage48-rail-network-alignment-20261218-03`, central-intake Issue #17)
Same Draft PR / branch. Model: not selectable from inside the run, the assigned model was kept (the exact model name is not available to the run: unknown).

## Done: deep-sea / deep-underground リニア (src/sim/deepsea48.ts)
- **Path finder.** `PathOpts.sea` (world.ts `pathfind`): open sea (land 0; never a lake, land 2) may be crossed at `DEEP48.seaCost` = 3.0 x the km (dearer than ordinary ground, so the sea is used only where it saves a great deal), and the goal may be on another island. Without `sea` the function is exactly the old one. `straighten` (align47.ts) takes the same option so the straight chord of a リニア may run under the sea. `pathfindAligned` drops `sea` unless `kind === "maglev"` and `a48`: 新幹線, ordinary railway, roads, expressways and Stage 47 games can never get a sea path (test).
- **Planner (planning.ts).** In an a48 game with a technology state, a high-speed candidate may join two cities of different islands (>= 120 km rule, big-city rule and the year's リニア rule `maglevOpens(sim, y, Infinity)` unchanged; two islands only ever by a high-speed candidate, within 3 x DEEP48.maxRunKm). The リニア shape is searched with the sea; the result stands only if (a) it is a リニア by `chooseHighgrade` rule 2 (never a 新幹線 under the sea) and (b) every sea run is within the year's underwater reach `deepReachKm48` (water-tunnel rule `waterTechAt(wk)` when the game has it, else `techAt().tunnelKm`; never above 120 km). Otherwise the line is planned over land exactly as in Round 2.
- **Laying (network.ts `layPath`, `deep48`).** Each run of sea is ONE sparse tunnel edge between the two shore cells (facility `tunnel`, name `deep:<city><n>号海底リニアトンネル`), the same sparse two-cell shape the strait links use; no sea cell becomes land and no edge but ferry / `link:` / `deep:` ever has a sea cell. `isWaterTunnel` includes `deep:` so the underwater cost/time rule applies; `facCost` adds `1 + lengthKm/60` (depth/length factor) on top of the water-tunnel cost. Technology (`techCheck`), affordability and the tunnel-project cap use the compressed path.
- **Opening (engine.ts).** A line with a deep tunnel opens as a リニア while the year and technology allow it (it was planned only as one); never as a 新幹線 under the sea.
- **Save.** Deep edges are ordinary tunnel edges with two cells; save/load keeps them (test).

## Done: centre-line km and the 120 km boundary
Round 2 measured "new track km" on the 5 km cell chain, but the opening sums the CENTRE LINE (`sel48`), up to ~15 % shorter: a line predicted as リニア could open as 新幹線. `newTrackKm48` (deepsea48.ts) now measures a high-speed path of an a48 game on its centre line (runs between shared steps, cut at sea steps as `layPath` cuts them): within 3 % of the laid edges' `lengthKm` (test) and never longer than the chain (test).

## Tests
`tests/unit/deepsea48.test.ts` (10): sea paths exist for 大阪〜高松, 広島〜松山, 福岡〜広島, 青森〜函館 and the plain finder still refuses them; sea only for a48 リニア; reach grows with the year and is 0 without technology; `layPath` lays one tunnel edge per sea run, no other edge touches the sea, integrity, save/load, predicted km within 3 %; and the REAL planner (seed 7, 1800 start, 鉄道重視, to 2070): deep tunnels are laid and opened, only as リニア, at least one joins two islands, no other edge has a sea cell, the same game without a48 has none. Full unit suite: 861 passed, 14 skipped (Round 2: 851 passed). Type check OK. Non-a48 games are byte-identical to the base commit (seed 7 to 2050: same route/km figures, 69.3 s vs 69.6 s).
(An earlier full run of this round failed 10 tests because of a slip of mine -- a comment swallowed the pair-distance filter -- found and fixed before this record; it is not in the final code.)

## Natural play (not fixtures): seeds 7/11/17/23, 1800 start, 鉄道重視, to 2070 (`round3/deep-natural-play.txt`)
Deep tunnels laid and opened: 7 / 8 / 8 / 4 (seeds 7/11/17/23), all リニア, 10-57 km each (北九州, 岡山-四国, 松山, 函館, 佐渡, 熊本-島原...). Candidates, not a claim of history. Open questions (not verified): some seeds lay several tunnels to the same place (松山 x2-3, 佐渡 x2): the planner does not look for an existing one to share; a sea cell is "land 0" of the 5 km grid (a bay shortcut on one island is also allowed).

## 新幹線/リニア km vs Stage 47 (same machine, same code base for both, probe `makeGame`, high-speed km, `round3/d-*.json` vs `round3/s47-*.json`)
| seed | 2000 S47 -> S48 | 2050 S47 -> S48 |
|---|---|---|
| 7 | 2786 -> 1092 (0.39) | 4742 -> 3223 (0.68) |
| 11 | 2464 -> 1884 (0.76) | 3752 -> 4212 (1.12) |
| 17 | 1993 -> 1327 (0.67) | 4553 -> 3540 (0.78) |
| 23 | 2351 -> 1689 (0.72) | 3481 -> 3666 (1.05) |
| total | 0.62 | 0.89 (Round 2: 0.64 / 0.81) |
2000 is unchanged by this round (リニア needs 2000+/technology 2030, the sea tunnels arrive later); 2050 improved a little, partly by the deep tunnels' own km (they are high-speed km). Cause of the 2000 reduction is still the Round 2 finding (congestion upgrades fall when ordinary lines share the traffic): **not fixed**. Ordinary routes (active) Stage 48 / Stage 47, per seed 7/11/17/23: 2000 x4.65/2.63/3.42/3.53, 2050 x3.51/2.94/2.65/4.33 (same code base for both; Round 2 gave 4.65/2.63/3.42/3.53 and 3.70/2.97/2.68/4.39: the 3x result is kept).

## Performance (single process, seed 7 to 2050, same machine)
Stage 47 path 69.6 s, Stage 48 106.8 s (+53 %). (Round 2 reported 52.1 -> 81.9 s on another run; absolute seconds differ between runs, the ratio is the comparable number.) No optimisation this round; the cost of the extra rail planning, not of the sea, is the likely reason (Round 1/2 finding, not profiled: unknown).

## Not done / not verified (honest)
- Playwright E2E, in-browser look at a sea tunnel (how the tunnel line is drawn: it is the existing tunnel style on a straight two-point edge), phone check: not run here. CI is run by the PR.
- Section "other policies": only the full unit suite (non-a48 games identical to base); no multi-policy count comparison.
- Sharing of one sea tunnel between lines, a minimum use test for a sea candidate, and mid-sea station rules: not designed.
- Years after 2070 and seeds beyond the four: not run.
