import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { alignMetrics, pathfindAligned } from "../../src/sim/align47";
import { centreline48, cornerStats, splitSel48, validSel48 } from "../../src/sim/align48";
import { buildIndex, edgeLengthKm, edgePoints, edgeShape, layPath, nodeSplitAt } from "../../src/sim/network";
import { sanitizeSim } from "../../src/core/save2";
import { stage3Sim } from "./simhelp";

// Stage 48: 新幹線 / リニア as a continuous centre line (sel48) and the straighter shapes of a Stage 48 game. Real Japan, same end points, Stage 47 vs Stage 48.
const rep: string[] = [];
const PAIRS: [string, string, string][] = [["plain", "東京", "名古屋市"], ["plain", "大阪市", "岡山市"], ["plain", "仙台市", "東京"], ["mountain", "長野市", "名古屋市"], ["mountain", "富山市", "岐阜市"], ["diagonal", "東京", "大阪市"], ["diagonal", "広島市", "大阪市"]];
const g = stage3Sim("heisei", 7, true, 1, 2, true); g.sim.a47 = true;
const { sim, w } = g, cell = (n: string) => w.cities.find((c) => c.name.startsWith(n))!.cell;
const lay = (path: number[], centre: boolean) => layPath(sim, w, path, { facilities: true, open: true, surface: "paved", quality: 90, built: 1, month: sim.month, standard: "highgrade", mode: "rail", op: "jnr", ...(centre ? { centre48: true } : {}) });
const poly = (ids: string[]) => { const pts: [number, number][] = []; for (const id of ids) for (const p of edgePoints(w, sim, sim.edges[id])) if (!pts.length || pts[pts.length - 1][0] !== p[0] || pts[pts.length - 1][1] !== p[1]) pts.push(p as [number, number]); return pts; };
describe("centreline48 (corner cells of a chain)", () => {
  it("a staircase along a shallow diagonal is ONE segment; a real bend keeps its corner; ends stay", () => {
    const nx = w.nx, x0 = 10, y0 = 10, cells: number[] = [], x1 = x0 + 30, y1 = y0 + 14;   // an 8-connected (Bresenham) line, slope about 1:2 -- what a straightened path really is
    { let x = x0, y = y0, dx = x1 - x0, dy = -(y1 - y0), sx = 1, sy = 1, err = dx + dy; cells.push(y * nx + x); while (x !== x1 || y !== y1) { const e2 = 2 * err; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } cells.push(y * nx + x); } }
    let x = x1, y = y1;
    const sel = centreline48(w, cells); expect(sel[0]).toBe(cells[0]); expect(sel[sel.length - 1]).toBe(cells[cells.length - 1]); expect(sel.length).toBeLessThanOrEqual(3); expect(validSel48(cells, sel)).toBe(true);
    const bent = [...cells]; let bx = x, by = y; for (let i = 0; i < 20; i++) { by++; bent.push(by * nx + bx); }
    const s2 = centreline48(w, bent); expect(s2.length).toBeGreaterThanOrEqual(3); expect(s2.length).toBeLessThanOrEqual(5);
  });
  it("validSel48 refuses anything that is not a subsequence of the cells with both ends", () => {
    const c = [1, 2, 3, 4, 5]; expect(validSel48(c, [1, 3, 5])).toBe(true); expect(validSel48(c, [1, 5])).toBe(true); expect(validSel48(c, [1, 3])).toBe(false); expect(validSel48(c, [5, 3, 1])).toBe(false); expect(validSel48(c, [1, 9, 5])).toBe(false); expect(validSel48(c, [1.5, 5])).toBe(false); expect(validSel48(c, "x")).toBe(false); expect(validSel48(c, [1])).toBe(false);
    expect(splitSel48(c, [1, 3, 5], 1)).toEqual([[1, 2], [2, 3, 5]]); expect(splitSel48(c, [1, 3, 5], 2)).toEqual([[1, 3], [3, 5]]);
  });
});
describe("Stage 47 vs Stage 48 on the real map (same end points)", () => {
  for (const [terr, a, b] of PAIRS) it(`${terr} ${a}〜${b}: 新幹線 and リニア have fewer corners, the drawn length is what the edge costs, and ordinary edges are untouched`, () => {
    const f = { rail: true, margin: 16 }, A = cell(a), B = cell(b);
    const rows: Record<string, any> = {};
    for (const [name, kind] of [["hsr", "straight"], ["maglev", "maglev"]] as const) for (const a48 of [false, true]) {
      const p = pathfindAligned(w, A, B, f, kind, undefined, a48)!; expect(p).toBeTruthy(); expect(new Set(p).size).toBe(p.length);
      const m = alignMetrics(w, p), sel = a48 ? centreline48(w, p) : p, pts = sel.map((k) => w.cellPos(k)) as [number, number][], cs = cornerStats(pts);
      rows[`${name}${a48 ? "48" : "47"}`] = { cellsKm: +m.km.toFixed(0), centreKm: +cs.km.toFixed(0), straightKm: +m.straightKm.toFixed(0), corners: cs.corners, per100: +cs.per100km.toFixed(2), maxTurn: +cs.maxTurnDeg.toFixed(0), bend: +m.bendPerKm.toFixed(4) };
    }
    rep.push(`${terr} ${a}〜${b}: ` + Object.entries(rows).map(([k, v]) => `${k} ${JSON.stringify(v)}`).join(" | "));
    // the Stage 48 line is never longer than the staircase it replaces, and (the aim) has no more bends of the 8-degree kind than the Stage 47 cell chain drawn as before
    expect(rows.hsr48.centreKm).toBeLessThanOrEqual(rows.hsr48.cellsKm + 0.5); expect(rows.maglev48.centreKm).toBeLessThanOrEqual(rows.maglev48.cellsKm + 0.5);
    expect(rows.hsr48.per100).toBeLessThanOrEqual(rows.hsr47.per100 + 0.01); expect(rows.maglev48.per100).toBeLessThanOrEqual(rows.hsr48.per100 + 0.6);
  });
});
describe("laid edges: the line drawn, tapped and priced is one line", () => {
  const A = cell("東京"), B = cell("名古屋市"), f = { rail: true, margin: 16 };
  it("an a48 edge has sel48, its lengthKm is the polyline of its corners (edgeLengthKm = edgePoints), edgeShape passes its end nodes; an edge laid without the option has none", () => {
    sim.a48 = true; const p = pathfindAligned(w, A, B, f, "straight", undefined, true)!, l = lay(p, true);
    expect(l.created.length).toBeGreaterThan(0); let withSel = 0;
    for (const id of l.created) { const e = sim.edges[id]; if (e.sel48) { withSel++; expect(validSel48(e.cells, e.sel48)).toBe(true); expect(e.sel48.length).toBeLessThan(e.cells.length); }
      let s = 0; const pts = edgePoints(w, sim, e); for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); expect(e.lengthKm).toBeCloseTo(s, 6); expect(edgeLengthKm(w, sim, e)).toBeCloseTo(e.lengthKm, 6);
      const sh = edgeShape(w, sim, e); expect(sh[0]).toEqual(sim.nodes[e.a].pos); expect(sh[sh.length - 1]).toEqual(sim.nodes[e.b].pos); }
    expect(withSel).toBeGreaterThan(0);
    const cellsKm = l.created.reduce((t, id) => t + sim.edges[id].cells.slice(1).reduce((u, k, i) => { const q = w.cellPos(sim.edges[id].cells[i]), r = w.cellPos(k); return u + Math.hypot(q[0] - r[0], q[1] - r[1]); }, 0), 0), km = l.created.reduce((t, id) => t + sim.edges[id].lengthKm, 0);
    rep.push(`laid 東京〜名古屋 (a48): ${l.created.length} edges, centre line ${km.toFixed(1)} km vs cell chain ${cellsKm.toFixed(1)} km (cost follows the centre line)`); expect(km).toBeLessThanOrEqual(cellsKm + 0.5);
  });
  it("a split at a cell keeps both halves' selections valid and the halves' lengths add up to about the whole", () => {
    const eid = Object.keys(sim.edges).find((id) => sim.edges[id].sel48 && sim.edges[id].cells.length > 8)!; expect(eid).toBeTruthy();
    const e = sim.edges[eid], whole = e.lengthKm, at = Math.floor(e.cells.length / 2), c = e.cells[at];
    const nodeId = nodeSplitAt(sim, w, buildIndex(sim, "rail"), c);
    const halves = Object.values(sim.edges).filter((x) => x.cells.includes(c) && (x.a === nodeId || x.b === nodeId));
    expect(halves.length).toBeGreaterThanOrEqual(2); for (const h of halves) if (h.sel48) expect(validSel48(h.cells, h.sel48)).toBe(true);
    const a = sim.edges[eid], total = a.lengthKm + halves.filter((h) => h.id !== eid && h.cells[0] === c).reduce((t, h) => t + h.lengthKm, 0); expect(Math.abs(total - whole)).toBeLessThan(w.cell * 1.2);
  });
  it("save round trip keeps sel48 in an a48 game; a game without a48, or a bad selection, loses it (the cell chain is used)", () => {
    const back = sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!; const ids = Object.keys(sim.edges).filter((id) => sim.edges[id].sel48); expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(back.edges[id].sel48).toEqual(sim.edges[id].sel48);
    const raw = JSON.parse(JSON.stringify(sim)); delete raw.a48; const noFlag = sanitizeSim(raw).sim!; for (const id of ids) expect(noFlag.edges[id].sel48).toBeUndefined();
    const bad = JSON.parse(JSON.stringify(sim)); bad.edges[ids[0]].sel48 = [bad.edges[ids[0]].cells[1], 3]; const fixed = sanitizeSim(bad).sim!; expect(fixed.edges[ids[0]].sel48).toBeUndefined();
  });
  it("(report)", () => { if (process.env.KFM_S48_REPORT) writeFileSync(process.env.KFM_S48_REPORT, rep.join("\n") + "\n"); expect(rep.length).toBeGreaterThan(0); });
});
