import { describe, expect, it } from "vitest";
import { MAGLEV_MIN_KM, MAGLEV_TECH_YEAR, MAGLEV_YEAR, advance, maglevOpens, yearOf } from "../../src/sim/engine";
import { alignKind, pathfindAligned } from "../../src/sim/align47";
import { layPath } from "../../src/sim/network";
import { createProject } from "../../src/sim/planning";
import { sanitizeSim } from "../../src/core/save2";
import { techYear } from "../../src/sim/tech";
import { stage3Sim } from "./simhelp";

const noTech = { dials: { hsr: 0.6 } };
describe("Stage 47: one rule for 'opens as a リニア' (planner prediction = opening)", () => {
  it("boundaries: year, distance, policy, technology", () => {
    expect(maglevOpens(noTech, MAGLEV_YEAR, MAGLEV_MIN_KM)).toBe(true);
    expect(maglevOpens(noTech, MAGLEV_YEAR - 1, 300)).toBe(false);
    expect(maglevOpens(noTech, 2030, MAGLEV_MIN_KM - 0.1)).toBe(false);   // around 120 km: 119.9 is a 新幹線
    expect(maglevOpens(noTech, 2030, MAGLEV_MIN_KM)).toBe(true);
    expect(maglevOpens({ dials: { hsr: 0.45 } }, 2030, 300)).toBe(false); expect(maglevOpens({ dials: { hsr: 0.46 } }, 2030, 300)).toBe(true);
    const { sim } = stage3Sim("heisei", 7, true, 1, 2, true); expect(sim.tech).toBeTruthy(); sim.dials.hsr = 0.6;
    let y = MAGLEV_YEAR; while (techYear(sim.tech!.k, y) < MAGLEV_TECH_YEAR && y < 2300) y++;
    expect(maglevOpens(sim, y - 1, 200)).toBe(false); expect(maglevOpens(sim, y, 200)).toBe(true);   // technology year gates it
  });
  it("m47 is kept by a save; a bad value is dropped", () => {
    const { sim } = stage3Sim("heisei", 7, true, 1, 2, true); sim.a47 = true; const p = Object.values(sim.projects)[0];
    if (!p) return; p.m47 = "maglev"; expect(Object.values(sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!.projects).find((q) => q.id === p.id)!.m47).toBe("maglev");
    (p as any).m47 = "x"; expect(Object.values(sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!.projects).find((q) => q.id === p.id)!.m47).toBeUndefined();
  });
  it("a game without a47 never gets m47 (old behaviour kept)", () => {
    const { sim, w } = stage3Sim("heisei", 7, true, 1, 2, true); advance(sim, w, 12 * 25);
    expect(Object.values(sim.projects).some((p) => p.m47)).toBe(false);
  });
  // Fixture (NOT a natural play): the planner seldom lays a new high-speed line after 1990, so a late-era game (startYear shifted to 2030) gets a project laid
  // the way planning.ts lays it (same shaping, same rule), and finished by the real monthly engine (advance).
  const fixture = (lo: string, hi: string, std: "highgrade" | "standard", mut?: (sim: any) => void) => {
    const { sim, w } = stage3Sim("heisei", 7, true, 1, 2, true); sim.a47 = true; sim.startYear += 80; sim.dials.hsr = 0.6;
    const a = w.cities.find((c) => c.name === lo)!, b = w.cities.find((c) => c.name === hi)!, km = Math.hypot(w.cellPos(a.cell)[0] - w.cellPos(b.cell)[0], w.cellPos(a.cell)[1] - w.cellPos(b.cell)[1]);
    const y = yearOf(sim), plan = std === "highgrade" && maglevOpens(sim, y, km), kind = alignKind(sim, "rail", std, plan);
    const path = pathfindAligned(w, a.cell, b.cell, { rail: true, margin: 16 }, kind)!; expect(path).toBeTruthy();
    const l = layPath(sim, w, path, { facilities: true, open: false, surface: "paved", quality: 88, built: 0, month: sim.month, standard: std, mode: "rail", op: "jnr" }), es = l.created.map((id) => sim.edges[id]);
    const p = createProject(sim, "new", "JP", es[0].a, es[es.length - 1].b, l.created, l.chain, 1, "fixture", 1); p.mode = "rail"; p.op = "jnr"; p.status = "building";
    if (std === "highgrade") p.m47 = maglevOpens(sim, y, es.reduce((t, e) => t + e.lengthKm, 0)) ? "maglev" : "hsr";
    for (const e of es) e.built = 1; mut?.(sim); advance(sim, w, 6);
    const out = l.created.map((id) => sim.edges[id]); return { km: out.reduce((t, e) => t + e.lengthKm, 0), ml: out.every((e) => e.maglev), any: out.some((e) => e.maglev), note: out.some((e) => e.hist.some((h) => h.t.includes("計画時は"))), m47: p.m47, status: p.status, kind, sim, y };
  };
  it("a long new 新幹線 planned in 2030 opens as a リニア, shaped as one, and the prediction held", () => {
    const r = fixture("東京", "大阪市", "highgrade"); console.log("FIX1", JSON.stringify({ ...r, sim: undefined }));
    expect(r.y).toBeGreaterThanOrEqual(2030); expect(r.status).toBe("open"); expect(r.km).toBeGreaterThanOrEqual(MAGLEV_MIN_KM);
    expect(r.m47).toBe("maglev"); expect(r.kind).toBe("maglev"); expect(r.ml).toBe(true); expect(r.note).toBe(false);
  });
  it("the technology condition no longer holds at opening (fixture: tech rate lowered after planning): it opens as a 新幹線 and the history says so (no silent mismatch)", () => {
    const r = fixture("東京", "大阪市", "highgrade", (sim) => { sim.tech.k = 0.5; }); console.log("FIX2", JSON.stringify({ ...r, sim: undefined }));
    expect(r.m47).toBe("maglev"); expect(r.any).toBe(false); expect(r.note).toBe(true);
  });
  it("a short 新幹線 stays a 新幹線 (under 120 km), and an ordinary railway is never a リニア", () => {
    const s = fixture("東京", "横浜市", "highgrade"); console.log("FIX3", JSON.stringify({ ...s, sim: undefined }));
    expect(s.km).toBeLessThan(MAGLEV_MIN_KM); expect(s.m47).toBe("hsr"); expect(s.any).toBe(false); expect(s.note).toBe(false);
    const n = fixture("東京", "大阪市", "standard"); expect(n.any).toBe(false); expect(n.kind).toBe("curvy");
  });
});
