/**
 * Stage 47: how straight or curved a newly planned line is, by kind.
 *
 *   curvy    ordinary road / ordinary railway: more bends than before, following the lie of the land
 *   straight expressway / 新幹線 (highgrade): long straight runs where the ground allows
 *   maglev   リニア: nearly straight; only the worst ground still turns it
 *
 * Applies to NEW lines the yearly planner lays (planning.ts). Saved edges are never rewritten, the starting network (seed*.ts), the ceremony
 * and the hand-drawn special lines (special*.ts, specialDraw41.ts) do not go through here. Nothing here draws from the sim's random stream:
 * the "noise" is a pure hash of the cell, so a given world and year always give the same line.
 */
import { MTN_RIDGE_MIN, mountainBarrier, pathfind, type PathOpts, type World } from "./world";

export type AlignKind = "plain" | "curvy" | "straight" | "maglev";

/** Tunables (candidates: the owner gave no numbers). */
export const ALIGN47 = {
  /** curvy: cost multiplier 1 + (BASE + RELIEF * local relief) * noise, noise 0..1 smooth over ~NOISE_CELLS cells (15 km) */
  curvyBase: 0.7, curvyRelief: 1.4, noiseCells: 3,   // round 3: 0.55 / 0.9 left some mountain pairs (長野〜名古屋 road) with fewer bends than the old path; 0.7 / 1.4 (the steeper the ground, the stronger the pull to follow it) fixed all of them in the game world
  /** curvy: waypoints this share of the line's length beside the chord (one on a line of >= meanderMinCells cells, two on >= meanderTwoCells) */
  meanderShare: 0.15, meanderMinCells: 8, meanderTwoCells: 22,
  /** straight / maglev: a straight chord replaces the found path when it costs at most `tol` times as much (same cost terms as the path finder), looking `reach` cells ahead */
  tol: { straight: 1.2, maglev: 2.2 } as Record<"straight" | "maglev", number>,
  reach: { straight: 30, maglev: 80 } as Record<"straight" | "maglev", number>,
  /** a chord may not cross higher barrier ground than the path it replaces by more than this (maglev) / at all (straight) */
  barrierSlack: { straight: 0, maglev: 3 } as Record<"straight" | "maglev", number>,
};

/** Stage 48 (games with `sim.a48`): 新幹線 and リニア are straighter still -- fewer, gentler curves; リニア may run through mountains and under the ground nearly straight (its tunnel costs and the year's technology still apply). Candidates, measured in tests/unit/align48.test.ts. */
export const ALIGN48 = {
  tol: { straight: 1.6, maglev: 3.4 } as Record<"straight" | "maglev", number>,
  reach: { straight: 50, maglev: 160 } as Record<"straight" | "maglev", number>,
  barrierSlack: { straight: 0.5, maglev: 8 } as Record<"straight" | "maglev", number>,
};
/** Which look a new line gets. `maglevOk`: the planner's year / technology / distance say this highgrade railway will open as a リニア. */
export function alignKind(sim: { a47?: true }, mode: "road" | "rail", std: string, maglevOk: boolean): AlignKind {
  if (!sim.a47) return "plain";   // a game saved before Stage 47 keeps planning exactly as it did
  if (std === "highgrade") return mode === "rail" && maglevOk ? "maglev" : "straight";
  return "curvy";
}

const hash2 = (i: number, j: number) => { let h = Math.imul(i * 374761393 + j * 668265263 + 1013904223, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** smooth value noise 0..1 on a lattice of `s` cells */
function noise(w: World, k: number, s: number, shift = 0): number {
  const x = (k % w.nx) / s + shift * 17.3, y = ((k / w.nx) | 0) / s + shift * 9.1, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** local relief (0..1) around a cell: the steepest drop to a neighbour, in percent / 10 */
function relief(w: World, k: number): number {
  const i = k % w.nx, j = (k / w.nx) | 0; let m = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= w.nx || b >= w.ny) continue; m = Math.max(m, Math.abs(w.t.elev[b * w.nx + a] - w.t.elev[k])); }
  return Math.min(1, m / (w.cell * 1000) * 100 / 10);
}

/** Cost of one step, the same terms as pathfind's (slope, river, drawn-range barrier), without the reference-corridor bias. */
function stepCost(w: World, c: number, n: number, rail: boolean, ease: number, sea?: number): number {
  if (sea && (w.t.land[n] !== 1 || w.t.land[c] !== 1)) return Math.hypot((n % w.nx) - (c % w.nx), ((n / w.nx) | 0) - ((c / w.nx) | 0)) * w.cell * sea;   // Stage 48 round 3: open sea under a deep-sea リニア tunnel (deepsea48.ts)
  const t = w.t, dkm = Math.hypot((n % w.nx) - (c % w.nx), ((n / w.nx) | 0) - ((c / w.nx) | 0)) * w.cell, slope = Math.abs(t.elev[n] - t.elev[c]) / (dkm * 1000) * 100, ez = 1 - ease;
  let f = rail ? 1 + ez * (0.18 * slope + 0.06 * slope * slope + (w.river[n] ? 0.3 : 0) + (t.elev[n] > 1200 ? 0.6 : 0)) : 1 + ez * (0.07 * slope + 0.012 * slope * slope + (w.river[n] ? 0.5 : 0) + (t.ridge[n] > 0.5 ? 0.35 : 0) + (t.elev[n] > 1500 ? 0.5 : 0));
  const mb = w.barrier ? mountainBarrier(t.barrier[n], t.elev[n]) * (1 + slope / 8) : 0; if (mb > 0) f += mb * (rail ? (t.elev[n] > 1300 ? 5 : 1.3) : 1) * Math.max(0.4, 1 - 1.4 * ease);
  return dkm * f;
}
/** 8-connected grid line from a to b (Bresenham), inclusive. */
function gridLine(w: World, a: number, b: number): number[] {
  let x = a % w.nx, y = (a / w.nx) | 0; const x1 = b % w.nx, y1 = (b / w.nx) | 0, dx = Math.abs(x1 - x), dy = -Math.abs(y1 - y), sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1; let err = dx + dy; const out = [a];
  while (x !== x1 || y !== y1) { const e2 = 2 * err; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } out.push(y * w.nx + x); }
  return out;
}
const maxBarrier = (w: World, cells: number[]) => { let m = 0; for (const k of cells) m = Math.max(m, mountainBarrier(w.t.barrier[k], w.t.elev[k])); return m; };

/**
 * Replace stretches of `path` by straight chords where the ground allows. `keep(a, b)`: true for a step that already is part of the network
 * (a chord never replaces a stretch that uses one: existing track is not abandoned). Start and end cells never move.
 */
export function straighten(w: World, path: number[], kind: "straight" | "maglev", rail: boolean, ease: number, keep?: (a: number, b: number) => boolean, T: typeof ALIGN47 | typeof ALIGN48 = ALIGN47, sea?: number): number[] {
  const n = path.length; if (n < 4) return path;
  const tol = T.tol[kind], reach = T.reach[kind], slack = T.barrierSlack[kind], isl = w.t.island[path[0]];
  const pre = new Float64Array(n); for (let q = 1; q < n; q++) pre[q] = pre[q - 1] + stepCost(w, path[q - 1], path[q], rail, ease, sea);
  const keepAt = new Uint8Array(n); if (keep) for (let q = 1; q < n; q++) if (keep(path[q - 1], path[q])) keepAt[q] = 1;
  const out: number[] = [path[0]]; let i = 0;
  while (i < n - 1) {
    let took = -1, line: number[] | null = null;
    for (let j = Math.min(n - 1, i + reach); j >= i + 3; j--) {
      let kept = false; for (let q = i + 1; q <= j; q++) if (keepAt[q]) { kept = true; break; } if (kept) continue;
      const ln = gridLine(w, path[i], path[j]); let ok = true, cost = 0;
      for (let q = 0; q < ln.length; q++) { const k = ln[q]; if (sea ? w.t.land[k] === 2 : w.t.land[k] !== 1 || w.t.island[k] !== isl) { ok = false; break; } if (q) cost += stepCost(w, ln[q - 1], k, rail, ease, sea); }
      if (!ok || cost > tol * (pre[j] - pre[i]) + 1e-9) continue;
      const seg = path.slice(i, j + 1), bPath = maxBarrier(w, seg), bLine = maxBarrier(w, ln); if (bLine > MTN_RIDGE_MIN && bLine > bPath * (1 + slack) + slack) continue;
      took = j; line = ln; break;
    }
    if (line) { for (let q = 1; q < line.length; q++) out.push(line[q]); i = took; } else { out.push(path[i + 1]); i++; }
  }
  return out;
}


/**
 * Waypoints that make an ordinary line wind: one (two, S-shaped, on a long line) point(s) a share of the line's length to the side of the chord.
 * Each goes to whichever side has the easier ground (less relief, no drawn range, no river) -- so the bend follows the lie of the land, and a hash
 * of the end cells only decides ties. A point that is not land of the same island is tried nearer, then dropped.
 */
export function meanderVias(w: World, from: number, to: number, variant = 0): number[] {
  const x0 = from % w.nx, y0 = (from / w.nx) | 0, x1 = to % w.nx, y1 = (to / w.nx) | 0, L = Math.hypot(x1 - x0, y1 - y0); if (L < ALIGN47.meanderMinCells) return [];
  const nv = L >= ALIGN47.meanderTwoCells ? 2 : 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, isl = w.t.island[from], vias: number[] = [];
  const hard = (k: number) => relief(w, k) + (w.river[k] ? 0.3 : 0) + (w.barrier ? mountainBarrier(w.t.barrier[k], w.t.elev[k]) / 10 : 0);
  const at = (t: number, off: number): number => { const x = Math.round(x0 + (x1 - x0) * t + nx * off), y = Math.round(y0 + (y1 - y0) * t + ny * off); if (x < 0 || y < 0 || x >= w.nx || y >= w.ny) return -1; const k = y * w.nx + x; return w.t.land[k] === 1 && w.t.island[k] === isl ? k : -1; };
  let flip = hash2(from + variant * 7919, to + variant * 104729) < 0.5 ? 1 : -1;
  for (let q = 0; q < nv; q++) {
    const t = (q + 1) / (nv + 1); let best = -1, bestScore = Infinity;
    for (const sh of [1, -1]) for (const f of [1, 0.7, 0.45]) { const k = at(t, sh * f * ALIGN47.meanderShare * L); if (k < 0) continue; const sc = hard(k) * 2 + hard(at(t - 0.5 / (nv + 1), sh * f * ALIGN47.meanderShare * L * 0.5) >= 0 ? at(t - 0.5 / (nv + 1), sh * f * ALIGN47.meanderShare * L * 0.5) : k) + (f < 1 ? 0.2 * (1 - f) : 0) + (sh === flip ? 0 : 0.02); if (sc < bestScore) { bestScore = sc; best = k; } break; }
    if (best >= 0) vias.push(best); flip = -flip;
  }
  return vias;
}

/** shaping step of pathfindAligned */
function shaped(w: World, from: number, to: number, o: PathOpts, kind: "curvy" | "straight" | "maglev", keep?: (a: number, b: number) => boolean, variant = 0, a48 = false): number[] | null {
  if (kind === "curvy") {
    const s = ALIGN47.noiseCells, base = o.bias, o2: PathOpts = { ...o, bias: (k) => (base ? base(k) : 1) * (1 + (ALIGN47.curvyBase + ALIGN47.curvyRelief * relief(w, k)) * noise(w, k, s, variant)) };
    const vias = meanderVias(w, from, to, variant); if (!vias.length) return pathfind(w, from, to, o2);
    const stops = [from, ...vias, to], out: number[] = [];
    for (let q = 0; q + 1 < stops.length; q++) { const seg = pathfind(w, stops[q], stops[q + 1], { ...o2, margin: Math.min(o.margin ?? 14, 12) }); if (!seg) return pathfind(w, from, to, o2); for (const k of seg) if (out[out.length - 1] !== k) out.push(k); }
    return out;
  }
  const p = pathfind(w, from, to, o); if (!p) return p;
  // forward, backward, forward: the chord breakpoints of one pass are where the next one can join them into longer runs
  const kp = keep ? (a: number, b: number) => keep(a, b) || keep(b, a) : undefined, fwd = (q: number[]) => straighten(w, q, kind, !!o.rail, o.ease ?? 0, kp, a48 ? ALIGN48 : ALIGN47, o.sea), rev = (q: number[]) => fwd(q.slice().reverse()).reverse();
  return fwd(rev(fwd(p)));
}

/** Bend per km of a path: the heading change between successive ~20 km chords (4 cells) per km -- the grid's 5 km staircase does not count, a real bend does. (The `bendPerKm` of alignMetrics.) */
export function bendOf(w: World, cells: number[]): { bendPerKm: number; km: number } {
  const pos = cells.map((k) => w.cellPos(k)); let len = 0; for (let i = 1; i < pos.length; i++) len += Math.hypot(pos[i][0] - pos[i - 1][0], pos[i][1] - pos[i - 1][1]);
  let bend = 0, bp = NaN, last = 0; for (let i = 4; i < pos.length + 3; i += 4) { const k = Math.min(i, pos.length - 1); if (k === last) break; const h = Math.atan2(pos[k][1] - pos[last][1], pos[k][0] - pos[last][0]); if (!Number.isNaN(bp)) { let d = Math.abs(h - bp); if (d > Math.PI) d = 2 * Math.PI - d; bend += d; } bp = h; last = k; }
  return { bendPerKm: len > 0 ? bend / len : 0, km: len };
}
/** round 3: a curvy line must really have more bends than the plain path it replaces (it must follow the ground, not by luck of the noise); at most CURVY_TRIES shapes of the same line are tried (always the same ones), within a length limit. */
export const CURVY_TRIES = 4, CURVY_MORE = 1.1, CURVY_LONGER = 1.25;

/** The planner's path finder: `pathfind`, shaped by the kind of line. `plain` = exactly the old behaviour. A shaped path that visits a cell twice (a loop or a doubling-back) is never used: the plain path is. */
export function pathfindAligned(w: World, from: number, to: number, o: PathOpts, kind: AlignKind, keep?: (a: number, b: number) => boolean, a48 = false): number[] | null {
  if (o.sea && !(kind === "maglev" && a48)) o = { ...o, sea: undefined };   // Stage 48 round 3: the sea is for the リニア of a Stage 48 game only, whoever asks (deepsea48.ts)
  if (kind === "plain") return pathfind(w, from, to, o);
  const okPath = (p: number[] | null): p is number[] => !!p && new Set(p).size === p.length && p[0] === from && p[p.length - 1] === to;
  if (kind !== "curvy") { const p = shaped(w, from, to, o, kind, keep, 0, a48); return okPath(p) ? p : pathfind(w, from, to, o); }
  const plain = pathfind(w, from, to, o); if (!plain) return okPath(shaped(w, from, to, o, kind, keep)) ? shaped(w, from, to, o, kind, keep) : plain;
  const base = bendOf(w, plain); let best: number[] | null = null, bestBend = -1;
  for (let v = 0; v < CURVY_TRIES; v++) {
    const p = shaped(w, from, to, o, kind, keep, v); if (!okPath(p)) continue;
    const m = bendOf(w, p); if (m.km > base.km * CURVY_LONGER) continue;
    if (m.bendPerKm >= base.bendPerKm * CURVY_MORE) return p;
    if (m.bendPerKm > bestBend) { bestBend = m.bendPerKm; best = p; }
  }
  return best ?? plain;   // (the ground leaves no room for a more winding line: the old path, and the report says so)
}

/** Measures for comparing two paths (grid cells), in km: sinuosity = length / end-to-end; turn = heading change per km (as network.curvature); straightKm = longest stretch within `tolCells` of its own chord. */
export function alignMetrics(w: World, cells: number[], tolCells = 1) {
  const pos = cells.map((k) => w.cellPos(k)); let len = 0, turn = 0, prev = NaN;
  for (let i = 1; i < pos.length; i++) { const dx = pos[i][0] - pos[i - 1][0], dy = pos[i][1] - pos[i - 1][1]; len += Math.hypot(dx, dy); const h = Math.atan2(dy, dx); if (!Number.isNaN(prev)) { let d = Math.abs(h - prev); if (d > Math.PI) d = 2 * Math.PI - d; turn += d; } prev = h; }
  const chord = Math.hypot(pos[pos.length - 1][0] - pos[0][0], pos[pos.length - 1][1] - pos[0][1]);
  let best = 0; const tol = tolCells * w.cell;
  for (let i = 0; i < pos.length - 1; i++) {
    let j = i + 1; while (j < pos.length) { const [ax, ay] = pos[i], [bx, by] = pos[j], L = Math.hypot(bx - ax, by - ay) || 1; let ok = true; for (let q = i + 1; q < j; q++) { const d = Math.abs((bx - ax) * (ay - pos[q][1]) - (ax - pos[q][0]) * (by - ay)) / L; if (d > tol) { ok = false; break; } } if (!ok) break; j++; }
    best = Math.max(best, Math.hypot(pos[j - 1][0] - pos[i][0], pos[j - 1][1] - pos[i][1]));
  }
  // bend: heading change between successive ~20 km chords per km -- the grid's 5 km staircase does not count, a real bend does
  let bend = 0, bp = NaN, last = 0; for (let i = 4; i < pos.length + 3; i += 4) { const k = Math.min(i, pos.length - 1); if (k === last) break; const h = Math.atan2(pos[k][1] - pos[last][1], pos[k][0] - pos[last][0]); if (!Number.isNaN(bp)) { let d = Math.abs(h - bp); if (d > Math.PI) d = 2 * Math.PI - d; bend += d; } bp = h; last = k; }
  return { km: len, sinuosity: chord > 0 ? len / chord : 1, turnPerKm: len > 0 ? turn / len : 0, bendPerKm: len > 0 ? bend / len : 0, straightKm: best };
}

/**
 * Stage 47 (round 3): the length of NEW track a path would lay, measured the way the laid edges are (Euclidean distance between successive cell
 * centres, so a diagonal step is longer than a straight one), counting only steps that are not already part of the network (`shared`).
 * A path that is cut into several edges, or that rejoins existing track in the middle, is measured step by step, so splitting does not change it.
 */
export function newTrackKm(w: World, path: number[], shared: (a: number, b: number) => boolean): number {
  let km = 0; for (let q = 1; q < path.length; q++) if (!shared(path[q - 1], path[q])) { const a = w.cellPos(path[q - 1]), b = w.cellPos(path[q]); km += Math.hypot(a[0] - b[0], a[1] - b[1]); }
  return km;
}

/**
 * Which shape (and so which predicted kind) a new high-grade railway gets. The kind that really counts at opening (engine.maglevOpens) depends on the km of
 * NEW track, which depends on the path, which depends on the shape -- a circle. It is cut here, in at most two path searches and always in the same way:
 *   1. year / technology / policy do not allow a リニア at all                        -> 新幹線 shape.
 *   2. the リニア shape lays >= minKm of new track                                    -> リニア (shape and prediction agree).
 *   3. otherwise the 新幹線 shape: if it lays < minKm                                  -> 新幹線 (agree).
 *   4. otherwise (only the 新幹線 shape reaches minKm, the リニア shape does not)       -> the リニア-shaped path is kept (the shorter new track), which opens as a 新幹線;
 *      the prediction is then 新幹線 (made from the laid km by the caller), so prediction and opening still agree.
 * Never loops, never depends on the order of anything but the two paths. `maglevOk` is the opening's own rule asked with an unlimited km.
 */
export function chooseHighgrade(maglevOk: boolean, shape: (maglev: boolean) => number[] | null, newKm: (p: number[]) => number, minKm: number): { path: number[]; kind: "maglev" | "hsr"; rule: 1 | 2 | 3 | 4 } | null {
  if (!maglevOk) { const p = shape(false); return p ? { path: p, kind: "hsr", rule: 1 } : null; }
  const pm = shape(true); if (!pm) return null;
  if (newKm(pm) >= minKm) return { path: pm, kind: "maglev", rule: 2 };
  const ph = shape(false); if (!ph) return { path: pm, kind: "hsr", rule: 4 };
  return newKm(ph) < minKm ? { path: ph, kind: "hsr", rule: 3 } : { path: pm, kind: "hsr", rule: 4 };
}
