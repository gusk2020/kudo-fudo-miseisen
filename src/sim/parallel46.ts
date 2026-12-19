/**
 * Stage 46 (item 3): a second structure beside a bridge or tunnel that already stands.
 *
 * Where a fixed link exists (a strait bridge, a sea / lake tunnel, a lake bridge), the hard part -- proving the crossing can be made at all -- is done. A railway, an expressway, a
 * 新幹線 or a road beside it is a parallel bridge or a second bore: cheaper (PARALLEL46_COST of a new crossing), quicker (PARALLEL46_TIME of its building time), and possible with a
 * little less technology than a first crossing needs (the reach is PARALLEL46_REACH times the year's own). It is planned once a year, by demand on the existing structure, and kept
 * apart from the ferry-replacing crossing planner (crossing.ts): nothing here creates a link across water that has none, so the Stage 43 restraint on new island links under
 * 空路重視 / 海路重視 is untouched -- and nothing here is damped by that restraint either, because building beside what exists is a different decision.
 *
 * The companion is an edge of its own (its mode and standard), between the same two nodes as the structure it runs beside, along the same cells: the map draws the two side by side
 * (render/roads.ts sharedSide), the ledger and the layers see two edges, and a save stores two ordinary edges and one ordinary project. Pure rules; no place names.
 */
import { mayScheduleServiceFor, railMainlineOpen } from "./rules1800";
import { RAIL_UNIT, UNIT, createProject, facCost } from "./planning";
import { carryOver, ensureAccess, railApproach } from "./crossing";
import { RAIL_FROM_ROAD, sidePops } from "./waterlink";
import { capacityOf } from "./demand";
import { ev, yearOf } from "./engine";
import { netRemoved, newEdgeDefaults, newId, pushHist } from "./network";
import { techAt, waterTechAt } from "./tech";
import { modeOf, type Mode, type SimEdge, type SimProject, type SimState, type Standard } from "./types";
import type { World } from "./world";

export const PARALLEL46_TAG = "【併設】";
/** A parallel structure costs this share of a new crossing of the same length, is built in this share of the time, and may be this many times longer than the year's reach. */
export const PARALLEL46_COST = 0.45, PARALLEL46_TIME = 0.5, PARALLEL46_REACH = 1.5;
/** At most this many started a year, this many building at once, and the same structure and kind are not tried again within COOLING years of an abandoned attempt. */
/** A companion is funded ahead of ordinary new lines (its crossing is already proven): its priority starts here. */
export const PARALLEL46_PRIORITY = 40;
export const PARALLEL46_STARTS = 2, PARALLEL46_ACTIVE = 3, PARALLEL46_COOLING = 8, PARALLEL46_FUND = 0.6;
/** The demand that makes each kind worth building: the existing structure's load (traffic over capacity) must reach this, scaled by the era's will. */
export const PARALLEL46_BAR: Record<Kind46p, number> = { rail: 0.35, expressway: 0.55, hsr: 0.5, road: 0.25 };
/** A 新幹線 beside a railway structure not before this year (and only when the era wants high-speed transport). */
export const PARALLEL46_HSR_YEAR = 1960, PARALLEL46_HSR_DIAL = 0.4;
/** A pair of structures belongs together when both their ends are within this distance of each other. */
export const PARALLEL46_NEAR_KM = 25;

export type Kind46p = "rail" | "expressway" | "hsr" | "road";
export const KIND46P_LABEL: Record<Kind46p, string> = { rail: "鉄道", expressway: "高速道路", hsr: "新幹線", road: "道路" };
const ACTIVE = new Set(["concept", "planned", "building", "suspended"]);
const spec: Record<Kind46p, { mode: Mode; std: Standard }> = { rail: { mode: "rail", std: "standard" }, expressway: { mode: "road", std: "highgrade" }, hsr: { mode: "rail", std: "highgrade" }, road: { mode: "road", std: "standard" } };

/** A structure built by this module (it is never itself the base of another companion: the crossing is one place, whatever stands at it). */
export const isCompanion46 = (e: SimEdge) => /併設\)$/.test(e.facilityName ?? "");
export const isParallel46 = (p: SimProject) => p.reason.startsWith(PARALLEL46_TAG);
const plain = (e: SimEdge) => (e.facilityName ?? "").replace(/^[a-z-]+:/, "");
/** The fixed links that stand (built, open) and are true crossings of water: a strait / sea link (`link:`) or a lake bridge. */
export function standingLinks(sim: SimState): SimEdge[] {
  return Object.values(sim.edges).filter((e) => (e.facility === "bridge" || e.facility === "tunnel") && e.built >= 1 && e.state === "open" && e.cells.length >= 2 && /^(link|bridge):/.test(e.facilityName ?? "") && !isCompanion46(e));
}
/** The other structures (built, or under a live project) whose two ends lie by this one's: they cross at the same place. */
export interface Ctx46 { live: Set<string>; structs: SimEdge[] }
/** What `companions` needs from the whole network, taken once per yearly decision instead of once per standing structure (Stage 48, Issue #20: the same answers, a few percent of a game's time). */
export function ctx46(sim: SimState): Ctx46 {
  const live = new Set<string>(); for (const p of Object.values(sim.projects)) if (ACTIVE.has(p.status)) for (const id of p.edgeIds) live.add(id);
  return { live, structs: Object.values(sim.edges).filter((e) => (e.facility === "bridge" || e.facility === "tunnel") && e.cells.length >= 2 && (e.built >= 1 ? e.state !== "lost" : live.has(e.id))) };
}
export function companions(sim: SimState, w: World, link: SimEdge, ctx: Ctx46 = ctx46(sim)): SimEdge[] {
  const near = (x: number, y: number) => Math.hypot(w.cellPos(x)[0] - w.cellPos(y)[0], w.cellPos(x)[1] - w.cellPos(y)[1]) <= PARALLEL46_NEAR_KM;
  const a = link.cells[0], b = link.cells[link.cells.length - 1];
  return ctx.structs.filter((e) => e.id !== link.id && ((near(e.cells[0], a) && near(e.cells[e.cells.length - 1], b)) || (near(e.cells[0], b) && near(e.cells[e.cells.length - 1], a))));
}
/** Which kinds are still missing beside this structure (by what stands, and what is building, at the same crossing). */
export function missingKinds(sim: SimState, w: World, link: SimEdge, ctx?: Ctx46): Kind46p[] {
  const all = [link, ...companions(sim, w, link, ctx)], has = (m: Mode, hi: boolean) => all.some((e) => modeOf(e) === m && (hi ? e.standard === "highgrade" : true));
  const out: Kind46p[] = [];
  if (modeOf(link) === "road") { if (!has("rail", false)) out.push("rail"); if (!has("road", true)) out.push("expressway"); }
  else { if (!has("rail", true)) out.push("hsr"); if (!has("road", false)) out.push("road"); }
  return out;
}
/** The price of a parallel structure of this kind beside this link (a share of what the same crossing would cost new). */
export function parallelCost(sim: SimState, link: SimEdge, kind: Kind46p): number {
  const { mode, std } = spec[kind], unit = mode === "rail" ? RAIL_UNIT[std] : UNIT[std], span = link.lengthKm;
  return PARALLEL46_COST * span * facCost({ facility: link.facility, facilityName: "link:", curv: 0 } as SimEdge, sim) * unit * (1 + span / (link.facility === "bridge" ? 15 : 40));
}
/** The year's technology allows a parallel structure this long (with the PARALLEL46_REACH margin: the crossing is already proven). */
export function parallelTechOk(sim: SimState, link: SimEdge, y: number): boolean {
  if (!sim.tech) return true; const now = techAt(sim.tech.k, y), reach = link.facility === "bridge" ? now.bridgeKm : sim.tech.wk !== undefined ? waterTechAt(sim.tech.wk, y).reachKm : now.tunnelKm;
  return link.lengthKm <= PARALLEL46_REACH * Math.max(reach, 1);
}
const loadOf = (e: SimEdge) => (e.through + e.local + 0.4 * e.freight) / capacityOf(e);
/** The era allows this kind at all this year. */
function eraOk(sim: SimState, kind: Kind46p, y: number): boolean {
  const r18 = !!sim.rules1800;
  if (kind === "rail") return r18 ? railMainlineOpen(sim, y) : y >= 1872;
  if (kind === "road") return r18 ? mayScheduleServiceFor(sim, "car", y) : y >= 1910;
  if (kind === "expressway") return r18 ? mayScheduleServiceFor(sim, "expressway", y) : y >= 1955;
  return y >= PARALLEL46_HSR_YEAR && sim.dials.hsr >= PARALLEL46_HSR_DIAL;
}
export interface Eval46p { ok: boolean; why: string; cost?: number; score?: number; bar?: number; need?: number }
/** Whether a parallel structure of this kind is worth starting beside this link this year (the planner's whole test, kept apart so a test can ask it). */
export function evalParallel(sim: SimState, w: World, link: SimEdge, kind: Kind46p, y: number): Eval46p {
  if (!eraOk(sim, kind, y)) return { ok: false, why: "era" };
  if (!parallelTechOk(sim, link, y)) return { ok: false, why: "tech" };
  const recent = Object.values(sim.projects).some((p) => isParallel46(p) && p.reason.includes(`#${link.id}:${kind}`) && (ACTIVE.has(p.status) || y - (sim.startYear + Math.floor(p.statusSince / 12)) < PARALLEL46_COOLING));
  if (recent) return { ok: false, why: "recent" };
  const dl = sim.dials, { mode } = spec[kind], cost = parallelCost(sim, link, kind);
  // demand: the traffic on the structure itself (a railway sees RAIL_FROM_ROAD of a road's), helped by the people on the two shores
  const [pa, pb] = sidePops(sim, w, link.cells[0], link.cells[link.cells.length - 1]), people = Math.min(pa, pb) / Math.max(1, 3500 * link.lengthKm);
  const load = loadOf(link) * (modeOf(link) !== mode ? RAIL_FROM_ROAD : 1), will = mode === "rail" ? dl.railBuild * (kind === "hsr" ? 0.6 + 0.4 * dl.hsr : 1) : dl.hwyBuild * (kind === "expressway" ? 0.6 + 0.4 * dl.hsr : 1);
  const score = (Math.min(2, load) + 0.3 * Math.min(1, people)) * will, bar = PARALLEL46_BAR[kind];
  const tm = PARALLEL46_TIME * (sim.tech ? techAt(sim.tech.k, y).timeMult : 1), months = Math.max(12, link.lengthKm * 0.8) * tm, need = cost / Math.max(1, months);
  const pool = sim.macro.budgetBu * (mode === "road" ? dl.roadShare * dl.austerity : 1 - dl.roadShare) * (mode === "road" ? 0.2 : 0.6);
  if (need > PARALLEL46_FUND * pool) return { ok: false, why: "funds", cost, score, bar, need };
  return score >= bar ? { ok: true, why: "ok", cost, score, bar, need } : { ok: false, why: "score", cost, score, bar, need };
}
/** One year's decision (Stage 46 games). Returns the projects started. */
export function planParallel46(sim: SimState, w: World, y: number): SimProject[] {
  if (!sim.s46) return [];
  const live = Object.values(sim.projects).filter((p) => isParallel46(p) && ACTIVE.has(p.status)).length; if (live >= PARALLEL46_ACTIVE) return [];
  const cands: { link: SimEdge; kind: Kind46p; ev: Eval46p }[] = [];
  const cx = ctx46(sim); for (const link of standingLinks(sim)) for (const kind of missingKinds(sim, w, link, cx)) { const e = evalParallel(sim, w, link, kind, y); if (e.ok) cands.push({ link, kind, ev: e }); }
  cands.sort((p, q) => q.ev.score! / q.ev.bar! - p.ev.score! / p.ev.bar! || (p.link.id < q.link.id ? -1 : p.link.id > q.link.id ? 1 : p.kind < q.kind ? -1 : 1));
  const out: SimProject[] = [], used = new Set<string>();   // one companion per structure per year (also across a second call in the same year)
  for (const p of Object.values(sim.projects)) if (isParallel46(p) && sim.startYear + Math.floor(p.startMonth / 12) === y) { const id = p.reason.match(/#([^:]+):/)?.[1]; if (id) used.add(id); }
  for (const c of cands) {
    if (out.length >= PARALLEL46_STARTS || live + out.length >= PARALLEL46_ACTIVE) break;
    if (used.has(c.link.id)) continue;   // one companion per structure per year
    const p = startParallel(sim, w, c.link, c.kind, c.ev.cost!, c.ev.score!); if (p) { out.push(p); used.add(c.link.id); }
  }
  return out;
}
/** Starts a parallel structure (also called by tests and by the UI's own check). Returns null when the two ends cannot be joined to that mode's network. */
export function startParallel(sim: SimState, w: World, link: SimEdge, kind: Kind46p, cost: number, score: number): SimProject | null {
  const { mode, std } = spec[kind], rail = mode === "rail", ca = link.cells[0], cb = link.cells[link.cells.length - 1], y = yearOf(sim);
  type Ap = NonNullable<ReturnType<typeof railApproach>>; let apA: Ap | null = { created: [], chain: [], km: 0 }, apB: Ap | null = apA;
  if (rail && modeOf(link) !== "rail") { apA = railApproach(sim, w, ca, true, y, cb); apB = railApproach(sim, w, cb, false, y, ca); if (!apA || !apB) { for (const ap of [apA, apB]) if (ap) for (const id of ap.created) delete sim.edges[id]; netRemoved(sim); return null; } }
  if (!rail && modeOf(link) === "rail") { ensureAccess(sim, w, ca); ensureAccess(sim, w, cb); }
  const id = newId(sim, "edge"), name = plain(link), tail = link.facility === "bridge" ? "橋" : "トンネル";
  const e: SimEdge = { ...newEdgeDefaults(), id, a: link.a, b: link.b, cells: [...link.cells], lengthKm: link.lengthKm, surface: "paved", quality: 92, built: 0, open: false, state: "closed", standard: std, maxGradePct: Math.min(link.maxGradePct, 2), builtMonth: null, region: link.region, facility: link.facility, facilityName: `link:${name}(${KIND46P_LABEL[kind]}併設)`, ...(rail ? { mode: "rail" as const, op: link.op ?? "jnr" } : {}) };
  sim.edges[id] = e;
  const edgeIds = [id, ...apA!.created, ...apB!.created], chain = [...apA!.chain, { edgeId: id, dir: 1 as const }, ...apB!.chain];
  const joins = chain.every((x, i) => { if (i === 0) return true; const q = chain[i - 1], pe = sim.edges[q.edgeId], ce = sim.edges[x.edgeId]; return !!pe && !!ce && (q.dir === 1 ? pe.b : pe.a) === (x.dir === 1 ? ce.a : ce.b); });
  if (!joins) { for (const eid of edgeIds) delete sim.edges[eid]; netRemoved(sim); return null; }
  const apKm = apA!.km + apB!.km, total = cost + apKm * RAIL_UNIT.standard, how = link.facility === "bridge" ? "横に並べて架ける" : "並列の坑道を掘る";
  const reason = `${PARALLEL46_TAG}${name}に${KIND46P_LABEL[kind]}を併設(#${link.id}:${kind})。既存の${tail}(${Math.round(link.lengthKm)}km・利用${Math.round(loadOf(link) * 100)}%)の${how}ので、新しい横断より安く早い`;
  const p = createProject(sim, "new", "JP", link.a, link.b, edgeIds, chain, total, reason, PARALLEL46_PRIORITY + 10 * Math.min(2, score)); if (rail) { p.mode = "rail"; p.op = e.op; }
  pushHist(sim, link, `${KIND46P_LABEL[kind]}の併設を計画`);
  ev(sim, "crossing", `併設計画: ${name}に${KIND46P_LABEL[kind]}`, `${reason}(工費の目安${total.toFixed(1)}${apKm ? `、取付線${Math.round(apKm)}kmを含む` : ""})`, { project: p.id, edge: id });
  return p;
}
/** A parallel structure has opened: recorded on both structures; a railway (or road) ferry that still ran at the same ports hands its routes over, as at any new link. */
export function finishParallel46(sim: SimState, w: World, p: SimProject): void {
  const e = sim.edges[p.edgeIds[0]]; if (!e) return; const kind = (p.reason.match(/#[^:]+:(\w+)\)/)?.[1] ?? "road") as Kind46p, base = sim.edges[p.reason.match(/#([^:]+):/)?.[1] ?? ""];
  const moved = carryOver(sim, w, e);
  if (base) pushHist(sim, base, `${KIND46P_LABEL[kind]}を併設(${plain(e)})`);
  pushHist(sim, e, `${base ? plain(base) : ""}に併設して開通`);
  ev(sim, "open", `併設が開通: ${plain(e)}`, `${p.reason}${moved ? `。連絡船の${moved}路線を付け替えた` : ""}`, { project: p.id, edge: e.id });
}
/**
 * The map's side-by-side rule (render/roads.ts): structures that share a cell of the same bridge or tunnel are spread across it, roads first, then railways, the lower standard
 * outside, so each can be read (a road and a railway, Stage 23; Stage 46 adds an expressway, a 新幹線 and more than two at once). The value is the offset in widths (+-0.5 for two).
 * Only built, open structures, and only where they differ in mode or standard (two identical roads are not told apart by a gap).
 */
export function sideOffsets46(edges: SimEdge[]): Map<string, number> {
  const byCell = new Map<number, SimEdge[]>(), out = new Map<string, number>(), seen = new Map<string, number>();
  for (const e of edges) if ((e.facility === "bridge" || e.facility === "tunnel") && e.built >= 1 && e.state === "open") for (const c of e.cells) { const l = byCell.get(c); if (l) { if (!l.includes(e)) l.push(e); } else byCell.set(c, [e]); }
  const ord = (x: SimEdge) => (modeOf(x) === "rail" ? 2 : 0) + (x.standard === "highgrade" ? 1 : 0);
  for (const l of byCell.values()) if (l.length > 1) for (const fac of ["bridge", "tunnel"] as const) {
    const g = l.filter((x) => x.facility === fac).sort((p, q) => ord(p) - ord(q) || (p.id < q.id ? -1 : 1));
    if (g.length < 2 || !g.some((x) => ord(x) !== ord(g[0]))) continue;
    g.forEach((x, i) => { if ((seen.get(x.id) ?? 0) >= g.length) return; seen.set(x.id, g.length); out.set(x.id, (g.length - 1) / 2 - i); });
  }
  return out;
}
