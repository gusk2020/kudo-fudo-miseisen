/**
 * Stage 45 (5): the horse-drawn stone guideway (架空の先行技術 -- a FICTION of this game, not history) and its upgrades, as pure factors on a railway section (`e.horse45`; absent = an ordinary railway).
 * Horses pull trains of wagons along a guide track cut in stone (凹形・凸形の石の案内路); then the track gets iron rails (still horses); then the locomotive arrives. The stages follow the 1800 game's railway
 * gates (rules1800.ts: experimental -> iron rails, service -> locomotives), which a rail-first era brings forward like any other gate. Only a game started rail-first (`sim.jnr45`) has such sections (jnr45.ts).
 * Each stage has its own speed, wagon-train capacity, gradient handling (horses lose speed on a climb much faster than an engine) and upkeep: demand.ts uses speed / capacity, engine.ts the upkeep.
 */
import type { SimEdge, SimState } from "./types";
import { techStageFor } from "./rules1800";

export const FICTION45 = "架空の先行技術";
/** Track stages: 0 stone guideway + horses, 1 iron rails + horses, 2 locomotive (= an ordinary railway; no mark on the section). */
export type Track45 = 0 | 1 | 2;
export interface TrackDef { label: string; short: string; speedK: number; capK: number; maintK: number; /** horses: speed lost per % of the section's steepest grade (capped at maxLoss) */ gradeK: number; maxLoss: number; note: string }
export const TRACK45: Readonly<Record<0 | 1, TrackDef>> = {
  0: { label: "石の案内路(馬車鉄道)", short: "石軌", speedK: 0.5, capK: 0.1, maintK: 0.6, gradeK: 0.1, maxLoss: 0.6, note: "凹凸の溝を刻んだ石の案内路を、馬が貨車の列を引く。坂に弱く輸送量は小さいが、道より重い荷を運べる" },
  1: { label: "鉄のレール(馬車鉄道)", short: "鉄軌", speedK: 0.6, capK: 0.22, maintK: 0.8, gradeK: 0.08, maxLoss: 0.5, note: "石の案内路に鉄のレールを敷き、馬が引く。速さと輸送量が上がる" },
};
/** The stage of the year (experimental gate -> iron rails, service gate -> locomotives). */
export function trackStage45(sim: Pick<SimState, "startYear" | "kaigen">, y: number): Track45 { const t = techStageFor(sim as never, "rail", y); return t === "service" ? 2 : t === "experimental" ? 1 : 0; }
/** The horse-drawn factors of a section (1 for an ordinary railway). */
export const trackSpeedK = (e: SimEdge) => { const t = e.horse45; if (t === undefined) return 1; const d = TRACK45[t]; return d.speedK * (1 - Math.min(d.maxLoss, e.maxGradePct * d.gradeK)); };
export const trackCapK = (e: SimEdge) => (e.horse45 === undefined ? 1 : TRACK45[e.horse45].capK);
export const trackMaintK = (e: SimEdge) => (e.horse45 === undefined ? 1 : TRACK45[e.horse45].maintK);
export const trackLabel45 = (e: SimEdge) => (e.horse45 === undefined ? null : `${TRACK45[e.horse45].label}・${FICTION45}`);
