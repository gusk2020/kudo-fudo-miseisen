import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { run } from "./rail48.probe";
const years = (process.env.S48_YEARS ?? "1830,1900").split(",").map(Number), seeds = (process.env.S48_SEEDS ?? "7").split(",").map(Number), out = process.env.S48_OUT ?? "/tmp/s48/probe.json";
import { RAIL_FIRST48, RAIL_LATE48 } from "../../src/sim/planning";
// Measurement tool, not a regression test: S48_PROBE=1 S48_A48=1 S48_YEARS=1870,1900 S48_SEEDS=7,11,17 S48_OUT=/tmp/x.json npx vitest run tests/unit/rail48.probe.test.ts
it.skipIf(!process.env.S48_PROBE)("probe", () => { if (process.env.S48_LATE) Object.assign(RAIL_LATE48, JSON.parse(process.env.S48_LATE)); if (process.env.S48_RF) Object.assign(RAIL_FIRST48, JSON.parse(process.env.S48_RF)); const res: any = {}; for (const s of seeds) { res[s] = run(s, process.env.S48_A48 === "1", years); console.log(s, JSON.stringify(res[s])); writeFileSync(out, JSON.stringify(res, null, 1)); } }, 3600000);
