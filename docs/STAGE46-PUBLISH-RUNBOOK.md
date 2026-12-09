# Stage 46 trial — independent playtest at /stage46/: prepared, NOT published

## Status: NOT PUBLISHED
Publishing needs the owner's explicit permission for Stage 46. A permission given for an earlier version is not reused. Nothing in this file has been run against the live site.

| path | site | source | storage names |
| --- | --- | --- | --- |
| `/kudo-fudo-miseisen/` | Stage 41 (real game) | `9e0a8c8` | `kfm-stage1`, `kfm.*` |
| `/kudo-fudo-miseisen/stage42/` – `/stage45/` | earlier trials, unchanged | pinned (`2fc9922`, `f53218b`, `4043f28`, `a724975`) | `stage42trial` … `stage45trial` |
| `/kudo-fudo-miseisen/stage46/` | **Stage 46 trial (new)** | the Stage 46 PR head (`VITE_SAVE_NS=stage46trial`) | `kfm-stage1-stage46trial`, `kfm-stage46trial.*` |

The Stage 46 trial starts a new game. It cannot see the Stage 41–45 saves, and they cannot see its saves.

## Guards
These run in `.github/workflows/stage46-preview-package.yml` on every push to `claude/s46-special`, and again inside the publish workflow before anything is uploaded.
1. **`tools/stage46-assemble.sh`**
   - Checks the live site against its record (`/stage45/deployed-sha256.txt`).
   - Requires the rebuilt Stage 41–45 to reproduce every live file byte for byte.
   - Nothing outside `/stage46/` may be added or changed.
   - No older `index.html` may mention `/stage46/`.
   - The Stage 46 bundle must use `stage46trial` names only.
   - Writes `/stage46/deployed-sha256.txt` and `deployed-note.txt`.
2. **`tools/isolation-check3.mjs`**: 41 → 42 → 43 → 44 → 45 → 46 in one browser profile. Each later site saves only under its own names and leaves the older sites' storage byte-identical. Remote runs need `--with44 --with45 --with46`.
3. **Earlier trial checks on the /stage46/ build** (the Stage 45 check now takes its storage names from the trial path): `tools/stage43-trial-check.mjs --trial stage46/`, `tools/stage44-trial-check.mjs --trial stage46/`, `tools/stage45-trial-check.mjs --trial stage46/`.
4. **`tools/stage46-trial-check.mjs`** (new), for both a 道路重視 and a 鉄道重視 start:
   - `s46` is set;
   - the previous special line is left unfinished, and the 1900 relocation still offers a new one;
   - two pieces drawn backwards with a gap are joined;
   - the line opens at once as a 国道 or a 国鉄 railway;
   - the previous line is cut back;
   - save and reload keep it;
   - only `stage46trial` storage names are used;
   - there are no page errors.

## Publication (only after the owner's permission for Stage 46)
1. **Freeze.** Create branch `claude/release-pages-stage46trial-<sha>` from the Stage 46 PR head, with `.github/workflows/pages.yml` replaced by `docs/playtest/pages-stage46-trial.yml`. That workflow is `workflow_dispatch` only, so creating the branch deploys nothing.
2. **Take the record:** `tools/stage46-post-verify.sh before <dir>`.
3. **Run "Pages" on the frozen branch.** It builds the six sites, runs guards 1–4, and only then uploads ONE site.
4. **Verify:**
   - `tools/stage46-post-verify.sh after <dir>`: every older file unchanged, `/stage46/` answers 200, and the whole site equals `/stage46/deployed-sha256.txt`.
   - `tools/isolation-check3.mjs --origin https://gusk2020.github.io --with44 --with45 --with46`.
   - `tools/stage46-trial-check.mjs --origin https://gusk2020.github.io`.

## Recovery (rollback)
- **To remove only Stage 46:** run "Pages" on `claude/release-pages-stage45trial-9cb74b7` (head `a724975`, the branch the live site is deployed from now).
- **No save is deleted in any direction.** Stage 46 saves stay in the player's browser under `stage46trial` names.
