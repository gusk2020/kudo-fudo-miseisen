# Stage 46d flake diagnosis evidence (diagnostic only; no game code changed)

- run1 / run3 / run4: `zz_real_diag.spec.ts.txt` (instrumented copy of the 自動セーブ test) on HEAD bd95da0.
  run1 = original poll style: the checkpoint row never appears in 90 s; every `buildMenu` takes 1.0-1.5 s and the poll re-triggers it every ~1.4 s, reading the row 400 ms into each build (while the sheet body is empty).
  run3/run4 = quiet poll (build once, wait): row found after 1.1-2.5 s, all 40 samples n=1, test PASSES.
- run5: the UNMODIFIED real.spec test on pre-change base 78fcf59 (no grouping code): fails the same way -> not caused by the bridge/tunnel grouping.
- tap-*: `zz_tap_diag.spec.ts.txt` (PC tap loop with mapTap/hideCityCard/rAF/card-state logging).
  head4 vs base4 (HEAD vs base 78fcf59, separate ports): identical miss pattern. Log shows mapTap ran, `sheet/editable/reloc` all null/false, card opened 2 ms later and was visible (rect, display, opacity) at the "miss"; ZZAGAIN: Playwright `waitForSelector` finds it after 1.25-1.64 s (> the test's 1200 ms). head6: `waitForFunction(polling 50)` sees it after 0.45-0.66 s, 0 misses.
