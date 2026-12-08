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

## CI: the phone-size tap tests (names67 / mobile67) — cause found 2026-12-08
**Symptom.** names67 (touch size) failed now and then on CI: the tap on the city card's × did close the card (`try 1: hidden: true`) but the tap itself took 15-20 s to return, which used up the test's 20 s budget. Record before the fix: S44 4 of 6 runs red before the dash cap on international lines, then 1 of 7. Stage 43's control run showed the same slow tap with more margin (11 s, 2 taps).

**Cause (measured, not guessed).** Reproduced locally with 4x CPU throttling and a long-task observer around the card → pinch → drag → tap sequence: single main-thread tasks of ~12 s appeared at random steps, in **both** Stage 43 and Stage 44. A CPU profile of that sequence (unminified build) put 9.1 s of 20 s in ONE WebGL `bufferData` call; wrapping `bufferData` showed it was an **18.8 MB vertex buffer** taking 8.9 s on software GL (a 12 MB one took 2 ms — swiftshader falls off a cliff above some size). The Graphics behind it was the sea-route layer: at zoom 12 every sea route is drawn as dashes along its whole length (57,176 path ops), rebuilt and re-uploaded after every view change.

**Fix (`6d242a6`, `fa29f96`).** Dashed lines are drawn only within the screen plus one screen of margin on every side (`pattern(..., clip)` in `src/render/roads.ts`); the dash phase still runs along the whole line, so every dash on screen is exactly the one drawn before (`tests/unit/dashclip44.test.ts`). A redraw already follows every ordinary view change; a *quiet* view change (seat placement, resize) that leaves the drawn area now schedules one too (checked: jumping 札幌 → 大阪 quietly redraws around 大阪; a 1-unit move does not). Same view after the fix: the sea layer 57,176 → 3,584 path ops, and the 18.8 MB upload is gone. The tests were not loosened or skipped. Under 4x throttling a few multi-second steps remain, now without a large upload: the software GL process drawing frames; they are CI-environment cost, measured, not hidden.

**A second CI symptom, found after that fix and fixed too (`10d3701`).** tap67 on the PC-size screen missed its first tap at 京都市 zoom 1.2 on 2 of 3 runs (`6d242a6`, `fbfee57`), never on the ~8 runs before. Measured per layer at that exact view, Stage 43 vs Stage 44: everything equal except the `lanes` layer, 2,476 → 9,160 path ops — the international flights and sea lanes, drawn below zoom 2. At zoom 1.2 a phone shows about 350 km, where those lines only cross the screen; they are now drawn below zoom 0.8 only (wide views, where their destination names are on screen), and their dashes are clipped like the others. tap67, names67 and stage44 pass locally after it. Also measured: GPU upload per view change over 18 views, Stage 43 3.0 GB / 26 s vs Stage 44 1.5 GB / 8.8 s on software GL — Stage 44 is lighter there overall. Every view change still re-uploads on the order of 100 MB of road geometry (also true of the live Stage 41-43): a pre-existing cost worth a future look (round caps/joins on every road segment), not attempted in this stage.

**Real-phone risk.** On a phone GPU an 18.8 MB upload is far quicker than 9 s but still a large copy on every zoom/pan close in, so the fix helps the phone too (not measured on a Pixel 7a). **Earlier wrong lead, kept for the record:** the dash count of the international lines was capped first (`37d2ee8`); it reduced but did not remove the failures, because the big layer was the sea routes, not the international lines.

## Published 2026-12-08
Independent trial at https://gusk2020.github.io/kudo-fudo-miseisen/stage44/ (storage names `stage44trial`), Pages run 47971247063 from `claude/release-pages-stage44trial-27615bb` (`4043f28`). Stage 41 / 42 / 43 byte-identical after the deploy (43 files, 0 changed); isolation 33/33, Stage 44 check 16/16, Stage 43 check on /stage44/ 17/17. Details and rollback: `docs/STAGE44-PUBLISH-RUNBOOK.md`. Pixel 7a not checked.

## Left open, and why
- **#16 as one shared component**: the start and relocation flows now share the look and the button pattern, but they are still two code paths (`buildToolbarInner` setup stages / `e2200.ts` + `buildSpecialPanel`). A real merge touches the save-restore paths of both and is its own Draft.
- **#12 effects**: an opened international link is recorded, drawn and listed; it does not yet change trade or growth (no economic model of foreign traffic by land).
- **Issue #61** (Kanmon etc.): fixed by PR #63, which is already in this line (checked: `fix-straits-61` is an ancestor). No regression seen; not re-audited here.
- **Issue #66** (rail stall / sea operations): the Stage 43 policy fix and this stage's road rule do not touch the rail planner; a new operations system stays separate.
- **Issue #72** (canals, river navigation, shallow-draft ships, dredging, helium air world, ocean islands): not started -- each needs its own Draft. This stage's shore ports (`portSite`) and international sea lines are the pieces they can build on.
- **Issue #67 / #65**: untouched (city system and long-run population): separate verification.
- **Issue #91**: on hold as instructed (no Fuji suppression).
- **Issue #78**: international links promoted to this stage; war / climate world-building not implemented.
