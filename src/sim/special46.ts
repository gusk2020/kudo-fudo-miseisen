/**
 * Stage 46 (Issue #103): SPECIAL LINES, relaxed. Only games made with `sim.s46` (new 1800 games from Stage 46 on); every older game keeps its own rules.
 *
 *  (1) The ceremony opens a special line AT ONCE. The country puts everything into it: every section is finished on the day (built 100 %, open), any section it shares that was still being
 *      built is finished too, and the works cost is not taken from the bank in one go (no negative balance is possible) but owed to the national construction pool, which pays it back
 *      before the country's other national works get money (`cer46Debt`; engine.ts). An unfinished previous special line never blocks the next one: its unfinished works are stopped
 *      (terminate46: the works become 未成線, the sections already open stay, the history says so) and the next symbol is drawn.
 *  (2) The drawing rule: the line must PASS (come within SEAT_PASS46_KM of) the capital AND at least one sub-capital (it joins the capital to a sub-capital). Two sub-capitals: one,
 *      the other, or both. The palace never needs to be passed. The strokes may be drawn in any order and direction, may overlap, double back, loop or twist in a small area, and may share bridges / tunnels; gaps between them are
 *      closed automatically (over land up to GAP46_MAX_KM, over water by one bridge / tunnel within the special line's x1.5 cap, else by a ferry within the ferry range). A piece that cannot
 *      reasonably be joined is NOT built and is named with the reason -- the line is never reported as complete when it is not.
 *      The finished line is ONE route: its sections are kept as one continuous walk over the whole network that was drawn (a branch or a stretch drawn twice is walked there and back),
 *      so every rule of a route elsewhere in the game (a continuous chain, the number register, the ledger) holds unchanged.
 */
import type { Vec } from "../core/types";
import { lineDist, nearestLandCell } from "./ceremony";
import { DEFAULT_CAPITAL, prefOfSeat } from "../core/seat";
import { FICTION45, TRACK45 } from "./track45";
import { TECH_K, WATER_K } from "./tech";
import { ERA, eraLabel } from "./types";
import { ERAS, eraKeyOf } from "./eras";
import { homeCity, subCity } from "./ceremony";
import { designate, ev, routeOfficial } from "./engine";
import { makeFerryAt, maxFerryKm, nearTown } from "./ferry";
import { buildIndex, layPath, nodeSplitAt, setEdgeState } from "./network";
import { lastSpecial, nextSpecial, routeComplete, specialFullNameFor, specialMode, specialOfficialFor, specialRoutes } from "./special41";
import { openSpecialCross, specialCross, specialLinkCap } from "./special44";
import { designateSpecial, specialLay } from "./special45";
import { reviewTrack45 } from "./jnr45";
import { shoreAnchors } from "./straits";
import { modeOf, type Mode, type RouteEdgeRef, type SimEdge, type SimRoute, type SimState } from "./types";
import { cellDistKm, pathfind, type World } from "./world";

export const SEAT_PASS46_KM = 20;          // passing a seat = some part of the finished line within 20 km of it (the old SEAT_NEAR_KM)
export const SEAT_REACH46_KM = 45;         // a drawn end this close to a seat is joined on to it (the snapping distance of a finger)
export const GAP46_MAX_KM = 150;           // the longest land gap closed automatically between two drawn pieces
export const GAP46_DETOUR = 2.2;           // ... and only if the road it takes is at most this many times the straight distance (+20 km): a gap across a mountain wall is not "closed"
export const STEP46_KM = 18;               // resampling of a stroke
export const OFFLAND46_KM = 40;            // a point further than this from land (in open sea) is not a waypoint
export const CER46_DEBT_SHARE = 0.6;       // the share of the national construction pool that repays the ceremony each month (the rest goes on funding national works)
export const CER46_MAX_DEBT_BU = 400;      // the ceremony's bill is capped (bu): the country never owes more than this for its special lines

export const s46 = (sim: Pick<SimState, "s46"> | null | undefined) => !!sim?.s46;
export type Kind46 = "new" | "extend" | "branch";
export interface Cross46 { a: number; b: number; km: number; fac: "bridge" | "tunnel" | "ferry" }
export interface Gap46 { where: string; km: number; reason: string }
export interface Seats46 { capital: boolean; sub: boolean; sub2: boolean; palace: boolean; any: boolean; ok: boolean; text: string }
export interface Preview46 {
  ok: boolean; reasons: string[]; cells: number[]; path: Vec[]; lengthKm: number; passes: string[]; maxGradePct: number; endName: string;
  p46: true; kind: Kind46; sym: string | null; from?: string; opening?: true;
  runs: number[][]; cross: Cross46[]; dropped: Gap46[]; filled: { n: number; km: number }; seats: Seats46; note: string;
  segments: { cells: number[]; ferry: boolean }[]; ferries: { from: string; to: string; km: number }[]; to: string;
}
const km = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const strokeKm = (s: Vec[]) => { let t = 0; for (let i = 1; i < s.length; i++) t += km(s[i - 1], s[i]); return t; };

/** The seats a set of cells passes. */
export function seats46(sim: SimState, w: World, cells: Iterable<number>): Seats46 {
  const ps: Vec[] = []; for (const k of cells) ps.push(w.cellPos(k));
  const near = (p: Vec | undefined | null) => !!p && ps.some((q) => km(q, p) <= SEAT_PASS46_KM);
  const home = homeCity(w, sim.capital), s1 = subCity(w, sim.subCapital), s2 = sim.subCapital2 ? subCity(w, sim.subCapital2) : null;
  const capital = near(home?.pos), sub = near(s1?.pos), sub2 = !!s2 && near(s2.pos), palace = near(sim.palace?.pos), any = capital || sub || sub2;
  // the rule: the capital AND at least one sub-capital (a world with no sub-capital needs the capital alone)
  const hasSub = !!s1 || !!s2, ok = capital && (!hasSub || sub || sub2);
  const names = [capital ? `首都(${home!.name})` : "", sub ? `副首都(${s1!.name})` : "", sub2 ? `副首都(${s2!.name})` : ""].filter(Boolean);
  const subNames = [s1?.name, s2?.name].filter(Boolean).join("か");
  const missing = [!capital ? `首都(${home?.name ?? "-"})` : "", hasSub && !sub && !sub2 ? `副首都(${subNames})` : ""].filter(Boolean);
  return { capital, sub, sub2, palace, any, ok, text: ok ? `${names.join("・")}を通る${palace ? "(皇居の近くも通る)" : ""}` : `${missing.join("と")}を通っていません(首都と副首都${s2 ? "のどちらか1か所以上" : ""}の近く${SEAT_PASS46_KM}km以内を通してください)` };
}

/** A stroke as land cells in drawing order (open sea is skipped; each point snapped to the nearest land). */
function strokeCells(w: World, s: Vec[]): number[] {
  const out: number[] = []; let acc = 0;
  const push = (p: Vec) => { const k = nearestLandCell(w, p, () => true); if (k < 0 || km(w.cellPos(k), p) > OFFLAND46_KM) return; if (out[out.length - 1] !== k) out.push(k); };
  push(s[0]); for (let i = 1; i < s.length; i++) { const d = km(s[i - 1], s[i]), n = Math.max(1, Math.ceil(d / STEP46_KM)); for (let j = 1; j <= n; j++) { acc += d / n; if (acc >= STEP46_KM || (i === s.length - 1 && j === n)) { push([s[i - 1][0] + ((s[i][0] - s[i - 1][0]) * j) / n, s[i - 1][1] + ((s[i][1] - s[i - 1][1]) * j) / n]); acc = 0; } } }
  return out;
}
const sameLand = (w: World, a: number, b: number) => w.t.island[a] === w.t.island[b];
let roadCells46: { has(k: number): boolean } | undefined;   // (set while planning: the line runs along the network that is there where it can, as 国道0号 does)
function landPath(w: World, a: number, b: number, bias?: (k: number) => number): number[] | null {
  if (a === b) return [a]; if (!sameLand(w, a, b)) return null; const rc = roadCells46 ? { roadCells: roadCells46 } : {};
  return pathfind(w, a, b, { bias, margin: 18, ...rc }) ?? pathfind(w, a, b, { bias, margin: 40, ...rc });
}
/** The crossing between two cells on different land: one bridge / tunnel within the x1.5 cap, else a ferry within the ferry range. */
function cross46(sim: SimState, w: World, a: number, b: number): Cross46 | null {
  const x = specialCross(sim, w, a, b); if (x) return { a: x.a, b: x.b, km: x.km, fac: x.fac };
  const an = shoreAnchors(w, a, b); if (an && an.km <= maxFerryKm(w)) return { a: an.a, b: an.b, km: an.km, fac: "ferry" };
  return null;
}
interface Graph46 { runs: number[][]; cross: Cross46[] }
/** Union-find over cells. */
class UF { p = new Map<number, number>(); f(x: number): number { let r = x; while (this.p.has(r) && this.p.get(r) !== r) r = this.p.get(r)!; if (!this.p.has(x)) this.p.set(x, x); let c = x; while (c !== r) { const n = this.p.get(c)!; this.p.set(c, r); c = n; } return r; } u(a: number, b: number) { const x = this.f(a), y = this.f(b); if (x !== y) this.p.set(x, y); } }
const cellsOf = (g: Graph46) => { const s = new Set<number>(); for (const r of g.runs) for (const k of r) s.add(k); for (const x of g.cross) { s.add(x.a); s.add(x.b); } return s; };

/**
 * Plan the network the strokes describe: per stroke, its land runs and the crossings between them; then the pieces are joined into one (gaps closed where it is reasonable).
 * `anchor`: cells already on the network the line belongs to (an extension / a branch: the route it starts from) -- the piece that touches it is the main one.
 */
export function plan46(sim: SimState, w: World, strokes: Vec[][], anchor: number[] = []): { g: Graph46; dropped: Gap46[]; filled: { n: number; km: number }; mainCells: Set<number> } {
  const all = strokes.filter((s) => s.length >= 2), drawn = all.flat(), bias = (k: number) => 1 + Math.pow(lineDist(w.cellPos(k), drawn) / 25, 2);
  const g: Graph46 = { runs: [], cross: [] }, dropped: Gap46[] = []; roadCells46 = buildIndex(sim, specialMode(sim)).roadCells;
  try { return planInner(sim, w, all, anchor, bias, g, dropped); } finally { roadCells46 = undefined; }
}
function planInner(sim: SimState, w: World, all: Vec[][], anchor: number[], bias: (k: number) => number, g: Graph46, dropped: Gap46[]): { g: Graph46; dropped: Gap46[]; filled: { n: number; km: number }; mainCells: Set<number> } {
  for (const s of all) {
    const cs = strokeCells(w, s); if (!cs.length) continue; let run: number[] = [cs[0]];
    for (let i = 1; i < cs.length; i++) {
      const a = run[run.length - 1], b = cs[i];
      if (sameLand(w, a, b)) { const p = landPath(w, a, b, bias); if (p) { for (const k of p) if (run[run.length - 1] !== k) run.push(k); continue; } }
      const x = sameLand(w, a, b) ? null : cross46(sim, w, a, b);
      if (x) { const pa = landPath(w, a, x.a, bias), pb = landPath(w, x.b, b, bias); if (pa && pb) { for (const k of pa) if (run[run.length - 1] !== k) run.push(k); g.runs.push(run); g.cross.push(x); run = [...pb]; continue; } }
      g.runs.push(run); run = [b];   // could not go on from here: a new piece (joined below if it can be)
    }
    g.runs.push(run);
  }
  g.runs = g.runs.filter((r) => r.length >= 1);
  // the pieces (components) of what was drawn
  const uf = new UF(); for (const r of g.runs) for (let i = 0; i < r.length; i++) uf.u(r[i], r[Math.max(0, i - 1)]); for (const x of g.cross) uf.u(x.a, x.b);
  const anc = new Set(anchor.filter((k) => w.t.land[k] === 1)); if (anc.size) { const a0 = [...anc][0]; for (const k of anc) uf.u(k, a0); }
  // cells drawn on top of the anchor network join it
  for (const k of cellsOf(g)) if (anc.has(k)) uf.u(k, [...anc][0]);
  const filled = { n: 0, km: 0 };
  const comps = () => { const m = new Map<number, number[]>(); for (const k of [...cellsOf(g), ...anc]) { const r = uf.f(k); (m.get(r) ?? m.set(r, []).get(r)!).push(k); } return m; };
  const seatPos = [homeCity(w, sim.capital)?.pos, subCity(w, sim.subCapital)?.pos, sim.subCapital2 ? subCity(w, sim.subCapital2)?.pos : undefined].filter((p): p is Vec => !!p);
  const score = (cs: number[]) => { let s = 0; for (const p of seatPos) if (cs.some((k) => km(w.cellPos(k), p) <= SEAT_REACH46_KM)) s += 1000; return s + cs.length; };
  for (let guard = 0; guard < 60; guard++) {
    const m = comps(); if (m.size <= 1) break;
    const mainRoot = anc.size ? uf.f([...anc][0]) : [...m.entries()].sort((p, q) => score(q[1]) - score(p[1]))[0][0], main = m.get(mainRoot)!;
    // the nearest other piece to the main one
    let best: { from: number; to: number; d: number; root: number } | null = null;
    for (const [root, cs] of m) { if (root === mainRoot) continue; for (const k of cs) for (const q of main) { const d = cellDistKm(w, k, q); if (!best || d < best.d) best = { from: q, to: k, d, root }; } }
    if (!best) break;
    const piece = m.get(best.root)!, pieceKm = Math.round(piece.length * w.cell), where = nearTown(w, piece[Math.floor(piece.length / 2)]);
    let joined = false, why = "";
    if (sameLand(w, best.from, best.to)) {
      if (best.d > GAP46_MAX_KM) why = `本線から約${Math.round(best.d)}km離れています(自動でつなぐのは${GAP46_MAX_KM}kmまで)`;
      else { const p = landPath(w, best.from, best.to); const L = p ? p.slice(1).reduce((t, k, i) => t + cellDistKm(w, p[i], k), 0) : Infinity;
        if (p && L <= GAP46_DETOUR * best.d + 20) { g.runs.push(p); for (const k of p) uf.u(k, best.from); filled.n++; filled.km += L; joined = true; }
        else why = p ? `つなぐ道が大きく遠回りになります(約${Math.round(L)}km)` : "山・湖で隔てられていて陸路でつなげません"; }
    } else {
      const x = cross46(sim, w, best.from, best.to), pa = x ? landPath(w, best.from, x.a) : null, pb = x ? landPath(w, x.b, best.to) : null;
      if (x && pa && pb) { g.runs.push(pa, pb); g.cross.push(x); for (const k of [...pa, ...pb]) uf.u(k, best.from); uf.u(x.a, x.b); filled.n++; filled.km += x.km; joined = true; }
      else { const an = shoreAnchors(w, best.from, best.to), cap = specialLinkCap(sim); why = `海・湖が広すぎます(${an ? an.km : "?"}km。橋${cap.bridgeKm}km・トンネル${cap.tunnelKm}km・航路${maxFerryKm(w)}kmまで)`; }
    }
    if (!joined) { dropped.push({ where, km: pieceKm, reason: why }); g.runs = g.runs.filter((r) => uf.f(r[0]) !== best!.root); g.cross = g.cross.filter((x) => uf.f(x.a) !== best!.root); for (const k of piece) uf.p.set(k, -1 - k); }
  }
  // a seat the drawing ends near but does not quite reach is joined on (a short road over land)
  const cells = cellsOf(g);
  for (const p of seatPos) {
    if ([...cells].some((k) => km(w.cellPos(k), p) <= SEAT_PASS46_KM)) continue;
    let bk = -1, bd = Infinity; for (const k of cells) { const d = km(w.cellPos(k), p); if (d < bd) { bd = d; bk = k; } }
    if (bk < 0 || bd > SEAT_REACH46_KM) continue; const sc = nearestLandCell(w, p, () => true); if (sc < 0) continue;
    const path = landPath(w, bk, sc); if (path && path.length >= 2) { g.runs.push(path); filled.n++; filled.km += path.slice(1).reduce((t, k, i) => t + cellDistKm(w, path[i], k), 0); for (const k of path) cells.add(k); }
  }
  return { g, dropped, filled: { n: filled.n, km: Math.round(filled.km) }, mainCells: cellsOf(g) };
}

/** Preview: what the strokes would build (nothing is changed). `from` = the special line an extension / branch starts on. */
export function preview46(sim: SimState, w: World, strokes: Vec[][], kind: Kind46 = "new", from?: string): Preview46 {
  const sym = kind === "extend" ? from ?? null : nextSpecial(sim);
  const base: Preview46 = { ok: false, reasons: [], cells: [], path: [], lengthKm: 0, passes: [], maxGradePct: 0, endName: "", p46: true, kind, sym, ...(from ? { from } : {}), runs: [], cross: [], dropped: [], filled: { n: 0, km: 0 }, seats: { capital: false, sub: false, sub2: false, palace: false, any: false, ok: false, text: "" }, note: "", segments: [], ferries: [], to: "" };
  const bad = (r: string): Preview46 => ({ ...base, reasons: [r] });
  if (!s46(sim)) return bad("この版の特殊号線の規則ではありません");
  if (kind !== "extend" && !sym) return bad("特殊路線の記号はすべて使われています");
  const ss = strokes.filter((s) => s.length >= 2); if (!ss.length) return bad("線がありません。描いてください");
  const total = ss.reduce((t, s) => t + strokeKm(s), 0); if (total < 8) return bad(`線が短すぎます(${Math.round(total)}km。8km以上必要)`);
  let anchor: number[] = [];
  if (from) { const r = specialRoutes(sim)[from]; if (!r || !r.active) return bad("その特殊号線はありません(廃止された路線は延長・分岐できません)"); anchor = [...new Set(r.edges.flatMap((x) => sim.edges[x.edgeId]?.cells ?? []))];
    const near = anchor.some((k) => ss.some((s) => s.some((p) => km(w.cellPos(k), p) <= SEAT_REACH46_KM))); if (!near) return bad(`${specialFullNameFor(sim, from)}の近く(${SEAT_REACH46_KM}km以内)から描いてください`); }
  const { g, dropped, filled } = plan46(sim, w, ss, anchor), anc = new Set(anchor);
  const own = cellsOf(g); if (![...own].some((k) => !anc.has(k)) && g.cross.length === 0) return { ...bad(from ? "路線の上をなぞっただけで、新しい区間がありません" : "経路を作れません"), dropped };
  const seats = seats46(sim, w, from ? [...own, ...anc] : own);
  const runs = g.runs.filter((r) => r.length >= 2), segments = [...runs.map((r) => ({ cells: r, ferry: false })), ...g.cross.map((x) => ({ cells: [x.a, x.b], ferry: true }))];
  let L = 0, maxG = 0; for (const r of runs) for (let i = 1; i < r.length; i++) { if (anc.has(r[i]) && anc.has(r[i - 1])) continue; const dk = cellDistKm(w, r[i - 1], r[i]); L += dk; maxG = Math.max(maxG, (Math.abs(w.elevM(r[i]) - w.elevM(r[i - 1])) / (dk * 1000)) * 100); } for (const x of g.cross) L += x.km;
  const passes = [...new Set([...own].map((k) => w.cityByCell.get(k)?.name).filter((n): n is string => !!n))];
  const reasons: string[] = [];
  if (kind === "new" && !seats.ok) reasons.push(seats.text);
  const crossTxt = g.cross.length ? `橋・トンネル・航路${g.cross.length}か所(${g.cross.map((x) => `${x.fac === "bridge" ? "橋" : x.fac === "tunnel" ? "トンネル" : "航路"}${x.km}km`).join("・")})` : "";
  const note = [kind === "new" ? seats.text : "", filled.n ? `途切れた所を${filled.n}か所自動でつなぎます(約${filled.km}km)` : "", crossTxt, dropped.length ? `つながらない部分${dropped.length}か所は開通しません: ${dropped.map((d) => `${d.where}付近(約${d.km}km)…${d.reason}`).join(" / ")}` : ""].filter(Boolean).join("。");
  const allCells = runs.flat();
  return { ...base, ok: reasons.length === 0 && runs.length + g.cross.length > 0, reasons, cells: allCells, path: allCells.map((k) => w.cellPos(k)), lengthKm: Math.round(L), passes, maxGradePct: Math.round(maxG * 10) / 10, endName: passes[passes.length - 1] ?? "", runs, cross: g.cross, dropped, filled, seats, note, segments, ferries: g.cross.filter((x) => x.fac === "ferry").map((x) => ({ from: nearTown(w, x.a), to: nearTown(w, x.b), km: x.km })), to: "" };
}

/**
 * One continuous walk over a set of sections (each at least once): an Euler walk where the sections allow one, otherwise the fewest repeated sections that make one (odd places are paired
 * by the shortest way between them over the line itself). null when the sections are not connected.
 */
export function coverWalk(sim: SimState, ids: string[], prefer?: string): RouteEdgeRef[] | null {
  const es = [...new Set(ids)].map((id) => sim.edges[id]).filter((e): e is SimEdge => !!e && e.a !== e.b); if (!es.length) return null;
  const adj = new Map<string, { id: string; to: string; len: number }[]>(); const add = (x: string, y: string, id: string, len: number) => (adj.get(x) ?? adj.set(x, []).get(x)!).push({ id, to: y, len });
  for (const e of es) { add(e.a, e.b, e.id, e.lengthKm); add(e.b, e.a, e.id, e.lengthKm); }
  { const seen = new Set<string>([es[0].a]), st = [es[0].a]; while (st.length) { const x = st.pop()!; for (const n of adj.get(x)!) if (!seen.has(n.to)) { seen.add(n.to); st.push(n.to); } } if (seen.size !== adj.size) return null; }
  const inst: { id: string; a: string; b: string }[] = es.map((e) => ({ id: e.id, a: e.a, b: e.b }));
  const deg = new Map<string, number>(); for (const x of inst) { deg.set(x.a, (deg.get(x.a) ?? 0) + 1); deg.set(x.b, (deg.get(x.b) ?? 0) + 1); }
  const odd = () => [...deg].filter(([, d]) => d % 2).map(([n]) => n).sort();
  const dijkstra = (s: string) => { const d = new Map<string, number>([[s, 0]]), pv = new Map<string, { n: string; id: string }>(), q: [number, string][] = [[0, s]], done = new Set<string>();
    while (q.length) { q.sort((p, r) => p[0] - r[0]); const [dd, x] = q.shift()!; if (done.has(x)) continue; done.add(x); for (const n of adj.get(x)!) { const nd = dd + n.len; if (nd < (d.get(n.to) ?? Infinity)) { d.set(n.to, nd); pv.set(n.to, { n: x, id: n.id }); q.push([nd, n.to]); } } } return { d, pv }; };
  // keep two odd places as the ends (the pair furthest apart, the start preferring `prefer`); pair the rest by the shortest way, duplicating those sections
  let O = odd();
  if (O.length > 2) {
    let ends: [string, string] = [O[0], O[1]], far = -1; const dj = new Map(O.map((o) => [o, dijkstra(o)]));
    for (let i = 0; i < O.length; i++) for (let j = i + 1; j < O.length; j++) { const d = dj.get(O[i])!.d.get(O[j]) ?? 0; if (d > far) { far = d; ends = [O[i], O[j]]; } }
    let rest = O.filter((o) => o !== ends[0] && o !== ends[1]);
    while (rest.length >= 2) {
      let bi = 0, bj = 1, bd = Infinity; for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) { const d = dj.get(rest[i])!.d.get(rest[j]) ?? Infinity; if (d < bd) { bd = d; bi = i; bj = j; } }
      const { pv } = dj.get(rest[bi])!; let cur = rest[bj]; while (cur !== rest[bi]) { const s = pv.get(cur)!; inst.push({ id: s.id, a: s.n, b: cur }); cur = s.n; }
      rest = rest.filter((_, k) => k !== bi && k !== bj);
    }
    O = ends;
  }
  const iadj = new Map<string, { k: number; to: string }[]>(); inst.forEach((x, k) => { (iadj.get(x.a) ?? iadj.set(x.a, []).get(x.a)!).push({ k, to: x.b }); (iadj.get(x.b) ?? iadj.set(x.b, []).get(x.b)!).push({ k, to: x.a }); });
  const start = O.length ? (prefer && O.includes(prefer) ? prefer : O[0]) : prefer && iadj.has(prefer) ? prefer : inst[0].a;
  const used = new Uint8Array(inst.length), stack: { node: string; via: number }[] = [{ node: start, via: -1 }], out: { k: number; from: string }[] = [];
  while (stack.length) { const top = stack[stack.length - 1], list = iadj.get(top.node)!; let nx; while ((nx = list.pop()) && used[nx.k]); if (nx && !used[nx.k]) { used[nx.k] = 1; stack.push({ node: nx.to, via: nx.k }); } else { stack.pop(); if (top.via >= 0) out.push({ k: top.via, from: stack[stack.length - 1].node }); } }
  if (out.length !== inst.length) return null;
  return out.reverse().map(({ k, from }) => { const e = sim.edges[inst[k].id]; return { edgeId: e.id, dir: e.a === from ? 1 : -1 }; });
}

/** The sections of mode M that a run of cells passes along, in order (null if some step between two cells is on no section of that mode). */
export function edgesAlong46(sim: SimState, M: Mode, runs: number[][]): string[] | null {
  const key = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`), step = new Map<string, string>();
  for (const e of Object.values(sim.edges)) { if (modeOf(e) !== M || e.facility === "ferry" || e.state === "lost") continue; for (let i = 1; i < e.cells.length; i++) { const k = key(e.cells[i - 1], e.cells[i]); const o = step.get(k); if (!o || (sim.edges[o].built < e.built)) step.set(k, e.id); } }
  const out: string[] = [];
  for (const run of runs) for (let i = 1; i < run.length; i++) { if (run[i] === run[i - 1]) continue; const id = step.get(key(run[i - 1], run[i])); if (!id) return null; if (out[out.length - 1] !== id) out.push(id); }
  return out;
}
/**
 * A chain layPath returned, made continuous again: a section it split later in the same call keeps its id for the first part only, so the chain can step from the end of that part to a
 * place further on. Each such gap is closed by the shortest way over the network of the mode (a few sections at most: the parts the split made). Returns the section ids in order.
 */
export function repairChain46(sim: SimState, M: Mode, chain: RouteEdgeRef[]): string[] {
  const out: string[] = []; let at: string | null = null;
  const ends = (id: string, dir: 1 | -1) => { const e = sim.edges[id]; return dir === 1 ? [e.a, e.b] : [e.b, e.a]; };
  const usable = (e: SimEdge) => modeOf(e) === M && e.state !== "lost" && e.a !== e.b;
  const bridgeGap = (from: string, to: string): string[] | null => {
    const adj = new Map<string, { id: string; to: string; len: number }[]>();
    for (const e of Object.values(sim.edges)) { if (!usable(e)) continue; (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push({ id: e.id, to: e.b, len: e.lengthKm }); (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push({ id: e.id, to: e.a, len: e.lengthKm }); }
    const d = new Map<string, number>([[from, 0]]), pv = new Map<string, { n: string; id: string }>(), q: [number, string, number][] = [[0, from, 0]], done = new Set<string>();
    while (q.length) { q.sort((x, y) => x[0] - y[0]); const [dd, x, hops] = q.shift()!; if (done.has(x)) continue; done.add(x); if (x === to) break; if (hops >= 8) continue; for (const n of adj.get(x) ?? []) { const nd = dd + n.len; if (nd < (d.get(n.to) ?? Infinity)) { d.set(n.to, nd); pv.set(n.to, { n: x, id: n.id }); q.push([nd, n.to, hops + 1]); } } }
    if (!pv.has(to)) return null; const path: string[] = []; let cur = to; while (cur !== from) { const s = pv.get(cur)!; path.unshift(s.id); cur = s.n; } return path;
  };
  for (const c of chain) {
    const e = sim.edges[c.edgeId]; if (!e) continue; const [s, t] = ends(c.edgeId, c.dir);
    if (at !== null && at !== s && at !== t) { const g = bridgeGap(at, s); if (g) out.push(...g); }
    out.push(c.edgeId); at = at !== null && at === t && at !== s ? s : t;
  }
  return out;
}
/** What the ceremony did. */
export interface Built46 { ok: boolean; reason: string; routeId: string | null; sym: string | null; newKm: number; reusedKm: number; restoredKm: number; finishedKm: number; costBu: number; sections: number; repeated: number; loop: boolean; dropped: Gap46[]; filled: { n: number; km: number }; terminated: string | null; spurs: number }
const NEW_BU = 1, RESTORE_BU = 0.35, FINISH_BU = 0.6, CROSS_BU_PER_KM = 3;
/** Lay the plan: land runs as sections (sharing what is already there), the crossings, everything opened at once. Returns the sections of the line. */
function lay46(sim: SimState, w: World, p: Preview46, label: string): { ids: string[]; newKm: number; reusedKm: number; restoredKm: number; finishedKm: number; crossKm: number } {
  const M = specialMode(sim), before = new Set(Object.keys(sim.edges)), ids: string[] = []; let newKm = 0, reusedKm = 0, restoredKm = 0, finishedKm = 0, crossKm = 0;
  { const idx = buildIndex(sim, M); for (const x of p.cross) for (const k of [x.a, x.b]) nodeSplitAt(sim, w, idx, k); }
  const TMP = "r.__s46"; sim.routes[TMP] = { id: TMP, edges: [], active: false, oldEdges: [] } as unknown as SimRoute;   // (edges split while laying are rewritten in it)
  for (const x of p.cross) {
    if (x.fac === "ferry") { const e = makeFerryAt(sim, w, { cell: x.a, pos: w.cellPos(x.a) }, { cell: x.b, pos: w.cellPos(x.b) }, M, `${label}を結ぶため、開通の儀で航路を設けた`, `ferry:${nearTown(w, x.a)}〜${nearTown(w, x.b)}${M === "rail" ? "鉄道連絡船" : "フェリー"}(${label})`); ids.push(e.id); }
    else ids.push(openSpecialCross(sim, w, { a: x.a, b: x.b, km: x.km, fac: x.fac }, label).edgeId);
    crossKm += x.km;
  }
  sim.routes[TMP].edges = ids.map((id) => ({ edgeId: id, dir: 1 as const }));
  const runTmp: string[] = [];   // each run's chain is kept in a temporary route of its own, so a later split rewrites it too
  for (const [i, run] of p.runs.entries()) { if (run.length < 2) continue; const l = layPath(sim, w, run, { facilities: w.land12, open: true, surface: "gravel", quality: 50, built: 1, month: sim.month, ...specialLay(sim) }); const id = `${TMP}.${i}`; sim.routes[id] = { id, edges: l.chain.map((c) => ({ ...c })), active: false, oldEdges: [] } as unknown as SimRoute; runTmp.push(id); for (const c of l.chain) ids.push(c.edgeId); }
  // the sections of each run are read back from the finished network, cell by cell: the chain layPath returns can name a section it split again later in the same run (a path that reuses
  // a road and then branches off it), which left the line in two pieces. When a run's cells are not all on sections (layPath took an existing road a cell or two aside), the run's own
  // chain is used instead, with any gap a split left closed over the network (repairChain46).
  const along = edgesAlong46(sim, M, p.runs), crossIds = sim.routes[TMP].edges.map((x) => x.edgeId);
  const runIds = along ?? runTmp.flatMap((id) => repairChain46(sim, M, sim.routes[id].edges));
  const final = [...new Set([...crossIds, ...runIds])].filter((id) => sim.edges[id]); delete sim.routes[TMP]; for (const id of runTmp) delete sim.routes[id];
  for (const id of final) {
    const e = sim.edges[id]; if (before.has(id) && e.facility !== "ferry") { const unfinished = e.built < 1; if (unfinished) { finishedKm += e.lengthKm * (1 - e.built); e.built = 1; e.builtMonth = sim.month; } if (e.state !== "open") { e.open = true; e.quality = Math.max(e.quality, 50); setEdgeState(sim, e, "open", `${label}の開通の儀で${unfinished ? "完成" : "復旧"}して供用`); if (!unfinished) restoredKm += e.lengthKm; } else reusedKm += e.lengthKm; continue; }
    if (!before.has(id) && e.facility !== "ferry" && !(e.facilityName ?? "").startsWith("link:")) newKm += e.lengthKm;
    if (e.built < 1) { e.built = 1; e.open = true; e.state = "open"; e.builtMonth = sim.month; }
  }
  return { ids: final, newKm, reusedKm, restoredKm, finishedKm, crossKm };
}
/** Projects whose sections the ceremony has just finished: a project with nothing left to build is done (its line is in service); the rest go on as before. */
function settleProjects(sim: SimState, ids: Set<string>) {
  for (const p of Object.values(sim.projects)) {
    if (!(p.status === "planned" || p.status === "building" || p.status === "concept" || p.status === "suspended")) continue;
    if (!p.edgeIds.some((id) => ids.has(id))) continue;
    if (p.edgeIds.every((id) => (sim.edges[id]?.built ?? 1) >= 1)) { p.status = "open"; p.statusSince = sim.month; ev(sim, "project", `開通の儀で完成: ${p.from}〜${p.to}の工事`, "特殊号線の開通の儀で国の総力を投じ、工事中だった区間をその場で完成させた", { project: p.id }); }
  }
}
/**
 * (1) The previous special line, if it is not complete: its unfinished works stop (未成線) and the sections already open stay on the line. The route is walked again over the open
 * sections (the largest connected part; any other open part is kept as road / railway and listed in the history). Returns the name, or null when there was nothing to stop.
 */
export function terminate46(sim: SimState, w: World): string | null {
  const prev = lastSpecial(sim); if (!prev || routeComplete(sim, prev)) return null;
  const nm = specialFullNameFor(sim, prev.special ?? String(prev.number)), unbuilt = [...new Set(prev.edges.map((x) => x.edgeId))].filter((id) => (sim.edges[id]?.built ?? 0) < 1);
  let km0 = 0; for (const id of unbuilt) km0 += sim.edges[id]?.lengthKm ?? 0;
  for (const p of Object.values(sim.projects)) if ((p.status === "planned" || p.status === "building" || p.status === "concept" || p.status === "suspended") && p.edgeIds.some((id) => unbuilt.includes(id))) { p.status = "unbuilt"; p.statusSince = sim.month; ev(sim, "project", `工事打切り(未成線): ${p.from}〜${p.to}`, `次の特殊号線を開通させるため、${nm}の未完成工事を打ち切った`, { project: p.id }); }
  const open = [...new Set(prev.edges.map((x) => x.edgeId))].filter((id) => (sim.edges[id]?.built ?? 0) >= 1);
  // the largest connected part of what is open stays the route
  const comp = new Map<string, string[]>(), uf = new Map<string, string>(); const f = (x: string): string => { while (uf.get(x) !== undefined && uf.get(x) !== x) x = uf.get(x)!; return x; };
  for (const id of open) { const e = sim.edges[id]; for (const n of [e.a, e.b]) if (!uf.has(n)) uf.set(n, n); const ra = f(e.a), rb = f(e.b); if (ra !== rb) uf.set(ra, rb); }
  for (const id of open) { const r = f(sim.edges[id].a); (comp.get(r) ?? comp.set(r, []).get(r)!).push(id); }
  const parts = [...comp.values()].sort((a, b) => b.reduce((t, id) => t + sim.edges[id].lengthKm, 0) - a.reduce((t, id) => t + sim.edges[id].lengthKm, 0)), keep = parts[0] ?? [];
  const walk = keep.length ? coverWalk(sim, keep) : null;
  const outside = parts.slice(1).flat().reduce((t, id) => t + sim.edges[id].lengthKm, 0);
  if (walk && walk.length) prev.edges.splice(0, prev.edges.length, ...walk);
  else { prev.active = false; prev.endMonth = sim.month; }
  (prev as SimRoute & { cut46?: { month: number; km: number; edges: string[] } }).cut46 = { month: sim.month, km: Math.round(km0), edges: unbuilt };
  prev.history.push({ month: sim.month, grade: prev.grade, number: prev.number, scope: prev.scope, text: `未完成区間(約${Math.round(km0)}km)の工事を打切り・終了(未成線)。開通済みの区間はそのまま${walk ? "" : "(開通済みの区間がなく、路線は終了)"}${outside ? `。本線から離れた開通済み区間約${Math.round(outside)}kmは一般の${prev.grade === "jnr" ? "鉄道" : "道路"}として残る` : ""}` });
  ev(sim, "ceremony", `${nm}の未完成工事を打切り`, `次の特殊号線を開通させるため(未完成約${Math.round(km0)}km。開通済みの区間は残す)`, { route: prev.id });
  void w; return nm;
}
/** The works cost of a ceremony, owed to the national construction pool (paid back before other national works; capped). */
export function owe46(sim: SimState, bu: number) { const cur = sim.cer46Debt ?? 0; sim.cer46Debt = Math.round(Math.min(CER46_MAX_DEBT_BU, cur + Math.max(0, bu)) * 100) / 100; }
/** engine.ts: called with the national pool each month; returns what is left of it for the national works. */
export function repay46(sim: SimState, pool: number): number {
  const d = sim.cer46Debt ?? 0; if (d <= 0 || pool <= 0) return pool;
  const pay = Math.min(d, pool * CER46_DEBT_SHARE); sim.cer46Debt = Math.round((d - pay) * 1e4) / 1e4; if (sim.cer46Debt <= 1e-6) { delete sim.cer46Debt; ev(sim, "ceremony", "特殊号線の開通の儀の工事費を返済し終えた", "国の工事予算はふだんどおり全額が各地の工事に回る", {}); }
  return pool - pay;
}

/** (1)+(2): open the special line drawn (new / extension / branch) at once. Tried on a copy first; the game is untouched unless the whole line can be built. */
export function perform46(sim: SimState, w: World, p: Preview46): Built46 { const t = apply46(JSON.parse(JSON.stringify(sim)) as SimState, w, p); return t.ok ? apply46(sim, w, p) : t; }
export function check46(sim: SimState, w: World, p: Preview46): Built46 { return apply46(JSON.parse(JSON.stringify(sim)) as SimState, w, p); }
function apply46(sim: SimState, w: World, p: Preview46): Built46 {
  const no = (reason: string): Built46 => ({ ok: false, reason, routeId: null, sym: null, newKm: 0, reusedKm: 0, restoredKm: 0, finishedKm: 0, costBu: 0, sections: 0, repeated: 0, loop: false, dropped: p.dropped, filled: p.filled, terminated: null, spurs: 0 });
  if (!p.ok || !s46(sim)) return no(p.reasons[0] ?? "開通できません");
  const year = sim.startYear + Math.floor(sim.month / 12);
  if (p.kind === "extend") {
    const r = specialRoutes(sim)[p.sym ?? ""]; if (!r || !r.active) return no("その特殊号線はありません");
    const label = `${specialFullNameFor(sim, p.sym!)}の延長`, L = lay46(sim, w, p, label), have = new Set(r.edges.map((x) => x.edgeId));
    const add = L.ids.filter((id) => !have.has(id)); if (!add.length) return no("延長する区間がありません(すでに路線の上です)");
    const startNode = sim.edges[r.edges[0].edgeId]?.a, walk = coverWalk(sim, [...r.edges.map((x) => x.edgeId), ...L.ids], startNode); if (!walk) return no("路線につながりません");
    r.edges.splice(0, r.edges.length, ...walk); settleProjects(sim, new Set(L.ids));
    const costBu = cost46(L); owe46(sim, costBu);
    r.history.push({ month: sim.month, grade: r.grade, number: r.number, scope: r.scope, text: `${specialFullNameFor(sim, p.sym!)}を延長(新設${Math.round(L.newKm)}km・既存の転用${Math.round(L.reusedKm)}km。開通の儀で即日開通)` });
    ev(sim, "ceremony", `${specialOfficialFor(sim, p.sym!)}を延長して開通(新設${Math.round(L.newKm)}km・転用${Math.round(L.reusedKm)}km${p.cross.length ? `・橋/トンネル/航路${p.cross.length}か所` : ""})`, `開通の儀(特殊号線の延長)。工事費相当${costBu}は国の工事予算から返済`, { route: r.id });
    reviewTrack45(sim, year);
    return { ok: true, reason: "", routeId: r.id, sym: p.sym, newKm: Math.round(L.newKm), reusedKm: Math.round(L.reusedKm), restoredKm: Math.round(L.restoredKm), finishedKm: Math.round(L.finishedKm), costBu, sections: new Set(walk.map((x) => x.edgeId)).size, repeated: walk.length - new Set(walk.map((x) => x.edgeId)).size, loop: isLoop(sim, walk), dropped: p.dropped, filled: p.filled, terminated: null, spurs: 0 };
  }
  const opening = !!p.opening;   // the opening ceremony of the game (国道1号 / 国鉄1号線): no previous line to stop, its fixed number, free of charge
  if (opening && sim.ceremonyDone) return no("開通の儀はもう終わっています");
  const terminated = opening ? null : terminate46(sim, w), sym = opening ? "1" : nextSpecial(sim, year); if (!sym) return no("特殊路線の記号はすべて使われています");
  const label = specialFullNameFor(sim, sym), L = lay46(sim, w, p, label);
  let ids = L.ids; const trunk = p.kind === "branch" && p.from ? specialRoutes(sim)[p.from] : null;
  if (trunk) { const have = new Set(trunk.edges.map((x) => x.edgeId)); ids = ids.filter((id) => !have.has(id)); if (!ids.length) return no("分岐する区間がありません(すでに路線の上です)"); }
  const home = homeCity(w, sim.capital), startNode = home ? Object.values(sim.nodes).find((n) => n.cell === home.cell)?.id : undefined;
  const walk = coverWalk(sim, ids, startNode); if (!walk) return no("区間がひとつにつながりません");
  const seatEnd = opening ? [p.seats.sub ? subCity(w, sim.subCapital) : null, p.seats.sub2 && sim.subCapital2 ? subCity(w, sim.subCapital2) : null].find(Boolean) : null;   // (the opening: named capital〜sub-capital, as the old rule named it; the line itself is what was drawn)
  const text = trunk ? `${specialFullNameFor(sim, p.from!)}の支線` : opening && home && seatEnd ? `${home.name.replace(/市$/, "")}〜${seatEnd.name.replace(/市$/, "")}` : `${(p.passes[0] ?? "").replace(/市$/, "")}〜${(p.passes[p.passes.length - 1] ?? "").replace(/市$/, "")}`;
  const cause = trunk ? `特殊号線の分岐(${specialFullNameFor(sim, p.from!)}から)` : opening ? "開通の儀" : `開通の儀(${label})`;
  let r: SimRoute | null;
  if (!sim.jnr45 && (sym === "0" || sym === "1")) { r = designate(sim, walk, "national", "JP", text, cause, false, Number(sym)); }   // (a road game's 国道1号 / 国道0号 keep their numbers, as before)
  else r = designateSpecial(sim, walk, sym, text, cause);
  if (!r) return no("路線にできません");
  if (trunk) (r as SimRoute & { branchOf?: string }).branchOf = p.from;
  (r as SimRoute & { s46?: true }).s46 = true;
  settleProjects(sim, new Set(L.ids));
  if (opening) return opened46(sim, r, L, walk, p);
  const costBu = cost46(L); owe46(sim, costBu);
  const uniq = new Set(walk.map((x) => x.edgeId)).size;
  r.history.push({ month: sim.month, grade: r.grade, number: r.number, scope: r.scope, text: `開通の儀で即日全線開通(新設${Math.round(L.newKm)}km・既存の転用${Math.round(L.reusedKm)}km・復旧${Math.round(L.restoredKm)}km${L.finishedKm ? `・工事中区間の完成${Math.round(L.finishedKm)}km` : ""})` });
  ev(sim, "ceremony", `${routeOfficial(r)}が開通の儀で即日開通(${p.seats.text}${p.filled.n ? `・途切れ${p.filled.n}か所を自動でつないだ` : ""}${p.cross.length ? `・橋/トンネル/航路${p.cross.length}か所` : ""})`, `国の総力を投じてその場で完成。工事費相当${costBu}は国の工事予算から優先して返済(その間ほかの国の工事は後回し)${terminated ? `。前の${terminated}の未完成工事は打切り` : ""}`, { route: r.id });
  reviewTrack45(sim, year);
  return { ok: true, reason: "", routeId: r.id, sym, newKm: Math.round(L.newKm), reusedKm: Math.round(L.reusedKm), restoredKm: Math.round(L.restoredKm), finishedKm: Math.round(L.finishedKm), costBu, sections: uniq, repeated: walk.length - uniq, loop: isLoop(sim, walk), dropped: p.dropped, filled: p.filled, terminated, spurs: 0 };
}
/** The opening ceremony's own record (the game's first special line: no cost owed, the clock starts after it). */
function opened46(sim: SimState, r: SimRoute, L: { newKm: number; reusedKm: number; restoredKm: number; finishedKm: number }, walk: RouteEdgeRef[], p: Preview46): Built46 {
  const uniq = new Set(walk.map((x) => x.edgeId)).size, loop = isLoop(sim, walk);
  ev(sim, "ceremony", sim.stage3 ? `開通の儀。${eraLabel(1950, eraKeyOf(sim.era))}(1950年)。${ERAS[eraKeyOf(sim.era)].summary}` : `開通の儀。${ERA.name}6年(1950)、${ERA.note}`, `プレイヤーが${routeOfficial(r)}を描いた(描き始め・描き終わりは自由。${p.seats.text})`, {});
  r.history.push({ month: sim.month, grade: r.grade, number: r.number, scope: r.scope, text: `開通の儀で開通(描かれた線のとおり。新設${Math.round(L.newKm)}km・既存の転用${Math.round(L.reusedKm)}km${loop ? "・環状" : ""})` });
  ev(sim, "ceremony", `${routeOfficial(r)}が象徴の道として開通(${p.seats.text}${p.filled.n ? `・途切れ${p.filled.n}か所を自動でつないだ` : ""}${p.cross.length ? `・橋/トンネル/航路${p.cross.length}か所` : ""})`, "開通の儀", { route: r.id });
  if (sim.jnr45) { reviewTrack45(sim, sim.startYear); ev(sim, "ceremony", `${routeOfficial(r)}は${TRACK45[0].label}として開業(${FICTION45})`, TRACK45[0].note, { route: r.id }); }
  sim.ceremonyDone = true;
  return { ok: true, reason: "", routeId: r.id, sym: "1", newKm: Math.round(L.newKm), reusedKm: Math.round(L.reusedKm), restoredKm: Math.round(L.restoredKm), finishedKm: Math.round(L.finishedKm), costBu: 0, sections: uniq, repeated: walk.length - uniq, loop, dropped: p.dropped, filled: p.filled, terminated: null, spurs: 0 };
}
/**
 * The opening ceremony of a Stage 46 game (the first line, 国道1号 / 国鉄1号線), drawn under the same free rules as every later special line: begun and ended anywhere, any order,
 * overlaps, loops, gaps joined -- judged only when it is done (the capital and at least one sub-capital on it). The game does not exist yet while it is drawn, so the preview runs on an
 * empty stand-in with the chosen seats and the game's rules (`openingStub46`); the ceremony itself plans again on the real network (`performOpening46`).
 */
export interface OpeningSeats46 { capital?: string; sub?: string; sub2?: string; palace?: { pref: string; pos: Vec }; rail: boolean; startYear: number; techK?: number }
export function openingStub46(o: OpeningSeats46): SimState {
  const cap = prefOfSeat(o.capital), sub = prefOfSeat(o.sub), sub2 = prefOfSeat(o.sub2);
  return { s46: true, s44: true, s45: true, special41: true, special60: true, stage3: true, startYear: o.startYear, month: 0, next: { node: 0, edge: 0, route: 0, project: 0, event: 0 }, nodes: {}, edges: {}, routes: {}, projects: {}, events: [], ceremonyDone: false, tech: { k: o.techK ?? TECH_K, wk: WATER_K },
    ...(cap && cap !== DEFAULT_CAPITAL ? { capital: cap } : {}), ...(sub ? { subCapital: sub } : {}), ...(sub2 ? { subCapital2: sub2 } : {}), ...(o.palace ? { palace: o.palace } : {}), ...(o.rail ? { jnr45: true } : {}) } as unknown as SimState;
}
/** Only the seat rule is unmet (the drawing itself plans): the line is still being drawn, not wrong -- the screen shows progress, not an error, until the player confirms. */
export const seatOnly46 = (p: unknown): boolean => { const q = p as Preview46 | null; return !!q?.p46 && !q.ok && q.reasons.length === 1 && !!q.seats?.text && q.reasons[0] === q.seats.text; };
const asOpening = (p: Preview46): Preview46 => ({ ...p, sym: "1", opening: true });
export function previewOpening46(w: World, o: OpeningSeats46, strokes: Vec[][]): Preview46 { return asOpening(preview46(openingStub46(o), w, strokes, "new")); }
export function performOpening46(sim: SimState, w: World, strokes: Vec[][]): Built46 { return perform46(sim, w, asOpening(preview46(sim, w, strokes, "new"))); }
const cost46 = (L: { newKm: number; restoredKm: number; finishedKm: number; crossKm: number }) => Math.round((L.newKm * NEW_BU + L.restoredKm * RESTORE_BU + L.finishedKm * FINISH_BU + L.crossKm * CROSS_BU_PER_KM) * 100) / 100;
/** A walk that ends where it began and uses no section twice is a loop (環状). */
function isLoop(sim: SimState, walk: RouteEdgeRef[]): boolean {
  if (walk.length < 3 || new Set(walk.map((x) => x.edgeId)).size !== walk.length) return false;
  const e0 = sim.edges[walk[0].edgeId], eN = sim.edges[walk[walk.length - 1].edgeId]; return (walk[0].dir === 1 ? e0.a : e0.b) === (walk[walk.length - 1].dir === 1 ? eN.b : eN.a);
}
