# Stage 46 trial — independent playtest at /stage46/: PUBLISHED 2026-12-10

## Status: PUBLISHED (2026-12-10, conditional permission from the owner)
The owner allowed publication only if Stage 41–45 content and saves stay protected and CI, save isolation and the before/after checks all pass. Every condition held, so it was published. No main merge, no Draft release, no force-push, and no save deleted.

### Publication record
- PR #104 head at publication: `39b7b73bbce368b57c9a9113485cea07019df9f4` (branch `claude/s46-special`, still Draft).
- CI on that head: `test` ×2 and `package` all success.
  - One `test` job first failed in `names67` (Pixel 7 tap on the city card's close button was swallowed after a drag, `miss.why: "moved"`). That test file was not touched by Stage 46. It passed 6/6 locally (`--repeat-each 3`), and the same job passed on a plain re-run (job 149398893007). The test was not skipped or loosened. It is a known flaky tap test (see Stage 44 pub-1).
- Frozen release branch: `claude/release-pages-stage46trial-39b7b73`, head `2699fe43a944b80357f94e998eaeb858e44285b9`. It only adds `.github/workflows/pages.yml`, copied from `docs/playtest/pages-stage46-trial.yml` (workflow_dispatch only). Do not move it.
- Pages run: `48631166261` (workflow_dispatch on the branch above), conclusion success. Its in-run guards passed.
- Before (`tools/stage46-post-verify.sh before`): 73 live files of Stage 41 + /stage42/–/stage45/ + their records hashed; live vs its own record 0 different.
- After (`tools/stage46-post-verify.sh after`):
  - 73 files, **0 changed**;
  - `/stage46/` answers 200;
  - all 78 files in `/stage46/deployed-sha256.txt` match the live site;
  - problems 0.
- Live browser checks (headless Chromium, `--origin https://gusk2020.github.io`):
  - `isolation-check3.mjs --with44 --with45 --with46`: **54/54**. All six saves are kept apart; Stage 41 and 42 databases are byte-identical after visiting every later site.
  - `stage46-trial-check.mjs`: **22/22** for both stances. It covers:
    - refusal of a line missing the capital or sub-capital;
    - free and looped drawing opening at once, with the route passing 京都, 名古屋 and 静岡 after reload;
    - 34 companions (併設) by 1970, all open and on their base links;
    - only `stage46trial` storage names;
    - no page errors.
  - `stage43/44/45-trial-check.mjs`: 17/17, 16/16 and 9/9 (policy transport balance and the horse-drawn stone track).
  - All six URLs (root, /stage42/–/stage46/): HTTP 200, a screen with content, 0 console errors, 0 page errors.
- Not checked: the Pixel 7a (speed, heat, touch).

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
- **The live site is now deployed from** `claude/release-pages-stage46trial-39b7b73` (`2699fe4`).
- **To remove only Stage 46:** run "Pages" on `claude/release-pages-stage45trial-9cb74b7` (head `a724975`, the previous safe configuration). Then run `tools/stage45-post-verify.sh after` with the Stage 45 record.
- **No save is deleted in any direction.** Stage 46 saves stay in the player's browser under `stage46trial` names.
