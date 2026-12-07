# Stage 44 — the requests of 2026-12-06 and Issue #92 (Draft; not published)

Branch `claude/s44-overhaul`, based on the Stage 43 trial as published (PR #100 head `7bae6c1`; the live `/stage43/` is `40068c5` + the release `pages.yml`). PR #93 (Fuji population suppression) is NOT included: the 「バカボンモード」 behaviour stays (Issue #91 remains on hold).
**Every rule that changes how a game develops is gated by `sim.s44`** (new 1800-start games only, next to `s43`). Older saves keep their rules; display changes apply to everyone.

## Survey at the start (what existed, what was partial, what was missing)
| # | request | found | done in this stage |
| --- | --- | --- | --- |
| 1 | intro as 3-5 short cards | one long window | 5 cards: スキップしてスタート/進む → 戻る/進む → 戻る/スタート (`intro.ts`); skipping skips only the text, every setup choice still follows |
| 2 | island names layer | islet names always drawn by zoom | `layers.islandNames` (地形 group, 「島名」), independent of city names; old saves default ON |
| 3 | yellow lines from Fuji's summit / inside Biwa | the terrain editor's rotation knob (a line from the feature's centre to a knob) -- nothing could grab it; turning is the ⟲⟳ buttons | knob + line removed (outline and centre dot stay); no road/rail/special data involved |
| 4 | ports drawn inland | the port icon used the city centre + 5 px | `portSite()` (hubs.ts): the nearest shore of the city's own land mass within 30 km, on the edge to the water (a lake shore counts); display and sea-route ends only -- port ids, cargo, routes and saves unchanged. 36/36 coastal cities: on their own shore |
| 5 | the era-change special-route menu too big | speed panel + 0号 buttons + legend/map rows stacked | one compact panel (143 px on 412×915, measured), no speed / legend / map buttons while time is stopped for it |
| 6 | 「0号線を作りますか」→「特殊号線を作りますか」 | wording | heading, skip button (見送る), toasts; internal numbers / 国道0号 ids untouched |
| 7 | extend / branch an existing special route, target shown green | extend existed (chips); branch refused (one stroke) | 新規 / 分岐 + target chips (延長: X / 分岐元: X); the target's whole line drawn green as at its ceremony; a BRANCH is the next symbol, a route of its own starting on the target (`special44.ts` `applyBranch`, `branchOf`), each route stays one stroke; tried on a copy first |
| 8 | special routes in the 路線番号一覧 | absent | 「特殊号線」 class: in build order, symbol (reading fallback), state, year, sections, branch of; tap = highlight |
| 9 | special-route bridges/tunnels up to 1.5x | extensions could not leave the land mass; new routes took ferries | one bridge/tunnel per water gap up to 1.5 x the era's single facility (bridge: techAt.bridgeKm; tunnel: the undersea reach waterTechAt, or the land tunnel length) -- per facility, never 1.5x the route; drawn special routes only; new routes use it instead of a ferry when it reaches |
| 10 | road priority from 2500 ignores sea depth | the model has no bathymetry; the depth rule is the planner's cap on undersea tunnels (PLAN_WATER_TUNNEL_MAX_KM) | `deepSeaOk`: from 2500 while road priority is in force, that cap is lifted; reach, cost, demand and funds still decide; air/sea priority (Stage 43) untouched |
| 11 | narrower legend | 92 px | 78 px; every item kept (samples scale) |
| 12 | intercontinental bridges / tunnels / floating bridges | the plan existed only as a note (Issue #78) | `intl44.ts`: 5 corridors (対馬海峡→朝鮮半島, 間宮海峡→沿海州, 琉球→台湾, 東シナ海→大陸東岸, 千島→カムチャツカ・北米), from policy history (cumulative merit), technology year, anchor town, will to build; works stop under air/sea priority |
| 13 | international routes drawn off the map | international flights / sea lanes existed in the simulation, never drawn | lines from the anchor's shore / port / airport toward the destination to the map edge, the destination's NAME only (no foreign map); ledger 「国際」 list with years, methods, states |
| 14 | international layer switch | — | 国際線 (all) + road / rail / air / sea rows; hiding changes nothing in the game |
| 15 | Issue #92 A: intervention window at once | the 介入 sheet already open was not rebuilt when the window came | the sheet is rebuilt when a NEW pending decision appears (by its year), era changes likewise |
| 16 | Issue #92 B: one start-to-ceremony flow | the setup already shares the step header / 戻る / これで決定 pattern; the relocation likewise | items 1 and 5 bring the two outliers into that pattern; a single shared component for both flows is NOT built (left as the next step, see below) |

## International links: the numbers (synthetic unit test, `tests/unit/intl44.test.ts`)
Merit per year: 道路重視 1, 均衡 0.35, 鉄道重視 0.25, 空路/海路 0. Build will: 1 / 0.6 / 0.5 / 0. Each corridor: technology year, merit needed, build years, minimum anchor population (`INTL44`).
| world | 対馬 | 間宮 | 台湾 | 大陸東岸 | 北米 |
| --- | --- | --- | --- | --- | --- |
| road priority all along | 3500 | 3550 | 3901 | 4450 | 4900 |
| road priority one era in five (with air/sea eras) | 5050 | 5259 | — | — | — |
| balanced only | 4706 | 4908 | — | — | — |
| air priority only | never | never | never | never | never |
These are the first design's tuning (the user's 3500 / ~5000), not facts; real-game runs below.

## Real-game runs (seed 7, 1800 start; `tests/unit/s43.probe.test.ts` with KFM_FORCE_STANCE / KFM_PATTERN)
| world (seed 7, real game) | 対馬 | 間宮 | 台湾 | 大陸東岸 | 北米 | merit at 5300 |
| --- | --- | --- | --- | --- | --- | --- |
| road priority all along (`s44-5300-road-all-along.json`) | 3505 (from 3300) | 3555 (3400) | 3906 (3600) | 4457 (4000) | 4914 (4300) | 3499 |
| the five stances in turn, era by era (`s44-5300-cycle-5-stances.json`) | 5002 (4541) | 5216 (4791) | — | — | — | 1132 |

Two faults were found by these runs and fixed before the numbers above: (1) the starting rule asked for the anchor town alone to be big, and 唐津・恵須取・紗那 are small towns -- it is now the people within the corridor's reach; (2) a game carries only some small towns (they depend on its seats): 唐津・恵須取・紗那 were not in the world at all, so 対馬・間宮・千島 could never start -- each corridor now leaves from the first of its towns the game has (real world: 福岡市, 豊原, 那覇市, 長崎市, 根室市; unit test `stage44.test.ts`).
**Deep-sea rule (10)**: in the road-all-along run no undersea tunnel longer than 120 km was built (0): the rule is in force (unit test: a 150 km tunnel is planned under road priority in 3000, refused under air priority) but this map and seed offered no wider strait with the demand for it. Fixed links: 145 (road) / 140 (cycle) at 5300.

## Checks
- Unit: new `stage44.test.ts` (ports, cap, deep sea, branch, a strait crossed by an extension, a sea too wide refused), `intl44.test.ts`.
- E2E: `tests/e2e/stage44.spec.ts` (intro cards; the intervention window at once; 島名 / 国際線 layers; ledger lists; the compact special panel with 新規/延長/分岐).
- Four-site isolation (41/42/43/44 on one origin): 33/33 locally; the live 39 files reproduced byte for byte (`tools/stage44-assemble.sh`).
- Not checked on a Pixel 7a. Not published.

## CI: the phone-size tap tests (names67 / mobile67) and the international lines
After the international lines were added, `names67` (tap the city card's ×) and `mobile67` failed on 3 of 4 CI runs of this branch, never on Stage 43 (4 of 4 green; re-run once more as a control on 2026-12-07: green again, so the CI environment had not changed).
- Ruled out by measurement: machine speed (a passing run was slower than a failing one), something covering the × (the × is what a finger hits), a sheet / toolbar rebuilt every frame (0 rebuilds in 3 s idle), slow saving (49 ms for a 2.4 MB game); none reproduced locally, even with 6x CPU throttling in CI's own browser.
- What was changed: each international line had been drawn as one dash per few pixels (tens of thousands of strokes per frame at city zoom). Capped at 60 dashes per line, and international flights / sea lanes drawn only below zoom 2. After that: `37d2ee8` green on both runs, `2b40d2c` one red (names67: the 1st tap did not close the card and the page then stopped answering for over 20 s) and one green, `31f4441` green on both runs. So the failure rate dropped (S44 before the cap: 4 of 6 runs red; after: 1 of 6) but **the root cause is not confirmed** -- it is CI-only, and a local benchmark of redraw / rebuild / frame time shows no consistent difference between Stage 43 and 44 (redraw 23-36 ms in both, the order flips between runs). Measured from the CI logs since (`31f4441`): in names67 on the touch size, the **first tap on the × takes 15-20 s to come back on CI** even when it works -- `try 1` reports the card already closed (`hidden: true`), so the button works and what runs out is the 20 s budget the tap itself has eaten. Stage 43 shows the same pattern with more margin (its control run: 11 s and 2 taps). So this is the CI page (software GL, a 200-year game) answering a touch slowly after the injected drag, with Stage 44 somewhat slower there; it is not the × failing. Also done: the international air/sea route filtering now runs only when zoomed out (it was computed every redraw and then discarded). The tests were not loosened or skipped; diagnostic logging (`N67 try n`, `M67 after save`) is left in so the next red run says where it stalled.
- The two tests now log every tap try and the slot after saving (assertions unchanged), so a future failure says why.

## Left open, and why
- **#16 as one shared component**: the start and relocation flows now share the look and the button pattern, but they are still two code paths (`buildToolbarInner` setup stages / `e2200.ts` + `buildSpecialPanel`). A real merge touches the save-restore paths of both and is its own Draft.
- **#12 effects**: an opened international link is recorded, drawn and listed; it does not yet change trade or growth (no economic model of foreign traffic by land).
- **Issue #61** (Kanmon etc.): fixed by PR #63, which is already in this line (checked: `fix-straits-61` is an ancestor). No regression seen; not re-audited here.
- **Issue #66** (rail stall / sea operations): the Stage 43 policy fix and this stage's road rule do not touch the rail planner; a new operations system stays separate.
- **Issue #72** (canals, river navigation, shallow-draft ships, dredging, helium air world, ocean islands): not started -- each needs its own Draft. This stage's shore ports (`portSite`) and international sea lines are the pieces they can build on.
- **Issue #67 / #65**: untouched (city system and long-run population): separate verification.
- **Issue #91**: on hold as instructed (no Fuji suppression).
- **Issue #78**: international links promoted to this stage; war / climate world-building not implemented.
