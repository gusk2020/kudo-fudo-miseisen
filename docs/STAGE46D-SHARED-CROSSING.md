# Stage 46c+: a bridge or tunnel shared by several lines draws as ONE structure

User request (verbatim): 「トンネルと橋が何本も表示されているのを、設定では拡張されたとしても表示では一本とする」

Branch `claude/s46c-shared-crossing` (from PR #107 head 78fcf59). Draft PR, base `claude/s46b-line0-edit`.
**Display only.** No simulation, save format, cost, traffic or policy code changed.

## Cause (read from the code)

- `src/render/roads.ts` drew every bridge/tunnel edge on its own.
  - Stage 46 companions (`sim/parallel46.ts`: same nodes, same cells, facilityName ending 「(併設)」) were deliberately pushed side by side (`sideOffsets46` → `sharedSide`). So a road bridge with an expressway, a railway and a 新幹線 beside it showed as 4 parallel bridges.
  - Crossings built separately along almost the same path (`sim/crossing.ts`) were drawn as separate lines a few km apart.
- International fixed links (`drawIntl`) with mode both were drawn as two offset lines (road red and rail navy).

## Design

`src/render/shared46.ts` (new, pure): `sharedGroups46(edges, cellPos, extraRank?)`, a union-find over the edges the map is about to draw.

- **Candidates**: only bridges and tunnels with at least 2 cells. Ordinary roads and railways are never grouped (requirement 8).
- **Same group** = same facility kind (a bridge never merges with a tunnel), and either:
  - they share ≥ 50% of the shorter edge's cells (`SHARE46`); or
  - both ends are near, in either direction, and so are the midpoints.
    - "Near" = clamp(0.35 × the shorter length, 3 km, 25 km).
- **Kept apart** (requirement 4):
  - a crossing that lands on another shore, island or junction;
  - one more than about a third of its length away;
  - a bridge vs a tunnel.
- **Representative**: the highest rank wins.
  - Ranks, high to low: リニア/新幹線 (rail highgrade), 高速道路 (road highgrade), 鉄道, 道路.
  - Ties go to the route grade (best designation), then the id. This follows the existing legend's order, so the drawn colour and type are an existing legend style.
- **Layers** (requirement 5): only edges the current layer, zoom, abandoned and legend filters would draw are grouped, using the same `hidden()` closure as the drawing loop.
  - Roads only: the expressway stands for the road bridge.
  - Rail only: the 新幹線 stands for the railway.
  - Both: one structure.
- **Drawing**:
  - non-representatives skip their bridge/tunnel and line;
  - the representative is drawn with no side offset, with the deck/tunnel width taken from the widest member;
  - selection and route highlights (`sel`, `hl`) still draw each edge's own shape on top, so 特殊号線, 国鉄特殊線 and route highlights keep their priority.
- **International link, mode both**: one line from the port to the edge. It uses the rail colour at the road width when both layers are on; with one layer on, that layer's own style.
- **なぜ? tap** (`buildWhy` in `src/ui/app.ts`), requirement 7: for a bridge or tunnel with more than one built line (all modes, whatever the layers) it shows:
  - a heading 「この橋を通る交通(N本・地図では1本で表示)」;
  - per line: the kind, routes or operator, the start year, 「(表示中)」 on the current one, the last 3 history entries, and a 「この路線を見る」 button that selects that line.
- Diagnostic for tests: `RoadLayer.sharedDrawn = { reps, hidden }`, reset every draw.

## What does not change

- `sim.edges`: every mode keeps its own edge, years, history, capacity, traffic and costs.
- No save field was added, so old saves load unchanged and new saves work in older stages.
- Stage 46 parallel-structure rules (cost, ease, connectivity, policy) are untouched.
- Plans and lines under construction are still drawn as dashed plan lines and are not grouped. Grouping covers open and resting structures.
- `sideOffsets46` is kept: a unit test uses it, and edges outside a group still go through it.

## Tests

- `tests/unit/shared46.test.ts` (8):
  - 4 modes on the same cells → 1 group, with the 新幹線 as representative;
  - tunnel → rail;
  - side-by-side corridor (including one drawn reversed);
  - kept apart: 12 km away, a different landing, the next island, a junction pair, a bridge vs a tunnel;
  - layer subsets;
  - no mutation;
  - tie-break.
- `tests/e2e/shared46.spec.ts`, Pixel 7 portrait 412×915, road-first and rail-first starts. On a real game it injects a road bridge plus an expressway, a railway and a 新幹線 on the same cells, and one bridge elsewhere, then checks:
  - all layers: 1 drawn (新幹線) and 3 hidden; the far bridge separate; edge count +5 (the network keeps them);
  - national zoom (0.4) and back to 1.5;
  - roads only: the expressway is drawn and the road hidden; rail only: the 新幹線 is drawn and the railway hidden;
  - a real tap with なぜ? shows 「4本」「地図では1本」, all kinds and history, and 「この路線を見る」 selects a line;
  - save and reload keep 1 structure and all 5 edges;
  - no page errors.
- Regression: see the PR comment for the exact run list and results.

## Unverified

- Not checked on a real Pixel 7a. The E2E runs in Chromium emulation.
- Terrain editing and era progression are covered indirectly:
  - the grouping is recomputed on every draw from the current edges and cells, so it has no state to go stale;
  - E2E covers a year advance (ffYears 10) and a reload.
- Visual judgement of the colour/width choice for international both-mode links has not been seen by the user.

## Handoff

- Tuning: `SHARE46`, `NEAR46_*` in `src/render/shared46.ts`.
- To keep a crossing apart that the rule wrongly merges, tighten `NEAR46_FRAC`.
- Publishing a trial build of this needs separate explicit permission from the user.
