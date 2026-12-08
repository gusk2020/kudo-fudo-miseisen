/** Stage 44: a clipped dashed line draws exactly the unclipped line's dashes inside the clip, and none wholly outside it. */
import { describe, expect, it } from "vitest";
import { pattern } from "../../src/render/roads";

type Seg = [number, number, number, number];
const rec = () => { const segs: Seg[] = []; let m: [number, number] = [0, 0]; const g: any = { moveTo(x: number, y: number) { m = [x, y]; return g; }, lineTo(x: number, y: number) { segs.push([m[0], m[1], x, y]); return g; } }; return { g, segs }; };

describe("Stage 44 dash clipping", () => {
  const pts: [number, number][] = [[0, 0], [1000, 0], [1000, 700], [-300, 1200]];
  const clip = [200, -50, 600, 900] as const, inBox = (s: Seg) => !(Math.max(s[0], s[2]) < clip[0] || Math.min(s[0], s[2]) > clip[2] || Math.max(-s[1], -s[3]) < clip[1] || Math.min(-s[1], -s[3]) > clip[3]);
  it("keeps every dash touching the clip, at the same place, and drops the rest", () => {
    const full = rec(), cut = rec(); pattern(full.g, pts, [7, 5]); pattern(cut.g, pts, [7, 5], clip);
    const want = full.segs.filter(inBox);
    expect(cut.segs).toEqual(want); expect(cut.segs.length).toBeGreaterThan(10); expect(cut.segs.length).toBeLessThan(full.segs.length / 2);
  });
  it("without a clip draws what it always drew", () => {
    const a = rec(), b = rec(); pattern(a.g, pts, [7, 5]); pattern(b.g, pts, [7, 5], null); expect(b.segs).toEqual(a.segs);
  });
});
