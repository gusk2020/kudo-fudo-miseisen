/**
 * Stage 45 (5): laying and naming a special line by the game's START policy. A game started rail-first (`sim.jnr45`) lays every special line -- the first (1, 1800), 0, A ... the 60 symbols, their branches
 * and extensions, and their bridges / undersea tunnels -- as a railway of the national railway (国鉄特殊線: 国鉄1号線 ...); any other game lays roads (国道特殊線) exactly as before. The kind is fixed
 * for the game: a later policy change never converts one into the other.
 */
import type { RouteEdgeRef, SimRoute, SimState } from "./types";
import { designate, ev } from "./engine";
import { jnrFullName, jnrOfficial, specialFullName } from "./special41";

/** The extra options for layPath: a railway section of the national railway (built at once, like every special line) in a rail-first game; nothing otherwise. */
export const specialLay = (sim: Pick<SimState, "jnr45">): { mode?: "rail"; op?: string; standard?: "rural"; surface?: "paved" } => (sim.jnr45 ? { mode: "rail", op: "jnr", standard: "rural", surface: "paved" } : {});
/**
 * Designate a special line carrying `sym` (not the numbered 国道1号 / 国道0号 of a road game: those keep their own path in ceremony.ts). In a rail-first game every symbol, 1 and 0 included, is a 国鉄 line:
 * grade jnr, number 0 (it is told by its symbol and year, never by a number of the register), the symbol, the year, and its name 国鉄A号線(エー).
 */
export function designateSpecial(sim: SimState, chain: RouteEdgeRef[], sym: string, text: string, cause: string): SimRoute | null {
  if (!sim.jnr45) { const sp = designate(sim, chain, "national", "JP", text, cause, false, 0); if (!sp) return null; sp.special = sym; sp.gen = sim.startYear + Math.floor(sim.month / 12); sp.name = specialFullName(sym); return sp; }
  const sp = designate(sim, chain, "jnr", "JP", text, cause, true, 0); if (!sp) return null;
  sp.special = sym; sp.gen = sim.startYear + Math.floor(sim.month / 12); sp.name = jnrFullName(sym); sp.opName = "国鉄"; if (sp.history[0]) sp.history[0].opName = "国鉄";
  ev(sim, "route", `${jnrOfficial(sym)}を指定: ${text}`, cause, { route: sp.id }); return sp;
}
