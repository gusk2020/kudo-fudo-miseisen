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

## Publication record (2026-12-17) — PUBLISHED
- Source: PR #120 head `c95dd19f7ae02e9a7538180a8f749121e4d2695e` (Draft, unmerged); PR CI runs 50011996537 and 50011986887 both success before publication.
- Prep branch `claude/s47-publish-prep-20261217` head `484bac9b27cf98634863b33b75bd2c3cdc4c5db0`; package run 50028992408 success (live vs record 117 files 0 different; assembled 148 files 0 problems; isolation of ten saves 108/108; checks on /stage47/ build: 43 17/17, 44 16/16, 45 9/9, 46 22/22, 46b 30/30, 46c 42/42, 46d 26/26; Stage 47 5/5).
- Frozen release branch `claude/release-pages-stage47trial-484bac9`, head `47f1a6a222e9291dc1a1936c486113662cd158e3`; Pages run 50031625495 (workflow_dispatch): build, deploy, verify all success. Before: 133 files, 0 different from record. After: 133 earlier files 0 changed, /stage47/ 200, 130 files of /stage47/deployed-sha256.txt match live, problems 0; live browser isolation of ten saves, stage47 trial check, all ten URLs checked in the verify job.
- Not checked: Pixel 7a; the Claude session itself cannot reach github.io (verification was done by Actions runners). The CI run on the prep branch head (E2E) was still running at publication; app code there is guarded identical to c95dd19.
