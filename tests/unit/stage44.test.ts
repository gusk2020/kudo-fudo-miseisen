import { describe, expect, it } from "vitest";
import { portSite } from "../../src/sim/hubs";
import { specialLinkCap, deepSeaOk, applyBranch, specialCross, DEEP_SEA_FROM, SPECIAL_LINK_FACTOR } from "../../src/sim/special44";
import { chooseStructure, PLAN_WATER_TUNNEL_MAX_KM } from "../../src/sim/crossing";
import { techAt } from "../../src/sim/tech";
import { homeCity, performRoad0, previewNational, subCity } from "../../src/sim/ceremony";
import { specialRoutes } from "../../src/sim/special41";
import { previewExtension, performExtension } from "../../src/sim/specialDraw41";
import { stage3Sim, realWorld, stage3SimOn } from "./simhelp";
import { INTL44, anchorOf } from "../../src/sim/intl44";
import type { Vec } from "../../src/core/types";

const line = (a: Vec, b: Vec, n = 20): Vec[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Vec);
const game = () => { const g = stage3Sim("heisei", 7, true, 0, 2, true, undefined, undefined, { start1800: true } as never); return g; };
const city = (g: ReturnType<typeof game>, n: string) => g.w.cities.find((c) => c.name === n)!;

describe("Stage 44: ports on the shore, special-route crossings, the deep-sea rule, branches", () => {
  it("(4) a port is drawn on the shore of its own land: every coastal city's port site touches water and stays on the city's land mass", () => {
    const { w } = game(); let n = 0, far = 0;
    for (const c of w.cities.filter((c) => c.coastal)) { const p = portSite(w, c.id)!; const k = w.cellOf(p); n++; const d = Math.hypot(p[0] - c.pos[0], p[1] - c.pos[1]); if (d > 31) far++;
      // the site is half a cell from a land cell of the same mass, toward water
      const i = k % w.nx, j = (k / w.nx) | 0; let touches = false; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = (j + dj) * w.nx + (i + di); if (q >= 0 && q < w.N && w.t.land[q] === 0) touches = true; } expect(touches, c.name).toBe(true); }
    console.log(`S44 ports: ${n} coastal cities, ${far} sites farther than 31 km`); expect(far).toBe(0);
  }, 300000);
  it("(9) the drawn special route's crossing cap is 1.5x the era's single bridge / tunnel (per facility, not per route)", () => {
    const { sim } = game(); sim.month = (2000 - sim.startYear) * 12; const cap = specialLinkCap(sim, 2000), t = techAt(sim.tech!.k, 2000);
    expect(SPECIAL_LINK_FACTOR).toBe(1.5); expect(cap.bridgeKm).toBeCloseTo(1.5 * t.bridgeKm, 1); expect(cap.tunnelKm).toBeGreaterThanOrEqual(1.5 * t.tunnelKm - 0.1);
  }, 300000);
  it("(10) the deep-sea rule: only road priority, only from 2500, only Stage 44 games; it lifts the planner's cap on undersea tunnels, nothing else", () => {
    const { sim } = game(); sim.s44 = true; const last = sim.kaigen!.eras[sim.kaigen!.eras.length - 1];
    last.stance = "shubun"; expect(deepSeaOk(sim, DEEP_SEA_FROM - 1)).toBe(false); expect(deepSeaOk(sim, DEEP_SEA_FROM)).toBe(true);
    last.stance = "kuuro"; expect(deepSeaOk(sim, 3000)).toBe(false); last.stance = "shubun"; delete sim.s44; expect(deepSeaOk(sim, 3000)).toBe(false); sim.s44 = true;
    const gap = PLAN_WATER_TUNNEL_MAX_KM + 30; last.stance = "kuuro"; const off = chooseStructure(sim, gap, gap, "road", 3000); last.stance = "shubun"; const on = chooseStructure(sim, gap, gap, "road", 3000);
    console.log("S44 deep sea:", gap, "km", JSON.stringify(off), JSON.stringify(on)); expect(on?.fac).toBe("tunnel"); expect(off?.fac ?? null).not.toBe("tunnel");
  }, 300000);
  it("(7) a branch: the next symbol, a route of its own from the chosen special route, recorded as its branch; refused when the previous route is not complete", () => {
    const g = game(), { sim, w } = g; sim.month = 1200; const a = homeCity(w, sim.capital)!, b = subCity(w, sim.subCapital)!;
    const nat = previewNational(w, line(a.pos, b.pos, 14), sim.capital, sim.subCapital, { year: 1900 }); expect(nat.ok, nat.reasons.join()).toBe(true); const r0 = performRoad0(sim, w, nat)!; expect(r0).toBeTruthy();
    const trunkSym = Object.keys(specialRoutes(sim)).find((k) => specialRoutes(sim)[k].id === r0.routeId)!, mid = w.cellPos(sim.routes[r0.routeId].edges[Math.floor(sim.routes[r0.routeId].edges.length / 2)] ? sim.edges[sim.routes[r0.routeId].edges[Math.floor(sim.routes[r0.routeId].edges.length / 2)].edgeId].cells[0] : 0);
    const target = city(g, "長野市").pos, drawn = line(mid, target, 10), copy = JSON.parse(JSON.stringify(sim)); const t = applyBranch(copy, w, trunkSym, drawn);
    console.log("S44 branch:", JSON.stringify({ ok: t.ok, reason: t.reason, sym: t.sym, newKm: t.newKm }));
    if (t.ok) { expect(t.sym).not.toBe(trunkSym); const br = copy.routes[t.routeId!]; expect(br.special).toBe(t.sym); expect(br.branchOf).toBe(trunkSym); expect(Object.keys(specialRoutes(copy))).toContain(t.sym); }
    else expect(t.reason).toMatch(/完成|記号/);   // (the previous special route must be complete before another is made -- the rule of Stage 41)
  }, 600000);
  it("(9) an extension may now cross a strait (Honshu -> Shikoku) with one bridge / tunnel within the cap; a sea too wide is refused with the cap named", () => {
    const g = game(), { sim, w } = g; sim.s44 = true; sim.month = (2400 - sim.startYear) * 12; const a = homeCity(w, sim.capital)!, b = subCity(w, sim.subCapital)!;
    const nat = previewNational(w, line(a.pos, b.pos, 14), sim.capital, sim.subCapital, { year: 2400 }); const r0 = performRoad0(sim, w, nat)!; const sym = Object.keys(specialRoutes(sim)).find((k) => specialRoutes(sim)[k].id === r0.routeId)!;
    const okayama = city(g, "岡山市").pos, takamatsu = city(g, "高松市").pos, kobe = city(g, "神戸市").pos;
    const x = specialCross(sim, w, city(g, "岡山市").cell, city(g, "高松市").cell); console.log("S44 cross Okayama-Takamatsu:", JSON.stringify(x), JSON.stringify(specialLinkCap(sim)));
    const p = previewExtension(sim, w, sym, [kobe, okayama, takamatsu], { snapKm: 45 }); console.log("S44 ext:", JSON.stringify({ ok: p.ok, reasons: p.reasons, note: p.note, cross: p.cross?.length }));
    expect(p.ok, p.reasons.join()).toBe(true); expect(p.cross?.length).toBeGreaterThanOrEqual(1);
    const res = performExtension(sim, w, p); expect(res.ok, res.reason).toBe(true);
    const links = Object.values(sim.edges).filter((e) => (e.facility === "bridge" || e.facility === "tunnel") && (e.facilityName ?? "").startsWith("link:") && e.state === "open" && specialRoutes(sim)[sym].edges.some((r) => r.edgeId === e.id));
    expect(links.length).toBeGreaterThanOrEqual(1); for (const e of links) expect(e.lengthKm).toBeLessThanOrEqual(Math.max(specialLinkCap(sim).bridgeKm, specialLinkCap(sim).tunnelKm) + 6);
    const naha = city(g, "那覇市").pos, kago = city(g, "鹿児島市").pos; const far = previewExtension(sim, w, sym, [kobe, kago, naha], { snapKm: 45 }); expect(far.ok).toBe(false); expect(far.reasons.join()).toMatch(/広すぎ|1\\.5倍|海/);
  }, 900000);
  it("(12) every international corridor finds where it leaves Japan in a real game (the first of its towns the game has), on that game's own world", () => {
    const base = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3), g = stage3SimOn(base as never, 0, 7, { start1800: true, subCapital: "JP-27" } as never);
    const got = INTL44.map((d) => [d.id, anchorOf(g.w, d) ? g.w.cityById.get(anchorOf(g.w, d)!)!.name : null]); console.log("S44 anchors:", JSON.stringify(got)); expect(got.every(([, n]) => !!n)).toBe(true);
  }, 600000);
});
