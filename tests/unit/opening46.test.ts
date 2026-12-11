import { describe, expect, it } from "vitest";
import { homeCity, subCity } from "../../src/sim/ceremony";
import { createSim } from "../../src/sim/engine";
import { checkIntegrity } from "../../src/sim/network";
import { sanitizeSim } from "../../src/core/save2";
import { lastSpecial, routeComplete, specialRoutes } from "../../src/sim/special41";
import { perform46, performOpening46, preview46, previewOpening46, seatOnly46, type OpeningSeats46 } from "../../src/sim/special46";
import type { SimState } from "../../src/sim/types";
import type { Vec } from "../../src/core/types";
import type { World } from "../../src/sim/world";
import { realWorld } from "./simhelp";

/**
 * Stage 46b: the OPENING line of a new 1800 game (国道1号 / 国鉄1号線) is drawn under the Stage 46 rules -- begun and ended anywhere, any order, overlaps, loops, gaps joined -- and judged
 * only at the end: the capital and at least one sub-capital somewhere on it (the palace optional). The old rule (start at the capital, end at sub-capital 1) is gone for these games.
 */
const line = (a: Vec, b: Vec, n = 16): Vec[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Vec);
const base = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3);
/** A new 1800 game BEFORE its opening ceremony (what the screen has once the ceremony is pressed). */
const fresh = (stance = "shubun", extra: Record<string, unknown> = {}) => {
  const sim = createSim(base.w, "m", base.hash, 7, { stage3: true, firstEra: 0, techK: 2, subCapital: "JP-27", start1800: true, era86: { name: "天興", stance, coast: "neutral", focus: "concentrate" }, ...extra } as never);
  return { sim, w: base.w };
};
const seatsOf = (sim: SimState): OpeningSeats46 => ({ capital: sim.capital ?? "JP-13", sub: sim.subCapital, ...(sim.subCapital2 ? { sub2: sim.subCapital2 } : {}), ...(sim.palace ? { palace: sim.palace } : {}), rail: !!sim.jnr45, startYear: sim.startYear });
const pos = (w: World, n: string) => w.cities.find((c) => c.name === n)!.pos;
const near = (w: World, sim: SimState, routeId: string, p: Vec, r = 30) => sim.routes[routeId].edges.some((x) => sim.edges[x.edgeId].cells.some((k) => Math.hypot(w.cellPos(k)[0] - p[0], w.cellPos(k)[1] - p[1]) < r));
const ok = (sim: SimState) => expect(checkIntegrity(sim)).toEqual([]);
/** Preview on the stand-in (what the drawing screen shows), then the real ceremony on the generated game. */
function open(sim: SimState, w: World, strokes: Vec[][]) {
  const p = previewOpening46(w, seatsOf(sim), strokes); expect(p.ok, p.reasons.join()).toBe(true); expect(p.sym).toBe("1");
  const b = performOpening46(sim, w, strokes); expect(b.ok, b.reason).toBe(true); return { p, b, route: sim.routes[b.routeId!] };
}

describe("Stage 46b: the opening line is drawn freely and judged at the end", () => {
  it("begun at an ordinary town, through the capital and the sub-capital in the middle, ended at another town: opens as 国道1号, every drawn part kept, free of charge", () => {
    const { sim, w } = fresh(); expect(sim.s46).toBe(true); expect(sim.ceremonyDone).toBe(false);
    const K = pos(w, "神戸市"), O = subCity(w, sim.subCapital)!.pos, N = pos(w, "名古屋市"), T = homeCity(w, sim.capital)!.pos, U = pos(w, "宇都宮市");
    const { b, route } = open(sim, w, [line(K, O), line(O, N), line(N, T), line(T, U)]);
    expect(sim.ceremonyDone).toBe(true); expect(route.number).toBe(1); expect(route.grade).toBe("national"); expect(specialRoutes(sim)["1"].id).toBe(route.id);
    expect(near(w, sim, route.id, K) && near(w, sim, route.id, U)).toBe(true);   // the parts outside capital〜sub-capital stay on the line (not cut to the shortest way)
    expect(near(w, sim, route.id, N)).toBe(true);
    expect(routeComplete(sim, route)).toBe(true); expect(b.costBu).toBe(0); expect(sim.cer46Debt ?? 0).toBe(0);
    expect(route.history.some((h) => h.text.includes("開通の儀で開通"))).toBe(true); expect(sim.events.some((e) => e.text.includes("象徴の道として開通"))).toBe(true); ok(sim);
    // one continuous walk from one drawn end to the other (神戸 / 宇都宮): the line is not reordered into a capital-first walk that would have to run some sections twice
    const ends = [route.edges[0], route.edges[route.edges.length - 1]].map((x, i) => { const e = sim.edges[x.edgeId]; return w.cellPos(sim.nodes[(x.dir === 1) === (i === 0) ? e.a : e.b].cell); });
    const by = (p: Vec) => ends.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 30); expect(by(K) && by(U)).toBe(true); expect(b.repeated).toBe(0);
  });
  it("the seats are judged only at the end: a drawing that misses one still plans (progress, not an error) and names what is missing; the game is untouched", () => {
    const { sim, w } = fresh(); const T = homeCity(w, sim.capital)!.pos, Y = pos(w, "横浜市"), K = pos(w, "神戸市"), O = subCity(w, sim.subCapital)!.pos, Ky = pos(w, "京都市");
    const pCap = previewOpening46(w, seatsOf(sim), [line(T, Y)]); expect(pCap.ok).toBe(false); expect(seatOnly46(pCap)).toBe(true); expect(pCap.lengthKm).toBeGreaterThan(0); expect(pCap.reasons[0]).toContain("副首都(");
    const pSub = previewOpening46(w, seatsOf(sim), [line(K, O), line(O, Ky)]); expect(seatOnly46(pSub)).toBe(true); expect(pSub.reasons[0]).toContain("首都(");
    const before = Object.keys(sim.routes).length, b = performOpening46(sim, w, [line(T, Y)]); expect(b.ok).toBe(false); expect(sim.ceremonyDone).toBe(false); expect(Object.keys(sim.routes).length).toBe(before);
    // drawing on to the sub-capital (the end drawn last, from the far side) completes it
    open(sim, w, [line(T, Y), line(K, O), line(O, Ky), line(Ky, T)]); ok(sim);
  });
  it("two sub-capitals: one of them is enough (either), both are fine; the palace is never required", () => {
    const { sim, w } = fresh("shubun", { subCapital2: "JP-23", palace: { pref: "JP-26", pos: pos(base.w, "京都市") } });
    expect(sim.subCapital2).toBe("JP-23"); const T = homeCity(w, sim.capital)!.pos, N = subCity(w, sim.subCapital2)!.pos, S = pos(w, "静岡市"), Ch = pos(w, "千葉市");
    const p2 = previewOpening46(w, seatsOf(sim), [line(Ch, T), line(T, S), line(S, N)]); expect(p2.ok, p2.reasons.join()).toBe(true); expect(p2.seats.sub).toBe(false); expect(p2.seats.sub2).toBe(true); expect(p2.seats.palace).toBe(false);
    const { route } = open(sim, w, [line(Ch, T), line(T, S), line(S, N)]); expect(route.number).toBe(1); ok(sim);
    const { sim: s2, w: w2 } = fresh("shubun", { subCapital2: "JP-23" }); const O = subCity(w2, s2.subCapital)!.pos;
    const pBoth = previewOpening46(w2, seatsOf(s2), [line(O, subCity(w2, s2.subCapital2)!.pos), line(subCity(w2, s2.subCapital2)!.pos, homeCity(w2, s2.capital)!.pos)]); expect(pBoth.ok).toBe(true); expect(pBoth.seats.sub && pBoth.seats.sub2).toBe(true);
    const pOnly2 = previewOpening46(w2, seatsOf(s2), [line(O, pos(w2, "京都市"))]); expect(seatOnly46(pOnly2)).toBe(true); expect(pOnly2.reasons[0]).toContain("首都(");
  });
  it("out of order, several strokes, a gap auto-joined, a loop round the capital, a stretch drawn back and forth, a tight loop: one continuous line", () => {
    const { sim, w } = fresh(); const T = homeCity(w, sim.capital)!.pos, Y = pos(w, "横浜市"), Sa = pos(w, "さいたま市"), O = subCity(w, sim.subCapital)!.pos, N = pos(w, "名古屋市"), S = pos(w, "静岡市");
    const tight: Vec[] = Array.from({ length: 25 }, (_, i) => [Y[0] + 12 * Math.cos((i / 24) * 2 * Math.PI), Y[1] + 12 * Math.sin((i / 24) * 2 * Math.PI)] as Vec);   // a loop ~12 km round 横浜
    const strokes = [line(N, O), line(S, T), line(T, Y), line(Y, Sa), line(Sa, T), line(T, Y), line(Y, T), tight];   // the far half first, a gap 静岡〜名古屋, a triangle, a stretch twice each way
    const { p, b, route } = open(sim, w, strokes); expect(p.filled.n).toBeGreaterThanOrEqual(1); expect(p.dropped).toEqual([]); expect(b.repeated).toBeGreaterThan(0);
    for (const q of [O, N, S, Y, Sa]) expect(near(w, sim, route.id, q)).toBe(true); ok(sim);
    const back = sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!; expect(back.ceremonyDone).toBe(true); expect(specialRoutes(back)["1"].edges).toEqual(route.edges); ok(back);
  });
  it("rail-first games: 国鉄1号線 (the horse-drawn stone guideway) under the same rules; it survives save / reload with its history", () => {
    const { sim, w } = fresh("shoka"); expect(sim.jnr45).toBe(true);
    const K = pos(w, "京都市"), O = subCity(w, sim.subCapital)!.pos, T = homeCity(w, sim.capital)!.pos, M = pos(w, "水戸市");
    const { route } = open(sim, w, [line(T, M), line(K, O), line(K, T)]);   // starts at 東京 but goes the other way first, the sub-capital reached on a separate stroke
    expect(route.grade).toBe("jnr"); expect(route.special).toBe("1"); expect(sim.events.some((e) => e.text.includes("国鉄1号線は") || e.text.includes("として開業"))).toBe(true);
    expect(near(w, sim, route.id, M)).toBe(true); ok(sim);
    const secs = route.edges.map((x) => sim.edges[x.edgeId]).filter((e) => e.facility !== "ferry"); expect(secs.length).toBeGreaterThan(0); expect(secs.every((e) => e.mode === "rail" && e.horse45 === 0), "every section a stone guideway").toBe(true);
    const back = sanitizeSim(JSON.parse(JSON.stringify(sim))).sim!; const r2 = specialRoutes(back)["1"]; expect(r2.grade).toBe("jnr"); expect(r2.edges).toEqual(route.edges); expect(r2.history.map((h) => h.text)).toEqual(route.history.map((h) => h.text)); ok(back);
  });
  it("after the free opening, the next special line (Stage 46) still opens at once; the opening line is the one before it", () => {
    const { sim, w } = fresh(); const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos, K = pos(w, "神戸市");
    const { route } = open(sim, w, [line(K, O), line(O, T)]); sim.month = 100 * 12;
    const T2 = pos(w, "仙台市"), p = preview46(sim, w, [line(pos(w, "福島市"), T2), line(T2, T), line(T, O)]); expect(p.ok, p.reasons.join()).toBe(true);
    const r = perform46(sim, w, p); expect(r.ok, r.reason).toBe(true); expect(r.sym).toBe("0"); expect(lastSpecial(sim)?.id).toBe(r.routeId); expect(sim.routes[route.id].active).toBe(true); ok(sim);
  });
  it("the same scenario on the opening and on a later (relocation) special line: ends beyond both seats, pieces in reverse order, a middle piece added last; only a missing seat refuses", () => {
    for (const stance of ["shubun", "shoka"]) {
      const { sim, w } = fresh(stance); const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos, U = pos(w, "宇都宮市"), K = pos(w, "神戸市"), Y = pos(w, "横浜市"), N = pos(w, "名古屋市"), Q = pos(w, "京都市");
      const ends = (rid: string) => { const r = sim.routes[rid], e = (i: number) => sim.edges[r.edges[i].edgeId].cells, n = r.edges.length, endOf = (i: number, j: number) => { const a = e(i), b = e(j), bb = [b[0], b[b.length - 1]]; return bb.includes(a[0]) && !bb.includes(a[a.length - 1]) ? a[a.length - 1] : a[0]; }; return [endOf(0, Math.min(1, n - 1)), endOf(n - 1, Math.max(0, n - 2))].map((k) => w.cellPos(k)); };
      const at = (q: Vec[], p: Vec) => q.some((c) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 30);
      const scenario = [line(U, T), line(K, O), line(N, Y), line(Q, N)];   // the capital's end from 宇都宮, the sub-capital's end from 神戸, then the middle added last (名古屋→横浜 east-bound, 京都→名古屋); gaps joined
      // half drawn: the sub-capital missing -> "still being drawn", named only as the reason (nothing else wrong)
      expect(seatOnly46(previewOpening46(w, seatsOf(sim), scenario.slice(0, 1)))).toBe(true); expect(seatOnly46(previewOpening46(w, seatsOf(sim), scenario.slice(0, 3)))).toBe(true);   // (神戸〜大阪 is still more than 150 km from the rest: not counted until the middle reaches it)
      const { route } = open(sim, w, scenario); const e1 = ends(route.id);
      expect(at(e1, U) && at(e1, K), `${stance}: the opening ends at 宇都宮 and 神戸`).toBe(true); expect([T, O, Y, N, Q].every((p) => near(w, sim, route.id, p))).toBe(true);
      sim.month = 100 * 12;
      const half = preview46(sim, w, scenario.slice(0, 1)); expect(seatOnly46(half)).toBe(true); expect(half.reasons[0]).toContain("副首都(");
      const p = preview46(sim, w, scenario); expect(p.ok, p.reasons.join()).toBe(true);
      const r = perform46(sim, w, p); expect(r.ok, r.reason).toBe(true); expect(r.sym).toBe("0"); const e0 = ends(r.routeId!);
      expect(at(e0, U) && at(e0, K), `${stance}: the relocation line ends at 宇都宮 and 神戸`).toBe(true); expect([T, O, Y, N, Q].every((q) => near(w, sim, r.routeId!, q))).toBe(true);
      expect(sim.routes[r.routeId!].grade).toBe(stance === "shoka" ? "jnr" : "national"); ok(sim);
    }
  });
  it("the preview on the stand-in agrees with the real ceremony about which seats the drawing reaches", () => {
    const { sim, w } = fresh(); const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos, H = pos(w, "姫路市");
    const strokes = [line(H, O), line(O, T)], a = previewOpening46(w, seatsOf(sim), strokes), b = preview46(sim, w, strokes);
    expect([a.seats.capital, a.seats.sub, a.seats.palace]).toEqual([b.seats.capital, b.seats.sub, b.seats.palace]); expect(a.ok).toBe(b.ok);
  });
});
