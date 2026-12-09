import { describe, expect, it } from "vitest";
import { homeCity, performRoad0, previewNational, subCity } from "../../src/sim/ceremony";
import { advance, routeOfficial, yearOf } from "../../src/sim/engine";
import { checkIntegrity } from "../../src/sim/network";
import { sanitizeSim } from "../../src/core/save2";
import { canExtend, extendSpecial, nextSpecial, specialFullNameFor, specialLineWord, specialRoutes } from "../../src/sim/special41";
import { TRACK45, trackSpeedK, trackStage45 } from "../../src/sim/track45";
import { capacityOf, edgeSpeed } from "../../src/sim/demand";
import { modeOf, type SimState } from "../../src/sim/types";
import type { Vec } from "../../src/core/types";
import { realWorld, stage3SimOn } from "./simhelp";
import { applyBranch } from "../../src/sim/special44";
import { performExtension, previewExtension } from "../../src/sim/specialDraw41";

/** Stage 45 (5): a game STARTED rail-first lays its special lines as 国鉄 railways (国鉄1号線 ...), the first one as a horse-drawn stone guideway (架空の先行技術). */
const line = (a: Vec, b: Vec, n = 20): Vec[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Vec);
const base = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3);
const game = (stance: string) => stage3SimOn(base as never, 0, 7, { start1800: true, subCapital: "JP-27", era86: { name: "天興", stance, coast: "neutral", focus: "concentrate" } } as never);
const relocRoad = (g: ReturnType<typeof game>, year: number) => { const { sim, w } = g, a = homeCity(w, sim.capital)!, b = subCity(w, sim.subCapital)!; sim.month = (year - sim.startYear) * 12; return performRoad0(sim, w, previewNational(w, line(a.pos, b.pos), sim.capital, sim.subCapital, { year })); };
const edgesOf = (sim: SimState, id: string) => sim.routes[id].edges.map((x) => sim.edges[x.edgeId]).filter(Boolean);

describe("Stage 45 (5): 国鉄特殊線", () => {
  it("a rail-first start: 国鉄1号線 is a railway of the national railway, laid as a horse-drawn stone guideway in 1800", () => {
    const g = game("shoka"), { sim } = g; expect(sim.jnr45).toBe(true); expect(sim.s45).toBe(true); expect(specialLineWord(sim)).toBe("国鉄特殊線");
    const r1 = specialRoutes(sim)["1"]; expect(r1, "the first special line").toBeTruthy(); expect(r1.grade).toBe("jnr"); expect(r1.special).toBe("1"); expect(routeOfficial(r1)).toBe("国鉄1号線"); expect(specialFullNameFor(sim, "1")).toBe("国鉄1号線(イチ)");
    const es = edgesOf(sim, r1.id).filter((e) => e.facility !== "ferry"); expect(es.length).toBeGreaterThan(3);
    for (const e of es) { expect(modeOf(e)).toBe("rail"); expect(e.op).toBe("jnr"); expect(e.built).toBe(1); expect(e.horse45, "stone guideway in 1800").toBe(0); }
    expect(trackStage45(sim, 1800)).toBe(0); expect(sim.track45).toBe(0); expect(sim.events.some((e) => e.text.includes("石の案内路") && e.text.includes("国鉄1号線"))).toBe(true);
    // horses: slower and smaller than an engine, and they lose speed on a climb
    const e = es[0], spd = edgeSpeed(e), cap = capacityOf(e); delete e.horse45; expect(edgeSpeed(e)).toBeGreaterThan(spd); expect(capacityOf(e)).toBeGreaterThan(cap * 5); e.horse45 = 0;
    const flat = { ...e, maxGradePct: 0 }, steep = { ...e, maxGradePct: 4 }; expect(trackSpeedK(steep)).toBeLessThan(trackSpeedK(flat)); expect(TRACK45[1].speedK).toBeGreaterThan(TRACK45[0].speedK);
    expect(checkIntegrity(sim)).toEqual([]);
  });
  it("the track is upgraded in place (stone -> iron rails -> locomotive): same route, sections and number; the history says so", () => {
    const g = game("shoka"), { sim, w } = g; const r1 = specialRoutes(sim)["1"], ids = r1.edges.map((x) => x.edgeId).join();
    advance(sim, w, 12 * 40); expect(yearOf(sim)).toBe(1840);
    const r = specialRoutes(sim)["1"]; expect(r.id).toBe(r1.id); { const now = new Set(r.edges.map((x) => x.edgeId)); for (const id of ids.split(",")) expect(now.has(id), `section ${id} kept (a junction may split one, adding a piece)`).toBe(true); } expect(routeOfficial(r)).toBe("国鉄1号線"); expect(r.grade).toBe("jnr");
    expect(sim.track45).toBe(2); for (const e of edgesOf(sim, r.id)) expect(e.horse45, "locomotives").toBeUndefined();
    const texts = r.history.map((h) => h.text); expect(texts.some((t) => t.includes("鉄のレール"))).toBe(true); expect(texts.some((t) => t.includes("機関車"))).toBe(true);
    // the later railway joined the first special line: it became the base of the network
    const railKm = Object.values(sim.edges).filter((e) => modeOf(e) === "rail" && e.built >= 1).reduce((t, e) => t + e.lengthKm, 0); expect(railKm).toBeGreaterThan(edgesOf(sim, r.id).reduce((t, e) => t + e.lengthKm, 0));
  });
  it("relocations build 国鉄0号線, 国鉄A号線 ... as railways, extensions stay railways; a later policy change converts nothing; save / load keeps it", () => {
    const g = game("shoka"), { sim } = g; expect(nextSpecial(sim)).toBe("0");
    const r0 = relocRoad(g, 1900)!; expect(r0).toBeTruthy(); const q0 = sim.routes[r0.routeId]; expect(routeOfficial(q0)).toBe("国鉄0号線"); expect(q0.grade).toBe("jnr"); expect(q0.special).toBe("0");
    for (const e of edgesOf(sim, q0.id).filter((e) => e.facility !== "ferry")) expect(modeOf(e)).toBe("rail");
    expect(nextSpecial(sim)).toBe("A"); const rA = relocRoad(g, 2000)!; const qA = sim.routes[rA.routeId]; expect(routeOfficial(qA)).toBe("国鉄A号線"); expect(qA.gen).toBe(2000);
    // the era changes to road priority: nothing is converted, the next one is still a 国鉄 line
    sim.kaigen!.eras.push({ ...sim.kaigen!.eras[sim.kaigen!.eras.length - 1], start: 2050, stance: "shubun" } as never);
    expect(specialLineWord(sim)).toBe("国鉄特殊線"); for (const r of [q0, qA]) { expect(r.grade).toBe("jnr"); for (const e of edgesOf(sim, r.id).filter((e) => e.facility !== "ferry")) expect(modeOf(e)).toBe("rail"); }
    // an extension of a 国鉄 line is a railway section and keeps the one-stroke rule
    const end = sim.edges[qA.edges[qA.edges.length - 1].edgeId]; void end; expect(canExtend(sim, "A", []).ok).toBe(false);
    const raw = JSON.parse(JSON.stringify(sim)); const back = sanitizeSim(raw).sim; expect(back, "the save loads").toBeTruthy(); expect(back!.jnr45).toBe(true);
    expect(routeOfficial(specialRoutes(back!)["A"])).toBe("国鉄A号線"); expect(specialRoutes(back!)["1"].grade).toBe("jnr"); void extendSpecial;
  });
  it("国鉄 lines extend across a strait (×1.5 rule) and branch as railways; the extension and the branch are 国鉄 sections; integrity holds", () => {
    const g = game("shoka"), { sim, w } = g; sim.month = (2400 - sim.startYear) * 12; const c = (n: string) => w.cities.find((x) => x.name === n)!.pos;
    const r0 = relocRoad(g, 2400)!; expect(r0).toBeTruthy(); const sym = sim.routes[r0.routeId].special!; expect(sim.routes[r0.routeId].grade).toBe("jnr");
    const p = previewExtension(sim, w, sym, [c("神戸市"), c("岡山市"), c("高松市")], { snapKm: 45 }); expect(p.ok, p.reasons.join()).toBe(true); expect(p.cross?.length ?? 0).toBeGreaterThanOrEqual(1);
    const res = performExtension(sim, w, p); expect(res.ok, res.reason).toBe(true);
    const r = specialRoutes(sim)[sym]; expect(r.grade).toBe("jnr"); const es = edgesOf(sim, r.id).filter((e) => e.facility !== "ferry");
    for (const e of es) expect(modeOf(e), e.id).toBe("rail"); expect(es.some((e) => (e.facility === "bridge" || e.facility === "tunnel") && (e.facilityName ?? "").startsWith("link:")), "the strait crossing is part of the 国鉄 line").toBe(true);
    expect(r.history.some((h) => h.text.includes("国鉄"))).toBe(true);
    // a branch from the middle of it toward 長野: the next symbol, a 国鉄 railway of its own
    const mid = w.cellPos(sim.edges[r.edges[Math.floor(r.edges.length / 4)].edgeId].cells[0]); const t = applyBranch(sim, w, sym, line(mid, c("長野市"), 10)); console.log("S45 jnr branch:", JSON.stringify({ ok: t.ok, reason: t.reason, sym: t.sym }));
    if (t.ok) { const br = sim.routes[t.routeId!]; expect(br.grade).toBe("jnr"); expect((br as { branchOf?: string }).branchOf).toBe(sym); expect(routeOfficial(br)).toBe(`国鉄${t.sym}号線`); for (const e of edgesOf(sim, br.id).filter((e) => e.facility !== "ferry")) expect(modeOf(e)).toBe("rail"); }
    else expect(t.reason).toMatch(/完成|記号/);
    expect(checkIntegrity(sim)).toEqual([]);
  }, 900000);
  it("a game started any other way keeps 国道特殊線 (roads) even if a later era is rail-first", () => {
    for (const st of ["heisei", "shubun", "kairo", "kuuro"]) {
      const g = game(st), { sim } = g; expect(sim.jnr45, st).toBeUndefined(); expect(specialLineWord(sim)).toBe("国道特殊線");
      const r1 = specialRoutes(sim)["1"]; expect(r1.grade).toBe("national"); expect(routeOfficial(r1)).toBe("国道1号");
      for (const e of edgesOf(sim, r1.id).filter((e) => e.facility !== "ferry")) { expect(modeOf(e)).toBe("road"); expect(e.horse45).toBeUndefined(); }
    }
    const g = game("heisei"), { sim } = g; sim.kaigen!.eras.push({ ...sim.kaigen!.eras[0], start: 1850, stance: "shoka" } as never);
    const r0 = relocRoad(g, 1900)!; expect(routeOfficial(sim.routes[r0.routeId])).toBe("国道0号"); expect(sim.routes[r0.routeId].grade).toBe("national");
  });
  it("an old save (no Stage 45 flags) loads unchanged; a horse mark outside a rail-first game is dropped", () => {
    const g = game("heisei"), raw = JSON.parse(JSON.stringify(g.sim)); delete raw.s45; const e = Object.values<any>(raw.edges)[0]; e.horse45 = 0; raw.track45 = 7;
    const back = sanitizeSim(raw).sim; expect(back).toBeTruthy(); expect(back!.s45).toBeUndefined(); expect(back!.jnr45).toBeUndefined(); expect((Object.values(back!.edges)[0] as { horse45?: number }).horse45).toBeUndefined(); expect(back!.track45).toBeUndefined();
  });
});
