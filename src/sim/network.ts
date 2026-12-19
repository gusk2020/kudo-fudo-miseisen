/** Road graph operations: nodes, edges, splitting, and laying a grid path onto the network. */
import { dist } from "../core/geom";
import { H_TUNNEL, hardnessAt } from "./land";
import type { Vec } from "../core/types";
import { modeOf, type EdgeState, type Mode, type RouteEdgeRef, type SimEdge, type SimNode, type SimState, type Standard, type Surface } from "./types";
import { cellDistKm, type World } from "./world";
import { centreline48, splitSel48 } from "./align48";
import { isGap48 } from "./deepsea48";

export const pad = (n: number, w = 6) => String(n).padStart(w, "0");
export function newId(sim: SimState, kind: "node" | "edge" | "route" | "project"): string {
  const n = ++sim.next[kind]; return `${{ node: "n", edge: "e", route: "r", project: "p" }[kind]}.${pad(n)}`;
}
export function newEdgeDefaults(): Omit<SimEdge, "id" | "a" | "b" | "cells" | "surface" | "quality" | "built" | "open" | "maxGradePct" | "builtMonth" | "region" | "standard" | "state"> {
  return { lengthKm: 0, weathering: 0, lost: false, traffic: 0, lowYears: 0, through: 0, local: 0, peakThrough: 0, zeroYears: 0, reviveYears: 0, congYears: 0, nick: false, hist: [], bypassOf: [], bypassedBy: [], throughDropYears: 0, freight: 0 };
}
/** The prefecture most of an edge's cells lie in (its budget region). */
export function regionOfCells(w: World, cells: number[]): string {
  const c = new Map<string, number>(); for (const k of cells) { const p = w.prefOf(k); if (p) c.set(p, (c.get(p) ?? 0) + 1); }
  let best = "JP", n = 0; for (const [p, v] of [...c.entries()].sort()) if (v > n) { n = v; best = p; } return best;
}
/** Change service state; keeps the legacy open/lost flags consistent and records the change in the edge's own history. */
export function setEdgeState(sim: SimState, e: SimEdge, st: EdgeState, why: string) {
  if (e.state === st) return; e.state = st; e.open = st === "open"; e.lost = st === "lost";
  if (st === "open") { e.zeroYears = 0; e.reviveYears = 0; }
  pushHist(sim, e, `${(modeOf(e) === "rail" ? { open: "運行再開", dormant: "運休", closed: "廃止", lost: "廃線跡化" } : { open: "供用(再開)", dormant: "休止", closed: "閉鎖", lost: "廃道化" })[st]}: ${why}`);
}
export function pushHist(sim: SimState, e: SimEdge, t: string) { e.hist.push({ m: sim.month, t }); const cap = sim.stage3 ? 20 : 40; if (e.hist.length > cap) e.hist.splice(1, e.hist.length - cap); }
/**
 * `nodeByCell` and the edge maps are per mode (a rail line is not broken by a road junction it merely crosses); `anyNode` is every node
 * on the map, so a cell never gets two nodes. A city is a node for both modes. `mode` omitted = roads (every pre-Stage-3 caller).
 */
export interface NetIndex { nodeByCell: Map<number, string>; anyNode: Map<number, string>; cellEdge: Map<number, string>; step: Map<number, { edge: string; i: number }>; roadCells: Set<number>; own?: boolean }
/**
 * Stage 16: the index is rebuilt from every edge and node, and the planners ask for it several times per candidate (and `layPath` once per breakpoint): on a game with a hundred and sixty
 * cities that was a fifth of all the time. It only depends on which nodes and edges exist and on the cells of each edge, and every change to those goes through a new id (a split makes a
 * new edge, a new junction a new node) or is announced (`netRemoved`, a removal), so the two id counters and the removal epoch identify the state. The object is shared: a caller that adds to it
 * (a node it has just made) changes a state whose key is gone the moment that node exists, so nothing stale is ever read. The two maps callers add to are copied on the way out.
 */
const indexCache = new WeakMap<SimState, { key: string; byMode: Partial<Record<Mode, NetIndex>> }>(), netEpoch = new WeakMap<SimState, number>();
/** Call after removing an edge or a node from the network: a removal changes no id counter, so it must be announced. (Only three places remove one.) */
export const netRemoved = (sim: SimState): void => { netEpoch.set(sim, (netEpoch.get(sim) ?? 0) + 1); };
/** A step from cell a to cell b as one number (a map keyed by numbers is several times cheaper to build than one keyed by "a:b" strings, and it is built thousands of times a game). */
export const stepKey = (a: number, b: number): number => a * 4194304 + b;
export function buildIndex(sim: SimState, mode: Mode = "road"): NetIndex {
  const key = `${sim.next.edge}:${sim.next.node}:${netEpoch.get(sim) ?? 0}`;
  let c = indexCache.get(sim); if (!c || c.key !== key) { c = { key, byMode: {} }; indexCache.set(sim, c); }
  return { ...(c.byMode[mode] ??= buildIndexRaw(sim, mode)), own: false };   // (a shell over the shared maps: a caller that changes them must take its own copy first -- `ownIndex`)
}
/** Copy the maps of an index so that it can be changed (a node just made, an edge just laid) without touching the shared one other callers read. */
export function ownIndex(idx: NetIndex): NetIndex {
  if (idx.own) return idx; idx.nodeByCell = new Map(idx.nodeByCell); idx.anyNode = new Map(idx.anyNode); idx.cellEdge = new Map(idx.cellEdge); idx.step = new Map(idx.step); idx.roadCells = new Set(idx.roadCells); idx.own = true; return idx;
}
/** Put an edge into an index the way `buildIndexRaw` would: its cells, its interior cells and its steps. */
function indexEdge(idx: NetIndex, e: Pick<SimEdge, "id" | "cells">): void {
  const c = e.cells, last = c.length - 1;
  for (let i = 0; i <= last; i++) { idx.roadCells.add(c[i]); if (i > 0 && i < last) idx.cellEdge.set(c[i], e.id); if (i < last) { idx.step.set(stepKey(c[i], c[i + 1]), { edge: e.id, i }); idx.step.set(stepKey(c[i + 1], c[i]), { edge: e.id, i }); } }
}
function buildIndexRaw(sim: SimState, mode: Mode = "road"): NetIndex {
  const nodeByCell = new Map<number, string>(), anyNode = new Map<number, string>(), cellEdge = new Map<number, string>(), step = new Map<number, { edge: string; i: number }>(), roadCells = new Set<number>();
  const used = new Set<string>(), other = new Set<string>();
  const edges = Object.values(sim.edges), mine: boolean[] = new Array(edges.length);   // (Stage 48, Issue #20: the mode of each edge is looked up once)
  for (let q = 0; q < edges.length; q++) { const e = edges[q], m = (mine[q] = modeOf(e) === mode), s = m ? used : other; s.add(e.a); s.add(e.b); }
  for (const n of Object.values(sim.nodes)) {
    anyNode.set(n.cell, n.id);
    // roads see every node except stations no road uses (the old behaviour: villages and junctions break a road path); rail sees cities and its own stations
    if (n.kind === "city" || used.has(n.id) || (mode === "road" && !other.has(n.id))) nodeByCell.set(n.cell, n.id);
  }
  for (let q = 0; q < edges.length; q++) {
    const e = edges[q]; if (!mine[q]) continue;
    for (let i = 0; i < e.cells.length; i++) { roadCells.add(e.cells[i]); if (i > 0 && i < e.cells.length - 1) cellEdge.set(e.cells[i], e.id); if (i + 1 < e.cells.length) { step.set(stepKey(e.cells[i], e.cells[i + 1]), { edge: e.id, i }); step.set(stepKey(e.cells[i + 1], e.cells[i]), { edge: e.id, i }); } }
  }
  return { nodeByCell, anyNode, cellEdge, step, roadCells };
}
export function edgeLengthKm(w: World, sim: SimState, e: Pick<SimEdge, "a" | "b" | "cells" | "sel48">): number {
  const pts = edgePoints(w, sim, e); let s = 0; for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]); return s;
}
export function edgePoints(w: World, sim: SimState, e: Pick<SimEdge, "a" | "b" | "cells" | "sel48">): Vec[] {
  const pts: Vec[] = (e.sel48 ?? e.cells).map((k) => w.cellPos(k));   // Stage 48: a new 新幹線/リニア is its centre line (align48.ts), every other edge its cell chain
  pts[0] = sim.nodes[e.a].pos; pts[pts.length - 1] = sim.nodes[e.b].pos; return pts;
}
/** Smoothed vector shape for drawing (two Chaikin passes); node endpoints stay exact. */
export function edgeShape(w: World, sim: SimState, e: Pick<SimEdge, "a" | "b" | "cells" | "sel48">): Vec[] {
  let p = edgePoints(w, sim, e);
  for (let it = 0; it < 2 && p.length > 2; it++) {
    const q: Vec[] = [p[0]];
    for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    q.push(p[p.length - 1]); p = q;
  }
  return p;
}
/** Total heading change along a grid path per km (radians/km): the zigzag of a 5 km grid reads as curvature, a straight run as none. */
export function curvature(w: World, cells: number[]): number {
  let turn = 0, len = 0, prev = NaN;
  for (let i = 1; i < cells.length; i++) {
    const a = w.cellPos(cells[i - 1]), b = w.cellPos(cells[i]), h = Math.atan2(b[1] - a[1], b[0] - a[0]); len += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!Number.isNaN(prev)) { let d = Math.abs(h - prev); if (d > Math.PI) d = 2 * Math.PI - d; turn += d; } prev = h;
  }
  return len > 0 ? Math.round((turn / len) * 1000) / 1000 : 0;
}
export function maxGradePct(w: World, cells: number[]): number {
  let m = 0; for (let i = 1; i < cells.length; i++) m = Math.max(m, Math.abs(w.elevM(cells[i]) - w.elevM(cells[i - 1])) / (cellDistKm(w, cells[i], cells[i - 1]) * 1000) * 100);
  return Math.round(m * 10) / 10;
}
export function nodeAtCell(sim: SimState, w: World, idx: NetIndex, cell: number, kind: SimNode["kind"] = "junction"): string {
  let have = idx.anyNode.get(cell);
  if (!have) for (const n of Object.values(sim.nodes)) if (n.cell === cell) { have = n.id; break; }   // the caller's index can be stale: one node per cell, always
  if (have) { ownIndex(idx); idx.nodeByCell.set(cell, have); idx.anyNode.set(cell, have); return have; }
  const city = w.cityByCell.get(cell), id = newId(sim, "node");
  sim.nodes[id] = city ? { id, kind: "city", cell, pos: city.pos, cityId: city.id, name: city.name } : { id, kind, cell, pos: w.cellPos(cell) };
  ownIndex(idx); idx.nodeByCell.set(cell, id); idx.anyNode.set(cell, id); return id;
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
/** Stage 9: a node at this cell that every edge passing through it is actually split at (a ferry or bridge end placed on an existing road must join it, not float on it). */
export function nodeSplitAt(sim: SimState, w: World, idx: NetIndex, cell: number): string {
  const id = nodeAtCell(sim, w, idx, cell);
  for (const e of Object.values(sim.edges)) { const at = e.cells.indexOf(cell); if (at > 0 && at < e.cells.length - 1 && e.a !== id && e.b !== id) splitEdge(sim, w, e.id, at, id); }
  return id;
}

/** Split an edge at an interior cell index; routes and projects that reference it are rewritten in place. */
export function splitEdge(sim: SimState, w: World, edgeId: string, at: number, nodeId: string): string {
  const e = sim.edges[edgeId]; const id2 = newId(sim, "edge");
  const e2: SimEdge = { ...clone(e), id: id2, a: nodeId, b: e.b, cells: e.cells.slice(at) };
  const origLen = e.lengthKm; if (e.sel48) { const [s1, s2] = splitSel48(e.cells, e.sel48, at); e.sel48 = s1; e2.sel48 = s2; }   // (Stage 48: each piece keeps its corners; the split cell is a corner of both)
  e.b = nodeId; e.cells = e.cells.slice(0, at + 1);
  e.lengthKm = edgeLengthKm(w, sim, e); e2.lengthKm = edgeLengthKm(w, sim, e2);
  const f1 = origLen > 0 ? e.lengthKm / (e.lengthKm + e2.lengthKm) : 0.5; e2.traffic = e.traffic * (1 - f1); e.traffic *= f1;
  e.maxGradePct = maxGradePct(w, e.cells); e2.maxGradePct = maxGradePct(w, e2.cells); if (e.curv !== undefined) { e.curv = curvature(w, e.cells); e2.curv = curvature(w, e2.cells); }
  sim.edges[id2] = e2;
  for (const l of sim.links) { if (l.oldEdges.includes(edgeId)) l.oldEdges.push(id2); if (l.newEdges.includes(edgeId)) l.newEdges.push(id2); }
  if (e.bypassedBy.length) e2.bypassedBy = [...e.bypassedBy]; if (e.bypassOf.length) e2.bypassOf = [...e.bypassOf];
  const rewrite = (list: RouteEdgeRef[]) => { for (let i = 0; i < list.length; i++) if (list[i].edgeId === edgeId) { const d = list[i].dir; list.splice(i, 1, ...(d === 1 ? [{ edgeId, dir: 1 as const }, { edgeId: id2, dir: 1 as const }] : [{ edgeId: id2, dir: -1 as const }, { edgeId, dir: -1 as const }])); i++; } };
  for (const r of Object.values(sim.routes)) rewrite(r.edges);
  for (const p of Object.values(sim.projects)) { rewrite(p.chain); const k = p.edgeIds.indexOf(edgeId); if (k >= 0) p.edgeIds.splice(k + 1, 0, id2); const q = p.replaces.indexOf(edgeId); if (q >= 0) p.replaces.splice(q + 1, 0, id2); }
  return id2;
}
/** Splits a stretch into [before, tunnel|bridge, after]: a tunnel where the line runs far above its own ends, a bridge across a wide river floodplain. */
/**
 * Stage 12: every stretch too hard for open ground (land.ts H_TUNNEL) -- and every long high stretch -- becomes a tunnel of its own, however many a path has and
 * however long (the planner already refused what this year's technology cannot dig). null = nothing to tunnel, the old rules (bridges) apply.
 */
function hardSplit(w: World, part: number[], thr: number, minLen: number): { cells: number[]; fac?: "tunnel" | "bridge" }[] | null {
  const last = part.length - 1, hard = (k: number) => hardnessAt(w, part[k]) >= H_TUNNEL, high = (k: number) => w.elevM(part[k]) >= thr || hard(k);
  const runs: [number, number][] = []; let s = -1, anyHard = false;
  for (let k = 1; k <= last; k++) {
    if (k < last && high(k)) { if (s < 0) { s = k; anyHard = false; } if (hard(k)) anyHard = true; }
    else if (s >= 0) { if (k - s >= (anyHard ? 1 : minLen)) runs.push([s, k]); s = -1; }
  }
  if (!runs.length) return null;
  const out: { cells: number[]; fac?: "tunnel" | "bridge" }[] = []; let from = 0;
  for (const [a, b] of runs) { if (a - 1 > from) out.push({ cells: part.slice(from, a) }); out.push({ cells: part.slice(a - 1, b + 1), fac: "tunnel" }); from = b; }
  if (last - from >= 1) out.push({ cells: part.slice(from) });
  return out.filter((o) => o.cells.length >= 2);
}
export function facilitySplit(w: World, mode: Mode, part: number[], fine = false): { cells: number[]; fac?: "tunnel" | "bridge" }[] {
  if (part.length < 3) return [{ cells: part }];
  const last = part.length - 1, ends = Math.max(w.elevM(part[0]), w.elevM(part[last])), thr = ends + (fine ? (mode === "rail" ? 400 : 600) : (mode === "rail" ? 500 : 800)), minLen = fine ? 2 : mode === "rail" ? 2 : 3;
  if (w.land12) { const hs = hardSplit(w, part, thr, minLen); if (hs) return hs; }
  if (part.length < 5) return [{ cells: part }];
  const longest = (pred: (k: number) => boolean, min: number): [number, number] | null => {
    let best: [number, number] | null = null, s = -1;
    for (let k = 1; k < last; k++) { if (pred(k)) { if (s < 0) s = k; } else if (s >= 0) { if (k - s >= min && (!best || k - s > best[1] - best[0])) best = [s, k]; s = -1; } }
    if (s >= 0 && last - s >= min && (!best || last - s > best[1] - best[0])) best = [s, last];
    return best;
  };
  let tun = longest((k) => w.elevM(part[k]) >= thr, minLen);
  if (tun && tun[1] - tun[0] > 6) { const c = Math.floor((tun[0] + tun[1]) / 2); tun = [c - 3, c + 3]; }   // a tunnel is at most about 30 km on this grid: the rest of a high stretch is open line
  const bri = tun ? null : longest((k) => !!w.river[part[k]], fine ? 1 : 2), hit = tun ?? bri; if (!hit) return [{ cells: part }];
  const fac: "tunnel" | "bridge" = tun ? "tunnel" : "bridge", out: { cells: number[]; fac?: "tunnel" | "bridge" }[] = [], pre = part.slice(0, hit[0]), mid = part.slice(hit[0] - 1, hit[1] + 1), post = part.slice(hit[1]);
  if (pre.length >= 2) out.push({ cells: pre }); out.push({ cells: mid, fac }); if (post.length >= 2) out.push({ cells: post });
  return out;
}
export interface LayOpts { open: boolean; surface: Surface; quality: number; built: number; month: number; standard?: Standard; mode?: Mode; op?: string; facilities?: boolean; /** Stage 48: keep the centre line of each new edge (align48.ts): a new 新幹線/リニア of a Stage 48 game */ centre48?: boolean; /** Stage 48 round 3: a step between two cells that are not neighbours is a deep-sea リニア tunnel (deepsea48.ts) */ deep48?: boolean }
/**
 * Lay a grid path onto the network. Steps that already run along an existing edge are shared (designation overlap);
 * everything else becomes new edges. Crossings/touches of existing roads become junctions. Returns the ordered chain.
 */
export function layPath(sim: SimState, w: World, pathCells: number[], o: LayOpts): { chain: RouteEdgeRef[]; created: string[] } {
  const cells = pathCells.filter((c, i) => i === 0 || c !== pathCells[i - 1]);
  const chain: RouteEdgeRef[] = [], created: string[] = [];
  if (cells.length < 2 || cells[0] === cells[cells.length - 1]) return { chain, created };
  const mode = o.mode ?? "road", forced = new Map<number, string>();   // nodes chosen as breakpoints stay visible to this mode even when only the other mode used them so far
  // The index is taken once and kept up to date by hand (a node made, an edge split, an edge laid): rebuilding it from every edge after each of those cost a fifth of the whole game.
  let idx = ownIndex(buildIndex(sim, mode)); const n = cells.length;
  const shared = (i: number) => idx.step.has(stepKey(cells[i], cells[i + 1]));       // step i -> i+1
  // 1) make sure every breakpoint cell is a node (splitting existing edges where a path touches their interior)
  const bp: number[] = [];
  for (let i = 0; i < n; i++) {
    const c = cells[i], inNet = idx.nodeByCell.has(c) || idx.cellEdge.has(c), sp = i > 0 && shared(i - 1), sn = i < n - 1 && shared(i);
    if (i === 0 || i === n - 1 || idx.nodeByCell.has(c) || w.cityByCell.has(c) || (inNet && !(sp && sn)) || sp !== sn || (o.deep48 && ((i > 0 && isGap48(w, cells[i - 1], c)) || (i < n - 1 && isGap48(w, c, cells[i + 1]))))) bp.push(i);
  }
  for (const i of bp) {
    const c = cells[i]; if (idx.nodeByCell.has(c) && !idx.cellEdge.has(c)) continue;   // a node that another mode put on this cell does not break an edge that merely passes through it: split it
    const eid = idx.cellEdge.get(c);
    if (eid) { const e = sim.edges[eid], at = e.cells.indexOf(c); const nid = nodeAtCell(sim, w, idx, c, "junction"); const id2 = splitEdge(sim, w, eid, at, nid); indexEdge(idx, sim.edges[id2]); idx.cellEdge.delete(c); }
    else nodeAtCell(sim, w, idx, c, i === 0 || i === n - 1 ? "end" : "junction");
    forced.set(c, idx.nodeByCell.get(c)!);
  }
  // 2) walk breakpoint to breakpoint
  const addNew = (seg: number[]) => {
    const a = idx.nodeByCell.get(seg[0])!, b = idx.nodeByCell.get(seg[seg.length - 1])!;
    if (a === b) return;
    // one mountain pass per new edge, at the highest interior cell when it clearly stands above both ends
    let hi = -1, he = -1e9;
    for (let k = 2; k < seg.length - 2; k++) if (w.elevM(seg[k]) > he) { he = w.elevM(seg[k]); hi = k; }
    const base = Math.max(w.elevM(seg[0]), w.elevM(seg[seg.length - 1]));
    const parts: number[][] = mode === "road" && hi > 0 && he - base >= 250 && !idx.nodeByCell.has(seg[hi]) ? [seg.slice(0, hi + 1), seg.slice(hi)] : [seg];
    if (parts.length === 2) nodeAtCell(sim, w, idx, seg[hi], "pass");
    // Stage 3: a long tunnel or a long bridge is a facility in its own right, an edge of its own that is built (and costs) separately
    const pieces: { cells: number[]; fac?: "tunnel" | "bridge" }[] = [];
    const deepStep = !!o.deep48 && seg.length === 2 && isGap48(w, seg[0], seg[1]);   // Stage 48 round 3: the sea run between two shores is ONE tunnel edge
    if (deepStep) pieces.push({ cells: seg, fac: "tunnel" }); else
    for (const part of parts) for (const pc of o.facilities ? facilitySplit(w, mode, part, !!sim.tech) : [{ cells: part }]) pieces.push(pc);
    for (const pc of pieces) { if (pc.fac) { nodeAtCell(sim, w, idx, pc.cells[0], "junction"); nodeAtCell(sim, w, idx, pc.cells[pc.cells.length - 1], "junction"); } }
    for (const { cells: part, fac } of pieces) {
      const pa = idx.nodeByCell.get(part[0]) ?? nodeAtCell(sim, w, idx, part[0], "junction"), pb = idx.nodeByCell.get(part[part.length - 1]) ?? nodeAtCell(sim, w, idx, part[part.length - 1], "junction"), id = newId(sim, "edge");
      const e: SimEdge = { ...newEdgeDefaults(), id, a: pa, b: pb, cells: part, surface: o.surface, quality: o.quality, built: o.built, open: o.open, state: o.open ? "open" : "closed", standard: o.standard ?? "rural", maxGradePct: maxGradePct(w, part), ...(sim.stage3 ? { curv: curvature(w, part) } : {}), builtMonth: o.open ? o.month : null, region: regionOfCells(w, part), ...(mode === "rail" ? { mode: "rail" as const, op: o.op ?? "jnr" } : {}) };
      if (o.centre48 && sim.a48 && part.length > 2) { const sel = centreline48(w, part); if (sel.length < part.length) e.sel48 = sel; }
      e.lengthKm = edgeLengthKm(w, sim, e); sim.edges[id] = e; created.push(id); chain.push({ edgeId: id, dir: 1 });
      if (fac) { e.facility = fac; const mid = part[Math.floor(part.length / 2)], near = [...w.cities].sort((p, q) => cellDistKm(w, p.cell, mid) - cellDistKm(w, q.cell, mid))[0], key = `fac:${near.id}:${fac}`, k = (sim.routeCounters[key] = (sim.routeCounters[key] ?? 0) + 1); e.facilityName = deepStep ? `deep:${near.name.replace(/市$/, "")}${k}号海底リニアトンネル` : `${near.name.replace(/市$/, "")}${k}号${fac === "tunnel" ? "トンネル" : "橋"}`; }
    }
    void a; void b;
  };
  for (let q = 0; q + 1 < bp.length; q++) {
    const s = bp[q], t = bp[q + 1], seg = cells.slice(s, t + 1);
    if (shared(s)) { const hit = idx.step.get(stepKey(cells[s], cells[s + 1]))!, e = sim.edges[hit.edge]; chain.push({ edgeId: e.id, dir: idx.nodeByCell.get(cells[s]) === e.a ? 1 : -1 }); }
    else { const before = created.length; addNew(seg); for (let k = before; k < created.length; k++) indexEdge(idx, sim.edges[created[k]]); }
  }
  if (process.env.KFM_CHECK_INDEX) { const f = buildIndexRaw(sim, mode); for (const [c, id] of forced) f.nodeByCell.set(c, id); const same = (a: Map<unknown, unknown>, b: Map<unknown, unknown>) => a.size === b.size && [...a].every(([k, v]) => JSON.stringify(b.get(k)) === JSON.stringify(v)); if (!same(f.cellEdge, idx.cellEdge) || !same(f.step, idx.step) || f.roadCells.size !== idx.roadCells.size || !same(f.nodeByCell, idx.nodeByCell)) throw new Error("layPath: the hand-kept index differs from a rebuilt one"); }
  return { chain, created };
}
/** Structural self-check used by tests and by load: returns a list of problems (empty = consistent). */
/** Stage 37: a route whose edge chain has a gap (an edge missing, or two edges that do not meet) is cut at the first gap and keeps the part that is connected -- a route with nothing connected left is removed. Returns how many routes were changed. Used when a save is read, so that one stale route does not make a whole game unreadable (the stored text itself is never touched). */
export function repairRouteChains(sim: SimState): number {
  let n = 0;
  for (const r of Object.values(sim.routes)) {
    let prev: string | null = null, keep = r.edges.length;
    for (let i = 0; i < r.edges.length; i++) {
      const ref = r.edges[i], e = sim.edges[ref.edgeId]; if (!e) { keep = i; break; }
      const from = ref.dir === 1 ? e.a : e.b, to = ref.dir === 1 ? e.b : e.a;
      if (prev !== null && prev !== from) { keep = i; break; } prev = to;
    }
    if (keep < r.edges.length) { n++; if (keep === 0) delete sim.routes[r.id]; else r.edges = r.edges.slice(0, keep); }
  }
  return n;
}
export function checkIntegrity(sim: SimState): string[] {
  const bad: string[] = [];
  for (const e of Object.values(sim.edges)) {
    if (!sim.nodes[e.a] || !sim.nodes[e.b]) bad.push(`edge ${e.id}: missing node`);
    else {
      if (e.cells[0] !== sim.nodes[e.a].cell || e.cells[e.cells.length - 1] !== sim.nodes[e.b].cell) bad.push(`edge ${e.id}: end cells differ from nodes`);
      if (e.a === e.b) bad.push(`edge ${e.id}: loop`);
    }
    if (e.built < 0 || e.built > 1 || e.quality < 0 || e.quality > 100 || e.weathering < 0 || e.weathering > 100) bad.push(`edge ${e.id}: out of range`);
  }
  const seen = new Set<string>();
  for (const r of Object.values(sim.routes)) {
    const key = r.special ? `special:${r.special}` : `${r.grade}:${r.scope}:${r.number}${r.gen ? `:${r.gen}` : ""}`;   // (Stage 41: a LATER 国道0号 is a route of its own, told by its year -- one per relocation, so two are a valid game; the same number AND year twice is still a duplicate)
    if (r.active) { if (seen.has(key)) bad.push(`route number duplicated: ${key}`); seen.add(key); }
    let prev: string | null = null;
    for (const ref of r.edges) {
      const e = sim.edges[ref.edgeId]; if (!e) { bad.push(`route ${r.id}: missing edge ${ref.edgeId}`); continue; }
      const from = ref.dir === 1 ? e.a : e.b, to = ref.dir === 1 ? e.b : e.a;
      if (prev !== null && prev !== from) bad.push(`route ${r.id}: chain broken at ${ref.edgeId}`);
      prev = to;
    }
  }
  for (const r of Object.values(sim.routes)) for (const id of r.oldEdges ?? []) if (!sim.edges[id]) bad.push(`route ${r.id}: missing old edge ${id}`);
  for (const p of Object.values(sim.projects)) for (const id of p.edgeIds) if (!sim.edges[id]) bad.push(`project ${p.id}: missing edge ${id}`);
  return bad;
}

/**
 * Stage 41: a save made before the integrity check knew that every relocation makes its own 国道0号 may hold two or more of them without a year on the later ones. The first (earliest) keeps its plain name; each later one is given the year it was made in
 * (from its own history) and named like the ones made today, 国道0号(年). Nothing is removed. A later one whose year cannot be told, or that shares its year with another, is left alone (and the integrity check refuses the save as before).
 * Returns how many routes were given a year.
 */
export function repairRoad0Years(sim: SimState, isBoundaryYear?: (year: number) => boolean): number {
  const zeros = Object.values(sim.routes).filter((r) => r.active && r.grade === "national" && r.scope === "JP" && r.number === 0 && !r.gen);
  if (zeros.length < 2) return 0;
  const made = (r: (typeof zeros)[number]) => (r.history?.length ? Math.min(...r.history.map((h) => h.month)) : Number.POSITIVE_INFINITY);
  zeros.sort((a, b) => made(a) - made(b) || (a.id < b.id ? -1 : 1)); let n = 0; const used = new Set<number>(Object.values(sim.routes).filter((r) => r.grade === "national" && r.scope === "JP" && r.number === 0 && r.gen).map((r) => r.gen!));
  for (const r of zeros.slice(1)) { const m = made(r); if (!Number.isFinite(m)) continue; const year = sim.startYear + Math.floor(m / 12); if (used.has(year)) continue; if (isBoundaryYear && !isBoundaryYear(year)) continue; used.add(year); r.gen = year; r.name = `国道0号(${year}年)`; n++; }
  return n;
}
