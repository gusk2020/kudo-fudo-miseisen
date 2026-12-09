/**
 * Stage 44 (items 7, 9): what a DRAWN special route may do that the planner may not.
 *  - item 9: a special route drawn over a peninsula or islands may cross water (or reach across a lake) with ONE bridge or tunnel up to 1.5x the longest the era's
 *    technology builds as a single facility: 1.5 x techAt(k).bridgeKm for a bridge, 1.5 x the undersea reach (waterTechAt(wk), or the land tunnel length in a game
 *    without the water rule) for a tunnel. It is per facility (one water gap), never "1.5x the route's length". The crossing is opened with the route by the
 *    ceremony (the special route's rule), not planned: the country's ordinary building rules (crossing.ts / islandlink37.ts) are untouched.
 *  - item 7: a BRANCH -- a new special route (the next symbol) that starts on an existing one; each route stays one stroke (special41.ts), the branch records its trunk.
 * Only games made from Stage 44 on (`sim.s44`); older games keep their rules.
 */
import type { Vec } from "../core/types";
import { nearestLandCell } from "./ceremony";
import { designate, ev } from "./engine";
import { nearTown } from "./ferry";
import { buildIndex, layPath, newEdgeDefaults, newId, nodeAtCell } from "./network";
import { canBuildNext, specialFullNameFor, specialMode, specialOfficialFor, specialRoutes, strokeCheck } from "./special41";
import { designateSpecial, specialLay } from "./special45";
import { reviewTrack45 } from "./jnr45";
import { shoreAnchors } from "./straits";
import { techAt, waterTechAt } from "./tech";
import type { RouteEdgeRef, SimEdge, SimState } from "./types";
import { pathfind, type World } from "./world";

export const SPECIAL_LINK_FACTOR = 1.5;
const yearOf = (sim: SimState) => sim.startYear + Math.floor(sim.month / 12);
/** The longest single bridge / tunnel a drawn special route may open in `year` (km). */
export function specialLinkCap(sim: SimState, year = yearOf(sim)): { bridgeKm: number; tunnelKm: number } {
  const k = sim.tech?.k ?? 2, t = techAt(k, year), reach = sim.tech?.wk !== undefined ? waterTechAt(sim.tech.wk, year).reachKm : t.tunnelKm;
  return { bridgeKm: Math.round(SPECIAL_LINK_FACTOR * t.bridgeKm * 10) / 10, tunnelKm: Math.round(SPECIAL_LINK_FACTOR * reach * 10) / 10 };
}
export interface SpecialCross { a: number; b: number; km: number; fac: "bridge" | "tunnel" }
/** The crossing between two shores (cells on two land masses): the nearest shore pair, and the structure the cap allows (a bridge when it reaches, else a tunnel); null when too wide. */
export function specialCross(sim: SimState, w: World, from: number, to: number): SpecialCross | null {
  const an = shoreAnchors(w, from, to); if (!an) return null; const cap = specialLinkCap(sim);
  const fac = an.km <= cap.bridgeKm ? "bridge" : an.km <= cap.tunnelKm ? "tunnel" : null; return fac ? { a: an.a, b: an.b, km: an.km, fac } : null;
}
/** Open the crossing as a section of road (built at once, like the rest of a special route). Returns its chain entry. */
export function openSpecialCross(sim: SimState, w: World, x: SpecialCross, label: string): RouteEdgeRef {
  const idx = buildIndex(sim, specialMode(sim)), a = nodeAtCell(sim, w, idx, x.a, "junction"), b = nodeAtCell(sim, w, idx, x.b, "junction"), id = newId(sim, "edge"), pa = w.cellPos(x.a), pb = w.cellPos(x.b);
  const na = (w.cityByCell.get(x.a)?.name ?? nearTown(w, x.a) ?? "").replace(/市$/, ""), nb = (w.cityByCell.get(x.b)?.name ?? nearTown(w, x.b) ?? "").replace(/市$/, "");
  const e: SimEdge = { ...newEdgeDefaults(), id, a, b, cells: [x.a, x.b], lengthKm: Math.round(Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) * 10) / 10, surface: "paved", quality: 80, built: 1, open: true, state: "open", standard: "standard", maxGradePct: 1, builtMonth: sim.month, region: w.prefOf(x.a) ?? w.prefOf(x.b) ?? "", facility: x.fac, facilityName: `link:${na}〜${nb}${x.fac === "bridge" ? "大橋" : "海底トンネル"}` } as SimEdge;
  if (sim.jnr45) { e.mode = "rail"; e.op = "jnr"; }   // Stage 45: a 国鉄特殊線 crosses the water by a railway bridge / undersea tunnel
  sim.edges[id] = e;
  ev(sim, "ceremony", `${label}: ${na}〜${nb}の${x.fac === "bridge" ? "橋" : "海底トンネル"}(${x.km}km)を開通`, `特殊号線の特例: 単独の橋・トンネルは、その年の技術の1.5倍(橋${specialLinkCap(sim).bridgeKm}km・トンネル${specialLinkCap(sim).tunnelKm}km)まで。ほかの道路の建設規則は変わらない`, {});
  return { edgeId: id, dir: 1 };
}
/** A drawn line cut into the land it runs over: per land mass a run of cells (in drawing order), and between two runs the crossing. null + reason when a gap is too wide. */
export function crossRuns(sim: SimState, w: World, drawn: Vec[], start: number): { runs: number[][]; cross: SpecialCross[] } | { reason: string } {
  const runs: number[][] = [[start]], cross: SpecialCross[] = [];
  for (const p of drawn) {
    const k = nearestLandCell(w, p, () => true); if (k < 0) continue; const cur = runs[runs.length - 1], last = cur[cur.length - 1];
    if (w.lm[k] === w.lm[last]) { if (k !== last) cur.push(k); continue; }
    const x = specialCross(sim, w, last, k); if (!x) { const an = shoreAnchors(w, last, k), cap = specialLinkCap(sim); return { reason: `海・湖が広すぎます(${an ? an.km : "?"}km)。特殊号線の橋は${cap.bridgeKm}km・トンネルは${cap.tunnelKm}kmまでです(今の技術の1.5倍)` }; }
    cur.push(x.a); cross.push(x); runs.push([x.b, k].filter((c, i, a) => a.indexOf(c) === i));
  }
  return { runs, cross };
}
/** Lay one land run (vias in drawing order) as road; returns the chain. */
export function layRun(sim: SimState, w: World, run: number[], bias?: (k: number) => number): RouteEdgeRef[] | null {
  const M = specialMode(sim), roadCells = buildIndex(sim, M).roadCells, cells: number[] = [run[0]]; let cur = run[0];
  for (const to of run.slice(1)) { if (to === cur) continue; const seg = pathfind(w, cur, to, { bias, margin: 18, roadCells }); if (!seg) return null; for (const k of seg) if (cells[cells.length - 1] !== k) cells.push(k); cur = to; }
  if (cells.length < 2) return [];
  return layPath(sim, w, cells, { facilities: w.land12, open: true, surface: "gravel", quality: 50, built: 1, month: sim.month, ...specialLay(sim) }).chain;   // (Stage 45: a rail-first game lays its special lines as railways)
}
export interface BranchResult { ok: boolean; reason: string; sym: string | null; routeId: string | null; newKm: number; crossings: number }
/** Item 7: a branch from the special route `from`: the next special symbol, a route of its own starting on `from`. Tried on a copy first; the game is untouched unless it works. */
export function performBranch(sim: SimState, w: World, from: string, drawn: Vec[]): BranchResult { const t = applyBranch(JSON.parse(JSON.stringify(sim)) as SimState, w, from, drawn); return t.ok ? applyBranch(sim, w, from, drawn) : t; }
export function applyBranch(sim: SimState, w: World, from: string, drawn: Vec[]): BranchResult {
  const no = (reason: string): BranchResult => ({ ok: false, reason, sym: null, routeId: null, newKm: 0, crossings: 0 });
  const trunk = specialRoutes(sim)[from]; if (!trunk || !trunk.active) return no("分岐元の特殊号線がありません"); const gate = canBuildNext(sim); if (!gate.ok || !gate.sym) return no(gate.reason || "新しい特殊号線は作れません");
  if (drawn.length < 2) return no("線が短すぎます");
  const cells = trunk.edges.flatMap((r) => sim.edges[r.edgeId]?.cells ?? []).filter((k) => w.t.land[k] === 1); let start = -1, bd = Infinity; for (const k of cells) { const q = w.cellPos(k), d = Math.hypot(q[0] - drawn[0][0], q[1] - drawn[0][1]); if (d < bd) { bd = d; start = k; } }
  if (start < 0 || bd > 45) return no(`${specialFullNameFor(sim, from)}の近くから描き始めてください`);
  const cr = sim.s44 ? crossRuns(sim, w, drawn.slice(1), start) : null; if (cr && "reason" in cr) return no(cr.reason);
  const runs = cr ? cr.runs : [[start, ...drawn.slice(1).map((p) => nearestLandCell(w, p, (k) => w.lm[k] === w.lm[start])).filter((k) => k >= 0)]], cross = cr ? cr.cross : [];
  const before = new Set(Object.keys(sim.edges)), have = new Set(trunk.edges.map((r) => r.edgeId)), chain: RouteEdgeRef[] = [];
  for (let i = 0; i < runs.length; i++) { const c = layRun(sim, w, runs[i]); if (!c) return no("経路を作れません(山・海・湖で分断されています。描き直してください)"); chain.push(...c); if (cross[i]) chain.push(openSpecialCross(sim, w, cross[i], `${specialFullNameFor(sim, gate.sym)}(${specialFullNameFor(sim, from)}の支線)`)); }
  const own = chain.filter((r) => !have.has(r.edgeId)); if (!own.length) return no("分岐する区間がありません(すでに路線の上です)");
  const st = strokeCheck(own.map((r) => sim.edges[r.edgeId]).filter((e): e is SimEdge => !!e)); if (!st.ok) return no(st.reason);
  const sp = designateSpecial(sim, own, gate.sym, `${specialFullNameFor(sim, from)}の支線`, `特殊号線の分岐(${specialFullNameFor(sim, from)}から)`); if (!sp) return no("路線にできません"); (sp as typeof sp & { branchOf?: string }).branchOf = from;
  let newKm = 0; for (const r of own) if (!before.has(r.edgeId)) newKm += sim.edges[r.edgeId]?.lengthKm ?? 0;
  ev(sim, "ceremony", `${specialOfficialFor(sim, gate.sym)}が開通(${specialOfficialFor(sim, from)}からの分岐・新設${Math.round(newKm)}km)`, `特殊号線の支線。分岐元: ${specialFullNameFor(sim, from)}`, { route: sp.id });
  reviewTrack45(sim, yearOf(sim));
  return { ok: true, reason: "", sym: gate.sym, routeId: sp.id, newKm: Math.round(newKm), crossings: cross.length };
}

/** Stage 44 (10): from 2500, in a game whose stance NOW is road priority (修文), the sea's depth no longer stops a crossing: the cap that stands for it
 *  (no undersea tunnel planned across water wider than PLAN_WATER_TUNNEL_MAX_KM -- the model has no seabed depths; that cap is the depth rule) is lifted. Reach (the era's
 *  technology), cost, demand and funds still decide, as everywhere else; air / sea priority keeps its own restraint (Stage 43). Only the planner's rule changes. */
export const DEEP_SEA_FROM = 2500;
export function deepSeaOk(sim: SimState, year: number): boolean { return !!sim.s44 && year >= DEEP_SEA_FROM && sim.kaigen?.eras[sim.kaigen.eras.length - 1]?.stance === "shubun"; }
