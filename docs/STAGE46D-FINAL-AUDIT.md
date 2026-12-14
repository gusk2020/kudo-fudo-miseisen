# Stage 46d final audit (2026-12-13): CI failures on e19630e

Scope: PR #108 (Draft). Published trial: `/stage46d/` from frozen branch `claude/release-pages-stage46dtrial-1ccba8c` (`f420edb`), Pages run 49106115975. Nothing published was touched by this audit.

## Facts (from the logs)
- CI on `e19630e` (docs-only change over `1ccba8c`; app code identical to `9f90155`): **both** `test` jobs failed, each on a different test, attempt 1:
  - job 151064008747 (run 49108951812): `tests/e2e/tap67.spec.ts` PC size (mouse). The first tap on 津市 at z2.5 was delivered (`tapMiss` null) but no card opened; the second tap opened it. 126 passed, 1 failed, 4 skipped.
  - job 151063996182 (run 49108947822): `tests/e2e/real.spec.ts:966` (自動セーブポイント). `#cp-2100-reloc` was found, then `locator.count()` returned 0 (expected 1). 126 passed, 1 failed, 4 skipped.
  - So the "2 failed jobs" and the "1 failed job" are the same event: two jobs, one failing test each. In each job the other test passed (tap67 passed in job 151063996182 with 0 retries; real passed in job 151064008747).
  - Unit tests in both jobs: 808 passed, 12 skipped (the same pre-existing skips). `package` job passed.
- The same app code passed `test` ×2 at `9f90155`, ×2 at `1ccba8c`, and on the frozen branch `f420edb`. CI history on earlier branches also shows same-commit disagreements (`3dac3c9`: push success, pull_request failure; `39b7b73` push needed attempt 2; the frozen 46c branch `795b499` failed once).
- `tapMiss` null means gestures.ts accepted the press/release as a tap and called `mapTap`. `mapTap` (src/ui/app.ts) hides the card and returns without opening one when no marker is hit, or when `editable()`, `relocOpen()` or a sheet is open. The test's own snapshot before the tap showed sheet null, editable false, reloc false.

## What was measured here (local, Chromium emulation)
- Same code (HEAD, `e19630e`): `real.spec.ts -g 自動セーブポイント` 1 failed in 6 runs; `tap67.spec.ts -g "PC size"` 1 failed in 3 runs (富山市 z1.2 first tap missed, second opened). So the failure **reproduces locally on the shipped code**, at a low rate.
- Before the change (`78fcf59`), sequential: real 0 in 12, tap67 PC 0 in 5.
- Cost of the change: `roads.redraw` median at zoom 0.4/1.2/2.5 was 18.1/23.0/21.1 ms before and 17.1/23.7/29.6 ms after (2234 edges, 200-year game): no material slowdown on a normal view.
- A 120-tap loop on five capitals at two zooms: 0 misses on both trees.
- A later three-way comparison on separate ports (HEAD, HEAD with the grouping disabled, `78fcf59`): real 0/9, 0/7, 0/9 failures; the tap67 part was lost with a container restart and is **not reported**.
- Caveat: the first runs shared port 4173 (`reuseExistingServer`) with another process, so they may not have been fully isolated; the separate-port runs are the clean ones.

## Re-run of the two failed jobs (same commit, no code change)
- Attempt 2 of both failed jobs (jobs 151271884831 and 151271885910, runs 49108951812 and 49108947822) **passed**. The commit's checks are therefore green, but the attempt-1 failures stay on record: green here means "did not fail again", not "cause fixed".

## Assessment
- Root cause: **not identified.** The data neither proves nor excludes a link to the bridge/tunnel grouping: the local rate with the change (2 failures in 9 runs of the two tests) is higher than before it (0 in 17) but the sample is too small to be significant, the grouping-off arm did not fail in the clean runs, and no code path from the grouping (`sharedGroups46`, the draw loop, `buildWhy`) touches city circles, `drawnCircles`, `mapTap`, sheet state, or the autosave list. I do not call it transient either.
- Relation to the display change: the change only affects what the road layer draws for bridges/tunnels and the なぜ? sheet. Not shown to affect taps.
- Phone impact: a first tap on a city card occasionally being swallowed is exactly the Issue #67 symptom class (a tap accepted but no card), which the existing test excuses only when the game itself reports a slow press. It was seen in CI on the Pixel 7 emulation never, on the mouse variant only. Whether it happens on a Pixel 7a is **unknown (not checked on the device)**.
- No test was skipped, no threshold loosened, no failure hidden. No code was changed in this audit.

## Published state
- `/stage46d/` answers 200; the 118 earlier files and their record: 0 different (re-checked after the container restart); `/stage46d/deployed-note.txt` names `f420edb`. The frozen branch is still at `f420edb`. No republish.

## Recovery
- Remove only Stage 46d: run "Pages" on `claude/release-pages-stage46ctrial-cdd1fe6` (`795b499`). No save is deleted.

## Handoff
- If the flake persists, instrument the first-tap miss in a spec copy (state of `a.sheet`, `relocOpen()`, `editable()`, `drawnCircles` at the click) before changing `mapTap`; a fix to the tap path would change published code and must be a separate candidate branch, not an overwrite of `/stage46d/`.
- The Pixel 7a has not been checked.
