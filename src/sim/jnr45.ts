/**
 * Stage 45 (5): 国鉄特殊線 -- in a game STARTED rail-first (初期方針が鉄道重視; `sim.jnr45`, fixed at the start and never changed by a later policy), the special lines (1, 0, A, 元 ... the 60 symbols)
 * are laid as RAILWAYS of the national railway: 国鉄1号線, 国鉄0号線, 国鉄A号線 ... They are ordinary railway sections in every other respect -- built, run, maintained, used by traffic, closed for want of
 * passengers, revived -- and a later policy change never turns them into roads (nor a road special line into a railway). A game started otherwise keeps the 国道特殊線 exactly as before.
 * The names live in special41.ts; the horse-drawn track factors in track45.ts; this file upgrades the track year by year.
 */
import type { SimState } from "./types";
import { modeOf } from "./types";
import { ev } from "./engine";
import { isJnrSpecial } from "./special41";
import { FICTION45, TRACK45, trackStage45 } from "./track45";

/**
 * Bring the railway's sections to the track of the year (a rail-first game only): before the locomotive every railway section is horse-drawn (stone, then iron rails); when the stage advances each section is
 * upgraded in place and each 国鉄特殊線 records it in its own history (route number, symbol, sections and connections unchanged). Called once a year and right after a special line is laid.
 */
export function reviewTrack45(sim: SimState, y: number): void {
  if (!sim.jnr45) return; const st = trackStage45(sim, y), before = sim.track45 ?? st;
  for (const e of Object.values(sim.edges)) {
    if (modeOf(e) !== "rail" || e.facility === "ferry") continue;
    if (st >= 2) { if (e.horse45 !== undefined) delete e.horse45; } else if (e.horse45 === undefined || e.horse45 < st) e.horse45 = st as 0 | 1;
  }
  if (st > before) {
    const text = st === 1 ? `石の案内路に鉄のレールを敷いた(${FICTION45}。馬車鉄道のまま。番号・区間・接続はそのまま)` : "機関車が走るようになった(馬車鉄道から本格的な鉄道へ。番号・区間・接続はそのまま)";
    for (const r of Object.values(sim.routes)) if (isJnrSpecial(r) && r.active) r.history.push({ month: sim.month, grade: r.grade, number: r.number, text, scope: r.scope, ...(r.opName ? { opName: r.opName } : {}) });
    ev(sim, "tech", st === 1 ? "国鉄特殊線の石の案内路に鉄のレールを敷いた(馬車鉄道)" : "国鉄特殊線に機関車が走る", `${FICTION45}: ${st === 1 ? TRACK45[1].note : "鉄道の営業開始とともに、馬車鉄道を機関車の鉄道に改めた"}`);
  }
  sim.track45 = st;
}
