import { describe, expect, it } from "vitest";
import { advance, yearOf } from "../../src/sim/engine";
import { pathfindAligned } from "../../src/sim/align47";
import { centreline48 } from "../../src/sim/align48";
import { DEEP48, compressSea48, deepDupPairs48, snapDeep48, deepFeasible48, deepOk48, deepReachKm48, hasSea48, isDeep48, isGap48, longestSeaKm48, newTrackKm48, seaRuns48 } from "../../src/sim/deepsea48";
import { buildIndex, checkIntegrity, edgeLengthKm, layPath, stepKey } from "../../src/sim/network";
import { facCost } from "../../src/sim/planning";
import { sanitizeSim } from "../../src/core/save2";
import { pathfind } from "../../src/sim/world";
import { stage3Sim } from "./simhelp";
import { makeGame } from "./rail48.probe";

// Stage 48 round 3: the deep-sea リニア. Real Japan, a Stage 48 game. The sea is for the リニア shape of an a48 game only; one sea run = one sparse tunnel edge between two shore cells.
const g = stage3Sim("heisei", 7, true, 1, 2, true); g.sim.a47 = true; g.sim.a48 = true;
const { sim, w } = g, cell = (n: string) => w.cities.find((c) => c.name.startsWith(n))!.cell;
const f = { rail: true, margin: 24 };
const PAIRS: [string, string][] = [["大阪市", "高松市"], ["広島市", "松山市"], ["福岡市", "広島市"], ["青森市", "函館市"]];
const seaOf = (a: string, b: string) => pathfindAligned(w, cell(a), cell(b), { ...f, sea: DEEP48.seaCost }, "maglev", undefined, true)!;

describe("deep-sea リニア: the path", () => {
  for (const [a, b] of PAIRS) it(`${a}〜${b}: no land route between the islands, a リニア path under the sea exists, with at least one sea run`, () => {
    expect(pathfind(w, cell(a), cell(b), f)).toBeNull();   // the plain path finder (land only, one island) still refuses
    const p = seaOf(a, b); expect(p).toBeTruthy(); expect(p[0]).toBe(cell(a)); expect(p[p.length - 1]).toBe(cell(b)); expect(new Set(p).size).toBe(p.length);
    expect(hasSea48(w, p)).toBe(true); expect(seaRuns48(w, p).length).toBeGreaterThanOrEqual(1);
    for (const k of p) expect(w.t.land[k]).not.toBe(2);   // never through a lake
    const c = compressSea48(w, p); expect(hasSea48(w, c)).toBe(false); expect(c.length).toBeLessThan(p.length);
  });
  it("the sea is the リニア's of a Stage 48 game only: 新幹線 shape, older games and a plain call never get a sea path", () => {
    const A = cell("大阪市"), B = cell("高松市"), o = { ...f, sea: DEEP48.seaCost };
    expect(pathfindAligned(w, A, B, o, "straight", undefined, true)).toBeNull(); expect(pathfindAligned(w, A, B, o, "maglev", undefined, false)).toBeNull();
    expect(pathfindAligned(w, A, B, o, "curvy", undefined, true)).toBeNull(); expect(pathfindAligned(w, A, B, o, "plain", undefined, true)).toBeNull();
    expect(deepOk48({ a48: true, tech: { k: 2 } } as never, 2030)).toBe(true); expect(deepOk48({ tech: { k: 2 } } as never, 2030)).toBe(false); expect(deepOk48({ a48: true } as never, 2030)).toBe(false);
  });
  it("a same-island pair keeps its land route when it is about as good (the sea is dear: DEEP48.seaCost per km)", () => {
    const A = cell("東京"), B = cell("名古屋市"), land = pathfindAligned(w, A, B, f, "maglev", undefined, true)!, sea = pathfindAligned(w, A, B, { ...f, sea: DEEP48.seaCost }, "maglev", undefined, true)!;
    expect(land).toBeTruthy(); expect(sea).toBeTruthy(); expect(longestSeaKm48(w, sea)).toBeLessThanOrEqual(60);
  });
});
describe("deep-sea リニア: technology and cost", () => {
  it("the reach grows with the year and is zero without a technology state; a 100 km sea run needs the later technology", () => {
    expect(deepReachKm48(sim, 1800)).toBeLessThan(deepReachKm48(sim, 2050)); expect(deepReachKm48({} as never, 2050)).toBe(0); expect(deepReachKm48(sim, 2300)).toBeLessThanOrEqual(DEEP48.maxRunKm);
    const p = seaOf("青森市", "函館市"), km = longestSeaKm48(w, p); expect(km).toBeGreaterThan(15);
    expect(deepFeasible48(sim, w, p, 1850)).toBe(false); expect(deepFeasible48(sim, w, p, 2300)).toBe(km <= DEEP48.maxRunKm);
  });
  it("laid by layPath(deep48): one tunnel edge per sea run, cells = the two shores, length = the straight distance, dearer than a water tunnel of the same length, a consistent network", () => {
    const p = seaOf("大阪市", "高松市"), lp = compressSea48(w, p), runs = seaRuns48(w, p).length, ix = buildIndex(sim, "rail"), shared = (a: number, b: number) => ix.step.has(stepKey(a, b)), pred = newTrackKm48(w, p, shared);
    const l = layPath(sim, w, lp, { facilities: true, open: false, surface: "paved", quality: 88, built: 0, month: sim.month, standard: "highgrade", mode: "rail", op: "jnr", centre48: true, deep48: true });
    const es = l.created.map((id) => sim.edges[id]), deep = es.filter(isDeep48); expect(deep.length).toBe(runs);
    for (const e of deep) { expect(e.cells.length).toBe(2); expect(isGap48(w, e.cells[0], e.cells[1])).toBe(true); expect(w.t.land[e.cells[0]]).toBe(1); expect(w.t.land[e.cells[1]]).toBe(1); expect(e.facility).toBe("tunnel"); expect(e.standard).toBe("highgrade"); expect(e.mode).toBe("rail"); expect(e.lengthKm).toBeCloseTo(edgeLengthKm(w, sim, e), 6); const wt = { ...e, facilityName: "link:x" }; expect(facCost(e, sim)).toBeGreaterThan(facCost(wt, sim)); }
    for (const e of es.filter((x) => !isDeep48(x))) for (const k of e.cells) expect(w.t.land[k]).toBe(1);   // no other edge touches the sea
    expect(checkIntegrity(sim)).toEqual([]);
    // the predicted new-track km (centre line, sea shore to shore) is what the edges add up to within 3 % (the opening's 120 km rule counts the edges); the cell chain would be far off
    const actual = es.reduce((s, e) => s + e.lengthKm, 0); expect(Math.abs(pred / actual - 1)).toBeLessThan(0.03);   // (tunnel/bridge pieces of a land run are cut again by layPath: a few per cent either way)
    // the sea tunnel survives a save and a load
    const back = sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!; for (const e of deep) { const b = back.edges[e.id]; expect(b).toBeTruthy(); expect(b.facilityName).toBe(e.facilityName); expect(b.cells).toEqual(e.cells); expect(b.lengthKm).toBeCloseTo(e.lengthKm, 3); }
  });
  it("centre-line km is never longer than the cell chain it replaces (new-track km, 120 km boundary)", () => {
    const A = cell("東京"), B = cell("大阪市"), p = pathfindAligned(w, A, B, f, "maglev", undefined, true)!;
    const chain = p.slice(1).reduce((s, k, i) => s + Math.hypot(w.cellPos(k)[0] - w.cellPos(p[i])[0], w.cellPos(k)[1] - w.cellPos(p[i])[1]), 0), centre = newTrackKm48(w, p, () => false);
    expect(centre).toBeLessThanOrEqual(chain + 1e-6); expect(centre).toBeGreaterThan(chain * 0.7); const sel = centreline48(w, p); expect(sel.length).toBeLessThan(p.length / 3);
  });
});
describe("deep-sea リニア in the real planner (natural play, seed 7, 1800 start, 鉄道重視)", () => {
  it("by 2070 the planner has laid and opened deep-sea tunnels between islands, only as リニア; no other edge crosses the sea; a game without a48 has none", () => {
    const a = makeGame(7, true); advance(a.sim, a.w, 12 * (2070 - yearOf(a.sim)));
    const deep = Object.values(a.sim.edges).filter(isDeep48); expect(deep.length).toBeGreaterThanOrEqual(1);
    for (const e of deep) { expect(e.standard).toBe("highgrade"); expect(e.mode).toBe("rail"); expect(e.lengthKm).toBeLessThanOrEqual(DEEP48.maxRunKm + 1); if (e.built >= 1) expect(e.maglev).toBe(true); expect(e.cells.length).toBe(2); }
    expect(deep.some((e) => a.w.t.island[e.cells[0]] !== a.w.t.island[e.cells[1]])).toBe(true);   // at least one joins two islands
    // nothing but ferries, strait links and deep tunnels has a cell in the sea; no 新幹線 (non-リニア highgrade) is ever under the sea
    for (const e of Object.values(a.sim.edges)) { if (e.facility === "ferry" || isDeep48(e) || (e.facilityName ?? "").startsWith("link:")) continue; for (const k of e.cells) expect(a.w.t.land[k], `${e.id} ${e.facility}`).not.toBe(0); }
    for (const p of Object.values(a.sim.projects)) if (p.edgeIds.some((id) => a.sim.edges[id] && isDeep48(a.sim.edges[id])) && p.status === "open") for (const id of p.edgeIds) expect(a.sim.edges[id].maglev).toBe(true);
    expect(checkIntegrity(a.sim)).toEqual([]);
    const back = sanitizeSim(JSON.parse(JSON.stringify(a.sim))).sim!; expect(Object.values(back.edges).filter(isDeep48).length).toBe(deep.length);
    const o = makeGame(7, false); advance(o.sim, o.w, 12 * (2070 - yearOf(o.sim))); expect(Object.values(o.sim.edges).filter(isDeep48).length).toBe(0);
  }, 1800000);
});

describe("one corridor, one tunnel (Stage 48, Issue #20)", () => {
  it("a new sea run beside an existing deep tunnel joins it instead of digging a second one; far away it digs its own; with snapKm 0 the old behaviour", () => {
    const g2 = stage3Sim("heisei", 7, true, 1, 2, true); g2.sim.a47 = true; g2.sim.a48 = true; const s2 = g2.sim, w2 = g2.w, c2 = (n: string) => w2.cities.find((c) => c.name.startsWith(n))!.cell;
    const p = pathfindAligned(w2, c2("大阪市"), c2("高松市"), { rail: true, margin: 24, sea: DEEP48.seaCost }, "maglev", undefined, true)!, lp = compressSea48(w2, p), gi = lp.findIndex((k, i) => i > 0 && isGap48(w2, lp[i - 1], k)); expect(gi).toBeGreaterThan(0);
    const opts = { facilities: true, open: false, surface: "paved" as const, quality: 88, built: 0, month: s2.month, standard: "highgrade" as const, mode: "rail" as const, op: "jnr", centre48: true, deep48: true };
    const l1 = layPath(s2, w2, lp, opts), deep1 = l1.created.map((id) => s2.edges[id]).filter(isDeep48); expect(deep1.length).toBeGreaterThanOrEqual(1);
    const [sa, sb] = [lp[gi - 1], lp[gi]], land = (k: number) => w2.t.land[k] === 1, nb = (k: number) => [k - 1, k + 1, k - w2.nx, k + w2.nx].find((q) => q !== sa && q !== sb && land(q) && !isGap48(w2, k, q))!;
    const a2 = nb(sa), b2 = nb(sb), lp2 = [a2, b2];   // the same strait, one cell to the side at both shores
    expect(snapDeep48(s2, w2, lp2)).toEqual([a2, sa, sb, b2].filter((k, i, arr) => i === 0 || k !== arr[i - 1]));
    const before = Object.values(s2.edges).filter(isDeep48).length, l2 = layPath(s2, w2, snapDeep48(s2, w2, lp2), opts);
    expect(Object.values(s2.edges).filter(isDeep48).length).toBe(before); expect(l2.created.map((id) => s2.edges[id]).filter(isDeep48).length).toBe(0); expect(l2.chain.some((r) => isDeep48(s2.edges[r.edgeId]))).toBe(true);   // (the new line runs through the old tunnel)
    expect(deepDupPairs48(s2, w2)).toEqual([]); expect(checkIntegrity(s2)).toEqual([]);
    // a sea run elsewhere is not snapped
    const q = seaOf("青森市", "函館市"), lq = compressSea48(w, q); expect(snapDeep48(s2, w2, lq)).toEqual(lq);
    // switch off: the path stays as it was
    const keep = DEEP48.snapKm; DEEP48.snapKm = 0; try { expect(snapDeep48(s2, w2, lp2)).toBe(lp2); } finally { DEEP48.snapKm = keep; }
  });
});
