# Stage 45 trial — independent playtest at /stage45/: prepared, NOT published

## Status: PUBLISHED 2026-12-09 (independent trial at /stage45/)
- Permission: the owner's conditional permission for Stage 45 only ("Stage 45の独立試遊版について、CI・保存隔離・既存版の不変性などの安全検査が全件成功した場合に限り公開を許可します。追加の許可確認は不要です。").
- Gate before publishing (all passed): PR #102 head `9cb74b7` -- CI test (push) 147889001220 success, CI test (PR) 147889034209 success, package 147889000797 success (live vs record 52/0, the four older sites rebuilt byte for byte 0 problems, five-site isolation 43/43, Stage 43 17/17, Stage 44 16/16, Stage 45 9/9). Save compatibility (`tools/compat-check.mjs`, local): Stage 41 `9e0a8c8` -> Stage 45 16/16, Stage 44 `4043f28` -> Stage 45 16/16. (An earlier head `44cfa95`, same code, had a one-tap timing miss in tap67 on CI; its re-run passed -- see PR #102.)
- Frozen branch: `claude/release-pages-stage45trial-9cb74b7`, head `a724975` (only `.github/workflows/pages.yml` differs from `9cb74b7`).
- Before record: `tools/stage45-post-verify.sh before` -- 58 live files, 0 different from their record; `/stage45/` 404.
- Deploy: "Pages" run **48279725860** (workflow_dispatch on the frozen branch): build (guards inside: 52/0, 0 problems, 73 files, isolation 43/43, 17/17, 16/16, 9/9) success, deploy success, finished 2026-12-09T10:21Z.
- After, all against https://gusk2020.github.io:
  - `tools/stage45-post-verify.sh after`: Stage 41 + /stage42/ + /stage43/ + /stage44/ and their records, 58 files, **0 changed**; `/stage45/` 200; whole site equal to `/stage45/deployed-sha256.txt` (65 files); problems 0.
  - HTTP: `/`, `/stage42/`, `/stage43/`, `/stage44/`, `/stage45/` all 200; each opened at 412x915, no page or console errors.
  - `tools/isolation-check3.mjs --origin ... --with44 --with45`: **43/43**.
  - `tools/stage45-trial-check.mjs --origin ...`: **9/9**; `tools/stage44-trial-check.mjs --origin ... --trial stage45/`: **16/16**; `tools/stage43-trial-check.mjs --origin ... --trial stage45/`: **17/17**.
- Not done (not permitted): merge to main, PR #102 Ready, force-push, deleting any save.
- Not verified: the Pixel 7a (touch, speed, heat, real GPU).

## Layout after publication (one origin, five paths, five storage names)

| path | what | built from | storage |
| --- | --- | --- | --- |
| `/kudo-fudo-miseisen/` | Stage 41 (the real game) | `9e0a8c805f29af18e8cf018254832d79573aa5c7` | `kfm-stage1`, `kfm.*` |
| `/kudo-fudo-miseisen/stage42/` | Stage 42 trial | `2fc9922dc4297238efa32f79dce4247aeedae466` | `kfm-stage1-stage42trial`, `kfm-stage42trial.*` |
| `/kudo-fudo-miseisen/stage43/` | Stage 43 trial | `f53218bf5ee8dbf3b2fb399f0e7fee231ed6465e` | `kfm-stage1-stage43trial`, `kfm-stage43trial.*` |
| `/kudo-fudo-miseisen/stage44/` | Stage 44 trial | `4043f2850387553dae6d593cc9d51f001b9ad8d4` | `kfm-stage1-stage44trial`, `kfm-stage44trial.*` |
| `/kudo-fudo-miseisen/stage45/` | **Stage 45 trial (new)** | `claude/release-pages-stage45trial-9cb74b7` head `a724975` (`VITE_SAVE_NS=stage45trial`) | `kfm-stage1-stage45trial`, `kfm-stage45trial.*` |

The Stage 45 trial starts a new game; it cannot see Stage 41–44 saves, and they cannot see its.

## Guards (in `.github/workflows/stage45-preview-package.yml` on every push to `claude/s45-rail`, and again inside the publish workflow before anything is uploaded)
1. **`tools/stage45-assemble.sh`**: checks the 52 live files against the live record (`/stage44/deployed-sha256.txt`), requires the rebuilt Stage 41 / 42 / 43 / 44 to reproduce every one **byte for byte**, nothing outside `/stage45/` added or changed (the six record files kept as live), no older `index.html` mentioning `/stage45/`, the Stage 45 bundle on `stage45trial` names only (no bare key, not the real database, not Stage 44's names). Writes `/stage45/deployed-sha256.txt` and `deployed-note.txt`.
2. **`tools/isolation-check3.mjs`**: 41 → 42 → 43 → 44 → 45 in one browser profile; each later site saves only under its own names and leaves the older sites' storage byte-identical. Remote runs need `--with44 --with45`.
3. **`tools/stage43-trial-check.mjs --trial stage45/`** (17/17 local) and **`tools/stage44-trial-check.mjs --trial stage45/`** (16/16 local): the earlier features still work in the /stage45/ build.
4. **`tools/stage45-trial-check.mjs`** (new, 9/9 local): rail-first setup shows 国鉄1号線; `s45`/`jnr45` set; 国鉄1号線 is a 国鉄 railway on a stone guideway; the ledger shows it with 石の案内路 / 架空の先行技術; save and reload keep it; only `stage45trial` storage names; a balanced start keeps 国道1号 as a road; no page errors.

## Publication (only after the owner's permission for Stage 45)
1. Freeze: branch `claude/release-pages-stage45trial-<sha>` from the Stage 45 PR head, with `.github/workflows/pages.yml` replaced by `docs/playtest/pages-stage45-trial.yml` (`workflow_dispatch` only — creating the branch deploys nothing).
2. Take the record: `tools/stage45-post-verify.sh before <dir>`.
3. Run "Pages" on the frozen branch. It builds the five sites, runs guards 1–4, and only then uploads ONE site.
4. Verify: `tools/stage45-post-verify.sh after <dir>` (every older file unchanged, `/stage45/` 200, the whole site equal to `/stage45/deployed-sha256.txt`), then `tools/isolation-check3.mjs --origin https://gusk2020.github.io --with44 --with45` and `tools/stage45-trial-check.mjs --origin https://gusk2020.github.io`.

## Recovery (rollback)
- **Remove only Stage 45, keep 41 / 42 / 43 / 44 exactly:** run "Pages" on `claude/release-pages-stage44trial-27615bb` (the branch the live site is deployed from now, head `4043f28`). `tools/stage45-post-verify.sh after` then reports `/stage45/` 404 and the older files unchanged.
- Earlier states: `claude/release-pages-stage43trial-40068c5` (41 + /stage42/ + /stage43/), `claude/release-pages-stage42trial-163f079`, `claude/release-pages-9e0a8c8` (41 only).
- No save is deleted in any direction; Stage 45 saves stay in the player's browser under `stage45trial` names and are unreachable while `/stage45/` is not published.

## Not verified
- The full five-site assembly has not been run end to end locally (it rebuilds four pinned versions); it runs on CI in the package workflow.
- Pixel 7a behaviour (touch, speed, heat, real GPU).
