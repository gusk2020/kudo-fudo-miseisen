# Stage 46b trial — independent playtest at /stage46b/: PUBLISHED 2026-12-11

## Status: PUBLISHED (2026-12-11, conditional permission from the owner)
The owner allowed publication only if Stage 41–46 content and saves stay protected and CI, save isolation and the before/after checks all pass. Every condition held, so it was published. No main merge, no Draft release, no force-push, no save deleted.

URL: https://gusk2020.github.io/kudo-fudo-miseisen/stage46b/

### Publication record
- PR #105 head at publication: `84323bdece98f41575be0eb4526ab5b22fcb132a` (branch `claude/s46-opening-free`, still Draft).
- CI on that head: `test` ×2 and `package` all success. `package` ran:
  - isolation 66/66;
  - the Stage 43/44/45/46 checks on the /stage46b/ build: 17/17, 16/16, 9/9, 22/22;
  - the Stage 46b check: 30/30.
- Local check of the /stage46b/ build (`stage46b-trial-check.mjs`): 30/30.
- Before (`tools/stage46b-post-verify.sh before`):
  - 88 live files (Stage 41 + /stage42/–/stage46/ and their records) hashed; live vs its own record: 0 different;
  - `/stage46b/` answered 404;
  - live isolation `--with44 --with45 --with46`: 54/54.
- Frozen release branch: `claude/release-pages-stage46btrial-84323bd`, head `8e49c6588d7d3aff82786570c5526175b691aa86`. It only adds `.github/workflows/pages.yml`, copied from `docs/playtest/pages-stage46b-trial.yml` (workflow_dispatch only). Do not move it.
- Pages run `48781592922` (workflow_dispatch on the branch above): build and deploy success. In-run guards:
  - live vs its record: 78 files, 0 different;
  - isolation 66/66;
  - Stage 43/44/45/46 checks: 17/17, 16/16, 9/9, 22/22;
  - Stage 46b check: 30/30.
- After (`tools/stage46b-post-verify.sh after`):
  - 88 files, **0 changed**;
  - `/stage46b/` answers 200;
  - all 91 files in `/stage46b/deployed-sha256.txt` match the live site;
  - problems 0.
- Live browser checks (headless Chromium, `--origin https://gusk2020.github.io`):
  - `isolation-check3.mjs --with44 --with45 --with46 --with46b`: **66/66**. All seven saves are kept apart, and each later site leaves every older site's storage byte-identical.
  - `stage46b-trial-check.mjs`: **30/30**, both stances. It covers:
    - the opening line drawn from 神戸 with a seat missing (progress only, no message), and 決定 naming the missing seat;
    - six strokes out of order with a gap, an overlap and a loop (東京→八王子→川越→東京);
    - the ends kept at 神戸 and 宇都宮;
    - the relocation special line: begun beyond the capital, 最終確認 showing 要修正, 確定 refused naming the sub-capital, the drawing kept;
    - a piece more than 150 km away not joined until the middle is drawn; the middle added last joining the gaps;
    - the line opening with its ends at 宇都宮 and 神戸;
    - save and reload of both lines;
    - only `stage46btrial` storage names; no page errors.
  - Regression on the earlier live trials: `stage46-trial-check.mjs` (/stage46/) 22/22, `stage45` 9/9, `stage44` 16/16, `stage43` 17/17.
  - All seven URLs (root, /stage42/–/stage46/, /stage46b/): HTTP 200, a map loaded, 0 console errors, 0 page errors.
- Not checked: the Pixel 7a (touch, speed, heat).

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

## Publication procedure (as done)
1. **Freeze.** Create `claude/release-pages-stage46btrial-<sha>` from the Stage 46b PR head, with `.github/workflows/pages.yml` replaced by `docs/playtest/pages-stage46b-trial.yml` (`workflow_dispatch` only, so creating the branch deploys nothing).
2. **Take the record:** `tools/stage46b-post-verify.sh before <dir>`. (A Pages `503` on one file is transient: run it again.)
3. **Run "Pages" on the frozen branch.** It builds the seven sites, runs guards 1–4, and only then uploads ONE site.
4. **Verify:** `tools/stage46b-post-verify.sh after <dir>`; `isolation-check3.mjs --origin https://gusk2020.github.io --with44 --with45 --with46 --with46b`; `stage46b-trial-check.mjs --origin https://gusk2020.github.io`.

## Recovery (rollback)
- **The live site is now deployed from** `claude/release-pages-stage46btrial-84323bd` (`8e49c65`).
- **To remove only Stage 46b:** run "Pages" on `claude/release-pages-stage46trial-39b7b73` (head `2699fe4`, the previous safe configuration). Then `tools/stage46-post-verify.sh after` with the Stage 46 record.
- **No save is deleted in any direction.** Stage 46b saves stay in the player's browser under `stage46btrial` names.
