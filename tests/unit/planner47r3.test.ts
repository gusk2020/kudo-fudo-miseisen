import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { advance, MAGLEV_MIN_KM, maglevOpens, yearOf } from "../../src/sim/engine";
import { chooseHighgrade, newTrackKm, pathfindAligned, alignKind } from "../../src/sim/align47";
import { buildIndex, layPath, stepKey } from "../../src/sim/network";
import { stage3Sim } from "./simhelp";

// Stage 47 round 3: the planner's choice of shape / predicted kind from the REAL new-track km (both directions), tested on the real planner and on real paths.
const rep: string[] = [];
const lay = (sim: any, w: any, path: number[], std: "highgrade" | "standard" = "highgrade") => layPath(sim, w, path, { facilities: true, open: true, surface: "paved", quality: 90, built: 1, month: sim.month, standard: std, mode: "rail", op: "jnr" });
describe("newTrackKm: the opening's own measure", () => {
  const { sim, w } = stage3Sim("heisei", 7, true, 1, 2, true); sim.a47 = true; const city = (n: string) => w.cities.find((c) => c.name.startsWith(n))!.cell;
  it("a diagonal step is longer than a straight one (the old cells*cell count was short)", () => {
    const x0 = 20, y0 = 20, diag = Array.from({ length: 11 }, (_, i) => (y0 + i) * w.nx + x0 + i), str = Array.from({ length: 11 }, (_, i) => y0 * w.nx + x0 + i);
    const none = () => false, d = newTrackKm(w, diag, none), s = newTrackKm(w, str, none);
    expect(s).toBeCloseTo(10 * w.cell, 6); expect(d).toBeCloseTo(10 * w.cell * Math.SQRT2, 6); expect(d).toBeGreaterThan(10 * w.cell);
    rep.push(`diagonal: 10 steps = ${d.toFixed(1)} km (old count ${10 * w.cell} km); straight ${s.toFixed(1)} km`);
  });
  it("equals the sum of the laid edges' lengths (rail path, split into pieces by layPath), also over existing track", () => {
    const a = city("東京"), n = city("名古屋"), o = city("大阪市"), f = { rail: true, margin: 16 };
    const p1 = pathfindAligned(w, a, n, f, "straight")!, idx0 = buildIndex(sim, "rail"), k0 = newTrackKm(w, p1, (p, q) => idx0.step.has(stepKey(p, q)));
    const l1 = lay(sim, w, p1), real1 = l1.created.map((id) => sim.edges[id].lengthKm).reduce((t, x) => t + x, 0);
    expect(Math.abs(k0 - real1)).toBeLessThan(w.cell * 1.5); expect(l1.created.length).toBeGreaterThan(0);
    const p2 = pathfindAligned(w, a, o, f, "straight", (x, y) => buildIndex(sim, "rail").step.has(stepKey(x, y)))!, idx = buildIndex(sim, "rail"), shared = (x: number, y: number) => idx.step.has(stepKey(x, y));
    const k2 = newTrackKm(w, p2, shared), all2 = newTrackKm(w, p2, () => false), l2 = lay(sim, w, p2), real2 = l2.created.map((id) => sim.edges[id].lengthKm).reduce((t, x) => t + x, 0);
    expect(all2).toBeGreaterThan(k2 + 50);   // the existing 東京〜名古屋 track is not counted
    expect(Math.abs(k2 - real2)).toBeLessThan(w.cell * 2);
    rep.push(`新線km: 東京〜名古屋 predicted ${k0.toFixed(1)} laid ${real1.toFixed(1)}; 東京〜大阪 over it: whole ${all2.toFixed(1)}, new predicted ${k2.toFixed(1)} laid ${real2.toFixed(1)}`);
  });
});
describe("chooseHighgrade: both directions, finite and deterministic", () => {
  const P = (n: string) => [n === "m" ? 1 : 2];   // stand-in paths, the km is given by the table
  const km: Record<string, number> = { m: 0, h: 0 };
  const run = (ok: boolean, m: number, h: number | null) => { km.m = m; km.h = h ?? 0; const calls: boolean[] = []; const r = chooseHighgrade(ok, (mg) => { calls.push(mg); return mg ? P("m") : h === null ? null : P("h"); }, (p) => (p[0] === 1 ? km.m : km.h), MAGLEV_MIN_KM); return { r, calls }; };
  it("1: リニア not possible (year/tech/policy) -> 新幹線 shape, one search", () => { const { r, calls } = run(false, 500, 500); expect(r!.kind).toBe("hsr"); expect(r!.rule).toBe(1); expect(calls).toEqual([false]); });
  it("2: the リニア shape lays >= 120 km new -> リニア, one search (also when the end points are < 120 km apart: a detour counts)", () => { const { r, calls } = run(true, 120, 200); expect(r!.kind).toBe("maglev"); expect(r!.rule).toBe(2); expect(calls).toEqual([true]); });
  it("3: 119.99 km new is a 新幹線 (distance boundary), and the 新幹線 shape is what is laid", () => { const { r, calls } = run(true, 119.99, 119.5); expect(r!.kind).toBe("hsr"); expect(r!.rule).toBe(3); expect(r!.path).toEqual(P("h")); expect(calls).toEqual([true, false]); });
  it("4: only the 新幹線 shape reaches 120 km -> the shorter リニア-shaped path is kept, predicted 新幹線 (finite rule, no flip-flop)", () => { const { r, calls } = run(true, 110, 130); expect(r!.rule).toBe(4); expect(r!.kind).toBe("hsr"); expect(r!.path).toEqual(P("m")); expect(calls).toEqual([true, false]); });
  it("no path at all -> null; deterministic", () => { expect(run(true, 0, null).r!.rule).toBe(4); expect(chooseHighgrade(true, () => null, () => 0, 120)).toBeNull(); expect(run(true, 130, 90).r).toEqual(run(true, 130, 90).r); });
});
describe("the real planner (late-era game, policy raises the appetite to build; fixture only in the start year)", () => {
  // The planner, the real monthly engine and the real opening: every new high-speed line the planner lays is checked against what it opens as.
  for (const seed of [7, 17]) it(`seed ${seed}: predicted kind = opened kind; a47 absent = no prediction`, () => {
    const mk = (a47: boolean) => { const { sim, w } = stage3Sim("heisei", seed, true, 1, 2, true); if (a47) sim.a47 = true; sim.startYear += 80; sim.mods.push({ id: "probe", kind: "policy", label: "probe", from: 1990, until: 2400, d: { railBuild: 1, hsr: 1 } }); return { sim, w }; };
    const g = mk(true), plain = mk(false); const seen = new Map<string, any>();
    for (let m = 0; m < 80; m++) { advance(g.sim, g.w, 12); for (const p of Object.values(g.sim.projects)) { const es = p.edgeIds.map((i) => g.sim.edges[i]).filter(Boolean); if (p.kind !== "new" || p.mode !== "rail" || !es.length || !es.every((e) => e.standard === "highgrade")) continue; seen.set(p.id, { id: p.id, status: p.status, m47: p.m47, km: es.reduce((t, e) => t + e.lengthKm, 0), maglev: es.every((e) => e.maglev), note: es.some((e) => e.hist.some((h) => h.t.includes("計画時は"))), yr: yearOf(g.sim) }); } if (yearOf(g.sim) > 2100) break; }
    for (let m = 0; m < 40; m++) advance(plain.sim, plain.w, 12);
    expect(Object.values(plain.sim.projects).some((p) => p.m47)).toBe(false);
    const opened = [...seen.values()].filter((r) => r.status === "open");
    for (const r of seen.values()) { expect(r.m47, r.id).toBeTruthy(); if (r.status === "open") { expect(r.maglev === (r.m47 === "maglev") || r.note, `${r.id} ${JSON.stringify(r)}`).toBe(true); if (r.m47 === "maglev") expect(r.km).toBeGreaterThanOrEqual(MAGLEV_MIN_KM); else expect(r.km).toBeLessThan(MAGLEV_MIN_KM + 1e-9); } }
    rep.push(`planner seed ${seed}: ${seen.size} high-speed new lines, ${opened.length} opened: ${[...seen.values()].map((r) => `${r.id} ${r.m47} ${r.km.toFixed(0)}km ${r.status}${r.maglev ? "(リニア)" : ""}`).join("; ")}`);
  });
  it("(report)", () => { if (process.env.KFM_R3_REPORT) writeFileSync(process.env.KFM_R3_REPORT, rep.join("\n") + "\n"); expect(maglevOpens({ dials: { hsr: 0.6 } }, 2030, 120)).toBe(true); expect(alignKind({ a47: true }, "rail", "highgrade", true)).toBe("maglev"); });
});
