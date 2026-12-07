# Stage 44 trial — independent playtest at /stage44/: checks, publication, recovery

## Status: PREPARED, NOT PUBLISHED
- Publishing needs the owner's explicit permission **for Stage 44**. A permission given for an earlier version (Stage 42, Stage 43) is not reused, and the instruction that asked for this preparation said in as many words that it was not that permission.
- Nothing on the live site has been changed: main is not merged, PR #101 stays Draft, no force-push, no Pages run.
- Live now (checked 2026-12-08 with `tools/stage44-post-verify.sh before`): the 39 files in `/stage43/deployed-sha256.txt` plus the four record files, 0 different from their record; `/stage44/` answers 404.

## Layout after publication (one origin, four paths, four storage names)

| path | what | built from | storage |
| --- | --- | --- | --- |
| `/kudo-fudo-miseisen/` | Stage 41 (the real game) | `9e0a8c805f29af18e8cf018254832d79573aa5c7` | `kfm-stage1`, `kfm.*` |
| `/kudo-fudo-miseisen/stage42/` | Stage 42 trial | `2fc9922dc4297238efa32f79dce4247aeedae466` (`VITE_SAVE_NS=stage42trial`) | `kfm-stage1-stage42trial`, `kfm-stage42trial.*` |
| `/kudo-fudo-miseisen/stage43/` | Stage 43 trial | `f53218bf5ee8dbf3b2fb399f0e7fee231ed6465e` (`VITE_SAVE_NS=stage43trial`) | `kfm-stage1-stage43trial`, `kfm-stage43trial.*` |
| `/kudo-fudo-miseisen/stage44/` | **Stage 44 trial (new)** | the frozen release branch (`VITE_SAVE_NS=stage44trial`) | `kfm-stage1-stage44trial`, `kfm-stage44trial.*` |

The trial starts a new game; it cannot see Stage 41-43 saves, and they cannot see its.

## Guards (in `stage44-preview-package.yml` on every push to PR #101, and again inside the publish workflow before anything is uploaded)
1. **`tools/stage44-assemble.sh`**: checks the 39 live files against the live record, requires the rebuilt Stage 41 / 42 / 43 to reproduce every one **byte for byte**, nothing outside `/stage44/` added or changed (the four record files kept as live), no older `index.html` mentioning `/stage44/`, the Stage 44 bundle on `stage44trial` names only. Writes `/stage44/deployed-sha256.txt` and `deployed-note.txt`.
   Negative tests run 2026-12-08 (local): one changed byte in a Stage 41 file — refused; one extra root file — refused; a Stage 44 build on another namespace — refused.
2. **`tools/isolation-check3.mjs`** (real Chromium, one origin, 41 → 42 → 43 → 44 in one profile): each later site starts without a game, saves only under its own names, leaves the older sites' storage byte-identical, and each reloads its own game. **33/33** (local 2026-12-08; also green on CI).
3. **`tools/stage43-trial-check.mjs --trial stage44/`**: the Stage 43 features still work in the /stage44/ build (17/17 on CI).
4. **`tools/stage44-trial-check.mjs`** (new): the Stage 44 items in a new 1800 game of the /stage44/ build, Pixel 7 size (Chromium emulation). **16/16** (local 2026-12-08):
   intro 5 cards and their buttons (1); skipping keeps the start choices (1, 16); `s44` set; legend 78 px with its items (11); 介入優先 window at once (15); 島名 layer (2); 国際線 road/rail/air/sea switches (14); the special-route step compact, 「特殊号線を作りますか」, 戻る/見送る/決定, no speed buttons (5, 6); 延長 of 国道1号 大阪→神戸 accepted and built, number and name kept (7); 路線帳 special list with highlight (8); an international link drawn off the map with its destination name only (13) and listed (12); save → reload keeps all of it; no page errors.
   Covered by unit tests instead (not reachable in a short browser run): 1.5× bridge/tunnel cap (9) and deep sea from 2500 (10) — `tests/unit/stage44.test.ts`; links opening from road-priority history — `tests/unit/intl44.test.ts` and the real-game runs in `docs/STAGE44.md`; ports on the coast (4) — 36/36 ports of a real world; the yellow knob (3) — removed in code, screenshots in PR #101.
5. Regular CI (type check, unit, E2E) and Stage 41 → Stage 44 same-name save compatibility (`tools/compat-check.mjs`, **16/16**, local 2026-12-08, against the exact Stage 41 build that is live).

## Publication (only after the owner's permission for Stage 44)
1. Freeze: branch `claude/release-pages-stage44trial-<sha>` from PR #101's head, with `.github/workflows/pages.yml` replaced by `docs/playtest/pages-stage44-trial.yml` (`workflow_dispatch` only — creating the branch deploys nothing).
2. Take the record: `tools/stage44-post-verify.sh before <dir>`.
3. Run "Pages" on the frozen branch. It builds the four sites, runs guards 1–4, and only then uploads ONE site.
4. Verify: `tools/stage44-post-verify.sh after <dir>` (all 43 older files unchanged, `/stage44/` 200, the whole site equal to `/stage44/deployed-sha256.txt`), then `tools/isolation-check3.mjs --origin https://gusk2020.github.io` and `tools/stage44-trial-check.mjs --origin https://gusk2020.github.io`.

## Recovery (rollback)
- **Remove only Stage 44, keep 41 / 42 / 43 exactly:** run "Pages" on `claude/release-pages-stage43trial-40068c5` (the branch the live site was deployed from, head `f53218b`). Then `tools/stage44-post-verify.sh after` will report `/stage44/` 404 and the 43 older files unchanged.
- Earlier states: `claude/release-pages-stage42trial-163f079` (41 + /stage42/), `claude/release-pages-9e0a8c8` (41 only).
- No save is deleted in any direction; Stage 44 saves stay in the player's browser under `stage44trial` names and are simply unreachable while `/stage44/` is not published.

## Not verified here
- Pixel 7a behaviour (touch, speed, heat) of the trial; the real phone's GPU.
