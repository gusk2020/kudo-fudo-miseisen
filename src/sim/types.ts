import type { Vec } from "../core/types";
import { eraNameOf, type Dials, type EraKey, type Mod } from "./eras";
import type { PolicyState } from "./policy";
import { eraText, type EraEntry, type KaigenState } from "./kaigen";

/**
 * Administrative designation (行政指定), kept apart from the physical road.
 * Official names: national=国道, ken=県道, fu=府道. The nicknames 酷道/険道/腐道 are NOT designations: they are earned
 * later by roads that are low-standard and rough (see Edge.nick / Route.nick). A road with no active route is a municipal road.
 */
export type Grade = "national" | "ken" | "fu" | "jnr" | "priv";
/** Stage 3: roads and railways are one network family. Edges/routes/projects without a `mode` are roads (every older save). */
export type Mode = "road" | "rail";
export const GRADE_MODE: Record<Grade, Mode> = { national: "road", ken: "road", fu: "road", jnr: "rail", priv: "rail" };
export const GRADE_LABEL: Record<Grade, string> = { national: "国道", ken: "県道", fu: "府道", jnr: "国鉄", priv: "私鉄" };
export const GRADE_SHORT: Record<Grade, string> = { national: "国", ken: "県", fu: "府", jnr: "鉄", priv: "私" };
/** Decay nicknames: 酷道/険道/腐道 for roads, 酷鉄 (国鉄) and 死鉄 (私鉄) for railways. Earned by condition, never assigned. */
export const NICK_LABEL: Record<Grade, string> = { national: "酷道", ken: "険道", fu: "腐道", jnr: "酷鉄", priv: "死鉄" };
export const NICK_SHORT: Record<Grade, string> = { national: "酷", ken: "険", fu: "腐", jnr: "酷", priv: "死" };
export const STANDARD_LABEL_RAIL: Record<Standard, string> = { rural: "単線・非電化", standard: "電化・複線級", highgrade: "高速新線級" };
export interface Operator { id: string; name: string; kind: "jnr" | "private" | "tertiary"; since: number; until?: number; note: string }
/** Road standard (規格): a physical design class, independent of designation and of current condition. */
export type Standard = "rural" | "standard" | "highgrade";
export const STANDARD_LABEL: Record<Standard, string> = { rural: "細道(1車線級)", standard: "一般(2車線)", highgrade: "高規格" };
/** Service state: open 供用 / dormant 休止(需要ゼロ) / closed 閉鎖 / lost 廃道. */
export type EdgeState = "open" | "dormant" | "closed" | "lost";
export const STATE_LABEL: Record<EdgeState, string> = { open: "供用", dormant: "休止", closed: "閉鎖", lost: "廃道" };
export type Surface = "unpaved" | "gravel" | "paved";
export const SURFACE_LABEL: Record<Surface, string> = { unpaved: "未舗装", gravel: "砂利", paved: "舗装" };
export const FU_PREFS = new Set(["JP-13", "JP-26", "JP-27"]); // 東京府・京都府・大阪府

export type NodeKind = "city" | "junction" | "pass" | "end" | "village";
/** Intersection/city/pass/end point. Position is the city site or a 5 km grid-cell centre: nothing finer is claimed. */
export interface SimNode { id: string; kind: NodeKind; cell: number; pos: Vec; cityId?: string; name?: string }

/** A physical road section between two nodes. Carries only physical state: no route number, no grade. */
export interface SimEdge { /** Stage 45: a horse-drawn section of a rail-first game before the locomotive (track45.ts): 0 stone guideway, 1 iron rails. Absent = an ordinary railway (or a road) */ horse45?: 0 | 1; /** Stage 40 (#66 B): the grade of the ships on a ferry edge (0 sail, 1 steam, 2 steel); set yearly in 1800 games. Absent = 0 */ shipGrade?: number;
  /** Stage 48: the corner cells of a new 新幹線/リニア's centre line in a Stage 48 game (a subsequence of `cells`, ends included): the line drawn, tapped and measured is the straight segments between them (align48.ts). Absent = the cell chain itself. */ sel48?: number[];
  id: string; a: string; b: string; cells: number[]; lengthKm: number;
  surface: Surface; quality: number; weathering: number; built: number; // built 0..1
  open: boolean;      // in service (state === "open"); kept for older code paths and saves
  lost: boolean;      // 廃道 (state === "lost")
  maxGradePct: number; traffic: number; lowYears: number; builtMonth: number | null;
  // ---- v2 (all optional on read; filled with defaults by sanitizeSim) ----
  standard: Standard; state: EdgeState; through: number; local: number; peakThrough: number; zeroYears: number; reviveYears: number; congYears: number;
  nick: boolean; region: string; hist: { m: number; t: string }[]; bypassOf: string[]; bypassedBy: string[]; throughDropYears: number;
  // ---- v3 (Stage 3). Absent on older saves: sanitizeSim fills mode "road", freight 0 ----
  mode?: Mode; op?: string; freight: number; deficitYears?: number;
  curv?: number;   // curvature: total heading change per km of ground (radians/km), from the grid path; absent = straight
  facility?: "tunnel" | "bridge" | "ferry"; facilityName?: string; convertedTo?: string;
  maglev?: true;   // Stage 9: a high-speed railway built as a maglev (リニア); only ever on highgrade rail   // long tunnels/bridges are edges of their own; a closed railway can be converted into a road
}
export const modeOf = (x: { mode?: Mode }): Mode => x.mode ?? "road";
export interface RouteEdgeRef { edgeId: string; dir: 1 | -1 }
/** A numbered route: designation over edges. The stable `id` never changes; grade/number may (promotion/demotion). */
export interface SimRoute {
  id: string; scope: string; grade: Grade; number: number; name: string; edges: RouteEdgeRef[]; /** Stage 41 #8: the symbol of a special route (A 元 始 ㄅ ᚠ Ⰰ ꀀ ᚛ 𓃀 ⌘ ꙮ; special41.ts). 国道1号/国道0号 are special routes by their number */ special?: string; /** Stage 25: the year of a later 国道0号 (the one of a relocation after 2200) */ gen?: number; /** Stage 36: the name of a main highway of the 1800 start (東海道 ...); the official 国道N号 number is kept */ kaido?: string;
  since: number; active: boolean; lowYears: number; highYears: number;
  history: { month: number; grade: Grade; number: number; text: string; scope?: string; opName?: string }[];
  endMonth?: number;        // month the designation ended (abolished); the line stays in the ledger
  mode?: Mode; op?: string; opName?: string;   // rail: operator id and the name printed on the line (国鉄 / a private operator) (key of SimState.operators)
  nick: boolean;          // 通称(酷道/険道/腐道)が付くほど荒れた区間が多い
  deficitYears?: number;  // Stage 7: consecutive years a railway line ran under the loss-making density (railecon.ts)
  oldEdges: string[];     // 旧道区間: バイパス開通後も当面この路線の管理下に残る区間
}
export type ProjectKind = "new" | "upgrade" | "access" | "improve" | "bypass" | "restore" | "electrify" | "convert";
export const KIND_LABEL: Record<ProjectKind, string> = { new: "新規", upgrade: "舗装化", access: "集落アクセス", improve: "改良", bypass: "バイパス", restore: "復旧", electrify: "電化・複線化", convert: "廃線転用" };
export type ProjectStatus = "concept" | "planned" | "building" | "suspended" | "unbuilt" | "open" | "abolished";
export const PROJECT_LABEL: Record<ProjectStatus, string> = { concept: "構想", planned: "計画", building: "工事中", suspended: "中断", unbuilt: "未成線", open: "供用", abolished: "廃止" };
/** Construction plan: lifecycle of building (or upgrading) edges. Independent of the edge's physical state. */
export interface SimProject {
  id: string; kind: ProjectKind; region: string; replaces: string[]; from: string; to: string; edgeIds: string[]; chain: RouteEdgeRef[];
  costBu: number; spentBu: number; status: ProjectStatus; startMonth: number; stallMonths: number; statusSince: number;
  routeId: string | null; reason: string; priority: number; mode?: Mode; op?: string;
  m47?: "maglev" | "hsr";   // Stage 47: what the planner predicted this new high-speed railway would open as (shaped accordingly); the opening applies the real rule (engine.ts maglevOpens) and notes a difference
}
export interface SimEvent { id: number; month: number; kind: string; text: string; cause: string; refs: Record<string, string> }
export interface CityState { pop: number; industry: number; popSource: "ne" | "synthetic"; lowAccessYears: number; airport?: number /* year the airport opened (Stage 3) */ }
/** 集落: 合成の小さな居住地(実在の集落ではない)。旧道の「地域内需要」と孤立判定の根拠。 */
export interface Settlement { /** Stage 40: the designation the place has earned (村 / 町 / 市) */ rank?: "village" | "town" | "city"; /** Stage 40: the 2000-10-01 municipality this name was taken from (国土数値情報 N03). Absent = a generated name or an older game */ origin?: { code: string; name: string; pref: string }; id: string; name: string; cell: number; city: string; pop: number; pop0: number; isolatedYears: number; gone: boolean; /** Stage 36: a post town (宿場) on one of the 1800 start's main highways */ post?: string }
export interface SimLink { id: string; kind: "bypass"; newEdges: string[]; oldEdges: string[]; month: number; routeId: string | null }
export interface StatSample { year: number; routes: number; km: number; building: number; unbuilt: number; open: number; lost: number; budget: number; pop?: number; villagePop?: number; dormant?: number; closed?: number; bypass?: number; regionsBuilding?: number; prefsWithRoad?: number; railKm?: number; roadKm?: number; airShare?: number; seaShare?: number; paxRail?: number; frRail?: number; ports?: number; airports?: number; hubs?: number; seaCargo?: number; airPax?: number; airIntl?: number; seaLanes?: number; airLanes?: number }   // paxRail / frRail (Stage 7): the railway's share of passenger-km and of freight on land

/** Stage 8 (hubs.ts): a trade port. tier 1..4 (地方港湾 → 国際戦略港湾); cargo/pax are the last year's figures; hi/lo count years running full/nearly empty. */
/** Stage 44: an international fixed link -- a road / railway bridge, undersea tunnel or floating bridge leaving the map toward a foreign destination (no foreign map is drawn; only the line and the name). */
export interface Intl44Link { id: string; name: string; dest: string; destName: string; mode: "road+rail" | "road" | "rail"; method: string; anchor: string; state: "concept" | "building" | "suspended" | "open"; progress: number; started?: number; opened?: number; hist: { y: number; t: string }[] }
export interface Intl44State { links: Intl44Link[]; merit: number; lastYear: number }
export interface PortState { city: string; tier: number; since: number; until?: number; cargo: number; pax: number; load: number; hi: number; lo: number; build?: { to: number; done: number }; hist: { y: number; t: string }[] }
/** Stage 8: an airport. A regional airport (runway 1,200-2,500 m) or an international hub (3,000 m+, expanded step by step). `site` is the cell it stands on. */
export interface AirportState {
  city: string; kind: "regional" | "hub"; since: number; until?: number; runwayM: number; cap: number; pax: number; intl: number; cargo: number; load: number; hi: number; lo: number;
  site: number; access: string[]; railIds?: string[]; railAccess?: number; steps?: number;
  build?: { cap: number; runwayM: number; kind: "regional" | "hub"; done: number; what: string }; hist: { y: number; t: string }[];
}
/** Stage 8: a regular sea or air route. `b` is a foreign destination id when `intl`, else a city id. */
export interface HubRoute { id: string; mode: "sea" | "air"; a: string; b: string; intl: boolean; since: number; until?: number; state: "open" | "suspended" | "closed"; vol: number; lo: number; /** Stage 43: opened as a local route (an airport no trunk route reached) */ local?: true }
export interface HubsState { ports: Record<string, PortState>; airports: Record<string, AirportState>; routes: HubRoute[]; seq: number }

export interface SimState {
  schemaVersion: 1 | 2 | 3; mapHash: string; terrainHash: string; seed: number; era: string; startYear: number;
  month: number; rngState: number; speed: 0 | 1 | 5 | 20;
  next: { node: number; edge: number; route: number; project: number; event: number };
  nodes: Record<string, SimNode>; edges: Record<string, SimEdge>; routes: Record<string, SimRoute>; projects: Record<string, SimProject>;
  cities: Record<string, CityState>;
  settlements: Record<string, Settlement>; links: SimLink[]; regionShare: Record<string, number>;
  macro: { mood: number; budgetBu: number; maintCoverage: number };
  regionSlack?: Record<string, number>;   // Stage 7: per region, the smoothed share of its monthly road purse left unspent (0..1); room to plan more when money sits idle
  routeCounters: Record<string, number>;   // `${grade}:${scope}` -> last number issued (numbers are never reused)
  events: SimEvent[]; stats: StatSample[]; skippedMonths: number; /** Stage 31: the REAL time (ms) the skipped months stand for, measured when the player came back (absent = skipped before Stage 31: its real duration was never recorded) */ skippedWallMs?: number; lastWallMs: number;
  ceremonyDone: boolean;
  // ---- v3 (Stage 3) ----
  operators: Record<string, Operator>;
  dials: Dials;               // composed from the era baseline and active mods once a year (see eras.ts)
  mods: Mod[];                // active and expired event/policy effects (kept for the timeline)
  policy?: PolicyState;       // ten-yearly interventions (Stage 3 only)
  stage3?: boolean;           // true for games started on the real map; false/absent = the Stage 2 flow
  capital?: string;           // Issue #13: id of the capital city chosen for this game (Tokyo / Kyoto / Osaka); absent = Tokyo
  crossings?: true;           // Issue #15: the game starts with ferries between land masses and plans strait links (bridge / tunnel / ferry); absent = older games
  subCapital?: string;        // Issue #15: prefecture ids of the sub-capital and the palace (administrative settings; the palace point is where it is drawn)
  palace?: { pref: string; pos: Vec };
  /** Stage 36 M3: the second sub-capital (prefecture and map point); absent = one sub-capital */ subCapital2?: string; subPos2?: Vec;
  capitalPos?: Vec; subPos?: Vec;   // Stage 19: where the capital / sub-capital were put on the map (world frame); absent = the 県庁所在地 (older games, and games that chose from the prefecture list)
  tech?: { k: number; wk?: number };       // Issue #13: bridge/tunnel technology rule (see tech.ts). Absent = older games, which keep the old fixed facility rules
  hubs?: HubsState;          // Stage 8: ports, airports and their routes (hubs.ts). Absent = older saves; created at the next yearly step
  kaigen?: KaigenState;       // Issue #13: the era timeline (1945 / 1989 / 2019 / every ~30 years). Absent = the older single-era games, which never change era
  city12?: Record<string, { p: number[]; h: number[]; adv: number }>;   // Stage 12: per city, the parts of its yearly migration advantage and its size every 5 years (econ.ts)
  metro?: import("./metro").MetroState;   // Stage 13: the metropolitan areas (metro.ts), rebuilt every year. Absent = older saves; created at the next yearly step
  /** Stage 39 (G): municipalities abolished because the player's terrain put their office points under a lake (kept as a record; never revived) */
  /** Stage 40: a new 1800 game founds and promotes old municipalities in stages (oldmuni40.ts); absent = an older game */
  oldmuni40?: true;
  /** Stage 40 / Issue #67 (first stage): definitions of old municipalities promoted to simulated cities; restored into the world on load (oldcity40.ts). Absent = none */
  /** Issue #67 second stage: the promotion of old municipalities to simulated cities is on (oldpromote40.ts). Set for new 1800 games only after the measurements allowed it */
  promote40?: true;
  oldCities40?: import("./oldcity40").OldCityDef[];
  /** Stage 40 (Issue #66): new railway lines that failed the technology check, by candidate (city ids and cells), with [year, the longest tunnel that year's technology could dig] (planning.ts RAIL_RETRY_YEARS). 1800-start games only */
  railFail?: Record<string, [number, number]>;
  /** Stage 48 (a48 games): a corridor whose route search found it already joined by track (< 15 km of NEW track) is not searched again for RAIL_SHORT_YEARS: key (railFailKey) -> year */
  railShort48?: Record<string, number>;
  /** Stage 41: set on a game loaded from a 判断直前 save point: the automatic mode it was saved in, held back (policy.mode is 'priority') until the decision is made (decision41.ts). Absent = none */
  /** Stage 41: the policy the game was started with (stance of the first era, and its coast / focus); absent in a game made before. See stance41.ts */
  initPolicy?: { stance: import("./eras").EraKey; coast?: "japansea" | "pacific" | "neutral"; focus?: "concentrate" | "disperse" };
  /** Stage 41 #4: the answers of the simple intervention mode (kept for the automatic modes when `keep`) */
  simple41?: import("./simple41").Simple41;
  /** Stage 41 #8: the game uses the special-route rules (special41.ts): a relocation builds the next symbol, not another dated 国道0号. Absent = an older game */
  special41?: true;
  /** Issue #87: the game uses the sixty-symbol list and its six fixed years (special41.ts). Absent with `special41` = a game of the first, thirteen-symbol list, which it keeps */
  special60?: true;
  /** Stage 42: capital/sub-capital rail trunk duty; only newly-created 1800 games */
  trunk42?: true;
  a48?: true;                 // Stage 48: rail-first (鉄道重視) games plan about three times as many ordinary railway lines (RAIL_FIRST48 in planning.ts) and lay 新幹線/リニア as continuous centre lines. New games only; needs a47.
  a47?: true;                 // Stage 47: new lines the planner lays take the alignment of their kind (curves for ordinary roads and railways, long straights for expressways and 新幹線, リニア nearly straight; align47.ts). New 1800 games only: a game saved before keeps planning as it did.
  s46?: true;                 // Stage 46 (Issue #103): special lines open at once by the ceremony, are drawn freely (special46.ts), and an existing bridge / tunnel takes a parallel one easily (parallel46.ts); new 1800 games only
  cer46Debt?: number;         // Stage 46: the ceremony's works cost still owed to the national construction pool (bu; capped, never negative)
  s45?: true;                 // Stage 45: the rail planner scales with a rail-first policy (planning.ts), new 1800 games only
  jnr45?: true;
  track45?: 0 | 1 | 2;        // Stage 45: the track stage of a rail-first game last applied (track45.ts): 0 stone guideway, 1 iron rails (both horse-drawn), 2 locomotive
               // Stage 45: the game was STARTED rail-first: its special lines are 国鉄 railways (国鉄○号線), fixed for the game whatever the policy later becomes
  s44?: true;                 // Stage 44: special-route crossings up to 1.5x the era's facility length, the road-priority deep-sea rule from 2500, international links (intl44.ts)
  intl44?: Intl44State;       // Stage 44: the international fixed links (roads / railways leaving the map) and their history
  s43?: true;                 // Stage 43: a game made with the Stage 43 transport rules (islandlink37 / crossing / planning / hubs)
  north41?: true;             // Stage 42 (Issue #95): a game made with the northern towns' world rules (an island's first port at its biggest coastal town); new 1800 games only
  resumeMode?: "auto" | "autoReloc" | "idleAuto";
  abolished39?: Record<string, { year: number; pop: number; cell: number; why: string }>;
  /** Stage 37 (B): the year each seat city began its development programme (key role:cityId). */
  dev37?: Record<string, number>;
  pot17?: { order: string[]; cur: Record<string, number>; hist: { y: number; order: string[]; why: string }[]; shown: Record<string, number>; eras?: number; c18?: true; c19?: true; /** Stage 36 M3: the two sub-capitals whose weights are each 0.7x of a single one's uplift */ sub2?: string[] };   // Stage 17: the development-potential order of the 49 prefectures, the weights in force, the history of re-orderings, and when each city first showed on the map (potential17.ts, city17.ts). Absent = older games
  lastTunnelException18?: number;   // Stage 18: the year the last sea/lake tunnel was allowed under 海路重視 / 空路重視 (policy18.ts)
  moves20?: { pref: string; pos: Vec; by: "capital" | "sub" | "palace"; since?: number; extra?: boolean }[];
  /** Stage 30A: the world this game belongs to, the timeline within it, and the timelines it branched from (with the year it left each). Absent = a save from before Stage 30A */
  wid?: string; tl?: string; anc?: { tl: string; y: number }[];
  cp?: { y50: number; reloc: number; /** Stage 45: the year of the last era change saved just before it was decided */ kg?: number };   // Stage 26: the last 50-year mark a checkpoint was taken for, and how many relocation events have had theirs
  e2200hist?: import("./event2200").E2200[];   // Stage 25: the relocation events before the latest one (every 150 years from 2200)
  /** Stage 28: the year of the first relocation event of this game (2100 for a game started in Stage 28 or later). Absent = an older game: its events keep the 2200, 2350, ... schedule. */
  relocSkipped?: number[];   // Stage 35: the scheduled years of the relocation boundaries a fully unattended game skipped (never made up later)
  relocFirst?: number;
  /** Stage 29: where the relocation schedule came from -- "new" (a game started with it), "migrated" (an older game that had not reached 2100 and had no event yet, moved to it on loading); absent = an older game that keeps 2200, 2350, ... */
  relocOrigin?: "new" | "migrated";
  e2200?: import("./event2200").E2200;   // Stage 22: the 2200 event (遷都・改元・復興方針・国道0号). Absent = not yet (or an older game before 2200)   // Stage 20: the seat points that made a new 県庁所在地 (the world is built with them). Absent = the Stage 19 meaning of a seat point
  numreg?: import("./numreg").NumReg;   // Stage 23: the route NUMBER register (numreg.ts): six classes, numbers never reused. Absent = an older save: started (marked estimated) at its next yearly step
  tier23?: import("./tier23").Tier23;   // Stage 23: 政令特区 / 政令指定都市 and their wards (tier23.ts). Absent = an older game (no tiers)
  rules1800?: true;            // Stage 36 M2: a game started in 1800 under the fictional timeline (src/sim/rules1800.ts)
  isl36?: true;               // Stage 36: the world also carries 南鳥島 and 沖ノ鳥島 on the grid (isl22 is set with it)
  isl22?: true;               // Stage 22: the islands are their real outlines (and 南鳥島・沖ノ鳥島 are on the map); absent with isl20 = the Stage 20 ellipses
  sea22?: true;               // Stage 22: domestic ocean routes and island lifelines (sea22.ts). Absent = the older sea model
  isl20?: true;               // Stage 20: the world carries the small and far islands (src/data/islets.json; the grid is widened). Absent = the older grid
  towns16?: string[];         // Stage 16: the provincial towns the game's world carries (ids; world.townIds): those of the seats' prefectures and the prefectures next to them. Absent = no towns (older games)
  pop15?: true;               // Stage 15: the cities start from the 1950 census (census50.ts) and the reconstruction policy also adds a priority to the corridors (recon.ts RECON_ADD). Absent = older games
  seats14?: true;             // Stage 14: the seats of government head the city order, and a seat's people live partly in the suburbs round it (seats14.ts). Absent = older games
  econ?: true;                // Stage 12: the land-based city economy (land.ts, econ.ts). Absent = older games, which keep the rules they were made with
  rec34?: import("./reclaim34").Rec34;   // Stage 34: island enlargement and reclamation (reclaim34.ts): the log of every cell added to the land, and each seat's budget. Absent = older games
  roles?: RoleState;          // Stage 10: who carries whose regional role (roles.ts). Absent = older games (they keep the bonus they were created with)
}
/** Stage 10: `prof[p] = q` -- prefecture p carries prefecture q's role mass (only the changed ones); the two clusters; the prefecture with Kyoto's cultural role. */
export interface RoleState { prof: Record<string, string>; capMetro: string[]; subMetro: string[]; /** Stage 36 M3: the cluster round a second sub-capital: prefecture -> the mass (a prefecture id) it takes after, at 0.7x; no mass is swapped (nothing is conserved or compensated) */ sub2Metro?: Record<string, string>; culture: string; p15?: true /* Stage 15: the cities start from the 1950 census (census50.ts) */ }
export const SIM_VERSION = 3;
export const ERA = { key: "kobun", name: "光文", firstYear: 1945, note: "1926年の昭和代替元号候補『光文』を、1945年の敗戦時に改元が起きた架空史へ転用" };
export const eraYear = (calYear: number) => calYear - ERA.firstYear + 1;
export const monthToYM = (start: number, month: number) => ({ year: start + Math.floor(month / 12), month: (month % 12) + 1 });
/** The era of the game being shown. One game is on screen at a time, so labels read it instead of every caller passing it down. */
let activeEra: EraKey = "kobun";
export const setActiveEra = (e: EraKey) => { activeEra = e; };
export const getActiveEra = () => activeEra;
/** Games with an era timeline name their years from it; older games use the one fixed era. */
let activeTimeline: EraEntry[] | null = null;
export const setActiveTimeline = (e: EraEntry[] | null) => { activeTimeline = e; };
export const eraLabel = (calYear: number, era: EraKey = activeEra) => (activeTimeline ? eraText(activeTimeline, calYear) : eraNameOf(era, calYear));
export const ymLabel = (start: number, month: number, era: EraKey = activeEra) => { const { year, month: m } = monthToYM(start, month); return `${eraLabel(year, era)}(${year})${m}月`; };
export type { Vec };
