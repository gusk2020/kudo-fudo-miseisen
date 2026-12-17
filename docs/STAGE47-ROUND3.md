# Stage 47 Round 3 (`kfm-stage47-alignment-20261217-03`, central-intake Issue #9)
Start: PR #120 head 10a8c1e (matches the Issue). Same branch, Draft kept. Follows `STAGE47-ALIGNMENT.md` Rounds 1-2.

## 1. リニア判定: planner = opening, both directions (`align47.ts` newTrackKm / chooseHighgrade, `planning.ts`)
- New-track km is measured the way the laid edges are (Euclidean cell-centre distance: a diagonal step is x1.41; existing track not counted; independent of how layPath splits it). Predicted vs laid km: 261.1/261.3 (東京〜名古屋), 359.4/358.3 (東京〜大阪 across existing track). The old cells*cell count gave 50 km for 10 diagonal steps (really 70.7). Games without a47 keep the old count.
- Shape/kind is chosen from the NEW km of the actual paths, not the end-point distance, in at most two path searches: (1) year/tech/policy forbid リニア -> 新幹線; (2) リニア shape lays >=120 km -> リニア; (3) else 新幹線 shape lays <120 -> 新幹線; (4) only the 新幹線 shape reaches 120 -> keep the shorter リニア-shaped path, predicted 新幹線 (prediction made from the km really laid). Finite, deterministic.
- Opening rule, history notes for changes during construction, old games and Stage 9 rules are unchanged (built lines are never re-shaped).
- Tests `tests/unit/planner47r3.test.ts` (10): newTrackKm; chooseHighgrade rules 1-4 and the 119.99/120 boundary (**rule tests with stand-in paths, not planner tests**); real planner + monthly engine + real opening on late-era games (seeds 7, 17; policy raises appetite): prediction = opened kind. **Honest limit:** the planner laid only one high-speed line in those runs, so the two borderline directions are tested at rule/real-path level, not through a planner run.

## 2. Curves (`ALIGN47` + `pathfindAligned`)
- Cause: noise alone sometimes gave fewer bends than the plain path (長野〜名古屋 road 0.0118 -> 0.0098 in the game world).
- Change: curvyBase 0.55->0.7, curvyRelief 0.9->1.4; an ordinary line is tried in up to 4 fixed variants; the first with >=1.1x the plain bend/km and <=1.25x its length is used, else the most winding valid one, else the plain path. One extra path search per ordinary line. Straight/リニア shapes unchanged.
- Game world, 8 plain + 7 mountain pairs, same ends/terrain/seed (`tools/stage47-measure.mjs`, raw `docs/stage47-evidence/measure-round*.json`, summary `tools/stage47-measure-summary.py`), mean bend/km old(46d) -> now:
  - plain road 0.0102 -> 0.0143 (x1.40, 6/8 pairs up, 0 down); plain rail 0.0103 -> 0.0136 (x1.32)
  - mountain road 0.0094 -> 0.0180 (x1.92, 7/7 up); mountain rail 0.0100 -> 0.0165 (x1.64, 6/7 up, 0 down)
  - 新幹線/高速道路/リニア: plain 0.0049-0.0053, mountain 0.0057-0.0061; straight-run 110-123 km (plain), 112-117 km (mountain) vs 62-64 / 50-58 km for ordinary lines
  - max length ratio 1.17, max sinuosity 1.31
  - Round 2 parameters on the same set were: mountain road x1.55 (長野〜名古屋 worse than 46d), mountain rail x1.56.
- Not improved: short pairs whose plain path is already near-straight (e.g. 東京〜水戸 road). On mountains 新幹線/リニア differ little from 高速道路 (same barrier rule) but clearly from ordinary lines. The bend/km metric was not changed; since selection uses it, length ratio and sinuosity are listed too.
- Images: `docs/stage47-evidence/r3-s47-*.png` (phone portrait 412x915 Chromium emulation, wide 1280x800). Only the mountain images were inspected by eye (curves follow the valley, high-speed lines straight). Legend colour check **not** done.

## 3. Natural play (1950 start, to 2150, 12 seeds)
- High-speed new lines planned / opened / opened as リニア: 46d 76 / 46 / 6; Stage 47 66 / 40 / 4. No systematic regression; per-seed counts diverge both ways.
- Late-era (start 2030) games: all rail concepts are dropped because the era schedule's railBuild is ~0.2 (<0.25) after 2010, **also in 46d** (original behaviour, separate issue). With a policy raising railBuild/hsr, lines plan, build and open as リニア. No game rule changed.
- Not done: 1800 start played to 2200 (too slow).

## 4. Regression
Typecheck clean; full unit suite 834 passed / 12 skipped. Playwright E2E left to CI. Pixel 7a not verified.
