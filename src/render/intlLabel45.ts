/**
 * Stage 45 (3): where the name of an international destination is put. Stage 44 put it where the route's line met the edge of the map grid -- which, with 南鳥島 / 沖ノ鳥島 / 南西諸島 /
 * 樺太 / the northern islands on the grid, often landed on or beside an island. Now the name goes OUTSIDE the outermost land in the route's own heading (the land of every island, the far islets
 * that are drawn but not simulated included), at the size it is drawn at this zoom, and -- when that place is off the screen -- the place where the heading leaves the screen, if nothing on the
 * screen lies further out in that heading, or else a place along that screen edge clear of every island; only when no such place exists does it stay beyond the land, off the screen (the player pans to it). The nationwide view is never widened for a label.
 * Pure: the map's land and the screen in, a point out. Display only -- nothing in the game changes.
 */
import type { Vec } from "../core/types";
import type { World } from "../sim/world";

type Box = readonly [number, number, number, number];   // x0, y0, x1, y1 (world km, y up)
interface LandIx { pts: Vec[]; r: number[]; maxAlong: Map<string, number> }
const cache = new WeakMap<World, LandIx>();
/** Every land cell's centre and every islet (an off-grid one -- drawn, not simulated -- by its position and size). */
function landIx(w: World): LandIx {
  let ix = cache.get(w); if (ix) return ix;
  const pts: Vec[] = [], r: number[] = [], half = w.cell * 0.75;
  for (let k = 0; k < w.N; k++) if (w.t.land[k] === 1) { pts.push(w.cellPos(k)); r.push(half); }
  for (const s of w.islets ?? []) { pts.push(s.pos); r.push(Math.max(half, Math.sqrt(Math.max(1, s.areaKm2)) * 0.6)); }
  ix = { pts, r, maxAlong: new Map() }; cache.set(w, ix); return ix;
}
/** How far the land reaches in direction `d` (unit): the largest projection of any land on it. */
export function landMaxAlong(w: World, d: Vec, within?: Box): number {
  const ix = landIx(w);
  if (within) { let m = -Infinity; for (let i = 0; i < ix.pts.length; i++) { const p = ix.pts[i], q = ix.r[i]; if (p[0] + q < within[0] || p[0] - q > within[2] || p[1] + q < within[1] || p[1] - q > within[3]) continue; m = Math.max(m, p[0] * d[0] + p[1] * d[1] + q); } return m; }   // (only the land on the screen)
  const key = `${d[0].toFixed(4)},${d[1].toFixed(4)}`; let m = ix.maxAlong.get(key);
  if (m === undefined) { m = -Infinity; for (let i = 0; i < ix.pts.length; i++) m = Math.max(m, ix.pts[i][0] * d[0] + ix.pts[i][1] * d[1] + ix.r[i]); ix.maxAlong.set(key, m); }
  return m;
}
/** Does a box (centre, half sizes) touch any land, with `pad` around it? */
export function boxOnLand(w: World, c: Vec, hw: number, hh: number, pad = 0): boolean {
  const ix = landIx(w), x0 = c[0] - hw - pad, x1 = c[0] + hw + pad, y0 = c[1] - hh - pad, y1 = c[1] + hh + pad;
  for (let i = 0; i < ix.pts.length; i++) { const p = ix.pts[i], q = ix.r[i]; if (p[0] + q >= x0 && p[0] - q <= x1 && p[1] + q >= y0 && p[1] - q <= y1) return true; }
  return false;
}
export interface LabelSpot { at: Vec; onScreen: boolean; beyondLand: boolean }
/**
 * The centre of the label for a route leaving `from` in heading `d` (unit), the label `bw` x `bh` world units, `screen` the visible area (world) or null. `pad` = the clearance kept from land.
 * 1. beyond the land: the first point on the heading where the whole label lies past the outermost land in that heading;
 * 2. if that is off the screen, the point where the heading leaves the screen, if the label there lies past every island that is ON the screen in that heading;
 * 3. else the point where the heading leaves the screen, slid along that screen edge to the nearest place clear of land;
 * 4. else (1), off the screen.
 */
export function placeIntlLabel(w: World, from: Vec, d: Vec, bw: number, bh: number, screen: Box | null, pad: number): LabelSpot {
  const hw = bw / 2, hh = bh / 2, hx = Math.abs(d[0]) * hw + Math.abs(d[1]) * hh, base = from[0] * d[0] + from[1] * d[1];
  let t1 = Math.max(0, landMaxAlong(w, d) + pad + hx - base); for (let k = 0; k < 8 && boxOnLand(w, [from[0] + d[0] * t1, from[1] + d[1] * t1], hw, hh, pad); k++) t1 += pad;   // (a diagonal heading: keep the clearance all round the label, not only along the heading)
  const beyond: Vec = [from[0] + d[0] * t1, from[1] + d[1] * t1];
  const inside = (c: Vec) => !!screen && c[0] - hw >= screen[0] && c[0] + hw <= screen[2] && c[1] - hh >= screen[1] && c[1] + hh <= screen[3];
  if (!screen || inside(beyond)) return { at: beyond, onScreen: !!screen, beyondLand: true };
  // 2. walk back along the heading from where it leaves the screen
  let tExit = t1; { const lim = (p: number, v: number, lo: number, hi: number) => (v > 1e-9 ? (hi - p) / v : v < -1e-9 ? (lo - p) / v : Infinity); tExit = Math.min(t1, lim(from[0], d[0], screen[0] + hw, screen[2] - hw), lim(from[1], d[1], screen[1] + hh, screen[3] - hh)); }
  const step = Math.max(bh, w.cell * 2), t2 = landMaxAlong(w, d, screen) + pad + hx - base, cE: Vec = [from[0] + d[0] * tExit, from[1] + d[1] * tExit];
  if (tExit >= t2 && tExit >= 0 && inside(cE)) return { at: cE, onScreen: true, beyondLand: false };   // past every island ON THE SCREEN in this heading (what lies further is off the screen)
  // 3. slide along the screen edge from where the heading reaches it
  if (tExit > 0) {
    const e: Vec = [from[0] + d[0] * tExit, from[1] + d[1] * tExit], alongX = Math.abs(e[1] - (screen[1] + hh)) < 1e-6 || Math.abs(e[1] - (screen[3] - hh)) < 1e-6;
    const lo = alongX ? screen[0] + hw : screen[1] + hh, hi = alongX ? screen[2] - hw : screen[3] - hh, at0 = alongX ? e[0] : e[1];
    for (let k = 1; k * step <= hi - lo; k++) for (const s of [1, -1]) { const v = at0 + s * k * step; if (v < lo || v > hi) continue; const c: Vec = alongX ? [v, e[1]] : [e[0], v]; if (!boxOnLand(w, c, hw, hh, pad)) return { at: c, onScreen: true, beyondLand: false }; }
  }
  return { at: beyond, onScreen: false, beyondLand: true };
}
