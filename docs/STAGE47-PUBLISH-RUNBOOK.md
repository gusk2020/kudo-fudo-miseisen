# Stage 47 trial — independent playtest at /stage47/ (central-intake Issue #10, round kfm-stage47-trial-20261217-04)

URL (after a successful publication): https://gusk2020.github.io/kudo-fudo-miseisen/stage47/

Source: PR #120 (Draft, unmerged) head `c95dd19f7ae02e9a7538180a8f749121e4d2695e`, built with `VITE_SAVE_NS=stage47trial` (storage `kfm-stage1-stage47trial`, `kfm-stage47trial.*`).
Preparation branch `claude/s47-publish-prep-20261217` = that head + tools/workflows/records only (the package workflow guards that app code is unchanged). Frozen release branch `claude/release-pages-stage47trial-<sha>` = prep head + `.github/workflows/pages.yml` (copy of `docs/playtest/pages-stage47-trial.yml`). Never edit a frozen branch.

Rules kept: no merge, no Draft release, PR #120 and every existing branch untouched, no force-push, no save or published file overwritten or deleted.

Safety design (the publishing environment of the Claude session cannot reach github.io, so every live check runs on GitHub Actions runners):
- `tools/stage47-assemble.sh` refuses unless /stage47/ is unpublished (404), the live site equals `/stage46d/deployed-sha256.txt`, and the rebuilt Stage 41–46d reproduce every live file byte for byte.
- `tools/stage47-post-verify.sh before` (before assemble) / `after` (job `verify`, after deploy): earlier files unchanged, /stage47/ 200, `/stage47/deployed-sha256.txt` matches live.
- Live browser checks after deploy: `isolation-check3.mjs` (ten saves on one origin), `stage47-trial-check.mjs`, `live-urls-check.mjs`.

## Recovery (rollback)
Run "Pages" (workflow_dispatch) on the frozen branch `claude/release-pages-stage46dtrial-1ccba8c` (head `f420edb04713d4dcd5e490bc481311aea5c1705d`, the previous safe configuration; it needs `/stage47/` not to exist in its assembly, which it does not). Then check with `tools/stage46d-post-verify.sh after`. No save is deleted; Stage 47 saves stay in the player's browser under `stage47trial` names.

## Known cautions (from Round 3, NOT fixed here)
Mountain リニア/新幹線 differ little from 高速道路 in shape; natural-play high-speed lines are fewer (66 planned vs 76); distance-boundary tests are rule-level. Pixel 7a not verified.
