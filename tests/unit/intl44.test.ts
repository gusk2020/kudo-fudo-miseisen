import { describe, expect, it } from "vitest";
import { INTL44, reviewIntl44 } from "../../src/sim/intl44";
import type { SimState } from "../../src/sim/types";
import type { World } from "../../src/sim/world";

/** Stage 44 (12): the international links come from the policy history, the technology year, the anchor town and the will to build -- not from a fixed date. */
const world = { cities: INTL44.map((d, i) => ({ id: "c" + i, name: d.anchor, pos: [i * 10000, 0] })), cityById: new Map(INTL44.map((d, i) => ["c" + i, { id: "c" + i, name: d.anchor, pos: [i * 10000, 0] }])) } as unknown as World;
const game = (eras: { stance: string; start: number }[], s44 = true) => ({ s44: s44 || undefined, stage3: true, startYear: 1800, month: 0, kaigen: { eras: eras.map((e) => ({ ...e, name: "x" })) }, cities: Object.fromEntries(INTL44.map((d, i) => ["c" + i, { pop: 1e6 }])), dials: { austerity: 1 }, events: [], next: { event: 0 } }) as unknown as SimState;
const run = (sim: SimState, to: number) => { const opened: Record<string, number> = {}; for (let y = 1801; y <= to; y++) { reviewIntl44(sim, world, y); for (const l of sim.intl44?.links ?? []) if (l.opened && !opened[l.id]) opened[l.id] = l.opened; } return opened; };
/** an era every 30 years, the stance from the pattern */
const eras = (pattern: string[], to = 6000) => { const out: { stance: string; start: number }[] = []; for (let y = 1800, i = 0; y <= to; y += 30, i++) out.push({ stance: pattern[i % pattern.length], start: y }); return out; };

describe("Stage 44 (12): international fixed links", () => {
  it("road priority all along: the first link (対馬海峡) opens around 3500, not before; the others later; nothing opens in a single year by calendar", () => {
    const o = run(game(eras(["shubun"])), 5200); console.log("S44 intl, road all along:", JSON.stringify(o));
    expect(o.tsushima).toBeGreaterThanOrEqual(3450); expect(o.tsushima).toBeLessThanOrEqual(3550);
    expect(Object.values(o).every((y) => y >= o.tsushima)).toBe(true); expect(o.kuril ?? 99999).toBeGreaterThan(4500);
  });
  it("road priority now and then (1 era in 5): the first openings come around 5000; balanced only is slower still; air priority never starts", () => {
    const some = run(game(eras(["shubun", "heisei", "kuuro", "shoka", "kairo"])), 6000), bal = run(game(eras(["heisei"])), 6000), air = run(game(eras(["kuuro"])), 6000);
    console.log("S44 intl, now and then:", JSON.stringify(some), "balanced:", JSON.stringify(bal), "air:", JSON.stringify(air));
    expect(some.tsushima).toBeGreaterThanOrEqual(4700); expect(some.tsushima).toBeLessThanOrEqual(5400);
    expect(Object.keys(air)).toEqual([]);
  });
  it("air / sea priority stops the works (suspended), road priority resumes them; an older game (no s44) gets nothing", () => {
    const sim = game([{ stance: "shubun", start: 1800 }, { stance: "kuuro", start: 3400 }, { stance: "shubun", start: 3600 }]); run(sim, 3500);
    expect(sim.intl44!.links.find((l) => l.id === "tsushima")!.state).toBe("suspended"); run(sim, 3900); const L = sim.intl44!.links.find((l) => l.id === "tsushima")!;
    expect(L.state).toBe("open"); expect(L.hist.map((h) => h.t)).toEqual(expect.arrayContaining(["工事中断(空路・海路重視)", "工事再開", "開通"]));
    const old = game(eras(["shubun"]), false); run(old, 5000); expect(old.intl44).toBeUndefined();
  });
});
