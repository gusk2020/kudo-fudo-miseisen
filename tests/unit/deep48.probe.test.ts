import { describe, it } from "vitest";
import { advance, yearOf } from "../../src/sim/engine";
import { isDeep48 } from "../../src/sim/deepsea48";
import { makeGame } from "./rail48.probe";
// S48_DEEP=1 vitest run tests/unit/deep48.probe.test.ts : natural play to 2070, how many deep-sea リニア tunnels are planned/opened
describe.skipIf(!process.env.S48_DEEP)("deep-sea probe", () => {
  for (const seed of (process.env.S48_SEEDS ?? "7").split(",").map(Number)) it(`seed ${seed}`, () => {
    const t0 = Date.now(), g = makeGame(seed, true); advance(g.sim, g.w, 12 * (2070 - yearOf(g.sim)));
    const deep = Object.values(g.sim.edges).filter(isDeep48);
    console.log(`PROBE seed ${seed} ${((Date.now() - t0) / 1000).toFixed(0)}s deepEdges ${deep.length}`, deep.map((e) => `${e.facilityName} ${Math.round(e.lengthKm)}km built${e.built.toFixed(2)} ${e.state} maglev${!!e.maglev}`).join(" | "));
    for (const p of Object.values(g.sim.projects)) if (p.edgeIds.some((id) => g.sim.edges[id] && isDeep48(g.sim.edges[id]))) console.log(`PROBE proj ${p.status} ${p.reason.slice(0, 60)} m47=${p.m47}`);
  }, 1800000);
});
