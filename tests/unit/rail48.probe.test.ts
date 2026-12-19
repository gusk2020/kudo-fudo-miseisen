import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { run } from "./rail48.probe";
const years = (process.env.S48_YEARS ?? "1830,1900").split(",").map(Number), seeds = (process.env.S48_SEEDS ?? "7").split(",").map(Number), out = process.env.S48_OUT ?? "/tmp/s48/probe.json";
import { RAIL_FIRST48, RAIL_LATE48, HG48 } from "../../src/sim/planning";
// Measurement tool, not a regression test: S48_PROBE=1 S48_A48=1 S48_YEARS=1870,1900 S48_SEEDS=7,11,17 S48_OUT=/tmp/x.json npx vitest run tests/unit/rail48.probe.test.ts
it.skipIf(!process.env.S48_PROBE)("probe", () => { if (process.env.S48_HG) Object.assign(HG48, JSON.parse(process.env.S48_HG)); if (process.env.S48_LATE) Object.assign(RAIL_LATE48, JSON.parse(process.env.S48_LATE)); if (process.env.S48_RF) Object.assign(RAIL_FIRST48, JSON.parse(process.env.S48_RF)); const res: any = {}; for (const s of seeds) { res[s] = run(s, process.env.S48_A48 === "1", years); console.log(s, JSON.stringify(res[s])); writeFileSync(out, JSON.stringify(res, null, 1)); } }, 3600000);

// Stage 48 (Issue #20) measurement: deep tunnels and duplicate corridors per seed. S48_DEEP=1 S48_SEEDS=7,11 S48_SNAP=0|16 S48_OUT=/tmp/x.json npx vitest run tests/unit/rail48.probe.test.ts
import { DEEP48, deepDupPairs48, isDeep48 } from "../../src/sim/deepsea48";
import { advance, yearOf } from "../../src/sim/engine";
import { makeGame as mk } from "./rail48.probe";
it.skipIf(!process.env.S48_DEEP)("deep probe", () => {
  DEEP48.snapKm = Number(process.env.S48_SNAP ?? 16); const res: any = {};
  for (const s of seeds) { const t0 = Date.now(), g = mk(s, true); advance(g.sim, g.w, 12 * (2070 - yearOf(g.sim))); const deep = Object.values(g.sim.edges).filter(isDeep48);
    res[s] = { sec: Math.round((Date.now() - t0) / 1000), deep: deep.length, open: deep.filter((e) => e.built >= 1 && e.state === "open").length, dupPairs: deepDupPairs48(g.sim, g.w).length, tunnels: deep.map((e) => `${e.facilityName} ${Math.round(e.lengthKm)}km ${e.state}`) }; console.log("DEEP", s, JSON.stringify(res[s])); }
  writeFileSync(out, JSON.stringify(res, null, 1));
}, 7200000);

// Stage 48 (Issue #20) performance: wall-clock of seed S48_SEEDS[0] to 2050, a47 vs a48, repeated S48_REPS times, one process. S48_PERF=1 [S48_ONLY=a47|a48] npx vitest run tests/unit/rail48.probe.test.ts -t "perf probe"
it.skipIf(!process.env.S48_PERF)("perf probe", () => {
  const reps = Number(process.env.S48_REPS ?? 2), res: Record<string, number[]> = { a47: [], a48: [] }, one = process.env.S48_ONLY;
  for (let r = 0; r < reps; r++) for (const k of ["a47", "a48"]) { if (one && one !== k) continue; const t0 = performance.now(), g = mk(seeds[0], k === "a48"); advance(g.sim, g.w, 12 * (2050 - yearOf(g.sim))); res[k].push(Math.round((performance.now() - t0) / 100) / 10); }
  writeFileSync(out, JSON.stringify(res));
}, 7200000);
