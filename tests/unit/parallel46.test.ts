import { describe, expect, it } from "vitest";
import { advance } from "../../src/sim/engine";
import { close2200, waiting2200 } from "../../src/sim/event2200";
import { checkIntegrity, newEdgeDefaults, newId } from "../../src/sim/network";
import { sanitizeSim } from "../../src/core/save2";
import { chooseStructure } from "../../src/sim/crossing";
import { PARALLEL46_COST, companions, evalParallel, isParallel46, missingKinds, parallelCost, planParallel46, sideOffsets46, standingLinks, startParallel } from "../../src/sim/parallel46";
import { modeOf, type SimEdge, type SimState } from "../../src/sim/types";
import type { World } from "../../src/sim/world";
import { realWorld, stage3SimOn } from "./simhelp";

const base = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3);
const game = (stance = "shubun") => stage3SimOn(base as never, 0, 7, { start1800: true, subCapital: "JP-27", era86: { name: "天興", stance, coast: "neutral", focus: "concentrate" } } as never);
const at = (sim: SimState, y: number) => { sim.month = (y - sim.startYear) * 12; };
/** A fixed link where a road ferry between two land masses runs today (as the crossing planner would have left it once opened). */
function roadLink(sim: SimState, w: World, fac: "bridge" | "tunnel" = "bridge", mode: "road" | "rail" = "road"): SimEdge {
  const f = Object.values(sim.edges).filter((e) => e.facility === "ferry" && modeOf(e) === "road" && e.state === "open" && e.cells.length >= 2 && w.lm[e.cells[0]] !== w.lm[e.cells[e.cells.length - 1]] && w.cityByCell.get(e.cells[0]) && w.cityByCell.get(e.cells[e.cells.length - 1]) && e.lengthKm < 60).sort((p, q) => p.lengthKm - q.lengthKm)[0];
  expect(f, "a road ferry between two land masses").toBeTruthy();
  const id = newId(sim, "edge"), e: SimEdge = { ...newEdgeDefaults(), id, a: f.a, b: f.b, cells: [...f.cells], lengthKm: f.lengthKm, surface: "paved", quality: 92, built: 1, open: true, state: "open", standard: "standard", maxGradePct: 1, builtMonth: sim.month, region: f.region, facility: fac, facilityName: `link:試験${fac === "bridge" ? "大橋" : "海底トンネル"}`, ...(mode === "rail" ? { mode: "rail" as const, op: "jnr" } : {}) };
  sim.edges[id] = e; e.through = 20000; return e;
}
/** Months of play, the relocation events passed by (they wait for the player). */
const run = (sim: SimState, w: World, months: number) => { for (let i = 0; i < months; i += 12) { advance(sim, w, 12); if (waiting2200(sim)) close2200(sim); } };
const grown = () => { const g = game(); advance(g.sim, g.w, 12 * 60); return g; };   // a real budget (a jump in sim.month alone leaves it at zero)

describe("Stage 46 (Issue #103, item 3): structures beside existing bridges and tunnels", () => {
  it("a road bridge takes a railway beside it: cheaper than a new crossing, with approach lines, joined to the network, and it opens", () => {
    const { sim, w } = grown(); at(sim, 1960); const link = roadLink(sim, w);
    expect(standingLinks(sim).map((e) => e.id)).toContain(link.id); expect(missingKinds(sim, w, link)).toEqual(["rail", "expressway"]);
    const s = chooseStructure(sim, link.lengthKm, link.lengthKm, "rail", 1960); const pc = parallelCost(sim, link, "rail");
    if (s) expect(pc).toBeLessThan(s.cost); expect(pc).toBeGreaterThan(0);
    const p = startParallel(sim, w, link, "rail", pc, 1)!; expect(p, "started").toBeTruthy(); expect(isParallel46(p)).toBe(true); expect(p.mode).toBe("rail");
    const e = sim.edges[p.edgeIds[0]]; expect(modeOf(e)).toBe("rail"); expect(e.facility).toBe("bridge"); expect(e.cells).toEqual(link.cells); expect(e.built).toBe(0); expect(e.facilityName).toContain("鉄道併設");
    expect(companions(sim, w, link).map((x) => x.id)).toContain(e.id); expect(missingKinds(sim, w, link)).toEqual(["expressway"]);
    let n = 0; while (sim.projects[p.id].status !== "open" && n++ < 40) run(sim, w, 12);
    expect(sim.projects[p.id].status).toBe("open"); expect(sim.edges[e.id].built).toBe(1); expect(sim.edges[e.id].state).toBe("open");
    expect(sim.edges[link.id].hist.some((h) => h.t.includes("鉄道を併設"))).toBe(true);
    expect(checkIntegrity(sim)).toEqual([]);
  });
  it("an expressway and a 新幹線 join too; four structures at one crossing are drawn side by side, roads first, each on its own line", () => {
    const { sim, w } = grown(); at(sim, 1970); sim.dials.hsr = 1; const road = roadLink(sim, w), rail = roadLink(sim, w, "bridge", "rail");
    expect(missingKinds(sim, w, road)).toEqual(["expressway"]); expect(missingKinds(sim, w, rail)).toEqual(["hsr"]);
    const px = startParallel(sim, w, road, "expressway", parallelCost(sim, road, "expressway"), 1)!, ph = startParallel(sim, w, rail, "hsr", parallelCost(sim, rail, "hsr"), 1)!;
    const ex = sim.edges[px.edgeIds[0]], hs = sim.edges[ph.edgeIds[0]]; expect(ex.standard).toBe("highgrade"); expect(modeOf(ex)).toBe("road"); expect(hs.standard).toBe("highgrade"); expect(modeOf(hs)).toBe("rail");
    expect(missingKinds(sim, w, road)).toEqual([]);
    for (const e of [ex, hs]) { e.built = 1; e.state = "open"; e.open = true; }
    const side = sideOffsets46([road, ex, rail, hs]); expect([road, ex, rail, hs].map((e) => side.get(e.id))).toEqual([1.5, 0.5, -0.5, -1.5]);
    // the Stage 23 pair keeps its old place (a road and a railway: +-0.5)
    expect([...sideOffsets46([road, rail]).values()].sort()).toEqual([-0.5, 0.5]);
    expect(checkIntegrity(sim)).toEqual([]);
  });
  it("the yearly planner starts companions only beside existing links (never a new crossing of open water), within its limits, under air priority too", () => {
    const { sim, w } = grown(); at(sim, 1990); const link = roadLink(sim, w); sim.dials.railBuild = 1.2; sim.dials.hwyBuild = 1.2;
    const before = Object.values(sim.edges).filter((e) => (e.facility === "bridge" || e.facility === "tunnel") && /^link:/.test(e.facilityName ?? "")).length;
    expect(evalParallel(sim, w, link, "rail", 1990).why).toBe("ok");
    const ps = planParallel46(sim, w, 1990); expect(ps.length).toBeGreaterThanOrEqual(1); expect(ps.length).toBeLessThanOrEqual(2);
    for (const p of ps) expect(sim.edges[p.edgeIds[0]].cells).toEqual(link.cells);
    const after = Object.values(sim.edges).filter((e) => (e.facility === "bridge" || e.facility === "tunnel") && /^link:/.test(e.facilityName ?? ""));
    expect(after.length - before).toBe(ps.length); expect(after.filter((e) => !e.facilityName!.includes("併設")).length).toBe(before);
    // the companions are never bases themselves
    expect(standingLinks(sim).map((e) => e.id)).toEqual(standingLinks(sim).filter((e) => !e.facilityName!.includes("併設")).map((e) => e.id));
    expect(planParallel46(sim, w, 1990).filter((p) => p.reason.includes(`#${link.id}:`)).length).toBe(0);   // the same structure is busy: nothing more beside it this year
  });
  it("a game without s46 plans nothing; the era gates hold (no 新幹線 in 1900, no expressway before its time)", () => {
    const { sim, w } = grown(); const link = roadLink(sim, w); delete sim.s46; expect(planParallel46(sim, w, 1970)).toEqual([]); sim.s46 = true;
    at(sim, 1900); expect(evalParallel(sim, w, link, "expressway", 1900).why).toBe("era");
    const rl = roadLink(sim, w, "tunnel", "rail"); expect(evalParallel(sim, w, rl, "hsr", 1900).why).toBe("era");
  });
  it("save and reload keep the companion, its project and its place beside the base", () => {
    const { sim, w } = grown(); at(sim, 1960); const link = roadLink(sim, w); const p = startParallel(sim, w, link, "rail", parallelCost(sim, link, "rail"), 1)!;
    const back = sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!; expect(back.projects[p.id].reason).toBe(p.reason); expect(back.edges[p.edgeIds[0]].facilityName).toBe(sim.edges[p.edgeIds[0]].facilityName);
    expect(companions(back, w, back.edges[link.id]).map((e) => e.id)).toContain(p.edgeIds[0]); expect(checkIntegrity(back)).toEqual([]);
    expect(PARALLEL46_COST).toBeLessThan(1);
  });
});
