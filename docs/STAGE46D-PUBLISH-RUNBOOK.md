# Stage 46d trial — independent playtest at /stage46d/: PUBLISHED 2026-12-13

URL: https://gusk2020.github.io/kudo-fudo-miseisen/stage46d/

## Status: PUBLISHED (2026-12-13, conditional permission from the owner; every condition held)
Permission: 「Stage 46dの独立試遊版について、既存Stage 41〜46cの公開ファイル・セーブを保護し、CI・保存隔離・公開前後の安全検査が全件成功する場合に限り公開を許可します。追加の公開許可確認は不要です。」

Rules kept: no main merge, no Draft release (PR #108 stays Draft), no force-push, no save deleted, PR #105/#107 and their branches untouched, no published file overwritten.

## What Stage 46d is
Stage 46c plus the shared-structure display (PR #108, branch `claude/s46c-shared-crossing`, base `claude/s46b-line0-edit`). Display only; see `docs/STAGE46D-SHARED-CROSSING.md`.

| path | site | source | storage names |
| --- | --- | --- | --- |
| `/kudo-fudo-miseisen/` | Stage 41 (real game) | `9e0a8c8` | `kfm-stage1`, `kfm.*` |
| `/stage42/` – `/stage45/` | earlier trials, unchanged | pinned (`2fc9922`, `f53218b`, `4043f2850`, `a724975`) | `stage42trial` … `stage45trial` |
| `/stage46/`, `/stage46b/` | unchanged | pinned `39b7b73`, `84323bd` | `stage46trial`, `stage46btrial` |
| `/stage46c/` | unchanged | pinned `cdd1fe6` | `stage46ctrial` |
| `/stage46d/` | **Stage 46d trial (new)** | PR #108 head `1ccba8c` (`VITE_SAVE_NS=stage46dtrial`) | `kfm-stage1-stage46dtrial`, `kfm-stage46dtrial.*` |

## Publication record
- PR #108 head at publication: `1ccba8c3f80cb0933e01ecd346db3f653209aac7` (app code = `9f90155`; `1ccba8c` adds only the guards).
- CI on that head: `test` ×2 success, `package` success (run 49096078502):
  - live vs its record: 104 files, 0 different; assembled 133 files, 0 problems;
  - isolation of nine saves 93/93;
  - checks on the /stage46d/ build: Stage 43 17/17, 44 16/16, 45 9/9, 46 22/22, 46b 30/30, 46c 42/42, 46d 26/26.
- Local, on `9f90155`: unit 808 passed / 12 skipped (all skips already existed); `shared46.spec.ts` 2/2; regression E2E stage44, stage45, stage46, both46b, opening46, line0edit, real (63), app (18), save45, integration41, mobile35 all passed.
- Before (`tools/stage46d-post-verify.sh before`, taken twice, the second just before dispatch): 118 files; live vs its own record 0 different; `/stage46d/` answered 404.
- Frozen release branch: `claude/release-pages-stage46dtrial-1ccba8c`, head `f420edb04713d4dcd5e490bc481311aea5c1705d`. Only `.github/workflows/pages.yml` differs (copy of `docs/playtest/pages-stage46d-trial.yml`). Do not move it.
- Pages run `49106115975` (workflow_dispatch): build and deploy success; the in-run guards repeated the package figures.
- After (`stage46d-post-verify.sh after`): 118 earlier files **0 changed**; `/stage46d/` answers 200; all 117 hashed files of `/stage46d/deployed-sha256.txt` match the live site; problems 0.
- Live browser checks (headless Chromium, `--origin https://gusk2020.github.io`):
  - `isolation-check3.mjs --with44 … --with46d`: 93/93, all nine saves kept apart, each later site leaves every older site's storage byte-identical;
  - `stage46d-trial-check.mjs` 26/26 (both stances): 4 lines on one bridge → 1 drawn, separate bridge kept, edges kept, zoom 0.4/1.5/2.5, roads-only and rail-only, なぜ? list and 「この路線を見る」, save and reload, `stage46dtrial` names only, no page errors;
  - earlier trials live: /stage46c/ 42/42, /stage46b/ 30/30, /stage46/ 22/22, /stage45/ 9/9, /stage44/ 16/16, /stage43/ 17/17;
  - `tools/live-urls-check.mjs`: all nine URLs (root, /stage42/–/stage46d/) HTTP 200, map loaded, 0 console errors, 0 page errors (9/9).
- No rollback was needed.

## Recovery (rollback)
- The live site is deployed from `claude/release-pages-stage46dtrial-1ccba8c` (`f420edb`).
- To remove only Stage 46d: run "Pages" on `claude/release-pages-stage46ctrial-cdd1fe6` (head `795b499`, the previous safe configuration), then check with `tools/stage46c-post-verify.sh after` and the Stage 46c record.
- No save is deleted in any direction; Stage 46d saves stay in the player's browser under `stage46dtrial` names.

## Not checked
- Pixel 7a (touch feel, how the merged structure looks in the player's hands). All checks are Chromium emulation.
- Plans and lines under construction (dashed) are not grouped.

## AI handoff
A later trial follows the same pattern: copy `stage46d-assemble.sh` / `stage46d-post-verify.sh`, take the record from `/stage46d/deployed-sha256.txt`, pin Stage 46d at `1ccba8c` (ns `stage46dtrial`), add `--with<next>` to `isolation-check3.mjs` and the new path to `tools/live-urls-check.mjs`. Never edit a frozen release branch; never delete a trial's storage.
