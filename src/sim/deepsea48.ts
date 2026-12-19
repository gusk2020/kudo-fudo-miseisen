/**
 * Stage 48 round 3: the deep-sea / deep-underground リニア.
 *
 * A new リニア of a Stage 48 game (`sim.a48`) may run under open sea: the path finder is allowed sea cells for this one line kind (`PathOpts.sea`, cost DEEP48.seaCost per km, dearer than any
 * ordinary ground, so the sea is used only where it saves a great deal -- a strait or a bay between two cities), and a stretch of sea on the chosen path is laid as ONE long tunnel edge between
 * the two shore cells (facility "tunnel", name "deep:..."): the same sparse two-cell edge the strait links (crossing.ts) use. Nothing here touches the sea itself (no sea cell becomes land), and
 * nothing here applies to 新幹線, ordinary railways, roads or older games: they keep land-only path finding and the strait-link rules (crossing.ts, ferry.ts).
 *
 * Limits (none is bypassed): the year's リニア rule (`maglevOpens`, asked with unlimited km at planning, with the real km of the centre line), the technology -- every sea run must be
 * within what the year's underwater tunnelling can dig (tech.waterTechAt / techAt().tunnelKm) -- and the cost, which is the existing water-tunnel cost (facCost) times a depth factor that grows with the run.
 */
import type { SimEdge, SimState } from "./types";
import type { World } from "./world";
import { techAt, waterTechAt } from "./tech";
import { centreline48 } from "./align48";

export const DEEP48 = { seaCost: 3.0, /** the longest single sea run ever planned, however good the technology (km) */ maxRunKm: 120, /** cost of a deep tunnel edge is 1 + lengthKm / this, on top of the water-tunnel cost */ depthKm: 60, /** a new sea run whose two shores are each within this many km of the shores of an EXISTING deep tunnel (same direction) is the same corridor: it joins that tunnel instead of digging a second one (0 = off) */ snapKm: 16 };
/** The deep-sea リニア may be planned at all: a Stage 48 game with a technology state (no state = no limits to judge by = no deep tunnel). The リニア rule of the year (maglevOpens) is asked by the caller. */
export const deepOk48 = (sim: SimState, _y: number): boolean => !!sim.a48 && !!sim.tech;
export const isDeep48 = (e: { facility?: string; facilityName?: string }) => e.facility === "tunnel" && (e.facilityName ?? "").startsWith("deep:");
const isSea = (w: World, k: number) => w.t.land[k] === 0;
/** The path (cells) has at least one open-sea cell. */
export const hasSea48 = (w: World, path: number[]): boolean => path.some((k) => isSea(w, k));
/** Each maximal run of sea cells of `path` as [index of the land cell before, index of the land cell after]. */
export function seaRuns48(w: World, path: number[]): [number, number][] {
  const out: [number, number][] = []; let s = -1;
  for (let i = 0; i < path.length; i++) { if (isSea(w, path[i])) { if (s < 0) s = i - 1; } else if (s >= 0) { out.push([s, i]); s = -1; } }
  return out;
}
const kmBetween = (w: World, a: number, b: number) => { const p = w.cellPos(a), q = w.cellPos(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
/** The path with every sea run replaced by one step from shore cell to shore cell (the sparse tunnel edge). A path without sea is returned as it is. */
export function compressSea48(w: World, path: number[]): number[] { return hasSea48(w, path) ? path.filter((k) => !isSea(w, k)) : path; }
/** Longest sea run (km, shore to shore) of the path; 0 without sea. */
export function longestSeaKm48(w: World, path: number[]): number { let m = 0; for (const [a, b] of seaRuns48(w, path)) m = Math.max(m, kmBetween(w, path[a], path[b])); return m; }
/** What the year's underwater tunnelling can dig in one run (km): the water-tunnel rule when the game has it, the ordinary tunnel reach otherwise; never above DEEP48.maxRunKm. 0 = no technology state: no deep tunnel. */
export function deepReachKm48(sim: SimState, y: number): number { if (!sim.tech) return 0; return Math.min(DEEP48.maxRunKm, sim.tech.wk !== undefined ? waterTechAt(sim.tech.wk, y).reachKm : techAt(sim.tech.k, y).tunnelKm); }
/** Every sea run of the path is within the year's reach. */
export const deepFeasible48 = (sim: SimState, w: World, path: number[], y: number): boolean => longestSeaKm48(w, path) <= deepReachKm48(sim, y) + 1e-9;
/** The sea-run edge is a deep tunnel: two non-neighbouring cells (a sparse step). */
export const isGap48 = (w: World, a: number, b: number): boolean => Math.abs((a % w.nx) - (b % w.nx)) > 1 || Math.abs(((a / w.nx) | 0) - ((b / w.nx) | 0)) > 1;
/**
 * New-track km of a Stage 48 high-speed path measured on its CENTRE LINE (what the laid edges' lengthKm will add up to, and what the opening's 120 km rule counts), not on the 5 km cell chain:
 * runs of steps that are not already network (`shared`) are reduced to their corner cells (centreline48) and measured corner to corner. Sea runs are compressed first (shore to shore).
 */
export function newTrackKm48(w: World, path: number[], shared: (a: number, b: number) => boolean): number {
  const p = compressSea48(w, path); let km = 0, run: number[] = [];
  const flush = () => { if (run.length > 1) { const sel = run.length > 2 ? centreline48(w, run) : run; for (let i = 1; i < sel.length; i++) km += kmBetween(w, sel[i - 1], sel[i]); } run = []; };
  for (let i = 1; i < p.length; i++) { if (shared(p[i - 1], p[i])) { flush(); continue; } if (isGap48(w, p[i - 1], p[i])) { flush(); km += kmBetween(w, p[i - 1], p[i]); continue; } if (!run.length) run = [p[i - 1]]; run.push(p[i]); }   // (a sea step is its own edge, as layPath makes it)
  flush(); return km;
}

const cellKm = (w: World, a: number, b: number) => kmBetween(w, a, b);
/** The grid cells on the straight line a -> b (both included), or null when any is not plain land (a connector must not cross sea, a lake or the like). */
function landLine48(w: World, a: number, b: number): number[] | null {
  const ax = a % w.nx, ay = (a / w.nx) | 0, bx = b % w.nx, by = (b / w.nx) | 0, n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), out: number[] = [];
  for (let i = 0; i <= n; i++) { const k = (Math.round(ay + ((by - ay) * i) / (n || 1)) * w.nx) + Math.round(ax + ((bx - ax) * i) / (n || 1)); if (w.t.land[k] !== 1 && i > 0 && i < n) return null; if (!out.length || out[out.length - 1] !== k) out.push(k); }
  return out;
}
/**
 * Stage 48 (Issue #20): one corridor, one tunnel. For every sea-run step (a, b) of the compressed path, an existing deep tunnel whose two shores are each within DEEP48.snapKm of a and b (either way round) is the same corridor:
 * the step is replaced by a -> (short land connector) -> its shore, the tunnel itself (a step layPath finds already in the network, so it is shared, not dug again), its other shore -> (connector) -> b.
 * A connector must be plain land. Nothing else of the path changes; with no existing deep tunnel, or snapKm 0, the path is returned as it is. Which tunnels count: every deep edge of the game (planned, being built or open).
 */
export function snapDeep48(sim: SimState, w: World, path: number[]): number[] {
  if (DEEP48.snapKm <= 0) return path;
  const deep = (Object.values(sim.edges) as SimEdge[]).filter((e) => isDeep48(e) && e.cells.length === 2); if (!deep.length) return path;
  const out: number[] = [path[0]]; let changed = false;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (!isGap48(w, a, b)) { out.push(b); continue; }
    let best: { e: SimEdge; flip: boolean; d: number } | null = null;
    for (const e of deep) for (const flip of [false, true]) { const [s, t] = flip ? [e.cells[1], e.cells[0]] : [e.cells[0], e.cells[1]], d1 = cellKm(w, a, s), d2 = cellKm(w, b, t); if (d1 <= DEEP48.snapKm && d2 <= DEEP48.snapKm && (!best || d1 + d2 < best.d)) best = { e, flip, d: d1 + d2 }; }
    if (!best) { out.push(b); continue; }
    const s = best.flip ? best.e.cells[1] : best.e.cells[0], t = best.flip ? best.e.cells[0] : best.e.cells[1], c1 = a === s ? [a] : landLine48(w, a, s), c2 = t === b ? [t] : landLine48(w, t, b);
    if (!c1 || !c2) { out.push(b); continue; }
    changed = true; for (const k of c1.slice(1)) out.push(k); for (const k of c2) out.push(k);   // (c1 starts at a, which is already in `out`)
  }
  return changed ? out.filter((c, i) => i === 0 || c !== out[i - 1]) : path;
}
/** Deep tunnels of the game that run the same corridor: both shores within `km` of each other's (either way round). Pairs [a, b] of edge ids. */
export function deepDupPairs48(sim: SimState, w: World, km = 16): [string, string][] {
  const deep = (Object.values(sim.edges) as SimEdge[]).filter((e) => isDeep48(e) && e.cells.length === 2), out: [string, string][] = [];
  for (let i = 0; i < deep.length; i++) for (let j = i + 1; j < deep.length; j++) { const p = deep[i].cells, q = deep[j].cells; if ((cellKm(w, p[0], q[0]) <= km && cellKm(w, p[1], q[1]) <= km) || (cellKm(w, p[0], q[1]) <= km && cellKm(w, p[1], q[0]) <= km)) out.push([deep[i].id, deep[j].id]); }
  return out;
}
