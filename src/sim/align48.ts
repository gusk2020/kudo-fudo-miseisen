/**
 * Stage 48: the continuous centre line of a new 新幹線 / リニア.
 *
 * A line is still found and stored on the 5 km grid (`cells`: terrain, tunnels, bridges, ownership and routes work on it as before), but a straight run that is not
 * along a grid axis is a staircase of cells. For a new highgrade railway of a Stage 48 game the edge also keeps `sel48`: the few cells of its chain that are the corners of
 * the line (a subsequence of `cells`, first and last included). The line IS the straight segments between those cells' centres: it is what is drawn (edgeShape), tapped
 * (edgePoints) and measured (edgeLengthKm -> lengthKm -> cost and building time), so the picture, the length and the price agree. Every selected cell is a cell of the path, so
 * nothing leaves the path's own corridor by more than `CENTRE48.tolCells` (a cell is 5 km). An edge without `sel48` (every older edge, every road, every ordinary railway) is drawn
 * and measured exactly as before.
 */
import type { World } from "./world";

export const CENTRE48 = { tolCells: 0.8 };

/** Ramer-Douglas-Peucker over the cell centres: the indices (into `cells`) of the corners that keep every cell centre within `tol` cells of the line. */
export function centreline48(w: World, cells: number[], tolCells = CENTRE48.tolCells): number[] {
  const n = cells.length; if (n <= 2) return cells.slice();
  const pos = cells.map((k) => w.cellPos(k)), tol = tolCells * w.cell, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!; if (b <= a + 1) continue;
    const [ax, ay] = pos[a], [bx, by] = pos[b], L = Math.hypot(bx - ax, by - ay) || 1; let m = -1, md = -1;
    for (let q = a + 1; q < b; q++) { const d = Math.abs((bx - ax) * (ay - pos[q][1]) - (ax - pos[q][0]) * (by - ay)) / L; if (d > md) { md = d; m = q; } }
    if (md > tol) { keep[m] = 1; stack.push([a, m], [m, b]); }
  }
  const out: number[] = []; for (let q = 0; q < n; q++) if (keep[q]) out.push(cells[q]); return out;
}
/** `sel` is a valid selection of `cells`: integers, a subsequence, first and last cell of the edge. */
export function validSel48(cells: number[], sel: unknown): sel is number[] {
  if (!Array.isArray(sel) || sel.length < 2 || sel.length > cells.length || sel[0] !== cells[0] || sel[sel.length - 1] !== cells[cells.length - 1]) return false;
  let i = 0; for (const k of sel) { if (!Number.isInteger(k)) return false; while (i < cells.length && cells[i] !== k) i++; if (i >= cells.length) return false; i++; }
  return true;
}
/** The selection of the two pieces of an edge split at cells[at]: each keeps its own corners and gains the split cell as a corner. */
export function splitSel48(cells: number[], sel: number[], at: number): [number[], number[]] {
  const pos = new Map<number, number>(); cells.forEach((k, i) => pos.set(k, i));
  const c = cells[at], before = sel.filter((k) => (pos.get(k) ?? 0) < at), after = sel.filter((k) => (pos.get(k) ?? 0) > at);
  return [[...before, c], [c, ...after]];
}
/** Corners per 100 km of a line (turns of more than `deg` degrees between successive segments) and the sharpest turn: "how many curves" of a drawn line. */
export function cornerStats(pts: [number, number][], deg = 8): { corners: number; per100km: number; maxTurnDeg: number; km: number } {
  let km = 0, corners = 0, mx = 0; for (let i = 1; i < pts.length; i++) km += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  for (let i = 1; i + 1 < pts.length; i++) { const h1 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), h2 = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]); let d = Math.abs(h2 - h1); if (d > Math.PI) d = 2 * Math.PI - d; const dd = (d * 180) / Math.PI; mx = Math.max(mx, dd); if (dd > deg) corners++; }
  return { corners, per100km: km > 0 ? (corners / km) * 100 : 0, maxTurnDeg: mx, km };
}
