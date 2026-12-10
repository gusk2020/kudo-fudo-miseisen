# Stage 46 — special lines open at once, drawn freely; structures beside existing bridges and tunnels (Issue #103)

Branch `claude/s46-special`, based on PR #102 head `13b42d3` (`claude/s45-rail`). PR #93 (Fuji population suppression) is NOT adopted. Stage 41 (root), the published trials `/stage42/`–`/stage45/`, their saves, `main` and the earlier PRs are untouched. Nothing was published.

**Every rule that changes how a game develops is gated by `sim.s46`**, set only for new 1800-start games (next to `s44`/`s45` in `engine.ts createSim`). Older saves keep their rules. `save2` validates the new fields: `s46` (must be `true`), `cer46Debt` (finite, 0–400) and a route's `cut46` record (dropped if malformed).

## 1. Immediate opening (`src/sim/special46.ts`)
- **No refusal any more.** `canBuildNext` returns ok for an s46 game, whatever state the previous special line is in.
- **The ceremony opens the line on the spot.** `lay46` lays every section with `built = 1`: new road or track, the unbuilt parts of existing sections finished, closed sections restored, and crossings opened. Every edge the line uses is forced open.
- **Cost.** Per km: new section 1, restore 0.35, finish 0.6, bridge/tunnel crossing 3.
  - The ceremony is paid from national effort: up to `CER46_MAX_DEBT_BU` (400) can be owed.
  - The debt is repaid at most 60% of the national pool a month (`repay46`), which defers other works rather than cancelling them.
  - An event fires when the debt is cleared. The balance never goes negative and nothing is free.
- **The previous special line is cut back** (`terminate46`):
  - Its live projects on unbuilt sections become 未成 (`unbuilt`).
  - The route is re-walked over its largest open part, so its open sections are kept. A route with nothing open becomes inactive.
  - A `cut46 {month, km, edges}` record is stored on the route, written to the history, and announced as an event.
  - The ledger shows 「開通区間のみ(未完成Xkmは打切り)」 or 「未完成のまま打切り」.
- **What carries on unchanged:** numbering and symbols (`nextSpecial`), 国道/国鉄 mode (`designateSpecial`, Stage 45 rail lines), branches (`branchOf`), extensions, history, ledger, and save/restore.
- **Every change is checked on a JSON copy first** (`check46`). The real game is only touched once the copy succeeds and passes `checkIntegrity`.

## 2. Free drawing and auto-completion (`plan46`, `preview46`, `coverWalk`)
- **Seat rule (`seats46`).** A new line must pass within 20 km of, or be joined from within 45 km to, at least one of the capital and the sub-capital(s). With two sub-capitals, either or both is enough. The palace is optional.
- **Strokes are taken in any order.** Each stroke is snapped to land, pathfound and biased toward the drawn line and existing roads.
  - Water is crossed by a ×1.5-technology bridge or tunnel (Stage 44 `specialCross`), or failing that by a ferry.
  - Pieces are joined by union-find, nearest pair first: over land when the gap is ≤ 150 km and the path is ≤ 2.2× the straight distance + 20 km; otherwise by a crossing.
- **Unjoinable pieces are dropped, never opened.** The preview names each dropped piece and its reason.
- **Overlaps, back-and-forth, loops and branches are allowed.** The route is a continuous walk over the drawn network: odd nodes are paired by Dijkstra, keeping the two farthest as ends, then Hierholzer runs. A section may appear twice in the chain, and shared bridges and tunnels are reused.
- **UI (`app.ts replanCer` / `openRoad0`).**
  - The new/extend/branch buttons, the help text, the preview note (seats, joins, crossings, dropped pieces, 「儀式で即日全線開通」) and the toast all use the s46 rules.
  - The green line is the preview's path.
  - 国道特殊線 and 国鉄特殊線 go through the same code: the mode comes from the game.
- **Sections come from the cells actually laid (`edgesAlong46`).** `layPath` can split a section again later in the same run, so the chain it returned could name a section that no longer existed. Then one stroke 東京→大阪 at 1900 was refused with 「区間がひとつにつながりません」 (found by `integration41` E2E). The route is now rebuilt by walking each laid run cell by cell; crossings between the runs are kept.
- **The 1800 start ceremony (`performNational`) is unchanged.** Only the special lines made after the start follow the new rules.

## 3. Structures beside existing bridges and tunnels (`src/sim/parallel46.ts`)
- **What counts as a base.** Every standing fixed link — `link:` strait/sea/lake links and lake bridges, built and open — can take companions:

  | base | companions it can take |
  | --- | --- |
  | road | railway (with approach lines) and expressway (highgrade road) |
  | rail | 新幹線 (highgrade rail) and road (with access roads) |

- **The companion's edge.** It is an ordinary edge of its own mode and standard, between the same two nodes along the same cells, named `link:…(鉄道併設)` etc.
  - The base's history records it.
  - A ferry of that mode at the same ports hands its routes over (`carryOver`), as at any new link.
- **Easier than a new crossing:**
  - cost ×0.45 (`PARALLEL46_COST`);
  - building time ×0.5 (`PARALLEL46_TIME`, applied in the road `reqOf` and the rail `rtm`);
  - technology reach ×1.5, because the crossing is already proven;
  - funding priority 40 + 10×score (`PARALLEL46_PRIORITY`), ahead of ordinary new lines.
- **Demand.** The base's load (traffic over capacity; a railway sees 0.8 of a road's) plus a small term for the people on both shores. This is multiplied by the era's will (railBuild / hwyBuild, with hsr for 新幹線 and expressway) and compared with a bar per kind: rail 0.35, expressway 0.55, 新幹線 0.5, road 0.25. The demand must also be fundable (≤ 60% of the pool for its mode).
- **Era gates:**
  - rail from the mainline railway (1800 rules);
  - road from the motor-road service;
  - expressway from the expressway service;
  - 新幹線 from 1960, and only with hsr ≥ 0.4.
- **Limits.** At most 2 starts a year and 3 building at once. One companion per structure per year, and the same structure and kind are not retried for 8 years after an attempt.
- **Island links are not affected.** The planner never creates a crossing where none stands, so the Stage 43 restraint on new island links under 空路/海路重視 is untouched. The restraint also does not damp companions, because building beside what exists is a separate decision.
- **The map (`render/roads.ts`, rule `sideOffsets46`).** Structures sharing a cell of the same bridge or tunnel are spread side by side: roads first, then railways, lower standard outside. Each has its own layer (road / expressway / rail / 新幹線). The Stage 23 road+rail pair keeps its old ±0.5 offsets.

**Measured** (seed 7, 1800 start, decades 1950–2008, temporary probe):
- First links appear around 1959.
- Companions opened per decade: 12 / 31 / 36 (道路重視) and 12 / 32 / 40 (鉄道重視). These are of all four kinds, mostly expressways and railways, with 新幹線 from the 1960s.
- `checkIntegrity` stays clean.
- Many railway candidates stay unbuilt where no railway lies within 45 km of a shore (small islands): there is nothing to join a parallel railway to.

## Tests
- `tests/unit/special46.test.ts` (9):
  - out-of-order strokes with a gap, opening at once;
  - one seat is enough, and a line through no seat is refused;
  - loop, overlap and branch, with save/reload;
  - an unjoinable piece is dropped;
  - the next line is made while the previous is incomplete, and the previous is cut back;
  - 国鉄: new, extend and branch;
  - two sub-capitals with a strait crossing;
  - debt repayment;
  - `coverWalk`.
- `tests/unit/parallel46.test.ts` (5):
  - a road bridge takes a railway (cheaper than new, opens, history kept);
  - an expressway and a 新幹線, and four structures side by side;
  - the yearly planner works only beside existing links, within its limits, and companions are never bases;
  - the era gates, and no planning without s46;
  - save/reload.
- `tests/e2e/stage46.spec.ts` covers 道路重視 and 鉄道重視 starts:
  - the previous line left unfinished;
  - two strokes drawn backwards with a gap at the 1900 relocation;
  - immediate opening, the cut-back in the ledger;
  - four structures side by side drawn without errors;
  - save/reload.
  - The ledger is opened in one retried step, because the 1900 policy window can take the screen (seen once in CI).
- Results on `3dac3c9` plus the E2E fix:
  - unit: 791 passed, 12 skipped;
  - stage46 E2E: 8/8 (4 repeats per start);
  - integration41, mobile35, real, save45, seat88, stage44, stage45 E2E: 74/74.

## Seat rule correction before publication
- **A new special line must pass the capital AND at least one sub-capital** (within `SEAT_PASS46_KM`).
  - With two sub-capitals, one is enough. The palace and the second sub-capital are optional.
  - Earlier code accepted any one seat, which was wrong.
- **How it works:**
  - `seats46` returns `ok`, and `preview46` refuses a new line when `!seats.ok`.
  - The reason names what is missing (「首都(東京)を通っていません…」 / 「副首都(大阪か名古屋)…」).
  - The help text in `src/ui/app.ts` was changed to match.
- **A bug the new tests exposed:** 「区間がひとつにつながりません」.
  - When `layPath` reused an existing road a cell aside, `edgesAlong46` returned null, and the fallback chain broke where later runs split edges.
  - Fix: each run now keeps its chain in its own temporary route (`__s46.i`), so splits rewrite it.
  - `repairChain46` then closes any remaining gap with a short search (8 hops max) over usable edges.
  - All temporary routes are deleted.
- **Tests added:**
  - `tests/unit/special46fuzz.test.ts`: random drawings through capital and sub, with 0 failures and 0 integrity problems;
  - refusal cases in `special46.test.ts`;
  - E2E and the trial check now draw a refused line first.

## Not done / handoff
- The Pixel 7a has not been checked.
- Published at `/stage46/` on 2026-12-10. See `docs/STAGE46-PUBLISH-RUNBOOK.md` for the record and rollback.
- `names67` (Pixel 7 close-button tap) failed once in CI and passed on a re-run. It is a pre-existing flaky test; worth stabilising separately.
- The probe numbers above come from one seed. Pace constants are in `parallel46.ts`.
- Companions on ordinary mountain tunnels or river bridges (not `link:`) are not planned. Those are short and the existing planners already double them.
