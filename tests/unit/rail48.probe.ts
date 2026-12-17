// Stage 48 probe (not a test): general-railway route counts in a 鉄道重視 1800 game. Run via tests/unit/rail48.probe.test.ts
import { advance, yearOf } from "../../src/sim/engine";
import { GRADE_MODE, modeOf, type SimState } from "../../src/sim/types";
import { stage3Sim } from "./simhelp";

export const makeGame = (seed: number, a48 = false) => { const g = stage3Sim("heisei", seed, true, 0, 2, true, undefined, undefined, { start1800: true, era86: { name: "天興", stance: "shoka", coast: "pacific", focus: "concentrate" } } as never); g.sim.a47 = true; if (a48) g.sim.a48 = true; g.sim.policy!.mode = "auto"; return g; };
/** general (non-新幹線/リニア) railway: route ids with a rail grade and no highgrade edge, not split edges; edges' state open and built */
export function railStats(s: SimState) {
  const routes = Object.values(s.routes).filter((r) => GRADE_MODE[r.grade] === "rail");
  const isGeneral = (r: (typeof routes)[0]) => !r.edges.some((c) => s.edges[c.edgeId]?.standard === "highgrade");
  const opened = routes.filter((r) => isGeneral(r) && r.edges.some((c) => { const e = s.edges[c.edgeId]; return e && e.built >= 1; }));
  const active = opened.filter((r) => r.active);
  const gEdges = Object.values(s.edges).filter((e) => e.mode === "rail" && e.standard !== "highgrade" && e.built >= 1 && e.facility !== "ferry");
  const km = gEdges.filter((e) => e.state === "open").reduce((a, e) => a + e.lengthKm, 0);
  const projNew = Object.values(s.projects).filter((p) => p.mode === "rail" && p.kind === "new" && p.edgeIds.every((i) => s.edges[i]?.standard !== "highgrade"));
  const cities = new Set<string>(); for (const e of gEdges) if (e.state === "open") { cities.add(e.a); cities.add(e.b); }
  const hs = Object.values(s.edges).filter((e) => e.mode === "rail" && e.standard === "highgrade" && e.built >= 1).reduce((a, e) => a + e.lengthKm, 0);
  const rd = Object.values(s.edges).filter((e) => modeOf(e) === "road" && e.built >= 1 && e.state === "open").reduce((a, e) => a + e.lengthKm, 0), hw = Object.values(s.edges).filter((e) => modeOf(e) === "road" && e.standard === "highgrade" && e.built >= 1 && e.state === "open").reduce((a, e) => a + e.lengthKm, 0), sel = Object.values(s.edges).filter((e) => e.sel48).length, hsrN = Object.values(s.edges).filter((e) => e.mode === "rail" && e.standard === "highgrade" && e.built >= 1).length;
  return { routesEver: opened.length, routesActive: active.length, openKm: Math.round(km), projNew: projNew.length, projOpen: projNew.filter((p) => p.status === "open").length, nodes: cities.size, highgradeKm: Math.round(hs), roadKm: Math.round(rd), expresswayKm: Math.round(hw), sel48Edges: sel, hsrEdges: hsrN };
}
export function run(seed: number, a48: boolean, years: number[]) { const g = makeGame(seed, a48), out: Record<number, ReturnType<typeof railStats>> = {}; const t0 = Date.now(); for (const y of years) { advance(g.sim, g.w, 12 * (y - yearOf(g.sim))); out[y] = railStats(g.sim); } return { out, sec: (Date.now() - t0) / 1000 }; }
