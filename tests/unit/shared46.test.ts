import { describe, expect, it } from "vitest";
import { newEdgeDefaults } from "../../src/sim/network";
import { sharedGroups46 } from "../../src/render/shared46";
import type { SimEdge } from "../../src/sim/types";

/** a test grid: cell c is at (c % 1000, floor(c / 1000)) km */
const pos = (c: number) => [c % 1000, Math.floor(c / 1000)] as const, cell = (x: number, y: number) => y * 1000 + x;
let n = 0;
/** a straight structure from (x0, y0) to (x1, y1), one cell per km */
function st(fac: "bridge" | "tunnel", mode: "road" | "rail", std: "standard" | "highgrade", x0: number, y0: number, x1: number, y1: number): SimEdge {
  const L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), cells = Array.from({ length: L + 1 }, (_, i) => cell(Math.round(x0 + ((x1 - x0) * i) / L), Math.round(y0 + ((y1 - y0) * i) / L)));
  return { ...newEdgeDefaults(), id: "e" + n++, a: "na", b: "nb", cells, lengthKm: L, built: 1, open: true, state: "open", standard: std, mode, facility: fac, facilityName: "link:test" } as SimEdge;
}
const groupOf = (m: Map<string, { rep: string; members: string[] }>, e: SimEdge) => m.get(e.id)!;

describe("Stage 46c: a bridge or tunnel shared by several lines is drawn as one (display only)", () => {
  it("a road bridge with a railway, an expressway and a 新幹線 on the same cells is ONE structure, shown in the 新幹線's colour", () => {
    const road = st("bridge", "road", "standard", 100, 100, 120, 100), rail = { ...road, id: "r1", mode: "rail" as const }, ex = { ...road, id: "x1", standard: "highgrade" as const }, hs = { ...road, id: "h1", mode: "rail" as const, standard: "highgrade" as const };
    const m = sharedGroups46([road, rail, ex, hs], pos), g = groupOf(m, road);
    expect(g.members.sort()).toEqual([road.id, rail.id, ex.id, hs.id].sort()); expect(g.rep).toBe(hs.id);
    for (const e of [rail, ex, hs]) expect(groupOf(m, e)).toBe(g);
  });
  it("the same with a tunnel; and a road tunnel with only a railway takes the railway's colour", () => {
    const road = st("tunnel", "road", "standard", 0, 0, 30, 0), rail = { ...road, id: "t-r", mode: "rail" as const };
    const g = groupOf(sharedGroups46([road, rail], pos), road); expect(g.members.length).toBe(2); expect(g.rep).toBe(rail.id);
  });
  it("structures a little to the side of each other along the same corridor are one (ends and middle within the length-scaled distance)", () => {
    const a = st("bridge", "road", "standard", 0, 0, 40, 0), b = st("bridge", "rail", "standard", 0, 3, 40, 4), c = st("bridge", "road", "highgrade", 40, 2, 0, 2);   // (c is drawn the other way round)
    const g = groupOf(sharedGroups46([a, b, c], pos), a); expect(g.members.length).toBe(3);
  });
  it("crossings elsewhere are kept apart: another place, another landing, another island", () => {
    const a = st("bridge", "road", "standard", 0, 0, 20, 0);
    const far = st("bridge", "rail", "standard", 0, 12, 20, 12);   // (12 km away for a 20 km bridge: a different crossing)
    const otherLanding = st("bridge", "rail", "standard", 0, 0, 20, 15);   // (one end shared, the other on another shore)
    const otherIsland = st("bridge", "rail", "standard", 20, 0, 40, 0);   // (continues from the far end to the next island)
    const m = sharedGroups46([a, far, otherLanding, otherIsland], pos);
    for (const e of [a, far, otherLanding, otherIsland]) expect(groupOf(m, e).members).toEqual([e.id]);
  });
  it("two tunnels that only meet at a junction are not joined; a bridge and a tunnel at the same place are not joined", () => {
    const t1 = st("tunnel", "road", "standard", 50, 50, 50, 60), t2 = st("tunnel", "rail", "standard", 50, 50, 60, 50);
    const br = st("bridge", "rail", "standard", 50, 50, 50, 60);
    const m = sharedGroups46([t1, t2, br], pos); for (const e of [t1, t2, br]) expect(groupOf(m, e).members).toEqual([e.id]);
  });
  it("only the structures passed in are grouped: a road-only map shows the road on the shared bridge, a rail-only map the railway", () => {
    const road = st("bridge", "road", "standard", 0, 0, 20, 0), rail = { ...road, id: "only-r", mode: "rail" as const };
    expect(groupOf(sharedGroups46([road], pos), road)).toEqual({ rep: road.id, members: [road.id] });
    expect(groupOf(sharedGroups46([rail], pos), rail)).toEqual({ rep: rail.id, members: [rail.id] });
    expect(groupOf(sharedGroups46([road, rail], pos), road).rep).toBe(rail.id);
  });
  it("grouping changes nothing in the edges themselves (each keeps its own years, traffic, costs and history)", () => {
    const road = st("bridge", "road", "standard", 0, 0, 20, 0), rail = { ...road, id: "keep-r", mode: "rail" as const, through: 1234, builtMonth: 600, hist: [{ m: 600, t: "鉄道を併設" }] };
    const before = JSON.stringify([road, rail]); sharedGroups46([road, rail], pos); expect(JSON.stringify([road, rail])).toBe(before);
  });
  it("a tie between two lines of the same kind goes to the higher designation (extra rank), then to the id", () => {
    const a = st("bridge", "road", "standard", 0, 0, 20, 0), b = { ...a, id: "zz" };
    expect(groupOf(sharedGroups46([a, b], pos, (e) => (e.id === "zz" ? 5 : 0)), a).rep).toBe("zz");
    expect(groupOf(sharedGroups46([a, b], pos), a).rep).toBe(a.id < "zz" ? a.id : "zz");
  });
});
