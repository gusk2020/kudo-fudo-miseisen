# Stage 46d: the two flaky CI tests -- diagnosis and test-side fix candidate

Branch `claude/s46d-flake-fix-candidate` (from bd95da0). **Test files only; no game code is changed. Not published, not merged.**
Evidence (logs, instrumented specs): branch `claude/s46d-flake-diag`, folder `diag46d/`.

## Result
Both failures seen on e19630e are **test-harness timing races**, reproduced on a slow runner, and **also reproduced on the pre-grouping base 78fcf59** -- the bridge/tunnel grouping is not the cause.

### 1. real.spec "自動セーブポイント" (checkpoint row missing)
- The old `menuHas` rebuilt the menu on every poll and read the row 400 ms later. `buildMenu` takes 1.0-1.5 s on a slow runner (measured: 68 builds, durations 1000-1577 ms), so every read hit an empty, half-built sheet body: **the row was never seen in 90 s** although `sim.cp.y50 === 2000` and each build finished with its token current.
- Causality: same code, same machine -- quiet poll (build once, then only look) finds the row after 1.1-2.5 s, 40/40 samples n=1, test passes. The **unmodified real.spec on base 78fcf59 fails identically**.
- A fast runner finishes the build inside 400 ms, which is why CI usually passes (intermittent).
### 2. tap67 PC "first tap, no card"
- Logged at the miss: `mapTap` ran, `sheet=null editable=false reloc=false`, nearest drawn circle 0 px, card `hidden=false` 2 ms after the tap, visible (rect, display, opacity). `tapDiag.miss = null` is simply "accepted as a tap".
- Playwright's `waitForSelector` (limit 1200 ms) saw that already-open card only after **1.25-1.64 s**; `waitForFunction(polling: 50)` saw it after 0.45-0.66 s with 0 misses. HEAD and base 78fcf59 give the identical pattern.
- So the game opens the card at once; the detector was too slow under load.

## Fix candidate (no skips, no looser thresholds)
- `real.spec.ts`: `waitMenuRow` -- build once, only look, rebuild if absent after 8 s; same 90 s limit and the same assertions afterwards (both the 50y/2100 test and the 2050 reload line).
- `tap67.spec.ts`: both card waits use `waitForFunction(..., { polling: 50 })`; same condition, same 1200/1500 ms limits; the "slow retry" rule and the 2% audit are untouched.

## Local verification (slow env where the old tests failed every time)
real autosave test ×3: 3 passed. tap67 PC: 66 taps, 0 misses, 0 retries. Full CI result: see the PR comment.

## Not covered / unverified
- Whether the Pixel 7a shows the card latency at all (game side opens it in 2 ms; not measured on the device).
- The 1.0-1.5 s menu build itself is slow-runner behaviour, not investigated further.
- Touch variant of tap67 was not rerun locally (only CI).
