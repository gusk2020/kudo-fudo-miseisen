/** Dynamic transport layer (roads and railways): redrawn on its own (time ticks, zoom end) without touching the terrain layers. */
import { isIslandRoute, isOcean } from "../sim/sea22";
import { isSpecialSym, shownSymbol } from "../sim/special41";
/** the symbols' own font comes last: a glyph the phone has is drawn by the phone, one it lacks by the game's subset (src/symbols41.css) */
export const SIGN_FONT = 'Arial, "Noto Sans JP", sans-serif, "KfmSym"';
import { Container, Graphics, Text } from "pixi.js";
import { edgeShape } from "../sim/network";
import { sideOffsets46 } from "../sim/parallel46";
import { sharedGroups46 } from "./shared46";
import { GRADE_MODE, GRADE_SHORT, NICK_SHORT, modeOf, type EdgeState, type Grade, type SimEdge, type SimState } from "../sim/types";
import { routeLabel, routeOfficial } from "../sim/engine";
import type { World } from "../sim/world";
import { FOREIGN, hubsAt, portSite } from "../sim/hubs";
import { INTL44, intlDef } from "../sim/intl44";
import { placeIntlLabel } from "./intlLabel45";
const INTL_MAX_DASHES = 60, INTL_HUB_MAX_ZOOM = 0.8;   // (0.8: the international flights and sea lanes only on a wide view -- at 1.2 a phone shows ~350 km, and those lines only cross the screen)   // Stage 44 (13): the cost of the international lines stays small on a phone
import { pickCityCircles } from "./cityCircles";
import { tierOf } from "../sim/tier23";
import { LINE, nameWidth, PROMOTED_NAME_ZOOM, placeNames, type Box, type NameCircle } from "./cityNames";
import { quays, seaPath } from "./seaPath";
import { isLakeFerry } from "../sim/ferry";
import type { Vec } from "../core/types";
import { AIR_LOCAL_STYLE, AIR_TRUNK_STYLE, SEA_LOCAL_STYLE, SEA_TRUNK_STYLE, airTier, seaTier, AIR_STYLE, airArc, BRIDGE, GONE_GREY, HIGHLIGHT_LAYERS, QUALITY_STEPS, RAIL_WIDTH_T, ROAD_WIDTH, TIER_OF, TUNNEL, buildProgressStroke, edgeStyle, shade, type Kind, type LineState, type Stroke } from "./style24";

export interface CerOverlay { pts: Vec[]; path?: Vec[]; ok: boolean; segs?: { pts: Vec[]; ferry: boolean }[]; strokes?: Vec[][]; handles?: boolean; sel?: number | null }   // Stage 9: strokes with their control points (handles) and the selected stroke   // segs: land pieces (solid) and sea crossings (dashed) of a previewed route
export interface RoadArgs {
  sim: SimState | null; w: World | null;
  layers: { roads: boolean; rail?: boolean; plans: boolean; signs: boolean; abandoned?: boolean; ports?: boolean; airports?: boolean; lanes?: boolean; econ?: boolean; intl?: boolean };
  cer: CerOverlay[]; pin: Vec | null;
  lite?: boolean;                                                        // light drawing for a slow device: solid lines instead of dashes, fewer labels, no ports
  sel?: string | null;
  hide?: string[];                                                       // legend filters (display only): grade ids, 'road'/'rail' state keys
  hl?: { edges: string[]; air?: [Vec, Vec] } | null;                    // Stage 23: the route chosen in the ledger / number list, drawn over everything in its own colour
  names?: boolean;                                                       // route-name text beside the number signs
}
const GRADE_RANK: Record<Grade, number> = { jnr: 4, national: 3, fu: 2, ken: 1, priv: 3 };
/** Condition = the shade of the kind's own hue (style24.ts); the legend text repeats every class. Kept as a list for the classic legend. */
export const COND = QUALITY_STEPS.map((s) => ({ min: s.min, col: shade("road", s.min), label: s.label }));
/** Stage 9: the map shows kinds, not administrative grades (those stay in the ledger, the route details and the history). */
export type EdgeKind = "road" | "hwy" | "rail" | "hsr" | "maglev";
export const kindOf = (e: Pick<SimEdge, "standard" | "maglev" | "mode">): EdgeKind => (modeOf(e) === "rail" ? (e.maglev ? "maglev" : e.standard === "highgrade" ? "hsr" : "rail") : e.standard === "highgrade" ? "hwy" : "road");
export const KIND_LABEL9: Record<EdgeKind, string> = { road: "道路", hwy: "高速道路", rail: "鉄道", hsr: "新幹線", maglev: "リニア" };
export const CASING: Record<Grade | "none", number> = { national: 0x8e1b1b, ken: 0x1b6b3a, fu: 0x5a2a8a, jnr: 0x0b2a55, priv: 0x2a2a6a, none: 0x3a3a3a };   // (the classic map-making legend only)

/** A dashed polyline. `clip` (world x0, y0, x1, y1), when given, leaves out the dashes outside it: the dash phase still runs along the whole line,
 *  so what is drawn inside is exactly what the unclipped line draws there. (Stage 44: close in, a sea route a few hundred km long is thousands of dashes,
 *  and every redraw re-uploaded them all -- an 18.8 MB vertex buffer that took 9 s to upload on CI's software GL, which is what held a tap there.) */
export function pattern(g: Graphics, pts: Vec[], dash: number[], clip?: readonly [number, number, number, number] | null) {
  let i = 0, left = dash[0], draw = true;
  for (let s = 0; s + 1 < pts.length; s++) {
    let [x, y] = pts[s]; const [bx, by] = pts[s + 1]; let seg = Math.hypot(bx - x, by - y); const ux = (bx - x) / (seg || 1), uy = (by - y) / (seg || 1);
    const out = !!clip && (Math.max(x, bx) < clip[0] || Math.min(x, bx) > clip[2] || Math.max(y, by) < clip[1] || Math.min(y, by) > clip[3]);   // the whole piece is outside: only the phase moves
    while (seg > 1e-6) { const step = Math.min(left, seg); if (draw && !out) { const ex = x + ux * step, ey = y + uy * step; if (!clip || !(Math.max(x, ex) < clip[0] || Math.min(x, ex) > clip[2] || Math.max(y, ey) < clip[1] || Math.min(y, ey) > clip[3])) { g.moveTo(x, -y); g.lineTo(ex, -ey); } } x += ux * step; y += uy * step; seg -= step; left -= step; if (left <= 1e-9) { i = (i + 1) % dash.length; draw = i % 2 === 0; left = dash[i]; } }
  }
}
const KEYS = ["city12", "halo", "facb", "ghost", "ferry", "plan", "cas", "old", "fillDash", "fill", "mid", "rcas", "rfill", "rtie", "rdash", "lanes", "fac", "nodes", "cityTop", "sel", "hl", "ov"];
/** Stage 23: a copy of a line moved sideways by d (world units) -- two lines that share a bridge or a tunnel are drawn side by side instead of one over the other. Display only. */
function offsetLine(pts: Vec[], d: number): Vec[] {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1; return [p[0] - (dy / n) * d, p[1] + (dx / n) * d] as Vec; });
}
/** Short cross-lines along a line (girders): where a bridge is, they make it read as a bridge at a glance and at any zoom where the line itself is wide enough to see. */
function girders(g: Graphics, pts: Vec[], step: number, half: number) {
  let carry = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay); if (len < 1e-9) continue; const ux = (bx - ax) / len, uy = (by - ay) / len;
    for (let d = step - carry; d <= len; d += step) { const x = ax + ux * d, y = ay + uy * d; g.moveTo(x - uy * half, -(y + ux * half)); g.lineTo(x + uy * half, -(y - ux * half)); carry = len - d; }
    if (len < step - carry) carry += len;
  }
}
const line = (g: Graphics, pts: Vec[]) => { g.moveTo(pts[0][0], -pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], -pts[i][1]); };
const opColour = (id: string) => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return [0x7a1f3d, 0x1f5f7a, 0x6b4a14, 0x3b6b1f, 0x5a2a8a, 0x8a3a1a, 0x1f3f8a][h % 7]; };

/** An airport mark (a small plane cross), u = one screen pixel in world units. */
function plane(g: Graphics, x: number, y: number, u: number, col: number) { g.poly([x - 7 * u, -y - 3 * u, x - 2 * u, -y - 3 * u, x - 2 * u, -y - 8 * u, x, -y - 8 * u, x, -y - 3 * u, x + 4 * u, -y - 3 * u, x + 4 * u, -y - 1 * u, x, -y - 1 * u, x, -y + 4 * u, x - 2 * u, -y + 4 * u, x - 2 * u, -y - 1 * u, x - 7 * u, -y - 1 * u]).fill({ color: col }).stroke({ width: u * 0.8, color: 0x222222 }); }
/** Port colours by tier (地方港湾 → 国際戦略港湾) and the line colours of the routes; the legend repeats them in words. */
export const PORT_COL2 = [0x4f95d6, 0x0f3f8c], PORT_SIZE = [6, 11];
export class RoadLayer {
  container = new Container(); private last: RoadArgs | null = null; private sig = "";
  // Everything below is created once and reused: creating and destroying Graphics/Text on every redraw leaked ~130 KB each time (Issue #7).
  private g = Object.fromEntries(KEYS.map((k) => [k, new Graphics()])) as Record<string, Graphics>;
  private nameLayer = new Container(); private names: Text[] = []; private intlTexts: Text[] = []; /** Stage 46c: the structures the last drawing grouped (tests): the drawn one of each shared group and the ones it stood for */ sharedDrawn: { reps: string[]; hidden: string[] } = { reps: [], hidden: [] }; /** Stage 44: what the last drawing put off the map (tests) */ intlDrawn: { links: number; air: number; sea: number; labels: string[]; spots: { name: string; at: Vec; w: number; h: number; onScreen: boolean; beyondLand: boolean }[] } = { links: 0, air: 0, sea: 0, labels: [] as string[], spots: [] }; private signLayer = new Container(); private signs: { c: Container; bg: Graphics; t: Text; nk: Text }[] = [];
  constructor() { for (const k of KEYS.filter((k) => k !== "ov")) this.container.addChild(this.g[k]); this.container.addChild(this.signLayer, this.nameLayer, this.g.ov); }
  private nameText(i: number): Text { let t = this.names[i]; if (!t) { t = new Text({ text: "", style: { fontSize: 12, fontWeight: "700", fill: 0x111111, stroke: { color: 0xffffff, width: 3 } } }); this.names[i] = t; this.nameLayer.addChild(t); } return t; }
  private sign(i: number) {
    let s = this.signs[i];
    if (!s) { const c = new Container(), bg = new Graphics(), t = new Text({ text: "", style: { fontSize: 10, fontWeight: "700", fill: 0xffffff } }), nk = new Text({ text: "", style: { fontSize: 9, fontWeight: "700", fill: 0xffffff, stroke: { color: 0x000000, width: 3 } } }); t.anchor.set(0.5); nk.anchor.set(0.5); nk.position.set(0, 16); c.addChild(bg, t, nk); this.signLayer.addChild(c); s = this.signs[i] = { c, bg, t, nk }; }
    return s;
  }
  /** Cheap change detector so a monthly tick that changed nothing visible costs nothing. */
  static signature(a: RoadArgs, zoom: number): string {
    let h = 0; const s = a.sim;
    if (s) {
      for (const e of Object.values(s.edges)) h = (h * 31 + (e.open ? 1 : 0) + (e.lost ? 2 : 0) + e.state.length * 5 + Math.floor(e.built * 10) * 4 + Math.floor(e.quality / 15) * 64 + e.cells.length + (e.nick ? 7 : 0) + e.standard.length * 13 + e.bypassedBy.length * 17 + (e.mode === "rail" ? 29 : 0)) >>> 0;
      for (const r of Object.values(s.routes)) h = (h * 31 + r.number + (r.special ? r.special.codePointAt(0)! : 0) + (r.active ? 1 : 0) + r.edges.length * 7 + r.oldEdges.length * 3 + (r.grade === "national" ? 3 : r.grade === "fu" ? 5 : r.grade === "jnr" ? 13 : r.grade === "priv" ? 17 : 11) + (r.nick ? 19 : 0)) >>> 0;
      for (const p of Object.values(s.projects)) h = (h * 31 + p.status.length + p.edgeIds.length) >>> 0;
      for (const c of Object.values(s.cities)) if (c.airport !== undefined) h = (h * 31 + 7) >>> 0;
      if (s.tier23) for (const [id, z] of Object.entries(s.tier23.zones)) h = (h * 31 + z.tier * 7 + z.facs.length + id.length) >>> 0;   // Stage 23
      if (s.city12) { for (const c of Object.values(s.city12)) h = (h * 31 + c.h.length * 7 + (c.h[c.h.length - 1] ?? 0) % 997) >>> 0; }
      if (s.metro) { for (const m of s.metro.list) h = (h * 31 + Math.round(m.pop / 1000) + m.cells.length * 3) >>> 0; }
      if (s.hubs) { for (const p of Object.values(s.hubs.ports)) h = (h * 31 + p.tier + (p.until ? 5 : 0)) >>> 0; for (const x of Object.values(s.hubs.airports)) h = (h * 31 + x.runwayM + (x.kind === "hub" ? 3 : 0) + (x.until ? 5 : 0)) >>> 0; for (const r of s.hubs.routes) h = (h * 31 + r.state.length + r.since) >>> 0; }
    }
    const L = a.layers;
    return `${h}|${Object.keys(s?.edges ?? {}).length}|${L.roads}${L.rail ?? 1}${L.plans}${L.signs}${L.abandoned ?? 1}${L.ports ?? 1}${L.airports ?? 1}${L.lanes ?? 1}${L.econ ?? 1}${a.lite ? "L" : ""}${a.names ? "N" : ""}${(a.hide ?? []).join(",")}|${Math.round(zoom * 20)}|${a.cer.map((c) => (c.strokes ? c.strokes.map((st) => st.map((q) => q[0].toFixed(1) + q[1].toFixed(1)).join()).join("/") + (c.sel ?? "") + (c.handles ? "h" : "") : "") + c.pts.length + (c.path?.length ?? 0) + (c.ok ? "y" : "n")).join(",")}|${a.pin ? a.pin.join(",") : ""}|${a.sel ?? ""}|${a.hl ? a.hl.edges.length + a.hl.edges.join("").length + (a.hl.air ? "a" : "") : ""}`;
  }
  /**
   * Stage 12/13: how big each metropolis is, and whether it is rising or falling -- green when it has gained on the nation over the last twenty years, red when it
   * has lost, grey in between. From Stage 13 the disc is the metropolitan area itself (metro.ts): its radius is sqrt(area / pi) of the ground the metropolis really
   * covers (an isochrone grown over the land, wider on a plain and narrower on a range), and the ground is drawn faintly under it so the disc reads as a scale
   * indicator, not as the shape. Older saves, before their first yearly step under Stage 13, show the Stage 12 disc scaled by the city's own size. No triangles:
   * the colour says rising or falling, the atlas says why. Only the largest and the biggest movers are drawn; the full list is in the atlas.
   */
  private drawCityEcon(sim: SimState, w: World, zoom: number, year: number | null, px: (n: number) => number, lite: boolean) {
    const g = this.g.city12, c12 = sim.city12!, M = sim.metro, rows: { x: number; y: number; p: number; rel: number; r: number; cells?: number[] }[] = [];
    let s0 = 0, s1 = 0; const raw: { x: number; y: number; p1: number; p0: number; r: number; cells?: number[] }[] = [];
    if (M) {
      for (const m of M.list) {
        const core = w.cityById.get(m.core); if (!core) continue; const h = M.h[m.core] ?? [];
        let k = h.length - 1; if (year !== null) { k = -1; for (let q = 0; q < h.length; q++) if (h[q][0] <= year) k = q; if (k < 0) continue; }
        const cur = year === null ? { pop: m.pop, area: m.areaKm2 } : { pop: h[k][1], area: h[k][2] }, past = h[Math.max(0, k - 4)];
        const p1 = cur.pop, p0 = past ? past[1] : p1; raw.push({ x: core.pos[0], y: core.pos[1], p1, p0, r: Math.sqrt(cur.area / Math.PI), ...(year === null ? { cells: m.cells } : {}) }); s0 += p0; s1 += p1;
      }
    } else for (const c of w.cities) {
      const h = c12[c.id]?.h; if (!h || h.length < 2) continue; let k = h.length - 1; if (year !== null) k = Math.max(1, Math.min(h.length - 1, Math.floor((year - sim.startYear) / 5)));
      const p1 = h[k], p0 = h[Math.max(0, k - 4)]; raw.push({ x: c.pos[0], y: c.pos[1], p1, p0, r: -1 }); s0 += p0; s1 += p1;
    }
    const nat = s0 > 0 ? s1 / s0 : 1;
    for (const r of raw) rows.push({ x: r.x, y: r.y, p: r.p1, rel: r.p0 > 0 ? r.p1 / r.p0 / nat : 1, r: r.r, ...(r.cells ? { cells: r.cells } : {}) });
    const bySize = [...rows].sort((p, q) => q.p - p.p), keep = new Set(bySize.slice(0, lite ? 8 : zoom < 0.5 ? 12 : 24));
    for (const r of [...rows].sort((p, q) => q.rel - p.rel).slice(0, 4)) if (r.rel > 1.1 && r.p > 5e4) keep.add(r);
    for (const r of [...rows].sort((p, q) => p.rel - q.rel).slice(0, 4)) if (r.rel < 0.9 && r.p > 5e4) keep.add(r);
    for (const r of keep) {
      const col = r.rel > 1.08 ? 0x2fbf5f : r.rel < 0.93 ? 0xe0463c : 0x9aa4ad, rad = r.r >= 0 ? Math.max(px(4), r.r) : Math.min(px(3 + 3.2 * Math.sqrt(r.p / 1e5)), px(26));
      if (r.cells && !lite && zoom >= 0.3) {
        const nx = w.nx, c = w.cell; let run = 0, k0 = -1;
        const flush = () => { if (run > 0) { const p = w.cellPos(k0); g.rect(p[0] - c / 2, -p[1] - c / 2, run * c, c); } run = 0; };
        for (const k of r.cells) { if (run > 0 && k === k0 + run && (k % nx) !== 0) run++; else { flush(); k0 = k; run = 1; } }
        flush(); g.fill({ color: col, alpha: 0.16 });
      }
      g.circle(r.x, -r.y, rad).fill({ color: col, alpha: r.r >= 0 ? 0.14 : 0.38 }).stroke({ width: px(1.2), color: col, alpha: r.r >= 0 ? 0.7 : 0.95 });
    }
  }
  /**
   * Stage 14 (Issue #35): the circle of every city that matters, on TOP of the roads (the metropolitan area above is a faint scale indicator on the bottom layer, where a thick bundle of lines hid it --
   * a big city could be there and not be seen). Always drawn: the two seats of government (a gold ring round the colour), the cores of the ten biggest metropolises, and the towns of the seats'
   * metropolises that are big enough to read (their own circles: the commuter belt round a capital is made of towns, not of one disc). Then the biggest cities by size, and the clear movers.
   * Colour is the same as the metropolis's: green gained on the nation over twenty years, red lost, grey about even; radius grows with the square root of the city's own people. No triangles.
   */
  private drawCityCircles(sim: SimState, w: World, zoom: number, year: number | null, px: (n: number) => number, lite: boolean) {
    const g = this.g.cityTop, circles = pickCityCircles(sim, w, zoom, year, lite);
    const drawn: NameCircle[] = [], tiers: number[] = [], promoted = year === null && zoom >= PROMOTED_NAME_ZOOM ? new Set((sim.oldCities40 ?? []).map((d) => d.id)) : null;
    this.drawnCircles = [];   // (what a tap can hit: the circles of THIS drawing, live view only)
    for (const r of circles) {
      const col = r.rel > 1.08 ? 0x2fbf5f : r.rel < 0.93 ? 0xe0463c : 0x9aa4ad, rad = Math.min(px(3 + 4 * Math.sqrt(r.p / 1e5)), px(r.seat ? 34 : 28));
      g.circle(r.x, -r.y, rad).fill({ color: col, alpha: 0.3 }).stroke({ width: px(1.6), color: col, alpha: 1 });
      if (r.seat) g.circle(r.x, -r.y, rad + px(2.5)).stroke({ width: px(1.8), color: 0xffc83a, alpha: 0.95 });
      const tier = year === null ? tierOf(sim, r.id) : 0;
      if (tier) { g.circle(r.x, -r.y, rad + px(tier === 2 ? 4.6 : 3.4)).stroke({ width: px(tier === 2 ? 2.2 : 1.4), color: tier === 2 ? 0x3b1f6e : 0x7a4fb5, alpha: 0.95 }); }   // Stage 23: 政令指定都市 a heavy violet ring, 政令特区 a light one
      if (year === null) this.drawnCircles.push({ id: r.id, x: r.x, y: r.y, radPx: rad * zoom, p: r.p, rel: r.rel, seat: r.seat });
      const wc = w.cityById.get(r.id); tiers.push(tier);
      drawn.push({ x: r.x * zoom, y: -r.y * zoom, rad: rad * zoom, name: wc && wc.kind !== "capital" && sim.pot17 && (!sim.tier23 || year !== null || tier > 0 || r.seat || !!promoted?.has(r.id)) ? wc.name : null, seat: r.seat });   // (Stage 23: with the tiers only the 特区・政令指定都市 and the seats are named; the others keep their circle)
    }
    // Stage 18/19: names of the places that grew into cities (cityNames.ts): no overlaps, biggest first, fewer when zoomed out; the base map's names of the capitals (drawn from zoom 0.55) are in the way too
    if (zoom >= 0.55 && sim.pot17) {
      const fixed: Box[] = []; for (const c of w.cities) if (c.kind === "capital") { const x = c.pos[0] * zoom + 5, y = -c.pos[1] * zoom - 6; fixed.push([x, y, x + nameWidth(c.name), y + LINE]); }
      // Stage 23: the order names are laid in is the order of importance: the seats, then 政令指定都市, then 政令特区, then the rest by size (the circles are in size order already)
      const ord = drawn.map((_, i) => i).sort((a, b) => (drawn[b].seat ? 3 : tiers[b]) - (drawn[a].seat ? 3 : tiers[a]) || a - b), sorted = ord.map((i) => drawn[i]);
      let nn = 0; for (const p of placeNames(sorted, fixed, zoom)) { const t = this.nameText(nn++); t.text = sorted[p.i].name!; t.visible = true; t.scale.set(1 / zoom); t.position.set(p.x / zoom, p.y / zoom); }
    }
  }
  /** Stage 44 (13, 14): the international routes. No foreign map: each route is a line from where it leaves Japan (the anchor's shore, the port, the airport) toward its
   *  destination's direction, to the edge of the map, and the destination's NAME there (once per destination). Fixed links (road / railway: bridge, undersea tunnel,
   *  floating bridge; intl44.ts) are drawn like roads / railways, those under construction thin and dashed; international flights and sea lanes (hubs.ts, which had
   *  never been drawn) are faint dashed lines, the busiest few per destination. Switches: the 国際線 layer (all), and "intl:road" / "intl:rail" / "intl:air" / "intl:sea".
   *  Display only: switching any of them off changes nothing in the game. */
  /** at most this many dashes per international line; flights and sea lanes only below this zoom (at city zoom they would cross the screen with their names off it) */
  private drawIntl(a: RoadArgs, sim: SimState, w: World, zoom: number, px: (n: number) => number, lite: boolean) {
    this.intlDrawn = { links: 0, air: 0, sea: 0, labels: [], spots: [] }; for (const t of this.intlTexts) t.visible = false;
    if (a.layers.intl === false) return; const hide = new Set(a.hide ?? []), g = this.g.lanes;
    const c0 = w.cellPos(0), c1 = w.cellPos(w.N - 1), x0 = Math.min(c0[0], c1[0]), x1 = Math.max(c0[0], c1[0]), y0 = Math.min(c0[1], c1[1]), y1 = Math.max(c0[1], c1[1]);
    const toEdge = (p: Vec, d: Vec): Vec => { let t = Infinity; if (d[0] > 1e-9) t = Math.min(t, (x1 - p[0]) / d[0]); if (d[0] < -1e-9) t = Math.min(t, (x0 - p[0]) / d[0]); if (d[1] > 1e-9) t = Math.min(t, (y1 - p[1]) / d[1]); if (d[1] < -1e-9) t = Math.min(t, (y0 - p[1]) / d[1]); t = isFinite(t) ? Math.max(0, t) : 0; return [p[0] + d[0] * t, p[1] + d[1] * t]; };
    const labelAt = new Map<string, { to: Vec; from: Vec; dir: Vec }>();   // (Stage 45: where each destination's first line starts and heads, for placing its name beyond the islands)
    const clip = this.lastClip; const seg = (p: Vec, q: Vec, colour: number, width: number, alpha: number, dash: number) => { if (dash > 0) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.min(INTL_MAX_DASHES, Math.floor(L / (dash * 2))));   /* (a line across the map at city zoom would be a thousand dashes: at most INTL_MAX_DASHES, longer dashes instead) */ for (let i = 0; i < n; i++) { const t0 = (2 * i) / (2 * n), t1 = (2 * i + 1) / (2 * n); if (clip) { const ax = p[0] + (q[0] - p[0]) * t0, ay = p[1] + (q[1] - p[1]) * t0, bx = p[0] + (q[0] - p[0]) * t1, by = p[1] + (q[1] - p[1]) * t1; if (Math.max(ax, bx) < clip[0] || Math.min(ax, bx) > clip[2] || Math.max(ay, by) < clip[1] || Math.min(ay, by) > clip[3]) continue; } g.moveTo(p[0] + (q[0] - p[0]) * t0, -(p[1] + (q[1] - p[1]) * t0)).lineTo(p[0] + (q[0] - p[0]) * t1, -(p[1] + (q[1] - p[1]) * t1)); } } else g.moveTo(p[0], -p[1]).lineTo(q[0], -q[1]); g.stroke({ width: px(width), color: colour, alpha, cap: "round" }); };
    // fixed links
    for (const L of sim.intl44?.links ?? []) {
      const d = intlDef(L.id); if (!d) continue; const from = portSite(w, L.anchor); if (!from) continue; const to = toEdge(from, d.dir), open = L.state === "open";
      const road = L.mode !== "rail" && !hide.has("intl:road"), rail = L.mode !== "road" && !hide.has("intl:rail"); if (!road && !rail) continue;
      // Stage 46c: a link carrying both a road and a railway is ONE structure on the map: one line, in the railway's colour (the same order as the shared bridges and tunnels,
      // render/shared46.ts) at the road's width; with only one of the two switched on, that one alone. The ledger keeps both.
      if (rail) seg(from, to, open ? 0x2a2a6a : 0x7a7a9a, road ? (open ? 4 : 2) : open ? 3 : 1.6, open ? 0.95 : 0.7, open ? 0 : px(6));
      else seg(from, to, open ? 0xd9534f : 0x9a7a7a, open ? 4 : 2, open ? 0.95 : 0.7, open ? 0 : px(6));
      this.intlDrawn.links++; if (!labelAt.has(d.destName)) labelAt.set(d.destName, { to, from, dir: d.dir });
    }
    // international flights and sea lanes (the busiest few per destination)
    const at = zoom < INTL_HUB_MAX_ZOOM ? hubsAt(sim, Number.POSITIVE_INFINITY) : null, per = lite ? 1 : zoom < 0.5 ? 2 : 4;   // (zoomed in, nothing below is drawn: skip the route filtering too)
    if (at)
    for (const mode of ["air", "sea"] as const) {
      if (hide.has("intl:" + mode)) continue; const byDest = new Map<string, typeof at.routes>();
      for (const r of at.routes) if (r.intl && r.mode === mode && r.state === "open") (byDest.get(r.b) ?? byDest.set(r.b, []).get(r.b)!).push(r);
      for (const [dest, rs] of byDest) {
        const f = FOREIGN.find((x) => x.id === dest); if (!f) continue;
        for (const r of rs.sort((p, q) => q.vol - p.vol).slice(0, per)) {
          const from = mode === "sea" ? portSite(w, r.a) : (() => { const ap = at.airports.find((x) => x.city === r.a); return ap ? w.cellPos(ap.site) : w.cityById.get(r.a)?.pos ?? null; })(); if (!from) continue;
          const to = toEdge(from, f.dir); seg(from, to, mode === "air" ? 0x4f78b4 : 0x1f8fb0, mode === "air" ? 1.6 : 2, 0.45, px(mode === "air" ? 7 : 5)); this.intlDrawn[mode]++;
          if (!labelAt.has(f.name)) labelAt.set(f.name, { to, from, dir: f.dir });
        }
      }
    }
    // the destinations' names (Stage 45 (3)): beyond the outermost island in the route's heading, on the screen when that can be done without touching an island (intlLabel45.ts)
    let i = 0; const scr = this.screenBox?.() ?? null, ext: [Vec, Vec][] = [];
    for (const [name, L] of labelAt) {
      let t = this.intlTexts[i]; if (!t) { t = new Text({ text: "", style: { fontSize: 11, fontWeight: "700", fill: 0x1b2a4a, stroke: { color: 0xffffff, width: 3 } } }); this.intlTexts[i] = t; this.nameLayer.addChild(t); }
      t.text = name; t.visible = true; t.scale.set(1 / zoom); const tw = t.width, th = t.height, dn = Math.hypot(L.dir[0], L.dir[1]) || 1, d: Vec = [L.dir[0] / dn, L.dir[1] / dn];
      const sp = placeIntlLabel(w, L.from, d, tw, th, scr, px(10)); t.position.set(sp.at[0] - tw / 2, -(sp.at[1] + th / 2)); i++; this.intlDrawn.labels.push(name); this.intlDrawn.spots.push({ name, at: sp.at, w: tw, h: th, onScreen: sp.onScreen, beyondLand: sp.beyondLand });
      const tTo = (L.to[0] - L.from[0]) * d[0] + (L.to[1] - L.from[1]) * d[1], tAt = (sp.at[0] - L.from[0]) * d[0] + (sp.at[1] - L.from[1]) * d[1] - (Math.abs(d[0]) * tw + Math.abs(d[1]) * th) / 2;
      if (tAt > tTo + px(4) && Math.abs((sp.at[0] - L.from[0]) * d[1] - (sp.at[1] - L.from[1]) * d[0]) < px(2)) ext.push([L.to, [L.from[0] + d[0] * tAt, L.from[1] + d[1] * tAt]]);   // the line runs on to its name when the name is further out than the map's edge
    }
    for (const [p, q] of ext) seg(p, q, 0x6a7a9a, 1.2, 0.5, px(4));
    void INTL44;
  }
  /** Stage 8/9: ports and airports, each in two sizes only (large: 国際拠点港湾以上 / 国際ハブ空港; small: the rest), and the busiest domestic flights.
   *  International routes are kept in the simulation but not drawn. */
  private drawHubs(a: RoadArgs, sim: SimState, w: World, zoom: number, year: number | null, px: (n: number) => number, lite: boolean) {
    const at = hubsAt(sim, year ?? Number.POSITIVE_INFINITY), nodes = this.g.nodes, lanes = this.g.lanes, pos = (id: string) => w.cityById.get(id)?.pos;
    const showP = a.layers.ports ?? true, showA = a.layers.airports ?? true, showL = (a.layers.lanes ?? true) && zoom >= 0.1,   /* (Stage 36: the whole-nation view now reaches the northern Kurils, a phone shows it at about 0.115) */ far = zoom < 0.5;
    // Stage 43 (B1): domestic flights in two tiers, each with its own switch ("air:trunk" / "air:local") and its own budget of lines for the zoom -- the local ones are no longer all dropped from the
    // nationwide view (only 14 flights in all used to be drawn there, 8 in the light mode, whatever existed). International flights stay in the simulation and the ledger, not on the map.
    const hideSet = new Set(a.hide ?? []); this.airDrawn = { trunk: 0, local: 0, open: 0 };
    if (showL) {
      const dom = at.routes.filter((r) => r.mode === "air" && !r.intl && r.state === "open").sort((p, q) => q.vol - p.vol); this.airDrawn.open = dom.length;
      const tiers: ["trunk" | "local", number][] = [["trunk", lite ? 12 : far ? 40 : 80], ["local", lite ? 10 : far ? 40 : 120]];
      for (const [tier, cap] of tiers) {
        if (hideSet.has("air:" + tier)) continue; const st = tier === "trunk" ? AIR_TRUNK_STYLE : AIR_LOCAL_STYLE; let n = 0;
        for (const r of dom) { if (airTier(r) !== tier) continue; if (n >= cap) break; const p = pos(r.a), q = pos(r.b); if (!p || !q) continue; const arc = airArc(p, q); n++;
          if (tier === "trunk") for (const sp of [st.casing!, st.body]) { line(lanes, arc); lanes.stroke({ width: px(sp.width), color: sp.colour, alpha: sp.alpha, cap: sp.cap, join: "round" }); }
          else { for (let i = 0; i + 1 < arc.length; i += 2) { lanes.moveTo(arc[i][0], -arc[i][1]).lineTo(arc[i + 1][0], -arc[i + 1][1]); } lanes.stroke({ width: px(st.body.width), color: st.body.colour, alpha: st.body.alpha, cap: "butt" }); }   // a local flight: every other segment of its arc (a dashed arc)
        }
        this.airDrawn[tier] = n;
      }
    }
    void AIR_STYLE;
    if (zoom < (lite ? 0.5 : 0.22)) return;
    if (showP) for (const p of at.ports) { const big = p.tier >= 3; if (far && !big) continue; const c = portSite(w, p.city); if (!c) continue; const s = px(big ? PORT_SIZE[1] : PORT_SIZE[0]); nodes.rect(c[0] - s / 2, -c[1] - s / 2, s, s).fill({ color: big ? PORT_COL2[1] : PORT_COL2[0] }).stroke({ width: px(1.2), color: 0xffffff }); }
    // (Stage 43: a regional airport with flights is shown on the nationwide view too, so a drawn flight ends at an airport)
    const served = new Set(at.routes.filter((r) => r.mode === "air" && !r.intl && r.state === "open").flatMap((r) => [r.a, r.b]));
    if (showA) for (const x of at.airports) { const hub = x.kind === "hub" && (year === null || !x.build); if (far && !hub && (lite || !served.has(x.city))) continue; const c = pos(x.city); if (!c) continue; const s = hub && x.site !== w.cityById.get(x.city)?.cell ? w.cellPos(x.site) : c; plane(nodes, s[0], s[1], px(hub ? 2 : 1.2), hub ? 0xffc83a : 0xffffff); }
  }
  /** The city circles of the last drawing (world position, radius in CSS px): the map's tap handler asks which one a finger hit. */
  drawnCircles: { id: string; x: number; y: number; radPx: number; p: number; rel: number; seat: boolean }[] = [];
  /** Stage 43 (A5): how many domestic flights the last drawing showed, by tier, against how many are open in the game (tests, diagnosis) */
  airDrawn = { trunk: 0, local: 0, open: 0 };
  set(a: RoadArgs, zoom: number) { this.last = a; const sg = RoadLayer.signature(a, zoom); if (sg === this.sig) return false; this.sig = sg; this.draw(a, zoom); return true; }
  /** Stage 44: the world rectangle worth drawing dashes in (the screen with one screen of margin on every side; set by the renderer). A redraw follows every
   *  view change (renderer.setView), so a pan of more than a screen shows the dashes there a moment later; nothing else is clipped. */
  viewBox: (() => readonly [number, number, number, number]) | null = null;
  /** Stage 45: the visible screen in world km (the international names are kept on it when they can be) */
  screenBox: (() => readonly [number, number, number, number]) | null = null;
  /** the clip the last drawing used (the renderer redraws when a quiet view change leaves it) */
  lastClip: readonly [number, number, number, number] | null = null;
  redraw(zoom: number) { if (this.last) { this.sig = ""; this.set(this.last, zoom); } }
  private draw(a: RoadArgs, zoom: number) {
    for (const k of Object.keys(this.g)) this.g[k].clear(); for (const t of this.names) t.visible = false; this.drawnCircles = [];
    let count = 0;
    const px = (n: number) => n / zoom, { sim, w } = a;
    if (sim && w) {
      const lite = !!a.lite, clip = (this.lastClip = this.viewBox?.() ?? null), pat = (g: Graphics, pts: Vec[], dash: number[]) => (lite ? line(g, pts) : pattern(g, pts, dash, clip));
      const showRoads = a.layers.roads, showRail = a.layers.rail ?? true, showAband = a.layers.abandoned ?? true;
      const best = new Map<string, Grade>(), hide = new Set(a.hide ?? []);
      for (const r of Object.values(sim.routes)) {
        if (!r.active) continue;
        const grade = r.grade;
        for (const id of [...r.edges.map((x) => x.edgeId), ...r.oldEdges]) { const b = best.get(id); if (!b || GRADE_RANK[grade] > GRADE_RANK[b]) best.set(id, grade); }
      }
      const planned = new Map<string, string>(); for (const p of Object.values(sim.projects)) if (p.status !== "open" && p.status !== "abolished") for (const id of p.edgeIds) planned.set(id, p.status);
      const { ferry: fer, ghost, plan, halo, cas, fill, mid, fillDash, old, rcas, rfill, rtie, rdash, fac, facb } = this.g, shapes = new Map<string, Vec[]>(), nickGrade = new Map<string, Grade>();
      // Stage 23: a road and a railway that cross the same water or hill by the same bridge / tunnel are drawn side by side (display only; the network keeps its two edges). Found by a shared cell.
      const sharedSide = new Map<string, number>();
      if (zoom >= 0.35) {
        for (const [id, v] of sideOffsets46(Object.values(sim.edges))) sharedSide.set(id, v);   // (Stage 46: any number of structures side by side, sim/parallel46.ts)
      }
      const put = (gr: Graphics, pts2: Vec[], s: Stroke) => { if (s.dash) pat(gr, pts2, s.dash.map(px)); else line(gr, pts2); gr.stroke({ width: px(s.width), color: s.colour, alpha: s.alpha, cap: s.cap, join: "round" }); };   // one stroke of a style (style24.ts)
      // level of detail: the whole country shows only the trunk network; regional and local lines appear as you zoom in
      const minRank = zoom < 0.35 ? 3 : zoom < 0.8 ? 2 : 0;
      /** the layer / zoom / legend filters that decide whether an edge is drawn at all (shared by the drawing loop and the Stage 46c structure grouping) */
      const hidden = (e: SimEdge) => {
        const rail = modeOf(e) === "rail", g = best.get(e.id), rank = (g ? GRADE_RANK[g] : 0) + (e.standard === "highgrade" ? 2 : 0) + (rail ? 1 : 0);
        const isPlan = e.built < 1, isAband = e.built >= 1 && (e.state === "closed" || e.state === "lost");
        if (rank < minRank && !rail) { if (!(isPlan && zoom >= 0.35 && a.layers.plans)) return true; }   // (Stage 27: every railway the game keeps is drawn at every zoom; only the many local roads thin out as you zoom out)
        if (rail ? !showRail : !showRoads) { if (!isPlan) return true; }
        if (isAband && !showAband) return true;
        return false;
      };
      // Stage 46c: a bridge or tunnel shared by several lines (a road bridge with a railway, an expressway, a 新幹線 beside it) is drawn as ONE structure. Display only: the network keeps
      // every edge, with its own years, traffic and costs. Only the structures visible under the current layers are grouped (render/shared46.ts); なぜ? lists every line on it.
      const openNow = (e: SimEdge) => e.built >= 1 && (e.state === "open" || e.state === "dormant") && e.facility !== "ferry";
      this.sharedDrawn = { reps: [], hidden: [] };
      const shared = sharedGroups46(Object.values(sim.edges).filter((e) => openNow(e) && !hidden(e) && !(hide.size && (hide.has("st:" + e.state) || hide.has("k:" + kindOf(e)) || hide.has("g:" + (best.get(e.id) ?? "none") + ":" + (modeOf(e) === "rail" ? "rail" : "road"))))), (c) => w.cellPos(c), (e) => { const g = best.get(e.id); return g ? GRADE_RANK[g] : 0; });
      for (const e of Object.values(sim.edges)) {
        const eff = { built: e.built, state: e.state, q: e.quality };
        const rail = modeOf(e) === "rail", g = best.get(e.id);
        const isPlan = eff.built < 1;
        if (hidden(e)) continue;
        if (e.facility === "ferry" && (isLakeFerry(e) ? hide.has("fac:lake") : hide.has("fac:ferry") || hide.has("sea:" + seaTier(e)))) continue;   // (Stage 43: "sea:trunk" / "sea:local" each on its own switch)
        if (e.facility === "ferry" && isOcean(e) && !(e.through > 50 || (eff.state === "open" && e.peakThrough >= 1 && zoom >= 1.5))) continue;   // Stage 27: an ocean route is drawn while it carries people (any zoom) or, close in, while it is open and has ever been used; resting, closed and never-used ones (several leave 宮崎 and 大分 along the same coast) are in the ledger, not on the map
        if (e.facility === "ferry" && isIslandRoute(e) && (zoom < (eff.state === "open" ? (e.through > 50 ? 0 : 0.3) : 1))) continue;   // Stage 22/26: the many sea routes thin out far away: a resting one only close in, an island route from a middle zoom, an ocean route nobody uses (many leave 宮崎 and 大分 along the same coast) only from zoom 0.8, a busy one always
        if (hide.size) { const stKey = eff.built < 1 ? "plan" : eff.state; if (hide.has("st:" + stKey) || hide.has("k:" + kindOf(e)) || hide.has("g:" + (g ?? "none") + ":" + (rail ? "rail" : "road")) || (isPlan && hide.has("st:" + (planned.get(e.id) ?? "planned")))) continue; }
        const pts = e.facility === "ferry" ? seaPath(w, sim.nodes[e.a].cell, sim.nodes[e.b].cell, isLakeFerry(e)) : edgeShape(w, sim, e); shapes.set(e.id, pts);
        const thin = zoom < 0.35, kind: Kind = e.facility === "ferry" ? "sea" : kindOf(e), tier = TIER_OF[e.standard],  wd = (rail ? RAIL_WIDTH_T[tier] : g ? ROAD_WIDTH[tier] : ROAD_WIDTH[tier] * 0.8) * (thin ? 0.6 : 1);
        if (g && e.nick) nickGrade.set(e.id, g);
        if (e.facility === "ferry") {   // a sea route: a dashed line in the sea colour, never the road's casing and fill
          if (eff.built >= 1 && zoom >= 0.35) for (const q of quays(w, sim.nodes[e.a].cell, sim.nodes[e.b].cell, isLakeFerry(e))) { line(fer, q); fer.stroke({ width: px(1.4), color: GONE_GREY, alpha: 0.8 }); }
          if (eff.built >= 1) { const base = edgeStyle("sea", tier, eff.state, eff.q).body, t2 = isLakeFerry(e) ? null : seaTier(e); put(fer, pts, t2 ? { ...(t2 === "trunk" ? SEA_TRUNK_STYLE : SEA_LOCAL_STYLE), alpha: base.alpha, colour: base.colour, width: (t2 === "trunk" ? SEA_TRUNK_STYLE.width : SEA_LOCAL_STYLE.width) * (rail ? 0.8 : 1) } : { ...base, width: rail ? 2.4 : 3 }); }   // Stage 43 (B1): a trunk sea route thick and solid, a local one thin and dashed
          continue;
        }
        if (eff.built >= 1 && (eff.state === "open" || eff.state === "dormant")) {   // Stage 27: a resting line is drawn as an open one
          // Stage 23: a bridge is a white deck with a black edge on both sides; a tunnel is a faded line between two black dashed edges. The road or railway itself keeps its own colour on top,
          // so the kind of traffic can be read on the bridge and inside the tunnel; where both share the structure they run side by side (sharedSide).
          const grp = shared.get(e.id); if (grp && grp.rep !== e.id) { this.sharedDrawn.hidden.push(e.id); continue; }   // (Stage 46c: another line on the same structure is the one drawn)
          if (grp && grp.members.length > 1) this.sharedDrawn.reps.push(e.id);
          const deckW = grp && grp.members.length > 1 ? Math.max(wd, ...grp.members.map((id) => { const m = sim.edges[id]; return m ? (modeOf(m) === "rail" ? RAIL_WIDTH_T[TIER_OF[m.standard]] : ROAD_WIDTH[TIER_OF[m.standard]]) * (thin ? 0.6 : 1) : 0; })) : wd;
          const side = grp ? 0 : sharedSide.get(e.id) ?? 0, dp = side ? offsetLine(pts, px(side * (wd + 3.2))) : pts, tun = e.facility === "tunnel" && zoom >= 0.35;
          if (e.facility === "bridge" && zoom >= 0.35) { put(facb, dp, BRIDGE.edge(deckW)); put(facb, dp, BRIDGE.deck(deckW)); if (zoom >= 0.6) { girders(facb, dp, px(BRIDGE.girderStep), px(deckW * 0.5 + 6)); facb.stroke({ width: px(BRIDGE.girder.width), color: BRIDGE.girder.colour }); } }
          else if (tun) { const d = px(deckW * 0.5 + 2.6); for (const sg of [1, -1]) put(fac, offsetLine(dp, sg * d), TUNNEL.edge); }
          const st = edgeStyle(kind, tier, "open", eff.q, { thin, tunnel: tun, undesignated: !g });
          if (rail) {   // every ordinary railway alike (national or private); 新幹線 with a white centre line, リニア with a dashed one
            put(rcas, dp, st.casing!); put(rfill, dp, st.body);
            if (st.centre) put(mid, dp, st.centre);
          } else {   // one style for every road whatever its administrative grade
            put(cas, dp, st.casing!); put(fill, dp, st.body); if (st.centre) put(mid, dp, st.centre);
          }
        }
        else if (eff.built >= 1) put(ghost, pts, edgeStyle(kind, tier, eff.state === "lost" ? "lost" : "closed", eff.q).body);
        else if (a.layers.plans) {
          const st = planned.get(e.id) ?? "planned";
          const ps = edgeStyle(kind, tier, st === "unbuilt" ? "unbuilt" : "planned", eff.q); if (ps.casing) put(plan, pts, ps.casing); put(plan, pts, ps.body);
          if (st === "building" && e.built > 0) { const n = Math.max(1, Math.floor(pts.length * e.built)); put(plan, pts.slice(0, n + 1), buildProgressStroke(kind)); }
        }
      }
      if (a.sel && shapes.has(a.sel)) { const pts = shapes.get(a.sel)!; line(this.g.sel, pts); this.g.sel.stroke({ width: px(9), color: 0xffffff, alpha: 0.55, cap: "round", join: "round" }); }
      if (a.hl) {   // Stage 23: the chosen route over everything: a black edge, then magenta; only the edges whose position the game still has (nothing is invented for the rest)
        const hl = this.g.hl, hw = (e: SimEdge) => (modeOf(e) === "rail" ? RAIL_WIDTH_T : ROAD_WIDTH)[TIER_OF[e.standard]];
        for (const id of a.hl.edges) {
          const e = sim.edges[id]; if (!e) continue; const pts = e.facility === "ferry" ? seaPath(w, sim.nodes[e.a].cell, sim.nodes[e.b].cell, isLakeFerry(e)) : edgeShape(w, sim, e), wdt = Math.max(4, hw(e)) * (zoom < 0.35 ? 0.8 : 1);
          // white halo, black edge, highlight body, white core: readable over roads of any colour, rail, sea and ground alike
          for (const l of HIGHLIGHT_LAYERS) { line(hl, pts); hl.stroke({ width: px(wdt + l.extra), color: l.colour, alpha: l.alpha, cap: "round", join: "round" }); }
        }
        if (a.hl.air) { for (const l of HIGHLIGHT_LAYERS.slice(0, 3)) { line(hl, a.hl.air); hl.stroke({ width: px(l.extra - 2), color: l.colour, cap: "round", join: "round" }); } }
      }
      const nodes = this.g.nodes;
      for (const n of Object.values(sim.nodes)) {
        if (n.kind === "pass" && showRoads && zoom >= 0.35) nodes.poly([n.pos[0], -n.pos[1] - px(6), n.pos[0] - px(5), -n.pos[1] + px(3), n.pos[0] + px(5), -n.pos[1] + px(3)]).fill({ color: 0xffffff }).stroke({ width: px(1), color: 0x222222 });
        else if (n.kind === "village" && zoom >= 0.5 && showRoads) nodes.circle(n.pos[0], -n.pos[1], px(2)).fill({ color: 0xf2e6c8 }).stroke({ width: px(0.8), color: 0x333333 });
      }
      if (sim.city12 && (a.layers.econ ?? true)) { this.drawCityEcon(sim, w, zoom, null, px, lite); if (sim.metro) this.drawCityCircles(sim, w, zoom, null, px, lite); }
      if (sim.stage3 && sim.hubs) this.drawHubs(a, sim, w, zoom, null, px, lite);
      if (sim.stage3) this.drawIntl(a, sim, w, zoom, px, lite);   // Stage 44 (13): the international routes, toward the edge of the map
      else if ((a.layers.ports ?? true) && !lite && sim.stage3 && zoom >= 0.5) {
        // supporting modes (games from before Stage 8): a port (blue square) at coastal cities, an airport (white cross) once it has opened
        const yr = Number.POSITIVE_INFINITY;
        for (const c of w.cities) {
          const [x, y] = c.pos; if (c.coastal) nodes.rect(x + px(5), -y + px(3), px(6), px(6)).fill({ color: 0x2a7fd0 }).stroke({ width: px(1), color: 0xffffff });
          const ap = sim.cities[c.id]?.airport; if (ap !== undefined && ap <= yr) plane(nodes, x, y, px(1), 0xffffff);
        }
      }
      if (a.layers.signs && zoom >= 0.28) {
        for (const r of Object.values(sim.routes).sort((p, q) => GRADE_RANK[q.grade] - GRADE_RANK[p.grade] || p.number - q.number)) {
          const grade: Grade = r.grade, number: number = r.number, rail = GRADE_MODE[grade] === "rail";
          if (!r.active || count >= (lite ? 24 : 60) || (rail ? !showRail : !showRoads) || (zoom < 0.55 && grade !== "national" && grade !== "jnr") || (zoom < 1.1 && grade === "fu" && number !== 1) || (zoom < 0.8 && grade === "priv")) continue;
          const es = r.edges.map((x) => sim.edges[x.edgeId]).filter((e) => e && (e.state === "open" && e.built >= 1) && shapes.has(e.id)).sort((p, q) => q.lengthKm - p.lengthKm || (p.id < q.id ? -1 : 1)); if (!es.length) continue;
          const pts = shapes.get(es[0].id)!, m = pts[Math.floor(pts.length / 2)], sp = this.sign(count), c = sp.c; c.visible = true; c.position.set(m[0], -m[1]); c.scale.set(1 / zoom);
          const sg = sp.bg; sg.clear(); const nick = r.nick;
          if (rail) {
            const opId = r.op ?? "jnr", col = grade === "jnr" ? 0x0b2a55 : opColour(opId), nm = r.opName ?? "";
            sg.roundRect(-13, -8, 26, 16, 3).fill({ color: grade === "jnr" ? col : 0xffffff }).stroke({ width: 2.5, color: col });
            sp.t.text = String(number); sp.t.style.fontSize = 9; sp.t.style.fill = grade === "jnr" ? 0xffffff : col;
          } else {
            const col = grade === "national" ? 0xb02020 : grade === "fu" ? 0x7b3fa0 : 0x1f7a4d;
            if (grade === "national") sg.circle(0, 0, 11).fill({ color: col }).stroke({ width: 2, color: 0xffffff });
            else if (grade === "ken") sg.roundRect(-12, -9, 24, 18, 4).fill({ color: 0xffffff }).stroke({ width: 2.5, color: col });
            else sg.poly([0, -12, 12, -2, 7, 11, -7, 11, -12, -2]).fill({ color: 0xffffff }).stroke({ width: 2.5, color: col });
            { const sym = r.special && isSpecialSym(r.special) ? shownSymbol(r.special) : null;   /* Issue #87: a special route's sign carries its SYMBOL (it used to show the 0 it is stored under); where the phone cannot draw the symbol, its reading, small */ sp.t.text = sym ?? String(number); sp.t.style.fontSize = sym && [...sym].length > 1 ? ([...sym].length > 2 ? 6 : 7.5) : grade === "national" ? 10 : 9; sp.t.style.fontFamily = SIGN_FONT; } sp.t.style.fill = grade === "national" ? 0xffffff : col;
          }
          // The number sign above is number-only and always follows the 標識 layer. The route-NAME text is a separate setting (a.names) and applies to every route alike:
          // national, prefectural, railway, and the roads and lines that were designated later by the simulation.
          sp.nk.visible = !!a.names; if (a.names) sp.nk.text = routeOfficial(r).replace(/^(.+?)\s/, "").slice(0, 16) + (nick ? NICK_SHORT[grade] : "");
          c.label = routeLabel(r); count++;
        }
      }
      void nickGrade;
    }
    for (let i = count; i < this.signs.length; i++) this.signs[i].c.visible = false;
    const ov = this.g.ov;
    for (const c of a.cer) {
      if (c.segs?.length) for (const sg of c.segs) { if (sg.pts.length < 2) continue; if (sg.ferry) pattern(ov, sg.pts, [px(8), px(6)]); else line(ov, sg.pts); ov.stroke({ width: px(sg.ferry ? 4 : 5), color: sg.ferry ? 0x2f9bff : c.ok ? 0x45e06f : 0xff5252, alpha: 0.85, cap: "round", join: "round" }); }
      else if (c.path && c.path.length > 1) { line(ov, c.path); ov.stroke({ width: px(5), color: c.ok ? 0x45e06f : 0xff5252, alpha: 0.8, cap: "round", join: "round" }); }
      if (c.strokes?.length) c.strokes.forEach((st, i) => { if (st.length < 2) return; line(ov, st); ov.stroke({ width: px(c.sel === i ? 4 : 2), color: c.sel === i ? 0xffd23a : 0xffffff, alpha: 0.95 }); });
      else if (c.pts.length > 1) { line(ov, c.pts); ov.stroke({ width: px(2), color: 0xffffff, alpha: 0.95 }); }
      if (c.handles && c.strokes) c.strokes.forEach((st, i) => { for (const q of st) ov.circle(q[0], -q[1], px(c.sel === i ? 5 : 4)).fill({ color: c.sel === i ? 0xffd23a : 0xffffff }).stroke({ width: px(1.5), color: 0x1b1b1b }); });
    }
    if (a.pin) { ov.circle(a.pin[0], -a.pin[1], px(7)).fill({ color: 0xff3b6b }).stroke({ width: px(2), color: 0xffffff }); }
  }
  clear() { this.last = null; this.sig = ""; for (const k of Object.keys(this.g)) this.g[k].clear(); for (const sg of this.signs) sg.c.visible = false; }
}
export type { SimEdge };
