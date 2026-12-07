/**
 * Stage 44 (items 12, 13): international fixed links -- roads and railways that leave the map by bridge, undersea tunnel or floating bridge toward a foreign
 * destination. NO foreign map is drawn and no foreign town is invented: a link is a line from its anchor town's shore to the edge of the map, and a NAME
 * (「朝鮮半島(釜山)方面」...). The corridors follow the long-held plan recorded in Issue #78 (韓国 / 樺太・シベリア / 琉球・台湾 / 大陸 / 北米 by the Kurils);
 * which towns anchor them, their lengths and methods are this stage's first design (docs/STAGE44.md) -- fictional long-term technology, not history.
 *
 * How a link comes about (games made from Stage 44 on, `sim.s44`; older games have none):
 *  - MERIT: every year adds the weight of the stance in force: road priority 1, balanced 0.35, rail priority 0.25 (railway tunnels), air / sea priority 0.
 *    A world that keeps road priority all along gathers it fastest; one that takes it only now and then gathers it in proportion (the policy history, cumulatively).
 *  - START: when the year is at least the corridor's technology year, the merit at least its need, and enough people within its reach (`reachKm` of the anchor) to serve.
 *  - BUILD: progress each year = 1 / build-years x the stance's will (road 1, balanced 0.6, rail 0.5, air / sea 0 -- the works stop) x the country's spending dial.
 *  - OPEN: when progress reaches 1; recorded in the timeline and the ledger. Nothing is built at once and nothing is opened by a calendar date alone.
 * Tuned so that a world on road priority all along opens its first link (対馬海峡) around 3500, and a world that takes road priority now and then starts opening
 * around 5000 (measured: docs/STAGE44.md). Effects on the economy are not modelled in this stage (the link is recorded and drawn).
 */
import type { Vec } from "../core/types";
import { ev } from "./engine";
import type { EraKey } from "./eras";
import type { Intl44Link, Intl44State, SimState } from "./types";
import type { World } from "./world";

export interface Intl44Def { id: string; name: string; /** where it leaves Japan: the first of these towns the game has (the towns a game carries depend on its seats -- a small town may be absent) */ anchor: string; alt?: string[]; dest: string; destName: string; dir: Vec; mode: Intl44Link["mode"]; method: string; offKm: number; techYear: number; need: number; buildYears: number; /** people within `reachKm` of the anchor needed before work begins (the crossing's catchment, not the anchor town alone) */ minPop: number; reachKm: number }
const u = (x: number, y: number): Vec => { const n = Math.hypot(x, y); return [x / n, y / n]; };
export const INTL44: readonly Intl44Def[] = [
  { id: "tsushima", name: "対馬海峡連絡路", anchor: "唐津市", alt: ["福岡市", "北九州市"], dest: "kr", destName: "朝鮮半島(釜山)方面", dir: u(-0.75, 1), mode: "road+rail", method: "壱岐・対馬を経る橋と海底トンネル", offKm: 60, techYear: 3300, need: 900, buildYears: 200, minPop: 300000, reachKm: 80 },
  { id: "mamiya", name: "間宮海峡連絡路", anchor: "恵須取", alt: ["敷香", "豊原", "大泊"], dest: "ru", destName: "沿海州・シベリア方面", dir: u(-0.6, 1), mode: "road+rail", method: "間宮海峡の海底トンネル", offKm: 300, techYear: 3400, need: 1000, buildYears: 150, minPop: 30000, reachKm: 200 },
  { id: "taiwan", name: "琉球・台湾連絡路", anchor: "那覇市", alt: ["鹿児島市"], dest: "tw", destName: "台湾方面", dir: u(-1, -0.45), mode: "road", method: "先島諸島を経る浮橋", offKm: 600, techYear: 3600, need: 1300, buildYears: 300, minPop: 300000, reachKm: 80 },
  { id: "ecs", name: "東シナ海連絡路", anchor: "長崎市", alt: ["佐世保市", "福岡市"], dest: "cn", destName: "大陸東岸(上海)方面", dir: u(-1, -0.2), mode: "rail", method: "海中浮遊トンネル", offKm: 800, techYear: 4000, need: 1600, buildYears: 450, minPop: 500000, reachKm: 80 },
  { id: "kuril", name: "千島・カムチャツカ連絡路", anchor: "紗那(択捉島)", alt: ["根室市", "釧路市"], dest: "na", destName: "カムチャツカ・北米方面", dir: u(1, 0.75), mode: "road+rail", method: "千島列島を経る橋・浮橋", offKm: 1200, techYear: 4300, need: 2000, buildYears: 600, minPop: 50000, reachKm: 250 },
];
export const MERIT_W: Record<string, number> = { shubun: 1, heisei: 0.35, shoka: 0.25, kuuro: 0, kairo: 0, kobun: 0.35 };
export const WILL_W: Record<string, number> = { shubun: 1, heisei: 0.6, shoka: 0.5, kuuro: 0, kairo: 0, kobun: 0.6 };
const stanceAt = (sim: SimState, y: number): EraKey | null => { const e = sim.kaigen?.eras; if (!e?.length) return null; let s: EraKey = e[0].stance; for (const x of e) if (x.start <= y) s = x.stance; return s; };
export const anchorOf = (w: World, d: Pick<Intl44Def, "anchor" | "alt">) => { for (const n of [d.anchor, ...(d.alt ?? [])]) { const c = w.cities.find((x) => x.name === n); if (c) return c.id; } return null; };
/** One year (called once a year from the engine, games with `sim.s44`). Returns the number of changes (starts, suspensions, openings). */
export function reviewIntl44(sim: SimState, w: World, y: number): number {
  if (!sim.s44) return 0;
  const st: Intl44State = sim.intl44 ?? (sim.intl44 = { links: [], merit: 0, lastYear: sim.startYear });
  let n = 0;
  for (let yy = st.lastYear + 1; yy <= y; yy++) st.merit += MERIT_W[stanceAt(sim, yy) ?? "heisei"] ?? 0;   // (cumulative: the policy history, year by year)
  st.lastYear = Math.max(st.lastYear, y);
  const stance = stanceAt(sim, y) ?? "heisei", will = (WILL_W[stance] ?? 0) * Math.max(0, Math.min(1, sim.dials?.austerity ?? 1));
  for (const d of INTL44) {
    let L = st.links.find((x) => x.id === d.id);
    if (!L) {
      const id = anchorOf(w, d), at = id ? w.cityById.get(id)?.pos : null; let pop = 0; if (at) for (const c of w.cities) { if (Math.hypot(c.pos[0] - at[0], c.pos[1] - at[1]) <= d.reachKm) pop += sim.cities[c.id]?.pop ?? 0; }   // (the people the crossing would serve: the towns within its reach)
      if (y < d.techYear || st.merit < d.need || pop < d.minPop || will <= 0 || !id) continue;
      L = { id: d.id, name: d.name, dest: d.dest, destName: d.destName, mode: d.mode, method: d.method, anchor: id, state: "building", progress: 0, started: y, hist: [{ y, t: `着工(${d.method})` }] }; st.links.push(L); n++;
      ev(sim, "intl", `国際連絡路の着工: ${d.name}(${d.destName})`, `${d.method}。この世界線の長い道路重視の積み重ね(${Math.round(st.merit)})と技術(${d.techYear}年水準)で着工。架空の長期技術`, {});
      continue;
    }
    if (L.state === "open") continue;
    if (will <= 0) { if (L.state !== "suspended") { L.state = "suspended"; L.hist.push({ y, t: "工事中断(空路・海路重視)" }); n++; } continue; }
    if (L.state === "suspended") { L.state = "building"; L.hist.push({ y, t: "工事再開" }); n++; }
    L.progress = Math.min(1, L.progress + will / d.buildYears);
    if (L.progress >= 1) { L.state = "open"; L.opened = y; L.hist.push({ y, t: "開通" }); n++; ev(sim, "intl", `国際連絡路が開通: ${d.name}(${d.destName})`, `${d.method}(${d.mode === "road+rail" ? "道路・鉄道" : d.mode === "road" ? "道路" : "鉄道"})。着工${L.started}年`, {}); }
  }
  return n;
}
export const intlDef = (id: string) => INTL44.find((d) => d.id === id) ?? null;
