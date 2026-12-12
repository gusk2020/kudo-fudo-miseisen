# Stage 46c trial — independent playtest at /stage46c/: PUBLISHED 2026-12-12

## Status: PUBLISHED (2026-12-12, conditional permission from the owner; every condition held)
The owner gave permission: 「Stage 46cの独立試遊版について、既存Stage 41〜46bの公開ファイル・セーブを保護し、CI、保存隔離、公開前後の安全検査が全件成功する場合に限り公開を許可します。追加の公開許可確認は不要です。」

Rules for this publication:
- Publish only if every guard passes.
- No main merge.
- No Draft release (PR #107 stays Draft).
- No force-push.
- No save is deleted.
- PR #105 and its branch are not touched.

URL: https://gusk2020.github.io/kudo-fudo-miseisen/stage46c/

### Publication record
- PR #107 head at publication: `cdd1fe6f752580799670d319797066ed6dbf600c` (branch `claude/s46b-line0-edit`, still Draft). The app code is the same as `b1e81be`; `cdd1fe6` only adds the guards.
- CI on that head: `test` ×2 success. `package` success:
  - live vs its record: 91 files, 0 different; 0 problems; 118 files assembled;
  - isolation 79/79;
  - Stage 43/44/45/46/46b checks on the /stage46c/ build: 17/17, 16/16, 9/9, 22/22, 30/30;
  - Stage 46c check: 42/42.
- Local, on b1e81be (same app code): unit 800 passed / 12 skipped (all skips already existed); E2E `line0edit.spec.ts` 2 passed plus 98 regression E2E passed; `tsc` 0 errors.
- Before (`tools/stage46c-post-verify.sh before`, taken again just before dispatch): 103 live files (91 plus 12 record files); live vs its own record 0 different; `/stage46c/` answered 404.
- Frozen release branch: `claude/release-pages-stage46ctrial-cdd1fe6`, head `795b499e6e1188cbdb14286e818f32a103db7d3e`. It only adds `.github/workflows/pages.yml`, copied from `docs/playtest/pages-stage46c-trial.yml`. Do not move it.
- Pages run `48919483451` (workflow_dispatch): build and deploy success. In-run guards repeated the package figures above (91/0, 0 problems, 79/79, 17/16/9/22/30, 42/42).
- After (`tools/stage46c-post-verify.sh after`):
  - 103 files, **0 changed**;
  - `/stage46c/` answers 200;
  - all 104 files in `/stage46c/deployed-sha256.txt` match the live site;
  - problems 0.
- Live browser checks (headless Chromium, `--origin https://gusk2020.github.io`):
  - `isolation-check3.mjs --with44 --with45 --with46 --with46b --with46c`: **79/79**. All eight saves are kept apart, and each later site leaves every older site's storage byte-identical.
  - `stage46c-trial-check.mjs`: **42/42**, both stances. Line 0 edited like line 1 by touch.
  - Regression on the earlier live trials: /stage46b/ 30/30, /stage46/ 22/22, /stage45/ 9/9, /stage44/ 16/16, /stage43/ 17/17.
  - `tools/live-urls-check.mjs`: all eight URLs (root, /stage42/–/stage46b/, /stage46c/) answer HTTP 200 with a map loaded and 0 console errors / page errors (8/8).
- No rollback was needed. Not checked: the Pixel 7a.

## What Stage 46c is
Stage 46b plus the Issue #106 fix (PR #107, branch `claude/s46b-line0-edit`, base `claude/s46-opening-free`): the relocation special line (国道0号 / 国鉄0号線) is edited exactly like line 1. Details are in `docs/ISSUE106-LINE0-EDIT.md`.

| path | site | source | storage names |
| --- | --- | --- | --- |
| `/kudo-fudo-miseisen/` | Stage 41 (real game) | `9e0a8c8` | `kfm-stage1`, `kfm.*` |
| `/stage42/` – `/stage45/` | earlier trials, unchanged | pinned (`2fc9922`, `f53218b`, `4043f28`, `a724975`) | `stage42trial` … `stage45trial` |
| `/stage46/` | unchanged | pinned `39b7b73` | `stage46trial` |
| `/stage46b/` | unchanged | pinned `84323bd` | `stage46btrial` |
| `/stage46c/` | **Stage 46c trial (new)** | the PR #107 head (`VITE_SAVE_NS=stage46ctrial`) | `kfm-stage1-stage46ctrial`, `kfm-stage46ctrial.*` |

## Guards
These run in `.github/workflows/stage46c-preview-package.yml` on every push to `claude/s46b-line0-edit`, and again inside the publish workflow before anything is uploaded.
1. **`tools/stage46c-assemble.sh`**
   - Checks the live site against its record (`/stage46b/deployed-sha256.txt`, 91 files).
   - Requires the rebuilt Stage 41–46b to reproduce every live file byte for byte.
   - Nothing outside `/stage46c/` may be added or changed. No older `index.html` may mention `/stage46c/`.
   - The Stage 46c bundle must use `stage46ctrial` names only.
   - Writes `/stage46c/deployed-sha256.txt` and `deployed-note.txt`.
2. **`tools/isolation-check3.mjs`**: 41 → 42 → 43 → 44 → 45 → 46 → 46b → 46c in one browser profile. Each site starts without a game, saves under its own names, and leaves every older site's storage byte-identical. Remote runs need `--with44 --with45 --with46 --with46b --with46c`.
3. **Earlier trial checks on the /stage46c/ build**: `stage43/44/45-trial-check.mjs --trial stage46c/`, then `stage46-trial-check.mjs` and `stage46b-trial-check.mjs` with `--trial stage46c/ --ns stage46ctrial`.
4. **`tools/stage46c-trial-check.mjs`** (new). Both stances (国道 and 国鉄), touch input through CDP touch events:
   - line 1: draw, pick, move, then leave it in 点を動かす;
   - line 0 starts in 描く;
   - the 2nd touch stroke is added and the map does not pan;
   - no seat error while drawing;
   - pick → 消す → ↶ → ↷ → ↶;
   - 描き直す replaces in place, and is undone, redone and undone;
   - 点を動かす;
   - 最終確認 refuses naming the sub-capital and keeps the line;
   - back, draw more, open, reload;
   - `stage46ctrial` names only; no page errors.

## Local results before publication (assembled from the live files + the 46c build)
- assemble: 91 live files, 0 different, 0 problems; 118 files assembled.
- isolation (8 sites): 79/79.
- Stage 43/44/45/46/46b checks on the /stage46c/ build: 17/17, 16/16, 9/9, 22/22, 30/30.
- Stage 46c check: 42/42.
- Pre-publish record (`tools/stage46c-post-verify.sh before`): 103 files (the 91 + 12 record files), live vs its record 0 different, `/stage46c/` answers 404.

## Publication procedure
1. **Freeze.** Create `claude/release-pages-stage46ctrial-<sha>` from the PR #107 head, with `.github/workflows/pages.yml` replaced by `docs/playtest/pages-stage46c-trial.yml` (`workflow_dispatch` only, so creating the branch deploys nothing).
2. **Take the record:** `tools/stage46c-post-verify.sh before <dir>`.
3. **Run "Pages" on the frozen branch.** It builds the eight sites, runs guards 1–4, and only then uploads ONE site.
4. **Verify:**
   - `tools/stage46c-post-verify.sh after <dir>`;
   - `isolation-check3.mjs --origin https://gusk2020.github.io --with44 --with45 --with46 --with46b --with46c`;
   - the trial checks with `--origin`;
   - all 8 URLs: HTTP 200 and 0 console errors.

## Recovery (rollback)
- **The live site is now deployed from** `claude/release-pages-stage46ctrial-cdd1fe6` (`795b499`).
- **To remove only Stage 46c:** run "Pages" on `claude/release-pages-stage46btrial-84323bd` (head `8e49c65`, the previous safe configuration). Then check with `tools/stage46b-post-verify.sh after` and the Stage 46b record.
- **No save is deleted in any direction.** Stage 46c saves stay in the player's browser under `stage46ctrial` names.

## Known, not fixed here
- Once the line is accepted, the ✓ status can repeat 「首都(…)・副首都(…)を通る(…)」 twice. This is display only and was already in Stage 46b (`p46Status`: the note's sentence differs slightly from `seats.text`).
- Pixel 7a not checked (touch feel, panel height with the added edit row, speed).

## AI handoff
- Publishing a later trial follows the same pattern:
  - copy `stage46c-assemble.sh` and `stage46c-post-verify.sh`;
  - take the record from `/stage46c/deployed-sha256.txt`;
  - pin Stage 46c at `cdd1fe6` (ns `stage46ctrial`);
  - add `--with<next>` to `isolation-check3.mjs`;
  - add the new site to `tools/live-urls-check.mjs`.
- Never edit the frozen release branches. Never delete a trial's storage.
