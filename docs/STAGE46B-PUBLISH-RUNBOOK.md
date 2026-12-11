# Stage 46b trial — independent playtest at /stage46b/: NOT PUBLISHED

## Status: NOT PUBLISHED
Prepared only. Publishing needs separate permission from the owner. Nothing here has touched the live site, `main`, the Stage 41–46 sites or any save.

| path | site | source | storage names |
| --- | --- | --- | --- |
| `/kudo-fudo-miseisen/` | Stage 41 (real game) | `9e0a8c8` | `kfm-stage1`, `kfm.*` |
| `/stage42/` – `/stage45/` | earlier trials, unchanged | pinned (`2fc9922`, `f53218b`, `4043f28`, `a724975`) | `stage42trial` … `stage45trial` |
| `/stage46/` | Stage 46 trial, unchanged | pinned `39b7b73` | `stage46trial` |
| `/stage46b/` | **Stage 46b trial (new)** | the Stage 46b PR head (`VITE_SAVE_NS=stage46btrial`) | `kfm-stage1-stage46btrial`, `kfm-stage46btrial.*` |

The Stage 46b trial starts a new game. It cannot see the Stage 41–46 saves, and they cannot see its saves.

## Guards
These run in `.github/workflows/stage46b-preview-package.yml` on every push to `claude/s46-opening-free`, and again inside the publish workflow before anything is uploaded.
1. **`tools/stage46b-assemble.sh`**
   - Checks the live site against its record (`/stage46/deployed-sha256.txt`).
   - Requires the rebuilt Stage 41–46 to reproduce every live file byte for byte.
   - Nothing outside `/stage46b/` may be added or changed. No older `index.html` may mention `/stage46b/`.
   - The Stage 46b bundle must use `stage46btrial` names only.
   - Writes `/stage46b/deployed-sha256.txt` and `deployed-note.txt`.
2. **`tools/isolation-check3.mjs`**: 41 → … → 46 → 46b in one browser profile. Remote runs need `--with44 --with45 --with46 --with46b`.
3. **Earlier trial checks on the /stage46b/ build**: `stage43/44/45-trial-check.mjs --trial stage46b/`, and `stage46-trial-check.mjs --trial stage46b/ --ns stage46btrial`.
4. **`tools/stage46b-trial-check.mjs`** (new), both stances: the opening line drawn from 神戸, missing the capital at first (no ✗, no message), 決定 names the missing seat, then completed out of order and opened with its ends kept; reload; `stage46btrial` names only; no page errors.

## Publication (only after the owner's permission for Stage 46b)
1. **Freeze.** Create `claude/release-pages-stage46btrial-<sha>` from the Stage 46b PR head, with `.github/workflows/pages.yml` replaced by `docs/playtest/pages-stage46b-trial.yml` (`workflow_dispatch` only, so creating the branch deploys nothing).
2. **Take the record:** `tools/stage46b-post-verify.sh before <dir>`. (A Pages `503` on one file is transient: run it again.)
3. **Run "Pages" on the frozen branch.** It builds the seven sites, runs guards 1–4, and only then uploads ONE site.
4. **Verify:** `tools/stage46b-post-verify.sh after <dir>`; `isolation-check3.mjs --origin https://gusk2020.github.io --with44 --with45 --with46 --with46b`; `stage46b-trial-check.mjs --origin https://gusk2020.github.io`.

## Recovery (rollback)
- **To remove only Stage 46b:** run "Pages" on `claude/release-pages-stage46trial-39b7b73` (head `2699fe4`, the current live configuration). Then `tools/stage46-post-verify.sh after` with the Stage 46 record.
- **No save is deleted in any direction.** Stage 46b saves stay in the player's browser under `stage46btrial` names.
