# Stage 45 — five fixes (Draft PR #102; published as an independent trial at /stage45/)

Branch `claude/s45-rail`, based on PR #101 head `4e98548` (`claude/s44-overhaul`). PR #93 (Fuji population suppression) is NOT adopted. Stage 41 (root) and the published trials `/stage42/`–`/stage44/`, their saves and `main` are untouched.

**Every rule that changes how a game develops is gated by `sim.s45`** (new 1800-start games only, set next to `s44`). The rail-first rules additionally need `sim.jnr45`, which is set only when the game's first policy is 鉄道重視 (`shoka`). Older saves keep their rules; save2 validates the new fields (an old save with a stray `horse45`/`track45` loses it).

## 1. Automatic save just before an era change / relocation decision (`42d7f40`)
The 改元/遷都 automatic save is taken when the decision opens (nothing chosen yet), not after it. Loading it lets the player choose again; a load clears any choice left on screen. Older "after" saves stay listed and loadable.

## 2. Relocation button label
`これで決定 ›(次: 国道特殊線)`, or `国鉄特殊線` in a rail-first game (`specialLineWord`). The step header (`遷都 3/4 …`), the review row and the done line use the same word. Route numbers, symbols and internal ids (`kokudo0`, `special`, `number`) are unchanged.

## 3. International names beyond the outermost islands (`66f02f1`, `src/render/intlLabel45.ts`)
Each destination name (road/rail/air/sea; 国際線 layer) is placed along its route's heading:
1. beyond the last land on that heading — main islands **and every islet** (南鳥島, 沖ノ鳥島, 南西諸島, 樺太, 北方の島, off-grid islets included), pushed on until the label's padded box touches no land;
2. if that spot is on the screen, it is used;
3. otherwise at the screen edge on the same heading, if that point is past all land seen on the screen;
4. otherwise slid along the screen edge to a clear place;
5. otherwise beyond the land, off screen (nothing is drawn over an island).
A dashed extension joins the map edge to the label. The screen box excludes the top panel (64 px) and the bottom controls (120 px). **The nationwide view is not widened** (`fit` unchanged).

Measured (`tests/unit/intlLabel45.probe.test.ts`, 12 names, three zooms): labels on or touching an island, old placement 4/12 at zoom 0.15 (沿海州・シベリア方面, 台湾方面, 大陸東岸(上海)方面, カムチャツカ・北米方面), 2/12 at 0.3 and 0.6; new placement **0** at every zoom. E2E (412×915 portrait): no label over land or islet at the fitted view, ×1.8, ×1.8 panned, ×3 panned; the layer off draws none.

## 4. A rail-priority world really strengthens rail
**Survey (old code, seed 7, open edges):** 鉄道重視 barely differed from 均衡 (2338: rail 4,946 km vs 5,373 km). Cause: the rail planner's quotas were small constants (1–2 new lines a year, at most 3 under construction, 5 path searches), while the road planner runs per prefecture. Money was not the bottleneck (the rail pot was rarely spent). Closures and revivals, traffic and modal shares follow from the network, so the quota was the thing to change. Issue #66's request (rail as a real alternative, not a colour) is the same finding.

**Change (`planning.ts`, `RAIL_FIRST45`, only while the current era's stance is 鉄道重視 in an s45 game):** +2 new lines a year, +4 under construction, +1 upgrade, +4 local lines (+2 per year), +9 path searches, pair distance 20–320 km, rail service level up to `min(railSvc + 0.3, roadSvc × compete)`. **Money and the road planner are unchanged** — no road is removed or hidden.

**Track technology (`track45.ts`, rail-first games):** before rail technology the line is a horse-drawn stone guideway (石の案内路, speed ×0.5, capacity ×0.1, upkeep ×0.6); experimental stage iron rails (×0.6 / ×0.22 / ×0.8); in service locomotives (no penalty). This is labelled **架空の先行技術** everywhere it is shown.

**Comparison, same seed (7), 1800 start, the stance held all game (`tests/unit/s43.probe.test.ts`, `KFM_FORCE_STANCE`):**

| world | year | road km | rail km | rail share pax / freight | pop. within 15 km of a rail station | rail closed (cum.) | rail lines opened (cum.) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 鉄道重視 **(new)** | 1900 | 12,897 | **6,417** | 44% / 64% | 85% | 526 | 96 |
| | 2000 | 18,906 | **10,811** | 38% / 64% | 96% | 998 | 158 |
| | 2338 | 20,311 | **9,985** | 64% / 86% | 99% | 5,744 | 157 |
| | 2500 | 17,722 | **8,872** | 72% / 88% | 99% | 7,084 | 163 |
| 鉄道重視 (old rules) | 2000 / 2338 / 2500 | 18,930 / 20,555 / 17,257 | 5,433 / 4,946 / 4,510 | — | — | — | — |
| 均衡 | 2000 / 2338 / 2500 | 19,371 / 19,330 / 17,785 | 4,026 / 5,373 / 5,494 | 6–21% / 9–38% | 77–84% | 1,479–4,914 | 54–89 |
| 道路重視 | 2000 / 2338 / 2500 | 20,440 / 19,281 / 17,219 | 3,556 / 3,482 / 3,470 | 3–6% / 5–10% | 76–78% | 1,239–3,196 | 58–67 |
| 海路重視 | 2000 / 2338 / 2500 | 18,947 / 17,413 / 14,879 | 2,791 / 3,161 / 2,792 | 2–3% / 3–4% | 74–79% | 1,033–2,734 | 56–73 |
| 空路重視 | 2000 / 2338 / 2500 | 19,264 / 15,797 / 14,475 | 3,869 / 3,746 / 3,442 | 4–5% / 6–7% | 78–81% | 960–3,629 | 45–85 |

Rail km about **doubles** (2338: 4,946 → 9,985), the rail share of passengers is 3–13× the other worlds', and road km is about the same as in the other worlds (no cosmetic reduction). The four other stances are **identical** to before (the rules only act under 鉄道重視). Metric note: road km here is open road edges at every class, one count per edge; the 65,820 km the player saw in 2338 is a different count (a different game and the on-screen statistics), so the two are not comparable figure for figure — the ratio is what changed.

**Still true, worth knowing:** after 2200 rail km declines slowly (closures of lightly used branches, 7,084 km closed by 2500 against 893 km under construction); it stays about 1.6× the other worlds. Long runs (same seed, stance held):

| world | 2500 | 3000 | 3500 | 4000 |
| --- | --- | --- | --- | --- |
| 鉄道重視: rail km / pax share / pop. near rail | 8,872 / 72% / 99% | 10,487 / 83% / 100% | 10,177 / 76% / 100% | 9,971 / 84% / 99% |
| 均衡: rail km / pax share / pop. near rail | 5,494 / 21% / 84% | 5,686 / 21% / 83% | 6,203 / 18% / 98% | 6,273 / 41% / 42% |

Road km stays 17,700–19,600 in both. The rail-first advantage holds to 4000 (about 1.6× the rail km, 2–4× the passenger share).

## 5. 国鉄特殊号線 in a rail-first game
In a game whose first policy is 鉄道重視 (`jnr45`) the 1800 ceremony line is **国鉄1号線**, and every later special line (0, A … the 60 symbols) is **国鉄○号線** (`grade "jnr"`, operator 国鉄, every section a railway). Branch, extension, loop, one-stroke drawing, the ×1.5 bridge/tunnel rule, the ceremony, the ledger (`鉄道 ／ 国鉄○号線(読み)`, its track stage) and the history all work for them. A later policy change never converts them. Any other first policy keeps 国道1号 / 国道特殊線 exactly as before.

Track stages keep the line: when rail technology advances, every 国鉄 special line keeps its number, its history and its connections; the history records 石の案内路 → 鉄のレール → 機関車 (`reviewTrack45`, yearly).

## Checks
- Unit: `jnr45.test.ts` (6: ceremony → jnr rail on stone guideway with integrity `[]`; 1840 upgrade keeps the sections; 国鉄0号線 / 国鉄A号線 via relocation; a policy change does not convert; an extension 神戸→岡山→高松 across the strait (×1.5 rule) stays 国鉄 rail and a branch toward 長野 becomes 国鉄A号線, integrity `[]`; other stances keep 国道1号/0号; old save compatibility), `intlLabel45.test.ts` (3), the full suite.
- E2E `tests/e2e/stage45.spec.ts` (412×915): rail-first setup → 国鉄1号線 (stone guideway), ledger, 1900 relocation button `次: 国鉄特殊線`, 国鉄0号線 drawn, review, confirm, save and reload; a balanced game keeps 国道1号 and `次: 国道特殊線`; international names at four views.
- Trial checks on a `/stage45/` build (`VITE_SAVE_NS=stage45trial`): `tools/stage45-trial-check.mjs` 9/9, `tools/stage44-trial-check.mjs --trial stage45/` 16/16, `tools/stage43-trial-check.mjs --trial stage45/` 17/17 (local, Chromium emulation).
- Not checked on a Pixel 7a.

## Resume point
If work stops here: the branch `claude/s45-rail` holds everything; the Draft PR lists CI. Next steps would be the publication in `docs/STAGE45-PUBLISH-RUNBOOK.md`, **only with the owner's explicit permission for Stage 45**.

## Published 2026-12-09
Independent trial at https://gusk2020.github.io/kudo-fudo-miseisen/stage45/ (storage names `stage45trial`), Pages run 48279725860 from `claude/release-pages-stage45trial-9cb74b7` (`a724975`). Stage 41 / 42 / 43 / 44 byte-identical after the deploy (58 files, 0 changed); isolation 43/43, Stage 45 check 9/9, Stage 44 check 16/16 and Stage 43 check 17/17 on /stage45/. Details and rollback: `docs/STAGE45-PUBLISH-RUNBOOK.md`. Pixel 7a not checked.
