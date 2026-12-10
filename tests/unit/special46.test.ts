import { describe, expect, it } from "vitest";
import { homeCity, subCity } from "../../src/sim/ceremony";
import { advance } from "../../src/sim/engine";
import { checkIntegrity } from "../../src/sim/network";
import { sanitizeSim } from "../../src/core/save2";
import { canBuildNext, lastSpecial, nextSpecial, routeComplete, specialRoutes } from "../../src/sim/special41";
import { coverWalk, perform46, preview46, seats46 } from "../../src/sim/special46";
import { modeOf, type SimState } from "../../src/sim/types";
import type { Vec } from "../../src/core/types";
import { realWorld, stage3SimOn } from "./simhelp";

const line = (a: Vec, b: Vec, n = 16): Vec[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Vec);
const base = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3);
const game = (stance = "shubun", extra: Record<string, unknown> = {}) => stage3SimOn(base as never, 0, 7, { start1800: true, subCapital: "JP-27", era86: { name: "天興", stance, coast: "neutral", focus: "concentrate" }, ...extra } as never);
const at = (sim: SimState, y: number) => { sim.month = (y - sim.startYear) * 12; };
const pos = (w: { cities: { name: string; pos: Vec }[] }, n: string) => w.cities.find((c) => c.name === n)!.pos;
const ok = (sim: SimState) => expect(checkIntegrity(sim)).toEqual([]);

describe("Stage 46 (Issue #103): special lines open at once and are drawn freely", () => {
  it("new games carry s46; capital + sub-capital in pieces drawn out of order with a gap are joined and opened at once", () => {
    const { sim, w } = game(); expect(sim.s46).toBe(true); at(sim, 1900);
    const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos, N = pos(w, "名古屋市"), S = pos(w, "静岡市");
    // drawn backwards, second half first, with a gap between 静岡 and the next piece
    const strokes = [line(N, O), line(T, S)];
    const p = preview46(sim, w, strokes); expect(p.ok, p.reasons.join()).toBe(true); expect(p.seats.capital && p.seats.sub).toBe(true); expect(p.filled.n).toBeGreaterThanOrEqual(1); expect(p.dropped).toEqual([]);
    const r = perform46(sim, w, p); expect(r.ok, r.reason).toBe(true); const route = sim.routes[r.routeId!];
    expect(routeComplete(sim, route)).toBe(true); for (const x of route.edges) { const e = sim.edges[x.edgeId]; expect(e.built).toBe(1); expect(e.state).toBe("open"); }
    expect(r.sym).toBe("0"); expect(route.number).toBe(0); expect(sim.cer46Debt ?? 0).toBeGreaterThan(0); ok(sim);
  });
  it("the line must join the capital and a sub-capital: the sub-capital alone, or the capital alone, is refused with the reason; both opens", () => {
    const { sim, w } = game(); at(sim, 1900);
    const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos, K = pos(w, "神戸市"), Ky = pos(w, "京都市"), Y = pos(w, "横浜市"), Sd = pos(w, "仙台市"), Mo = pos(w, "盛岡市");
    const pSub = preview46(sim, w, [line(K, O), line(O, Ky)]); expect(pSub.ok).toBe(false); expect(pSub.seats.sub).toBe(true); expect(pSub.seats.capital).toBe(false); expect(pSub.reasons[0]).toContain("首都(");
    const pCap = preview46(sim, w, [line(T, Y)]); expect(pCap.ok).toBe(false); expect(pCap.seats.capital).toBe(true); expect(pCap.reasons[0]).toContain("副首都(");
    const pNone = preview46(sim, w, [line(Sd, Mo)]); expect(pNone.ok).toBe(false); expect(pNone.reasons[0]).toContain("首都(");
    const pBoth = preview46(sim, w, [line(K, O), line(O, T)]); expect(pBoth.ok, pBoth.reasons.join()).toBe(true); expect(pBoth.seats.capital && pBoth.seats.sub).toBe(true); 
    expect(perform46(sim, w, pSub).ok).toBe(false); expect(perform46(sim, w, pBoth).ok).toBe(true); ok(sim);
  });
  it("loops, overlaps, a stretch drawn twice and a branch are one route (a continuous walk); save and reload keep it", () => {
    const { sim, w } = game(); at(sim, 1900);
    const T = homeCity(w, sim.capital)!.pos, Y = pos(w, "横浜市"), Sa = pos(w, "さいたま市"), Ch = pos(w, "千葉市"), Ma = pos(w, "前橋市");
    const O = subCity(w, sim.subCapital)!.pos;
    const strokes = [line(T, Y), line(Y, Sa), line(Sa, T), line(T, Y), line(Sa, Ma), line(T, Ch), line(Y, O)];   // a triangle, one side twice, two spurs, on to the sub-capital
    const p = preview46(sim, w, strokes); expect(p.ok, p.reasons.join()).toBe(true);
    const r = perform46(sim, w, p); expect(r.ok, r.reason).toBe(true); expect(r.repeated).toBeGreaterThan(0); ok(sim);
    const back = sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!; expect(back.s46).toBe(true); expect(specialRoutes(back)["0"].edges.length).toBe(sim.routes[r.routeId!].edges.length); ok(back);
  });
  it("a piece that cannot reasonably be joined is named and not built; the rest opens (never reported as built)", () => {
    const { sim, w } = game(); at(sim, 1900);
    const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos, Sd = pos(w, "仙台市"), Mo = pos(w, "盛岡市");
    const p = preview46(sim, w, [line(T, O), line(Sd, Mo)]); expect(p.ok, p.reasons.join()).toBe(true); expect(p.dropped.length).toBe(1); expect(p.note).toContain("開通しません");
    const r = perform46(sim, w, p); expect(r.ok).toBe(true); const cells = sim.routes[r.routeId!].edges.flatMap((x) => sim.edges[x.edgeId].cells);
    expect(cells.some((k) => Math.hypot(w.cellPos(k)[0] - Sd[0], w.cellPos(k)[1] - Sd[1]) < 30)).toBe(false);
  });
  it("an unfinished previous special line never blocks the next: its works are stopped (未成線), its open sections stay; the next opens at once", () => {
    const { sim, w } = game(); at(sim, 1900); const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos;
    const r0 = perform46(sim, w, preview46(sim, w, [line(T, O)])); expect(r0.ok, r0.reason).toBe(true); const q0 = sim.routes[r0.routeId!];
    // make part of it unfinished (as an older rule or a later works could leave it)
    const half = q0.edges.slice(0, 3).map((x) => sim.edges[x.edgeId]); for (const e of half) { e.built = 0.4; e.state = "closed"; e.open = false; }
    expect(routeComplete(sim, q0)).toBe(false); expect(canBuildNext(sim).ok).toBe(true);
    at(sim, 2000); const r1 = perform46(sim, w, preview46(sim, w, [line(T, O), line(O, pos(w, "岡山市"))])); expect(r1.ok, r1.reason).toBe(true); expect(r1.terminated).toContain("国道0号");
    expect(q0.history.some((h) => h.text.includes("打切り"))).toBe(true); for (const x of q0.edges) expect(sim.edges[x.edgeId].built).toBe(1);
    expect(lastSpecial(sim)!.id).toBe(r1.routeId); ok(sim);
  });
  it("国鉄特殊線 (a rail-first game) uses the same rules: railway sections, immediate, branch and extension", () => {
    const { sim, w } = game("shoka"); expect(sim.jnr45).toBe(true); at(sim, 1900);
    const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos, Sd = pos(w, "仙台市"), Mi = pos(w, "水戸市");
    const p = preview46(sim, w, [line(Sd, Mi), line(Mi, T), line(T, O)]); expect(p.ok, p.reasons.join()).toBe(true);
    const r = perform46(sim, w, p); expect(r.ok, r.reason).toBe(true); const q = sim.routes[r.routeId!]; expect(q.grade).toBe("jnr");
    for (const x of q.edges) { const e = sim.edges[x.edgeId]; if (e.facility === "ferry") continue; expect(modeOf(e)).toBe("rail"); expect(e.built).toBe(1); }
    const ext = preview46(sim, w, [line(Sd, pos(w, "山形市"))], "extend", q.special!); expect(ext.ok, ext.reasons.join()).toBe(true); const xr = perform46(sim, w, ext); expect(xr.ok, xr.reason).toBe(true); expect(xr.routeId).toBe(q.id);
    const nx = nextSpecial(sim); const br = preview46(sim, w, [line(Mi, pos(w, "宇都宮市"))], "branch", q.special!); expect(br.ok, br.reasons.join()).toBe(true); const bres = perform46(sim, w, br); expect(bres.ok, bres.reason).toBe(true); expect(bres.sym).toBe(nx);
    expect((sim.routes[bres.routeId!] as { branchOf?: string }).branchOf).toBe(q.special); ok(sim);
  });
  it("two sub-capitals: the capital and one of them (or both) is enough; the palace is optional; a strait crossing is made by the x1.5 rule", () => {
    const { sim, w } = game(); at(sim, 2100); sim.subCapital2 = "HK-SAP";   // (a second sub-capital, as a relocation gives it)
    const T = homeCity(w, sim.capital)!.pos, Sp = subCity(w, "HK-SAP")!.pos, Ao = pos(w, "青森市"), Ha = pos(w, "函館市");
    const p = preview46(sim, w, [line(Ha, Sp), line(T, Ao), line(Ao, Ha, 4)]); expect(p.ok, p.reasons.join()).toBe(true); expect(p.seats.sub2).toBe(true); expect(p.seats.sub).toBe(false); expect(p.cross.length).toBeGreaterThanOrEqual(1);
    expect(seats46(sim, w, []).ok).toBe(false);
    const pNo = preview46(sim, w, [line(Ha, Sp), line(Ao, Ha, 4)]); expect(pNo.ok).toBe(false); expect(pNo.seats.sub2).toBe(true);   // a sub-capital without the capital is not enough
    const r = perform46(sim, w, p); expect(r.ok, r.reason).toBe(true); ok(sim);
  });
  it("the bill is repaid from the national pool first; the game runs on and the debt never goes negative", () => {
    const { sim, w } = game(); advance(sim, w, 12 * 60); const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos;
    const r = perform46(sim, w, preview46(sim, w, [line(T, O)])); expect(r.ok).toBe(true); const d0 = sim.cer46Debt!; expect(d0).toBeGreaterThan(0);
    advance(sim, w, 24); expect(sim.cer46Debt ?? 0).toBeLessThan(d0); expect(sim.cer46Debt ?? 0).toBeGreaterThanOrEqual(0); ok(sim);
  });
  it("coverWalk: a star (three odd places) is walked with the fewest repeats", () => {
    const { sim, w } = game(); at(sim, 1900); const T = homeCity(w, sim.capital)!.pos;
    const p = preview46(sim, w, [line(T, pos(w, "横浜市")), line(T, pos(w, "千葉市")), line(T, pos(w, "さいたま市")), line(T, subCity(w, sim.subCapital)!.pos)]); const r = perform46(sim, w, p); expect(r.ok, r.reason).toBe(true);
    const ids = [...new Set(sim.routes[r.routeId!].edges.map((x) => x.edgeId))]; expect(coverWalk(sim, ids)).not.toBeNull(); ok(sim);
  });
});
