/**
 * Stage 46c: one bridge or tunnel on the map, however many lines use it (display only).
 *
 * The network keeps every structure as its own edge -- the road bridge, the railway beside it (parallel46.ts), the expressway and the 新幹線 built later, each with its own
 * years, traffic, cost and history. On the map they are drawn as ONE structure: the group's representative is drawn (a single deck or bore, in the colour of the most
 * prominent kind of traffic on it) and the other members are not drawn at all. Tapping the structure (なぜ?) lists every line on it.
 *
 * Structures belong together when they are the same kind (bridge with bridge, tunnel with tunnel) and either
 *  - run along mostly the same cells (at least SHARE46 of the shorter one's cells), or
 *  - lie side by side along the same corridor: both ends near each other (either way round) and the middles near each other, "near" scaled to the structure's length
 *    (NEAR46_FRAC of the shorter length, between NEAR46_MIN_KM and NEAR46_MAX_KM).
 * Two tunnels that only meet at a junction, or crossings to another shore, island or landing, are not joined. Only what the caller passes in (the structures visible under the
 * current layers) is grouped, so a road-only map groups the road structures and a rail-only map the railway ones. Pure; no place names.
 */
import { modeOf, type SimEdge } from "../sim/types";

export const SHARE46 = 0.5, NEAR46_FRAC = 0.35, NEAR46_MIN_KM = 3, NEAR46_MAX_KM = 25;
export type Group46 = { rep: string; members: string[] };
type Vec = readonly [number, number];

/** Which line the single drawn structure takes its colour from: 新幹線 / リニア, then an expressway, then a railway, then a road (the same order the legend reads). */
export const repRank46 = (e: SimEdge) => (modeOf(e) === "rail" ? (e.standard === "highgrade" ? 4 : 2) : e.standard === "highgrade" ? 3 : 1);
const isStructure = (e: SimEdge) => (e.facility === "bridge" || e.facility === "tunnel") && e.cells.length >= 2;

/** Groups of structures that are drawn as one. Every edge passed in that is a bridge or a tunnel gets an entry (a structure alone is a group of one). */
export function sharedGroups46(edges: readonly SimEdge[], cellPos: (c: number) => Vec, extraRank?: (e: SimEdge) => number): Map<string, Group46> {
  const list = edges.filter(isStructure), n = list.length, parent = list.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const join = (i: number, j: number) => { const a = find(i), b = find(j); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); };
  const sets = list.map((e) => new Set(e.cells)), end = list.map((e) => [cellPos(e.cells[0]), cellPos(e.cells[e.cells.length - 1]), cellPos(e.cells[Math.floor(e.cells.length / 2)])] as const);
  const d = (p: Vec, q: Vec) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const byCell = new Map<number, number[]>(); list.forEach((e, i) => { for (const c of sets[i]) { const l = byCell.get(c); if (l) l.push(i); else byCell.set(c, [i]); } });
  // (1) along the same cells
  const counted = new Map<string, number>();
  for (const l of byCell.values()) if (l.length > 1) for (let x = 0; x < l.length; x++) for (let y = x + 1; y < l.length; y++) { const k = l[x] < l[y] ? `${l[x]}:${l[y]}` : `${l[y]}:${l[x]}`; counted.set(k, (counted.get(k) ?? 0) + 1); }
  for (const [k, c] of counted) { const [i, j] = k.split(":").map(Number); if (list[i].facility === list[j].facility && c >= SHARE46 * Math.min(sets[i].size, sets[j].size)) join(i, j); }
  // (2) side by side along the same corridor
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (list[i].facility !== list[j].facility) continue;
    const near = Math.min(NEAR46_MAX_KM, Math.max(NEAR46_MIN_KM, NEAR46_FRAC * Math.min(list[i].lengthKm || 0, list[j].lengthKm || 0)));
    const [a0, a1, am] = end[i], [b0, b1, bm] = end[j];
    if (d(am, bm) > near) continue;
    if ((d(a0, b0) <= near && d(a1, b1) <= near) || (d(a0, b1) <= near && d(a1, b0) <= near)) join(i, j);
  }
  const groups = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = find(i), g = groups.get(r); if (g) g.push(i); else groups.set(r, [i]); }
  const out = new Map<string, Group46>(), rank = (e: SimEdge) => repRank46(e) * 100 + (extraRank?.(e) ?? 0);
  for (const g of groups.values()) {
    const es = g.map((i) => list[i]).sort((p, q) => rank(q) - rank(p) || (p.id < q.id ? -1 : 1)), grp = { rep: es[0].id, members: es.map((e) => e.id) };
    for (const e of es) out.set(e.id, grp);
  }
  return out;
}
