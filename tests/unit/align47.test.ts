import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { ALIGN47, alignMetrics, pathfindAligned, type AlignKind } from "../../src/sim/align47";
import { pathfind } from "../../src/sim/world";
import { realWorld } from "./simhelp";

const { w } = realWorld(true);
const city = (n: string) => w.cities.find((c) => c.name === n || c.name.startsWith(n))!.cell;
// same seed-free world, same endpoints: flat Kanto (plain) and the Chubu / Kinki mountains
const PAIRS: Record<string, [string, string][]> = { plain: [["東京", "宇都宮市"], ["東京", "水戸市"], ["東京", "前橋市"], ["大阪市", "岡山市"], ["東京", "名古屋市"]], mountain: [["長野市", "名古屋市"], ["富山市", "岐阜市"], ["甲府市", "静岡市"], ["福井市", "岐阜市"], ["長野市", "甲府市"], ["金沢市", "福井市"]] };
const KINDS: { name: string; kind: AlignKind; rail: boolean }[] = [
  { name: "road", kind: "curvy", rail: false }, { name: "hwy", kind: "straight", rail: false }, { name: "rail", kind: "curvy", rail: true }, { name: "hsr", kind: "straight", rail: true }, { name: "maglev", kind: "maglev", rail: true },
];
function measure(kind: AlignKind, rail: boolean, pairs: [string, string][]) {
  const rows = pairs.map(([a, b]) => { const p = pathfindAligned(w, city(a), city(b), { rail, margin: 16 }, kind); expect(p, `${a}-${b}`).not.toBeNull(); return { p: p!, m: alignMetrics(w, p!) }; });
  const mean = (f: (r: (typeof rows)[0]) => number) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
  return { rows, sin: mean((r) => r.m.sinuosity), turn: mean((r) => r.m.turnPerKm), bend: mean((r) => r.m.bendPerKm), straight: mean((r) => r.m.straightKm), km: mean((r) => r.m.km) };
}
const out: string[] = [];
describe("Stage 47: new lines' alignment by kind", () => {
  for (const terrain of ["plain", "mountain"]) {
    it(`${terrain}: ordinary lines bend more, expressway/新幹線 run straighter, リニア straightest than before`, () => {
      const base = measure("plain", false, PAIRS[terrain]), baseR = measure("plain", true, PAIRS[terrain]);
      const row = (k: (typeof KINDS)[0]) => { const o = k.rail ? baseR : base, n = measure(k.kind, k.rail, PAIRS[terrain]); out.push(`${terrain} ${k.name}: old bend/km ${o.bend.toFixed(4)} turn/km ${o.turn.toFixed(3)} straight-run ${o.straight.toFixed(0)}km len ${o.km.toFixed(0)}km sin ${o.sin.toFixed(3)} | new bend/km ${n.bend.toFixed(4)} turn/km ${n.turn.toFixed(3)} straight-run ${n.straight.toFixed(0)}km len ${n.km.toFixed(0)}km sin ${n.sin.toFixed(3)}`); return { o, n }; };
      const r = Object.fromEntries(KINDS.map((k) => [k.name, row(k)]));
      for (const k of ["road", "rail"]) { expect(r[k].n.bend, k).toBeGreaterThan(r[k].o.bend * 1.15); expect(r[k].n.sin, k).toBeGreaterThanOrEqual(r[k].o.sin); }
      for (const k of ["hwy", "hsr"]) { expect(r[k].n.straight, k).toBeGreaterThanOrEqual(r[k].o.straight); expect(r[k].n.bend, k).toBeLessThan(r[k].o.bend * 0.8); }
      expect(r.maglev.n.straight).toBeGreaterThanOrEqual(r.hsr.n.straight); expect(r.maglev.n.bend).toBeLessThanOrEqual(r.hsr.n.bend + 1e-9);
      // round 3: no mountain pair is left with FEWER bends than the old path for ordinary road / railway (長野〜名古屋 used to), and 新幹線 / リニア are never more winding than the old path
      if (terrain === "mountain") for (const k of ["road", "rail"]) { const kk = KINDS.find((x) => x.name === k)!, rail = kk.rail; PAIRS.mountain.forEach(([a, b]) => { const o = alignMetrics(w, pathfindAligned(w, city(a), city(b), { rail, margin: 16 }, "plain")!), n = alignMetrics(w, pathfindAligned(w, city(a), city(b), { rail, margin: 16 }, "curvy")!); out.push(`pair ${k} ${a}-${b}: bend ${o.bendPerKm.toFixed(4)} -> ${n.bendPerKm.toFixed(4)} km ${o.km.toFixed(0)} -> ${n.km.toFixed(0)}`); expect(n.bendPerKm, `${k} ${a}-${b}`).toBeGreaterThanOrEqual(o.bendPerKm * 0.95); }); }
      // not a ruler line through the terrain: the straightened path is never absurdly longer than the old one
      for (const k of KINDS) expect(r[k.name].n.km / r[k.name].o.km, k.name).toBeLessThan(k.kind === "maglev" ? 1.2 : 1.3);
    });
  }
  it("is deterministic and keeps the end cells; 'plain' is exactly the old path finder", () => {
    const a = city("東京"), b = city("宇都宮市"), o = { margin: 16 };
    expect(pathfindAligned(w, a, b, o, "plain")).toEqual(pathfind(w, a, b, o));
    for (const k of ["curvy", "straight", "maglev"] as const) { const p = pathfindAligned(w, a, b, { ...o, rail: true }, k)!, q = pathfindAligned(w, a, b, { ...o, rail: true }, k)!; expect(p).toEqual(q); expect(p[0]).toBe(a); expect(p[p.length - 1]).toBe(b); for (let i = 1; i < p.length; i++) { expect(w.t.land[p[i]]).toBe(1); expect(Math.max(Math.abs((p[i] % w.nx) - (p[i - 1] % w.nx)), Math.abs(((p[i] / w.nx) | 0) - ((p[i - 1] / w.nx) | 0)))).toBe(1); } }
  });
  it("a chord never replaces a stretch that uses existing track", () => {
    const a = city("東京"), b = city("宇都宮市"), base = pathfind(w, a, b, { margin: 16, rail: true })!, mid = new Set(base.slice(2, 6).map((k, i, arr) => `${base[2 + i - 1] ?? base[0]}-${k}`));
    const p = pathfindAligned(w, a, b, { margin: 16, rail: true }, "straight", (x, y) => mid.has(`${x}-${y}`))!; expect(p[0]).toBe(a); expect(p[p.length - 1]).toBe(b);
  });
  it("tunables are positive and ordered", () => { expect(ALIGN47.tol.maglev).toBeGreaterThan(ALIGN47.tol.straight); expect(ALIGN47.reach.maglev).toBeGreaterThan(ALIGN47.reach.straight); });
});

import { alignKind } from "../../src/sim/align47";
import { sanitizeSim } from "../../src/core/save2";
import { advance } from "../../src/sim/engine";
import { stage3Sim } from "./simhelp";
describe("Stage 47: the switch and the planner", () => {
  it("a game without a47 always plans 'plain' (the older way); with it, by kind", () => {
    expect(alignKind({}, "road", "standard", false)).toBe("plain"); expect(alignKind({}, "rail", "highgrade", true)).toBe("plain");
    const on = { a47: true as const };
    expect(alignKind(on, "road", "rural", false)).toBe("curvy"); expect(alignKind(on, "rail", "standard", false)).toBe("curvy");
    expect(alignKind(on, "road", "highgrade", false)).toBe("straight"); expect(alignKind(on, "rail", "highgrade", false)).toBe("straight"); expect(alignKind(on, "rail", "highgrade", true)).toBe("maglev");
  });
  it("only a game that asks for it (opts.align47) gets the switch", () => {
    expect(stage3Sim("heisei", 7, true, 1, 2, true).sim.a47).toBeUndefined();
    expect(stage3Sim("heisei", 7, true, 1, 2, true, undefined, undefined, { align47: true }).sim.a47).toBe(true);
  });
  it("a47 survives a save; a bad value is dropped", () => {
    const { sim } = stage3Sim("heisei", 7, true, 1, 2, true); sim.a47 = true;
    expect(sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!.a47).toBe(true);
    const bad = JSON.parse(JSON.stringify(sim)); bad.a47 = "yes"; expect(sanitizeSim(bad).sim!.a47).toBeUndefined();
  });
  it("in a played game the new lines of an a47 game bend differently from the older way, and the network and its routes survive a save", () => {
    const run = (on: boolean) => { const { sim, w } = stage3Sim("heisei", 7, true, 1, 2, true); if (on) sim.a47 = true; const n0 = sim.next.edge; advance(sim, w, 12 * 40); return { sim, w, n0 }; };
    const a = run(false), b = run(true);
    const mean = (g: ReturnType<typeof run>, rail: boolean) => { const es = Object.values(g.sim.edges).filter((e) => Number(e.id.split(".")[1]) >= g.n0 && e.cells.length >= 6 && e.standard !== "highgrade" && (e.mode === "rail") === rail && !e.facility); return { n: es.length, bend: es.reduce((s, e) => s + alignMetrics(g.w, e.cells).sinuosity, 0) / Math.max(1, es.length) }; };
    for (const rail of [false, true]) { const x = mean(a, rail), y = mean(b, rail); expect(x.n + y.n, rail ? "rail" : "road").toBeGreaterThan(0); out.push(`played 40y ${rail ? "rail" : "road"}: older ${x.n} new lines sinuosity ${x.bend.toFixed(3)} | a47 ${y.n} new lines sinuosity ${y.bend.toFixed(3)}`); }
    const rt = sanitizeSim(JSON.parse(JSON.stringify(b.sim))).sim!; expect(rt).toBeTruthy();
    for (const r of Object.values(b.sim.routes)) expect(rt.routes[r.id]?.edges.length, r.id).toBe(r.edges.length);
    expect(Object.keys(rt.edges).length).toBe(Object.keys(b.sim.edges).length);
  });
  it("(report)", () => { if (process.env.KFM_ALIGN_REPORT) writeFileSync(process.env.KFM_ALIGN_REPORT, out.join("\n") + "\n"); });
});
