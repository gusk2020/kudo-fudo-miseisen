import { expect, it } from "vitest";
import { homeCity, subCity } from "../../src/sim/ceremony";
import { preview46, perform46 } from "../../src/sim/special46";
import { checkIntegrity } from "../../src/sim/network";
import type { Vec } from "../../src/core/types";
import { realWorld, stage3SimOn } from "./simhelp";
const line = (a: Vec, b: Vec, n = 16): Vec[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Vec);
const base = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3);
it("Stage 46: random drawings through the capital and the sub-capital (any order, repeats, loops) that the preview accepts always open, and leave the network sound", () => {
  const names = ["横浜市", "さいたま市", "千葉市", "前橋市", "宇都宮市", "水戸市", "甲府市", "静岡市", "名古屋市", "津市", "京都市", "神戸市", "奈良市", "和歌山市", "岐阜市", "長野市", "新潟市", "金沢市", "福井市", "大津市", "岡山市", "仙台市"];
  let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let fails = 0, oks = 0, refused = 0, integ = 0;
  for (const stance of ["shubun", "shoka"]) for (let t = 0; t < 10; t++) {
    const { sim, w } = stage3SimOn(base as never, 0, 7, { start1800: true, subCapital: "JP-27", era86: { name: "天興", stance, coast: "neutral", focus: "concentrate" } } as never);
    sim.month = (1900 - sim.startYear) * 12;
    const pos = (n: string) => w.cities.find((c) => c.name === n)?.pos; const T = homeCity(w, sim.capital)!.pos, O = subCity(w, sim.subCapital)!.pos;
    const pts: Vec[] = [T, O]; const k = 2 + Math.floor(rnd() * 5); for (let i = 0; i < k; i++) { const p = pos(names[Math.floor(rnd() * names.length)]); if (p) pts.push(p); }
    // random strokes among the points, shuffled order and direction, some repeated
    const strokes: Vec[][] = []; const order = pts.map((_, i) => i).sort(() => rnd() - 0.5);
    for (let i = 1; i < order.length; i++) { const a = pts[order[i - 1]], b = pts[order[i]]; strokes.push(rnd() < 0.5 ? line(a, b) : line(b, a)); if (rnd() < 0.2) strokes.push(line(a, b)); }
    if (rnd() < 0.3) strokes.push(line(pts[order[order.length - 1]], pts[order[0]]));
    strokes.sort(() => rnd() - 0.5);
    const p = preview46(sim, w, strokes); if (!p.ok) { refused++; continue; }
    const r = perform46(sim, w, p); if (!r.ok) { fails++; console.log("FAIL", stance, t, r.reason, k); } else { oks++; const ci = checkIntegrity(sim); if (ci.length) { integ++; console.log("INTEG", stance, t, ci.slice(0, 2)); } }
  }
  expect([fails, integ]).toEqual([0, 0]); expect(oks).toBeGreaterThan(15);
});
