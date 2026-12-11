# Stage 46b — the opening line is drawn freely (no fixed start or end)

Follows Stage 46 (Issue #103, PR #104). Branch `claude/s46-opening-free`, Draft PR against `claude/s46-special`. Published 2026-12-11 as an independent trial at https://gusk2020.github.io/kudo-fudo-miseisen/stage46b/ (record: `docs/STAGE46B-PUBLISH-RUNBOOK.md`).

## What the player reported (Pixel 7a)

In Stage 46 the special line had to start at the capital and end at sub-capital 1.

## Cause

The special lines drawn *during* the game (the relocation 特殊号線, `kokudo0`) already follow the Stage 46 free rules (`preview46`). The **opening line** is drawn in the setup wizard, before the game exists: 国道1号, or 国鉄1号線 in a rail-first game. That line is special line 1, and it was still checked by the old `previewNational` (`src/sim/ceremony.ts`):

- it requires the start near the capital and the end near `st.sub` (sub-capital 1 only);
- it reverses a line drawn the other way;
- the screen said so: 「起点=首都の県庁所在地、終点=副首都」.

## The rule now (new 1800 games, i.e. every game where `sim.s46` is set)

- The opening line is drawn like every Stage 46 special line:
  - start and end anywhere;
  - any order and several strokes;
  - overlaps, back-and-forth and loops (also tight ones);
  - gaps joined automatically.
- It is judged **only when it is done**: it must pass (within `SEAT_PASS46_KM`) the capital and at least one sub-capital. With two sub-capitals, either is enough. The palace is optional.
- Parts beyond the capital and the sub-capital stay on the line as drawn. Nothing is replaced by a shortest path.
  - The route's walk keeps the drawn ends as its ends (`coverWalk`).
  - It is not forced to start at the capital when that would run sections twice.
  - The route is still named 首都〜副首都 (e.g. 東京〜大阪).
- The opening is free, as before: no `cer46Debt`. It still:
  - sets `ceremonyDone`;
  - writes the history line 「開通の儀で開通(描かれた線のとおり…)」 and the 「象徴の道として開通」 event;
  - for a rail-first game, adds the horse-drawn stone guideway event (`TRACK45[0]`).

## Code

- `src/sim/special46.ts`:
  - `openingStub46` is a stand-in game with only the chosen seats, the rules flags and the real technology constants (`TECH_K`, `WATER_K`). The wizard has no game yet, so it previews against this.
  - `previewOpening46` previews against the stand-in. `performOpening46` plans again on the real network and opens the line.
  - `apply46` gained an opening path (`p.opening`). It uses the fixed symbol "1", does not cut back a previous line, adds no debt, and calls `opened46` for the records.
  - `seatOnly46(prev)`: true when the only unmet rule is the seat rule, i.e. the line is "still being drawn", not wrong.
- `src/ui/app.ts`:
  - `freeOpening()` = `this.real && START_1800`, the same condition under which `createSimGen` sets `s46`.
  - `replanCer`: the opening preview uses `previewOpening46`. `doCeremony` calls `performOpening46` with the strokes.
  - The mode label and button text say 起点・終点は自由.
  - **No interruption while drawing.** If only a seat is missing:
    - the status line shows progress (「描画中 … 首都未・副首都✓」) instead of a red ✗;
    - no message pops up after a stroke.
  - **The missing seat is named only when the player confirms.**
    - 決定 at the wizard's step 4 shows 「…はまだ開通できません: 首都(東京)を通っていません…」.
    - For the relocation special line, 確定して再開 shows the same and does not silently give the line up. The review row shows 要修正.
  - The help text for the relocation special line says 起点・終点は自由 too.
- `src/ui/e2200.ts`: the review row described above.
- **Unchanged:**
  - 1950-start games (`?start=1950`) and older saves keep `previewNational`.
  - A game already started is never touched: the opening happens once.

## Round 2 (owner's follow-up): both screens, the same scenario

The owner asked that the 1800 opening (国道1号 / 国鉄1号線) **and** the relocation special line both be in scope: keep the half-drawn line freely, and judge only at opening whether it joins the capital and a sub-capital. Checked on both screens: both ends beyond the cities, pieces in reverse order, and a middle piece added later.

- **Rule as implemented** (unchanged from round 1, spec 3): the capital **and** at least one sub-capital (with two sub-capitals, either is enough). The owner's wording 「首都と副首都のどちらかを結んでいるか」 was read as "the capital and either of the sub-capitals", which is what spec 3 says. A line through only the capital, or only a sub-capital, is still refused at opening.
- **Fixed on the relocation screen:** 「最終確認 ›」 was disabled until the line was complete, so the player could never reach the final check and see which seat was missing (the opening screen's 決定 already could). It is now enabled when only a seat is missing. The review row shows 要修正 and 確定して再開 refuses, naming the missing seat; 戻る returns to drawing with every piece kept.
- **Known limit (Stage 46 rule, unchanged):** a gap is joined automatically only up to 150 km. A piece further than that from the rest is not counted until the gap is drawn. Example: 宇都宮→東京, then 神戸→大阪. Until then the screen shows 描画中 / 副首都未, even though 大阪 was drawn. The strokes themselves are kept.
- `tests/e2e/both46b.spec.ts`: the same scenario on both screens, both stances. 宇都宮→東京 (the capital's end, beyond it) first, then:
  - 決定 / 最終確認 names the missing sub-capital;
  - a reload keeps the half-drawn opening;
  - 神戸→大阪 (the sub-capital's end, beyond it); 名古屋→横浜 (east-bound) and 京都→名古屋 added last;
  - it opens, with the walk's two ends within 30 km of 宇都宮 and 神戸, and 東京・横浜・名古屋・京都・大阪 on the line;
  - save and reload keep it.
- `tests/unit/opening46.test.ts`: the same scenario for the opening and then for a later special line, both stances (8 tests).

## Tests

- `tests/unit/opening46.test.ts` (7 tests):
  - start at 神戸, pass 大阪 and 東京 in the middle, end at 宇都宮: the ends are kept, there is no debt, and it opens as 国道1号;
  - a missing seat: progress (`seatOnly46`), the missing seat is named, and the game is untouched;
  - two sub-capitals (either one is enough, the palace is not needed);
  - out of order, a gap, a loop round the capital, a stretch drawn back and forth, a 12 km loop;
  - rail-first 国鉄1号線, with save/reload of edges and history;
  - the next Stage 46 special line still opens after it;
  - the stand-in preview agrees with the real game about the seats.
- `tests/e2e/opening46.spec.ts` (Pixel 7 emulation, both stances):
  - the label text;
  - 「描画中」 shown with no ✗ and no message;
  - 決定 names the missing capital;
  - four strokes out of order with a gap, then the ceremony: 神戸, 名古屋 and 宇都宮 are on the line, all open, no debt;
  - reload keeps the edges and the history.
- Found by the existing Stage 45 E2E (`save45`, `stage45`) and fixed:
  - **the end of a stroke was dropped.** A stroke only recorded a point every 8 screen px, and the place where the finger lifted was not added. On a zoomed-out map the last ~50 km of a 東京→大阪 stroke was lost. The old rule hid this because it snapped the end to the sub-capital; under the free rule the end is what was drawn. `toolEnd` now adds the lift point (all three drawing tools: kokudo1, fudo1, kokudo0).
  - **a rail-first opening had no stone guideway.** `opened46` did not call `reviewTrack45`, so 国鉄1号線's sections were plain railways. It now calls it, as the old ceremony did. The unit test asserts every section is a stone guideway (`horse45 === 0`).
- Found while writing the E2E: the first longer label made the bottom panel taller and covered part of the map, including where the test began a stroke. The label was shortened to about the old length: 「国道1号を描く: 起点・終点は自由。首都と副首都を通れば開通」. The two-sub-capital and palace details are in the status line and the help. The test now draws in the part of the map above the panel.

## Not done / handoff

- The Pixel 7a has not been checked.
- Published at /stage46b/ (storage names `stage46btrial`), from the frozen branch `claude/release-pages-stage46btrial-84323bd`. Rollback: run Pages on `claude/release-pages-stage46trial-39b7b73`.
- **AI handoff:**
  - PR #105 is still Draft; do not merge to main or mark Ready without the owner.
  - Open question to the owner: "首都と副首都のどちらか" was read as "the capital and at least one sub-capital", which is spec 3. If they mean "the capital OR a sub-capital", the change is `seats46` in `src/sim/special46.ts`.
- The old `previewNational` rule is still used by 1950-start games. That is deliberate (old flow, old saves).
