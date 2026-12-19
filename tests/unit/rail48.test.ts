import { describe, expect, it } from "vitest";
import { advance, yearOf } from "../../src/sim/engine";
import { HG_LIVE48, RAIL_FIRST48, railFirst48, shortCooling48 } from "../../src/sim/planning";
import { sanitizeSim } from "../../src/core/save2";
import { makeGame, railStats } from "./rail48.probe";

// Stage 48: a rail-first (鉄道重視) game with sim.a48 plans about three times as many ordinary railway lines; roads, expressways and 新幹線 are not tripled; an older game is untouched.
// (The headline figures -- 4 seeds x 6 dates, mean x3.3 -- come from tests/unit/rail48.probe.test.ts and are in docs/STAGE48-RAIL-NETWORK-ALIGNMENT.md; this runs one seed to 1900.)
describe("Stage 48 rail-first planner", () => {
  const base = makeGame(7, false), g = makeGame(7, true);
  it("a48 is off in a game that does not ask for it, and on only with a47 and a 鉄道重視 era", () => {
    expect(base.sim.a48).toBeUndefined(); expect(railFirst48(base.sim)).toBe(false); expect(g.sim.a48).toBe(true); expect(railFirst48(g.sim)).toBe(true);
    const bal = makeGame(7, true); bal.sim.kaigen!.eras[bal.sim.kaigen!.eras.length - 1].stance = "heisei"; expect(railFirst48(bal.sim)).toBe(false);   // not 鉄道重視: nothing widens
  });
  it("seed 7 by 1900: ordinary railway routes about x3 (>= 2.2, <= 5), no extra expressway/road/新幹線 boost, same road length within 8 %", () => {
    advance(base.sim, base.w, 12 * (1900 - yearOf(base.sim))); advance(g.sim, g.w, 12 * (1900 - yearOf(g.sim)));
    const a = railStats(base.sim), b = railStats(g.sim), ratio = b.routesEver / a.routesEver;
    expect(ratio).toBeGreaterThan(2.2); expect(ratio).toBeLessThan(5); expect(b.openKm).toBeGreaterThan(a.openKm * 1.6);
    expect(Math.abs(b.roadKm / a.roadKm - 1)).toBeLessThan(0.08); expect(b.highgradeKm).toBe(0); expect(a.highgradeKm).toBe(0); expect(b.expresswayKm).toBeLessThanOrEqual(a.expresswayKm * 1.1 + 1);
    // the memory of corridors already joined by track is kept (and only in an a48 game), and survives a save
    expect(base.sim.railShort48).toBeUndefined(); expect(Object.keys(g.sim.railShort48 ?? {}).length).toBeGreaterThan(0);
    const back = sanitizeSim(JSON.parse(JSON.stringify(g.sim))).sim!; expect(back.railShort48).toEqual(g.sim.railShort48); expect(back.a48).toBe(true);
    const raw = JSON.parse(JSON.stringify(g.sim)); delete raw.a48; expect(sanitizeSim(raw).sim!.railShort48).toBeUndefined();   // a game that is not a48 drops the memory
    const noA47 = JSON.parse(JSON.stringify(g.sim)); delete noA47.a47; expect(sanitizeSim(noA47).sim!.a48).toBeUndefined();
    const k = Object.keys(g.sim.railShort48!)[0]; expect(shortCooling48(g.sim, g.w, { a: 0 } as never, 1900)).toBe(false); expect(typeof g.sim.railShort48![k]).toBe("number");
    expect(RAIL_FIRST48.extraNew).toBeGreaterThan(0); expect(HG_LIVE48).toBeLessThanOrEqual(5);
  }, 600000);
  it("Round 2: an a48 game whose era is not 鉄道重視 never records or uses the short-corridor memory (planning is the Stage 47 one)", () => {
    const o = makeGame(7, true); o.sim.kaigen!.eras[o.sim.kaigen!.eras.length - 1].stance = "heisei"; expect(railFirst48(o.sim)).toBe(false);
    advance(o.sim, o.w, 12 * (1870 - yearOf(o.sim))); expect(o.sim.railShort48).toBeUndefined();
    o.sim.railShort48 = { x: 1869 }; expect(shortCooling48(o.sim, o.w, { a: 0 } as never, 1870)).toBe(false);   // a stored memory is inert without the stance
  }, 600000);
  it("the same seed without a48 is exactly the Stage 47 planner (deterministic: two runs, same numbers)", () => {
    const x = makeGame(7, false); advance(x.sim, x.w, 12 * (1860 - yearOf(x.sim))); const y = makeGame(7, false); advance(y.sim, y.w, 12 * (1860 - yearOf(y.sim)));
    expect(railStats(x.sim)).toEqual(railStats(y.sim)); expect(x.sim.railShort48).toBeUndefined();
  }, 600000);
});
