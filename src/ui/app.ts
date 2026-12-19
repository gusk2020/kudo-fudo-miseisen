/** Stage 36: a new game starts in 1800 (the fictional timeline); ?start=1950 starts the older 1950 game (kept for its own tests and for comparison) */
/** the decade mode's share of each frame (ms): the rest is left to the screen and the finger */
const TURBO_BUDGET_MS = 40;   // (Stage 43: 26 -> 40 ms of simulation per frame in the decade mode: fewer frames for the same years; the picture is drawn only when it changes)
const START_1800 = typeof location === "undefined" || new URLSearchParams(location.search).get("start") !== "1950";
import { lsKey } from "../core/ns";
import { ORIGIN_LABEL, STANCE_CHOICES, firstEraCands } from "../sim/era86";
const STANCE_LABEL86: Record<string, string> = { heisei: "均衡", shubun: "道路重視", shoka: "鉄道重視", kairo: "海路重視", kuuro: "空路重視" };
import { nightField } from "../sim/night41";
import { glyphState, installGlyphCheck } from "./glyph41";
import { SPECIAL_SYMS, canBuildNext, nextSpecial, specialFullNameFor, specialLineWord, specialOfficialFor, specialRoutes } from "../sim/special41";
import { applyBranch, performBranch } from "../sim/special44";
import { check46, perform46, performOpening46, preview46, previewOpening46, seatOnly46, type OpeningSeats46, type Preview46 } from "../sim/special46";
import { START_YEAR_1800 } from "../sim/rules1800";
import { checkExtension, checkFree, checkLoop, freePassKm, performExtension, performFree, performLoop, previewExtension, splitFree, splitLoop, type ExtPreview } from "../sim/specialDraw41";
import { facilityFiction, fictionMark } from "../sim/fiction41";
import type { RecLog } from "../sim/reclaim34";
import { buildIndex } from "../sim/network";
import { LAKE_LIST } from "../render/lakes";
import { adoptRelocSchedule, adoptWorld, relocDiag, apply2200, close2200, placePalace, waiting2200, type Choice2200 } from "../sim/event2200";
import { buildE2200, buildRwReview, e22Draft } from "./e2200";
import { nearestPlace } from "../core/gazetteer";
import { restoreOldCities } from "../sim/oldcity40";
import { movesOfSettings, type SeatMove } from "../sim/seatmove20";
import { realToWorld, worldToPostOps, worldParts } from "../core/body";
import { axisFrame, tOf } from "../core/constraints";
import { EXTRA, EXTRA_IDS, ISLAND_LABEL, JAPAN, lonLatToReal, realToLonLat } from "../core/data";
import { FEATURE_LIMITS } from "../core/save";
import { PREF_IDS, prefOfSeat, palaceWorld, prefName as seatPrefName, prefPoint, seatsOf } from "../core/seat";
import { dist, pointInPolygon, pointSegDist, rot as rotv, simplifyLine } from "../core/geom";
import { exportGame, getRaw, idbCpStore, listOldData, listSlots, slotMeta, loadGame, makeSave, mapStateHash, parseSave, putRaw, saveGame, validateSimAgainstWorld } from "../core/save2";
import { assignBranch, checkpointDue, ensureIdentity, identityOf, inHistory, listCheckpoints, markCheckpoint, readCheckpoint, writeCheckpoint, type CpEntry } from "../sim/checkpoint";
import { PORT_COL2, kindOf } from "../render/roads";
import { sharedGroups46 } from "../render/shared46";
import { AIR_LOCAL_STYLE, AIR_TRUNK_STYLE, SEA_LOCAL_STYLE, SEA_TRUNK_STYLE, edgeStyle, hex, type Kind } from "../render/style24";
import { Store, featureWorldPos, LAYER_KEYS, LAYER_LABELS, ROAD_LAYER_KEYS, defaultState, realState } from "../core/state";
import { suggestRidge } from "../core/suggest";
import type { TerrainResult } from "../core/terrain";
import { TerrainClient } from "../core/terrainClient";
import { GeoMap } from "../core/geoid";
import { STEPS, STEP_LABELS, type IslandId, type Issue, type Op, type Place, type StepId, type Vec } from "../core/types";
import { clampOp } from "../core/warp";
import { MAX_CREATIONS, PLAIN_MAX_M, clampLevel, creationCells, creationDiameterKm, creationFootprint, creationHeightM, excludedSite, type Creation, type CreationKind } from "../core/creations";
import { isSeatCell, nearestLandCell, seatConflict, stepSeat, type Dir } from "../core/placement";
import { RANGES, RANGE_LIMITS, RANGE_STEP, clampRange, nextRange, rangeLabel, rangeAt, rangeById, rangeFactor, rangeWorldLine } from "../core/ranges";
import { derive, errorsFor, featureScales, featureWorld, fujiHeightFactor, validate } from "../core/validate";
import { Renderer, type Pending } from "../render/renderer";
import { attachGestures } from "./gestures";
import { tapDiag } from "./gestures";
import { cityCard } from "./cityCard";
import { currentPolicy, initialPolicy, policyText } from "../sim/stance41";
import { prepareDecisionLoad, setDecisionSink, type DecisionPoint } from "../sim/decision41";
import { CER_LABEL, cerLabel, homeCity, performCeremony, performNational, previewCeremony, previewNational, performRoad0, snapKmFor, seatCity, subCity, tokyoCity, type NatPreview, type CerKind, type CerPreview } from "../sim/ceremony";
import { yearOf, MS_PER_MONTH_X1, advance, createSimGen, noteSkipped, skippedLabel, skippedWallMsOf, settleKaigen, planCatchUp, prefName, routeLabel, routeOfficial, summary } from "../sim/engine";
import { exportScenery } from "../sim/scenery";
import { displayName } from "../sim/straits";
import { finishMigration } from "../sim/migrate";
import { SimRunner } from "../sim/runner";
import { ERA, GRADE_LABEL, KIND_LABEL, NICK_LABEL, PROJECT_LABEL, STANDARD_LABEL, STANDARD_LABEL_RAIL, STATE_LABEL, SURFACE_LABEL, eraLabel, monthToYM, setActiveEra, setActiveTimeline, ymLabel, type SimState } from "../sim/types";
import { COND, CASING } from "../render/roads";
import { edgePoints } from "../sim/network";
import { buildWorld, townsForSeats, type World } from "../sim/world";
import { eraKeyOf, type EraKey } from "../sim/eras";
import { buildAtlas, buildKaigen, buildLedger, buildPolicy, buildTimeline, eraDescText, eraRadioGroups } from "./stage3";
import { prefSelect } from "./prefSelect";
import { ui3 } from "./stage3";
import { buildLegendStrip } from "./legend24";
import { fitView, hlBounds, type HlTarget } from "./lines23";
import { closeRadio, showRadio } from "./radioWin";
import { CAND_1945 } from "../sim/kaigen";

/** Stage 38 (D): the island groups out in the open ocean (a ring marks them on a small-scale map); the Seto Inland Sea and the islands hugging the coasts are not among them. */
const OUTER_GROUPS = new Set(["千島列島(北部)", "北方四島", "歯舞群島", "小笠原諸島", "火山列島", "伊豆諸島", "その他の東京都の島", "沖縄諸島", "宮古諸島", "八重山諸島", "大東諸島", "尖閣諸島", "奄美群島", "トカラ列島"]);
type Tool = "view" | "range" | "create" | "seatpick" | "pull" | "bulge" | "dent" | "move" | "feature" | "ridge-sw" | "ridge-ne" | "ridge-edit" | "ridge-pick" | "cer-kokudo1" | "cer-fudo1" | "cer-kokudo0" | "pick" | "why";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const pathLen = (p: Vec[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]); return s; };
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, any> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith("on") && typeof v === "function") (e as any)[k] = v; else if (k === "class") e.className = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : String(v)); }
  for (const k of kids) e.append(k);
  return e;
}
const ROT_STEP = Math.PI / 36; // 5 degrees
/** A 国道1号 being drawn: its strokes (each simplified to control points), and the history of edits as whole snapshots (Undo/Redo). */
interface CerDraft { pts: Vec[]; prev: CerPreview; strokes: Vec[][]; past: Vec[][][]; redo: Vec[][][] }
/** Stage 9: a drawn stroke is kept as control points at most this far apart (km of world), so each can be grabbed and moved. */
const CER_SIMPLIFY_KM = 6, CER_MAX_GAP_KM = 30;
function toControlPoints(pts: Vec[]): Vec[] {
  const out = simplifyLine(pts, CER_SIMPLIFY_KM), dense: Vec[] = [out[0]];
  for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i], n = Math.max(1, Math.ceil(dist(a, b) / CER_MAX_GAP_KM)); for (let k = 1; k <= n; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  return dense;
}
/** Stage 11: set a feature's two sizes (x along its own axis, y along the other); equal sizes are stored as the single `scale`, and 1 x 1 as nothing at all, exactly as older saves. */
export function setFeatureSize(f: { scale?: number; scaleY?: number }, kx: number, ky: number) { if (kx === 1 && ky === 1) { delete f.scale; delete f.scaleY; return; } f.scale = kx; if (ky === kx) delete f.scaleY; else f.scaleY = ky; }
const stateKey = (s: Store["state"]) => JSON.stringify([s.seed, s.bodies, s.features, s.ridges, s.ridgeExtra ?? null, s.islands ? 1 : 0, ...(s.alpsRemoved ? [s.alpsRemoved] : []), ...(s.rangeEdits ? [s.rangeEdits] : []), ...(s.creations ? [s.creations] : [])]);
/** Stage 11: the four range tools: draw north / south, move points, select a stroke (区間). */
const isRidgeTool = (t: string) => t === "ridge-ne" || t === "ridge-sw" || t === "ridge-edit" || t === "ridge-pick";
/** Stage 11: remove one stroke of a range (0 = the first: the next one takes its place). */
function removeRidgeStroke(s: Store["state"], key: "sw" | "ne", si: number) {
  if (si === 0) { const ex = s.ridgeExtra?.[key] ?? []; s.ridges[key] = ex.length ? ex.shift()! : null; } else if (s.ridgeExtra) s.ridgeExtra[key].splice(si - 1, 1);
  if (s.ridgeExtra && !s.ridgeExtra.sw.length && !s.ridgeExtra.ne.length) delete s.ridgeExtra;
}
/** Stage 9: how close (screen px) a finger must come to a range's end to continue it, or to a point to grab it -- a fingertip, not a mouse pointer. */
const RIDGE_TOUCH_PX = 40;
/** Stage 9: write one stroke of a range: 0 = the first, -1 = a new one appended, n = the n-th added. */
function setRidgeStroke(s: Store["state"], key: "sw" | "ne", si: number, line: Vec[]) {
  if (si === 0 || (si < 0 && !s.ridges[key])) { s.ridges[key] = line; return; }
  const ex = (s.ridgeExtra ??= { sw: [], ne: [] }); if (si < 0) ex[key].push(line); else ex[key][si - 1] = line;
}

export class App {
  store = new Store(); r!: Renderer;
  terrain: TerrainResult | null = null; terrainKey = ""; generating = false; genProgress = 0; private genTok = 0;
  issues: Issue[] = []; tool: Tool = "view"; activeBody: IslandId = "honshu"; selFeature: "biwa" | "fuji" = "biwa";
  brushKm = 160; pending: Pending | null = null; sheet: string | null = null;
  client = new TerrainClient(new URL(import.meta.env.BASE_URL + "japan-dem.bin", document.baseURI).href, () => new Worker(new URL("../core/terrain.worker.ts", import.meta.url), { type: "module" }));
  private genTimer: any = 0; private saveTimer: any = 0; private grab: any = null;
  // ---- Stage 2 ----
  sim: SimState | null = null; world: World | null = null; private worldRef: TerrainResult | null = null; private worldKey = ""; pendingSim: SimState | null = null;
  cerDraft: Partial<Record<CerKind, CerDraft>> = {};
  /** Stage 9: how the 国道1号 tool acts -- draw a stroke, move a control point, or pick a stroke (then delete or redraw it). */
  axesOpen = false; ridgeSel: { key: "sw" | "ne"; si: number } | null = null; ridgeRedraw: { key: "sw" | "ne"; si: number } | null = null; bgBeforeRidge: "terrain" | "roadmap" | null = null;
  cerMode: "draw" | "move" | "pick" = "draw"; cerSel: number | null = null; cerRedraw: number | null = null; private cerLive: Vec[] | null = null; pin: Vec | null = null; scenery: any = null;
  selEdge: string | null = null;
  /** Stage 3: the era chosen before the ceremony, the year being looked at (null = now, time running), and the background map. */
  lite = false; private slowTicks = 0;
  /** Stage 41 #2: the night view (display only; remembered on this phone, never part of a save) */
  night = false; nightSize = 100; private nightKey = "";
  /** Issue #88: the size of the grains of light (0..100; 100 = the continuous glow). Display only, remembered on this phone like the night view itself. */
  setNightSize(v: number) { this.nightSize = Math.max(0, Math.min(100, Math.round(v))); try { localStorage.setItem(lsKey("nightSize"), String(this.nightSize)); } catch { /* storage may be blocked */ } this.r.setNightSize(this.nightSize); const o = document.getElementById("night-size-out"); if (o) o.textContent = this.nightSize >= 100 ? "連続光" : `粒 ${this.nightSize}`; } private nightBtn: HTMLButtonElement | null = null; private nightPanel: HTMLDivElement | null = null;
  setNight(on: boolean) {
    this.night = on; try { localStorage.setItem(lsKey("night"), on ? "1" : "0"); } catch { /* storage may be blocked */ }
    this.r.setNight(on); this.nightKey = ""; if (on) this.updateNight(); this.nightBtn?.setAttribute("aria-pressed", on ? "true" : "false"); if (this.nightBtn) this.nightBtn.classList.toggle("on", on); if (this.nightPanel) { this.nightPanel.hidden = !on; const sl = this.nightPanel.querySelector("#night-size") as HTMLInputElement | null, o = this.nightPanel.querySelector("#night-size-out"); if (sl) sl.value = String(this.nightSize); if (o) o.textContent = this.nightSize >= 100 ? "連続光" : `粒 ${this.nightSize}`; }   // Stage 43 (B4): the grain slider stands under the moon button while the night view is on; the layer window no longer carries the night view
  }
  /** The light is recomputed when the night view is switched on and then once a game year (or when the number of lines changes): never per frame. */
  private updateNight() {
    const sim = this.sim, w = this.world; if (!this.night || !sim || !w) return; const y = yearOf(sim), key = `${y}:${Object.keys(sim.edges).length}:${sim.hubs ? Object.keys(sim.hubs.airports).length : 0}`; if (key === this.nightKey) return; this.nightKey = key;
    const g = w.t.grid; this.r.drawNight(nightField(sim, w, y), { x0: g.x0, y0: g.y0, cell: g.cell });
  }
  private makeNightButton() {
    if (this.nightBtn || !this.real) return; const b = document.createElement("button"); b.id = "btn-night"; b.type = "button"; b.setAttribute("aria-label", "夜景モード"); b.setAttribute("aria-pressed", "false"); b.textContent = "☾"; b.onclick = () => this.setNight(!this.night); document.body.appendChild(b); this.nightBtn = b;
    // Stage 43 (B4): a tall vertical slider just below-right of the moon (0 = the smallest grains ... 100 = the continuous glow), shown only while the night view is on
    const p = document.createElement("div"); p.id = "night-panel"; p.hidden = !this.night;
    const r = document.createElement("input"); r.type = "range"; r.id = "night-size"; r.min = "0"; r.max = "100"; r.step = "1"; r.value = String(this.nightSize); r.setAttribute("aria-label", "光の粒の大きさ(上ほど大きく、いちばん上は連続光)"); r.oninput = () => this.setNightSize(Number(r.value));
    const o = document.createElement("span"); o.id = "night-size-out"; o.textContent = this.nightSize >= 100 ? "連続光" : `粒 ${this.nightSize}`;
    p.append(r, o); document.body.appendChild(p); this.nightPanel = p;
  }
  /** Issue #86 (1800 start): the first era's name and, apart from it, the policy */
  era86: { name: string; stance: EraKey; coast: "pacific" | "japansea" | "neutral"; focus: "concentrate" | "disperse" } = (() => { const d = { name: "天興", stance: "heisei" as EraKey, coast: "pacific" as const, focus: "concentrate" as const }; try { const o = JSON.parse(localStorage.getItem(lsKey("era86")) || "null"); if (o && typeof o.name === "string" && STANCE_CHOICES.includes(o.stance) && ["pacific", "japansea", "neutral"].includes(o.coast) && ["concentrate", "disperse"].includes(o.focus) && firstEraCands().some((c) => c.name === o.name && !c.blocked)) return o; } catch { /* default */ } return d; })();
  eraChoice: EraKey = "heisei"; firstEra = 0; editOpen = false; editMore = false; bg: "terrain" | "roadmap" = "terrain"; hide = new Set<string>(); names = false; legendOpen = true;
  runner: SimRunner | null = null; building = 0; safeMode = false; behind = false; private lastRoads = 0;
  private lastBackup = 0; private lastSaved = 0; private persistRetry = 0; catching = false; catchInfo = ""; private acc = 0; private lastTick = 0; private hiddenAt = 0; private lastPersist = 0; private lastHud = 0;

  /** Stage 3 plays on the real Japan; the old hand-edited-map flow stays reachable with ?legacy=1 and keeps its own save key. */
  /** Set when a stored save existed but its road data could not be attached: autosave must not overwrite it with an empty state. */
  private saveLocked = false; private prevCopied = false; private bootPending = false;   // Stage 36: a game read at start-up and not yet checked against the terrain -- nothing is written over its save until it has been accepted or put aside
  real = false; get saveKey() { return this.real ? "s3:auto" : "auto"; }
  static async start(host: HTMLElement, real = false) {
    const a = new App(); a.real = real; installGlyphCheck(() => { try { a.r?.roads.redraw(a.r.view.zoom); a.buildUI(); } catch { /* not built yet */ } }); setDecisionSink((d) => a.keepDecisionPoint(d)); a.r = await Renderer.create(host);
    if (real) { a.store.replace(realState()); document.body.classList.add("real"); a.makeNightButton(); try { { const ns = Number(localStorage.getItem(lsKey("nightSize")) ?? "100"); if (Number.isFinite(ns)) { a.nightSize = Math.max(0, Math.min(100, Math.round(ns))); a.r.night.size = a.nightSize; } } if (localStorage.getItem(lsKey("night")) === "1") { a.night = true; a.r.setNight(true); a.nightBtn?.setAttribute("aria-pressed", "true"); a.nightBtn?.classList.add("on"); } } catch { /* storage may be blocked */ } try { if (localStorage.getItem(lsKey("bg")) !== "terrain") { a.bg = "roadmap"; a.r.setBg("roadmap"); }   /* default: road map */
      try { const u = JSON.parse(localStorage.getItem(lsKey("ui")) || "{}"); if (Array.isArray(u.hide)) a.hide = new Set(u.hide.filter((x: unknown) => typeof x === "string")); a.names = u.names === true; a.legendOpen = u.legendOpen !== false; a.legendShown = u.legendShown === true; a.legendSide = u.legendSide === "left" ? "left" : "right"; if (Array.isArray(u.layerOpen)) a.layerOpen = new Set(u.layerOpen.filter((x: unknown) => x === "terrain" || x === "traffic" || x === "other")); } catch { /* ignore */ } a.toolsOpen = localStorage.getItem(lsKey("toolsOpen")) !== "0"; a.lite = localStorage.getItem(lsKey("lite")) === "1"; } catch { /* ignore */ } }
    // A tab that was killed (out of memory, renderer crash) never ran pagehide, so the marker is still set: start in safe mode.
    try { a.safeMode = !!localStorage.getItem(lsKey("run")); localStorage.setItem(lsKey("run"), String(Date.now())); } catch { /* storage may be blocked */ }
    a.r.onContextLost = () => a.toast("画面の描画が一時的に失われました。復帰を待っています…"); a.r.onContextRestored = () => { a.render(); a.toast("描画が復帰しました"); };
    let saved = await loadGame(a.saveKey), restoredFromBackup = false;
    if (!saved && real) {
      // The latest save exists but cannot be read (storage cut off mid-write, a crash): keep the broken copy aside and fall back to the backup.
      const raw = await getRaw(a.saveKey);
      if (raw) { await putRaw(a.saveKey + ":broken", { savedAt: Date.now(), raw }); saved = await loadGame(a.saveKey + ":backup"); restoredFromBackup = !!saved; }
    }
    if (!saved && real && (await getRaw(a.saveKey))) a.saveLocked = true;   // an unreadable save is never replaced by a fresh empty state
    if (saved && saved.quarantine) a.saveLocked = true;
    if (restoredFromBackup) setTimeout(() => a.toast("最新のセーブが壊れていたため、バックアップから復元しました(壊れたデータは別に保管しています)"), 800);
    if (saved) {
      a.store.replace(saved.map); a.pendingSim = saved.sim; a.bootPending = !!saved.sim;
      if (saved.quarantine) { await putRaw(a.saveKey + ":quarantine", { savedAt: Date.now(), quarantine: saved.quarantine }); }
      if (saved.problems.length) a.toast("保存データについて: " + saved.problems.slice(0, 2).join(" / "));
    }
    attachGestures(a.r.app.canvas, a.r, a.handler());
    a.store.subscribe(() => a.onChange()); a.store.onBlocked = () => a.toast("地図は最終確定済みでロックされています(保存メニューから解除できます)");
    a.bindStatic(); a.r.fit(a.store.state); a.onChange(true);
    (window as any).__kfm = a; (window as any).__adv = advance; (window as any).__lakes = { list: LAKE_LIST, toReal: lonLatToReal };   // (test hook: the lakes drawn, and the conversion from longitude/latitude)
    window.addEventListener("resize", () => a.r.setView({}, true));
    a.lastTick = performance.now(); const loop = (t: number) => { a.tickClock(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    if (a.safeMode) a.toast("前回は異常終了した可能性があります。安全モード(停止状態・追いつき計算なし)で再開します");
    document.addEventListener("visibilitychange", () => a.onVisibility()); window.addEventListener("pagehide", () => { a.persist(true); a.markClean(); });
    return a;
  }
  get s() { return this.store.state; }
  get stepId(): StepId { return STEPS[this.s.step]; }
  toast(msg: string) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout((this as any)._tt); (this as any)._tt = setTimeout(() => (t.hidden = true), 3200); }

  // ---------- change pipeline ----------
  onChange(initial = false) {
    this.issues = validate(this.s);
    if (this.real && !this.sim && !this.pendingSim && this.repairFeatures()) return;   // a map saved in an invalid state (Issue #20) is put right before anything else
    const key = stateKey(this.s);
    if (key !== this.terrainKey) { this.terrain = null; this.terrainKey = ""; if (this.generating) { this.client.cancel(); this.generating = false; } }
    if ((this.s.step >= 4 || this.pendingSim) && !this.terrain && !this.generating) { clearTimeout(this.genTimer); this.genTimer = setTimeout(() => this.generate(), initial ? 0 : 250); }
    this.render(); this.buildUI();
    clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.persist(), 400);
  }
  /**
   * Issue #20: a save written while a lake or a mountain stood where it cannot (before the edit guard existed) would wait for its terrain for ever. Only the offending
   * feature is put back where it really is (its position, rotation and size); everything else in the save stays as it was. Returns true when it changed something.
   */
  repairFeatures(): boolean {
    const errs = this.issues.filter((i) => i.severity === "error" && i.step === "features" && /^(biwa|fuji|features)\./.test(i.code)); if (!errs.length) return false;
    const which = new Set<"biwa" | "fuji">(); for (const e of errs) { if (e.code.startsWith("biwa")) which.add("biwa"); else if (e.code.startsWith("fuji")) which.add("fuji"); else { which.add("biwa"); which.add("fuji"); } }
    const fix = (s: Store["state"], set: Set<"biwa" | "fuji">) => { for (const f of set) s.features[f] = { pos: null, rot: 0 }; };
    const cand = JSON.parse(JSON.stringify(this.s)) as Store["state"]; fix(cand, which);
    if (validate(cand).some((i) => i.severity === "error" && i.step === "features" && /^(biwa|fuji|features)\./.test(i.code))) which.add("biwa").add("fuji");
    this.store.set((s) => fix(s, which)); this.toast(`置けない位置にあった${[...which].map((f) => (f === "biwa" ? "琵琶湖" : "富士山")).join("・")}を元の位置に戻しました`); return true;
  }
  render() { if (!isRidgeTool(this.tool) && this.bgBeforeRidge) { const b0 = this.bgBeforeRidge; this.bgBeforeRidge = null; this.bg = b0; this.r.setBg(b0); }   // leaving the range tools by any route puts the map back
    if (this.real && this.s.bg && this.s.bg !== this.bg && !this.bgBeforeRidge) { this.bg = this.s.bg; this.r.setBg(this.bg); }   // a loaded game brings its own map choice
    this.r.featureSel = this.tool === "feature" && this.editable() ? this.selFeature : null; this.r.rangeSel = this.tool === "range" && this.rangeSel && this.editable() ? (() => { const d = rangeById(this.rangeSel!); return d ? { pts: rangeWorldLine(this.s, d), core: d.core } : null; })() : null; this.r.creationSel = this.tool === "create" ? this.creationOutline() : null; this.r.createPending = this.tool === "create" && this.createPick ? this.createPick.w : null; this.r.ridgeHandles = isRidgeTool(this.tool); this.r.ridgeSel = this.tool === "ridge-pick" ? this.ridgeSel : null; { const wi = this.real && this.terrain ? this.ensureWorld()?.islets : undefined; { const w0 = this.real && this.terrain ? this.world : null, st0 = this.activeSeats(), seat = new Set([st0.capital, st0.sub, st0.palace]); this.r.seatOverride = this.sim?.e2200 && w0 ? this.seatPoints(w0) : null; this.r.baseNames = w0 ? w0.cities.filter((c) => c.kind === "capital").sort((a, b) => (seat.has(b.pref ?? "") ? 1 : 0) - (seat.has(a.pref ?? "") ? 1 : 0) || b.pop0 - a.pop0).map((c) => ({ name: c.name, p: c.pos })) : null; } this.r.islets = wi && this.isletsWanted() ? wi.filter((x) => !x.existing).map((x) => ({ pos: x.pos, len: x.islet.len, wid: x.islet.wid, bear: x.islet.bear, name: x.islet.name, claim: !!x.islet.claim, shaped: !!x.islet.shape, tiny: (x.islet.shapeAreaKm2 ?? x.islet.area) < 1, outer: OUTER_GROUPS.has(x.islet.group), ...(x.islet.since !== undefined && x.islet.shape && x.islet.shape.length > 2 ? { shape: x.islet.shape.flatMap((q: number[]) => { const r = lonLatToReal(q[0], q[1]); return [r[0], -r[1]]; }) } : {}) })) : null; } this.r.update(this.s, this.terrain, this.issues, this.pending); this.renderRoads(); }
  markClean() { try { localStorage.removeItem(lsKey("run")); } catch { /* ignore */ } }
  /** Saves only between simulated months (never a half-finished one). `force` finishes the month first (the page is going away). */
  /** Stage 38 (A): the game as a save, taken between months: the month in progress is finished first, so the state written is a whole one. */
  private snapshot() { if (this.runner && !this.runner.idle) this.runner.settle(); return makeSave(this.s, this.sim ?? this.pendingSim); }
  persist(force = false): Promise<boolean> {
    // Saves only between months. While the clock is busy, wait for a gap (one retry timer at a time, never a growing pile of them);
    // if none comes for 30 s (×20 never goes idle), finish the month in progress and save anyway so progress is never lost.
    if (this.runner && !this.runner.idle) {
      if (!force) { if (performance.now() - this.lastSaved >= 30000) this.runner.hold = true; if (!this.persistRetry) this.persistRetry = window.setTimeout(() => { this.persistRetry = 0; void this.persist(); }, 120); return Promise.resolve(false); }   // Stage 22: past 30 s the clock finishes its month in its own slices and waits (finishing it here in one go held the screen for seconds when that month was a January)
      this.runner.settle();
    }
    if (this.runner) this.runner.hold = false;
    this.lastSaved = performance.now();
    if (!this.prevCopied) { this.prevCopied = true;
      // Stage 35 audit: the first time a save written by an OLDER version (a game without the Stage 34 reclamation log) is about to be overwritten, its original text is kept for good under its own key. Never overwritten, never deleted: the way back if a newer version ever misbehaves.
      void getRaw(this.saveKey).then(async (raw) => { if (!raw) return; try { const j = JSON.parse(raw), sv = j?.save ?? j; if (sv?.sim && sv.sim.stage3 && !sv.sim.rec34 && !(await getRaw(this.saveKey + ":pre-s35"))) await putRaw(this.saveKey + ":pre-s35", j); }   /* (the record is { savedAt, save: { sim, map, ... } }) */ catch { /* not a save we understand: leave it */ } }).catch(() => { /* ignore */ });
      // Stage 36: the same for a save from before the 1800 start (the live Stage 31-35 game): kept for good under its own key, so going back to the old version always finds it.
      void getRaw(this.saveKey).then(async (raw) => { if (!raw) return; try { const j = JSON.parse(raw), sv = j?.save ?? j; if (sv?.sim && !sv.sim.rules1800 && !(await getRaw(this.saveKey + ":pre-1800"))) await putRaw(this.saveKey + ":pre-1800", j); } catch { /* not a save we understand: leave it */ } }).catch(() => { /* ignore */ });
      void getRaw(this.saveKey).then((raw) => { if (raw) { try { return putRaw(this.saveKey + ":prev", JSON.parse(raw)); } catch { return putRaw(this.saveKey + ":prev", { raw }); } } }).catch(() => { /* ignore */ }); }
    if (this.bootPending) return Promise.resolve(false);
    if (this.saveLocked && !this.sim && !this.pendingSim) return Promise.resolve(false);
    if (this.sim) this.sim.lastWallMs = Date.now(); this.lastPersist = performance.now();
    if (this.real && this.sim && performance.now() - this.lastBackup > 120000) { this.lastBackup = performance.now(); void saveGame(this.saveKey + ":backup", makeSave(this.s, this.sim)); }   /* a second copy every two minutes; a sim still waiting for its terrain is kept in the save, never dropped */ return saveGame(this.saveKey, makeSave(this.s, this.sim ?? this.pendingSim)); }
  /** The towns a world carries: a running or loaded game keeps the ones it was started with (none for an older game); a game not yet started takes the towns around its two seats. */
  private townIdsWanted(): string[] | false {
    const sim = this.sim ?? this.pendingSim; if (sim) return sim.towns16 ?? false;
    if (!this.real || !this.terrain) return false; const st = seatsOf(this.s); const ids = townsForSeats(this.terrain, [st.capital, st.sub], true); return ids.length ? ids : false;
  }
  /** Stage 20: a running or loaded game keeps the grid it was started with (an older game has no islets); a game not yet started takes the islands. */
  /** Stage 20: the seat points that make a new 県庁所在地 (a game under way keeps the ones it started with; an older game has none). */
  private movesWanted(): SeatMove[] { const sim = this.sim ?? this.pendingSim; if (sim) return (sim.isl20 ? sim.moves20 : undefined) ?? []; return this.real ? movesOfSettings({ ...seatsOf(this.s), ...(this.s.subCapital2 ? { sub2: this.s.subCapital2 } : {}) }, this.s) : []; }
  /** Stage 34: a game carries the enlargement / reclamation log (a new game on the real map starts one; an older game has none and keeps its land). */
  private g34Wanted(): { log: RecLog[]; done: string[] } | false { const sim = this.sim ?? this.pendingSim; if (sim) return sim.rec34 ? { log: [...sim.rec34.log], done: [...sim.rec34.done] } : false; return this.real ? { log: [], done: [] } : false; }
  private isletsWanted(): 0 | 1 | 2 | 3 { const sim = this.sim ?? this.pendingSim; return sim ? (sim.isl36 ? 3 : sim.isl22 ? 2 : sim.isl20 ? 1 : 0) : this.real ? 3 : 0; }   // Stage 22: a new game gets the real outlines; a Stage 20 game keeps its ellipses
  ensureWorld(): World | null {
    if (!this.terrain) return null; const ids = this.townIdsWanted(), isl = this.isletsWanted(), mv = this.movesWanted(), key = (ids ? ids.join(",") : "") + (isl ? "+isl" + isl : "") + (mv.length ? "+" + JSON.stringify(mv) : "");
    const g34 = this.g34Wanted(), key2 = key + (g34 ? "+g34" : "");
    if (this.worldRef !== this.terrain || this.worldKey !== key2) {
      this.world = buildWorld(this.terrain, this.s.seed, ids, isl || false, mv, g34); this.world.barrier = !!this.real; this.worldRef = this.terrain; this.worldKey = key2;
      const rs = this.sim ?? this.pendingSim, add = this.world.g34new; if (rs?.rec34 && add) { rs.rec34.log.push(...add.log); rs.rec34.done.push(...add.done); }   // Stage 34: a seat added after the start (a move) enlarged its island: remembered in the game, so a reload gives the same land
    }
    return this.world;
  }
  private recShown = 0;
  renderRoads() {
    { const n = this.sim?.rec34?.log.length ?? 0; if (n !== this.recShown) { this.recShown = n; this.render(); } }   // Stage 34: new land shows at once
    { const co = !this.sim || !!this.sim.pot17; if (this.r.capitalsOnly !== co) { this.r.capitalsOnly = co; this.render(); } }   // Stage 18: the base map names only the capitals in a Stage 17 game
    const w0 = this.world, cerTool = this.tool === "cer-kokudo1" || this.tool === "cer-fudo1" || this.tool === "cer-kokudo0", cer = (["kokudo1", "fudo1", "kokudo0"] as CerKind[]).map((k) => this.cerDraft[k]).filter(Boolean).map((d) => ({ strokes: d!.strokes, handles: cerTool && this.cerMode !== "draw", sel: cerTool ? this.cerSel : null, pts: d!.pts, path: d!.prev.path, ok: d!.prev.ok, segs: (d!.prev as NatPreview).segments && w0 ? (d!.prev as NatPreview).segments.map((sg) => ({ pts: sg.cells.map((c) => w0.cellPos(c)), ferry: sg.ferry })) : undefined }));
    if (this.cerLive) cer.push({ strokes: [this.cerLive], handles: false, sel: null, pts: this.cerLive, path: undefined as any, ok: true, segs: undefined });
    // Stage 44 (7): while an existing special route is the target of an extension or a branch, its whole line is shown again as at its opening ceremony (the thick green line), so the new part can be joined to it
    if (this.sim?.e2200?.state === "road0" && this.spSym && (this.spMode === "extend" || this.spMode === "branch") && this.world) { const r = specialRoutes(this.sim)[this.spSym]; if (r) for (const ref of r.edges) { const e = this.sim.edges[ref.edgeId]; if (!e || e.cells.length < 2) continue; const pts = e.cells.map((k) => this.world!.cellPos(k)); cer.push({ strokes: [], handles: false, sel: null, pts: [], path: pts as any, ok: true, segs: undefined }); } }
    const L = this.s.layers, onRoads = (this.s.step >= 5 && !!this.sim) || this.s.step === 6;
    if (onRoads) this.ensureWorld();
    this.r.setRoads({ sim: this.sim, w: onRoads ? this.world : null, layers: { roads: L.roads, rail: L.rail, plans: L.plans, signs: L.signs, abandoned: L.abandoned, ports: L.ports, airports: L.airports, lanes: L.lanes, econ: L.econ, intl: L.intl }, cer: this.s.step === 6 ? cer : [], pin: this.s.step === 6 ? this.pin : null, lite: this.lite, hl: this.hl ? { edges: this.hl.edges, ...(this.hl.air ? { air: this.hl.air } : {}) } : null, sel: this.selEdge, hide: [...this.hide], names: this.names });
  }
  /** After terrain exists: attach a loaded sim only if it matches this map and terrain exactly; otherwise quarantine it. */
  private attachPendingSim() {
    if (!this.pendingSim) return; if (this.terrain) this.worldKey = "\u0000attach";   // Stage 38 (A): the world is built again from THIS game's land log. The cache key only said "a log exists", and a world made a moment earlier from the screen's old (or empty) log was kept -- a save made later than that failed on land the world did not have ("道路が地形の外にあります") and came back as a map without its roads
    const w = this.ensureWorld(), sim = this.pendingSim; if (!w || !this.terrain) return; this.pendingSim = null; this.bootPending = false;
    if (sim.oldCities40?.length) restoreOldCities(sim, w);   // Issue #67: the promoted old municipalities are put back into the freshly built world before the game is checked
    const err = mapStateHash(this.s) !== sim.mapHash ? "地図が道路データと一致しません" : validateSimAgainstWorld(sim, w, this.terrain.hash);
    if (err) { putRaw(this.saveKey + ":quarantine", { savedAt: Date.now(), reason: err, sim }); this.saveLocked = true; this.toast(`道路データは読み込まず退避しました(保存データは上書きしません): ${err}`); return; }
    ensureIdentity(sim); finishMigration(sim, w); adoptRelocSchedule(sim); placePalace(sim, w, true); this.sim = sim; if (this.saveAfterAttach) { this.saveAfterAttach = false; void this.persist(true); }   /* a game the player loaded is written as the running game at once: a reload right after must not bring back the one it replaced */ setActiveEra(eraKeyOf(sim.era)); setActiveTimeline(sim.kaigen?.eras ?? null); this.runner = new SimRunner(sim, w);
    this.render(); this.buildUI();   // Stage 28: the seat markers and names come from the loaded game (sim), which only now exists -- the render right after a load ran without it and drew the map state's 東京・大阪・東京
    if (this.safeMode) { sim.speed = 0; this.status(); return; }
    const away = sim.lastWallMs > 0 ? Date.now() - sim.lastWallMs : 0; void this.catchUp(away);
  }
  async generate() {
    if (errorsFor(this.issues, "honshu").length || errorsFor(this.issues, "islands").length || errorsFor(this.issues, "features").length) { this.status(); return; }
    const key = stateKey(this.s), tok = ++this.genTok; this.generating = true; this.genProgress = 0; this.status();
    try {
      const res = await this.client.generate(JSON.parse(JSON.stringify(this.s)), (p) => { this.genProgress = p; this.status(); });
      if (stateKey(this.s) !== key) return;
      this.terrain = res; this.terrainKey = key; this.ensureWorld(); this.updateFitExtra(); this.noteCreations(); this.attachPendingSim(); for (const k of ["kokudo1", "fudo1"] as CerKind[]) if (this.cerDraft[k]) this.replanCer(k); this.restoreCer();
    } catch (e: any) { if (String(e?.message) !== "cancelled") this.toast("地形生成に失敗: " + e?.message); }
    finally { if (this.genTok === tok) { this.generating = false; this.render(); this.buildUI(); } }   // the busy state is always cleared, whatever happened
  }
  /** Is a relocation event open (waiting for the choices, or for 国道0号)? */
  relocOpen(): boolean { const st = this.sim?.e2200?.state as string | undefined; return st === "pending" || st === "road0"; }
  status() {
    const el = $("status"); el.replaceChildren();
    document.body.classList.toggle("playing", this.real && this.s.step === 6 && !!this.sim);   // Stage 43 (E2): while a game runs the title bar (the game's name) is put away and the information line moves to the top edge
    // Stage 31: while a relocation event is open (choices, then 国道0号) the ordinary information line over the map is put away; it returns when the event closes
    el.hidden = this.relocOpen();
    const add = (t: string, c = "") => el.append(h("span", { class: c }, t));
    const errs = this.issues.filter((i) => i.severity === "error" && STEPS.indexOf(i.step) <= Math.min(this.s.step, 3));
    if (this.building > 0) add(`1950年の道路網を生成中 ${Math.round(this.building * 100)}%`, "bad");
    if (this.s.step === 6 && this.sim) {
      const m = summary(this.sim), sp = this.sim.speed;
      // (Stage 41: the speed is no longer a pill of the top line; the speed buttons are unchanged)
      // Stage 43 (E2): the policy comes FIRST, initial and current in one short line: 方針(初期/現在) 空路/鉄道・分散/分散・中立/中立
      { const ini = initialPolicy(this.sim), cur = currentPolicy(this.sim); if (ini && cur) { const sh = (t: string) => t.replace(/重視$/, "").replace(/側$/, ""), pair = (a: string, b: string) => `${sh(a)}/${sh(b)}`; add(`方針(初期/現在) ${pair(ini.stance, cur.stance)}・${pair(ini.city, cur.city)}・${pair(ini.region, cur.region)}`, policyText(ini) === policyText(cur) ? "" : "ok"); } }
      add(`${m.ym}`, "ok"); void sp; add(this.sim.stage3 ? `路線${m.routes}本 道路${m.roadKm.toLocaleString()}km・鉄道${m.railKm.toLocaleString()}km` : `路線${m.routes}本 総延長${m.km.toLocaleString()}km`); if (this.sim.policy?.pending) add("政策介入の待機中", "bad"); add(`建設中${m.building} 未成${m.unbuilt}`);
      add(`状態 良${m.good}/可${m.fair}/悪${m.poor}`); add(`休止${m.dormant} 閉鎖${m.closed} 廃道${m.lost}`);
      const last = this.sim.events[this.sim.events.length - 1]; if (last) add(`最近: ${last.text}`);
      if (this.catching) add(this.catchInfo, "bad");
      if (this.behind) add("端末の処理が追いつかず、速度を自動で落としています", "bad");
      if (this.safeMode) add("安全モード", "bad");
    }   // (Stage 41: the 省略 pill is gone from the top line; the same figure stays in the information sheet)
    if (this.generating) add(`地形生成中 ${Math.round(this.genProgress * 100)}%`);
    if (errs.length && this.s.step !== 6) add(`⚠ 不正 ${errs.length}件`, "bad");   // Stage 41: no 検証 pill on the top line (the 検証 button of the dock carries the count)
    if (this.s.finalized && this.s.step !== 6) add("確定済み🔒", "ok");
    $("dock-issues").classList.toggle("warn", errs.length > 0);
    $("dock-issues").textContent = errs.length ? `検証(${errs.length})` : "検証";
  }

  // ---------- navigation ----------
  canAdvance(): boolean {
    const i = this.s.step; if (i >= STEPS.length - 1) return false;
    if (i === 5) return this.s.finalized && !!this.terrain;
    for (let k = 1; k <= Math.min(i, 3); k++) if (errorsFor(this.issues, STEPS[k]).length) return false;
    return true;
  }
  go(n: number) { n = Math.max(0, Math.min(STEPS.length - 1, n)); this.tool = "view"; this.pending = null; if (n === 2 && this.activeBody === "honshu") this.activeBody = "hokkaido"; if (n === 1) this.activeBody = "honshu"; this.store.set((s) => { s.step = n; }); }

  // ---------- editing tools ----------
  private bodyForTool(): IslandId { return this.s.step === 1 ? "honshu" : this.activeBody; }
  // Stage 9 (Pixel 7a report): drawing a range starts a terrain rebuild that takes seconds on a phone; the range tools must keep working meanwhile (each new
  // edit simply restarts the rebuild), or the next stroke turns into a pan of the map and seems to do nothing
  private editable() { const ridgeTool = isRidgeTool(this.tool); return this.tool !== "view" && (!this.generating || ridgeTool || this.tool === "range" || this.tool === "create") && !this.catching && (this.s.step === 6 || !this.store.locked); }
  handler() {
    return {
      active: () => this.editable(),
      begin: (w: Vec, sc: Vec) => this.toolBegin(w, sc),
      move: (w: Vec, sc: Vec) => this.toolMove(w, sc),
      end: () => this.toolEnd(),
      cancel: () => { this.grab = null; this.pending = null; this.render(); },
      multiBegin: (a: Vec, b: Vec) => this.featureMultiBegin(a, b),
      multiMove: (a: Vec, b: Vec) => this.featureMultiMove(a, b),
      multiEnd: (c: boolean) => this.featureMultiEnd(c),
      tap: (_w: Vec, sc: Vec) => this.mapTap(sc),
    };
  }
  /** Issue #67: a tap on the live map. If it lands on a city circle (at least a 44 px wide target) the city's card opens; a tap on empty map closes it. Nothing else happens on a tap, so panning, pinching, the edit tools and the relocation panels are as before. */
  private mapTap(sc: Vec) {
    const sim = this.sim, w = this.world; if (!this.real || !sim || !w || this.editable() || this.relocOpen() || this.sheet) { this.tapWhy = `blocked real=${this.real} editable=${!!this.editable()} reloc=${!!this.relocOpen()} sheet=${this.sheet}`; this.hideCityCard(); return; }
    // What a finger can hit: the road layer's city circles AND the base map's yellow dots of the 49 prefectural capitals (those are not circles of the road layer: most small capitals have only the dot -- measured: 12 of 54 taps on the dot-only capitals and on circle-less towns did nothing).
    // The nearest marker within max(its own radius, 22 px) wins; a capital that has both is one candidate (its circle's radius and growth reading).
    const px = (p: Vec) => this.r.worldToScreen(p), seen = new Set<string>(), hit: { id: string; rel: number | null; d: number }[] = [];
    const take = (id: string, p: Vec, rad: number, rel: number | null) => { const q = px(p), d = Math.hypot(q[0] - sc[0], q[1] - sc[1]); if (d <= Math.max(rad, 22) && (!hit.length || d < hit[0].d)) hit[0] = { id, rel, d }; };
    for (const c of this.r.roads.drawnCircles) { seen.add(c.id); take(c.id, [c.x, c.y], c.radPx, c.rel); }
    for (const c of w.cities) if (c.kind === "capital" && !seen.has(c.id) && sim.cities[c.id]) take(c.id, c.pos, 3.2, null);
    const best = hit[0], card = best ? cityCard(sim, w, best.id, best.rel) : null; if (!card) { this.tapWhy = best ? `no card for ${best.id}` : `no marker within reach: ${this.r.roads.drawnCircles.length} circles, tap ${Math.round(sc[0])},${Math.round(sc[1])}`; this.hideCityCard(); return; }
    this.tapWhy = `opened ${best!.id} d=${best!.d.toFixed(1)}`;
    const el = document.getElementById("city-card")!; document.getElementById("city-card-title")!.textContent = card.title; const body = document.getElementById("city-card-body")!; body.replaceChildren(...card.lines.map((t) => h("div", {}, t))); const dock = document.getElementById("dock"); el.style.bottom = `${Math.ceil((dock?.getBoundingClientRect().height ?? 60) + 8)}px`; el.hidden = false;   // (just above the dock, whatever height the dock has on this device)
  }
  get glyphs() { return glyphState; }
  /** (tests, diagnosis) why the last touch was not a tap */
  get tapMiss() { return tapDiag.miss; }
  get tapHandled() { return { seq: tapDiag.seq, lagMs: tapDiag.lagMs }; }
  /** why the last tap that reached the map did or did not open a card (diagnosis and tests only) */
  tapWhy = "";
  hideCityCard() { const el = document.getElementById("city-card"); if (el) el.hidden = true; }
  // ---- Issue #18: Lake Biwa / Mt. Fuji by touch -- one finger moves, two fingers scale and twist ----
  private fpose: { which: "biwa" | "fuji"; a0: Vec; b0: Vec; pos0: Vec; rot0: number; k0: number; ky0: number; cur: { pos: Vec; rot: number; scale: number; sy: number } | null } | null = null;
  /** Would this pose be a valid map (anchor on land, whole outline on the same landmass, off the coast and off the other feature)? */
  featureOk(which: "biwa" | "fuji", pose: { pos: Vec; rot: number; scale: number; sy?: number }): boolean {
    const cand = JSON.parse(JSON.stringify(this.s)) as Store["state"]; Object.assign(cand.features[which], { pos: pose.pos, rot: pose.rot }); setFeatureSize(cand.features[which], pose.scale, pose.sy ?? pose.scale);
    return !validate(cand).some((i) => i.severity === "error" && i.step === "features");
  }
  private featureMultiBegin(a: Vec, b: Vec): boolean {
    if (this.tool !== "feature" || !this.editable()) return false;
    const which = this.selFeature, f = this.s.features[which]; this.grab = null; this.pending = null;
    const [kx0, ky0] = featureScales(f); this.fpose = { which, a0: a, b0: b, pos0: featureWorldPos(this.s, which), rot0: f.rot, k0: kx0, ky0, cur: null }; return true;
  }
  private featureMultiMove(a: Vec, b: Vec) {
    const g = this.fpose; if (!g) return;
    const d0 = Math.hypot(g.b0[0] - g.a0[0], g.b0[1] - g.a0[1]) || 1, d1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const th = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(g.b0[1] - g.a0[1], g.b0[0] - g.a0[0]);
    const m0: Vec = [(g.a0[0] + g.b0[0]) / 2, (g.a0[1] + g.b0[1]) / 2], m1: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const lim = FEATURE_LIMITS.scale, clampK = (v: number) => Math.round(Math.max(lim[0], Math.min(lim[1], v)) * 100) / 100, k = clampK(g.k0 * d1 / d0), ky = clampK(g.ky0 * d1 / d0);   // a pinch scales both axes together; the two sizes keep their ratio
    const pose = { pos: [g.pos0[0] + m1[0] - m0[0], g.pos0[1] + m1[1] - m0[1]] as Vec, rot: g.rot0 + th, scale: k, sy: ky };
    g.cur = pose; this.pending = { feature: { which: g.which, pos: pose.pos, rot: pose.rot, scale: pose.scale, scaleY: pose.sy, bad: !this.featureOk(g.which, pose) } }; this.render();
  }
  private featureMultiEnd(cancelled: boolean) {
    const g = this.fpose; this.fpose = null; this.pending = null; if (!g || !g.cur || cancelled) { this.render(); return; }
    this.applyFeaturePose(g.which, g.cur);
  }
  /** Commit a pose (one Undo step) if it is a valid map; otherwise say why and change nothing. Fuji's summit follows its size (half the proportion) unless a height was set by hand. */
  applyFeaturePose(which: "biwa" | "fuji", pose: { pos: Vec; rot: number; scale: number; sy?: number }): boolean {
    if (!this.featureOk(which, pose)) { this.toast(`${which === "biwa" ? "琵琶湖" : "富士山"}をそこには置けません(海・他の陸地・海岸に近すぎます)`); this.render(); return false; }
    const ok = this.commitEdit((s) => { const f = s.features[which]; f.pos = pose.pos; f.rot = pose.rot; setFeatureSize(f, pose.scale, pose.sy ?? pose.scale); if (which === "fuji" && f.height === undefined) { if (f.scale === undefined) delete f.auto; else f.auto = true; } });
    this.buildUI(); return ok;
  }
  toolBegin(w: Vec, sc: Vec): boolean {
    const t = this.tool, s = this.s;
    if (t === "cer-kokudo1" || t === "cer-fudo1" || t === "cer-kokudo0") {
      const kind = t.slice(4) as CerKind, d = this.cerDraft[kind], tol = 26 / this.r.view.zoom;
      if (this.cerMode === "move" && d) {   // grab the nearest control point of any stroke
        let best: { si: number; i: number } | null = null, bd = tol; d.strokes.forEach((st, si) => st.forEach((q, i) => { const dd = dist(q, w); if (dd < bd) { bd = dd; best = { si, i }; } }));
        if (!best) return false; const b = best as { si: number; i: number };
        this.grab = { t: "cer-move", kind, si: b.si, i: b.i, before: d.strokes.map((x) => x.slice()), strokes: d.strokes.map((x) => x.slice()), moved: false }; this.cerSel = b.si; return true;
      }
      if (this.cerMode === "pick") {   // a tap selects the nearest stroke
        let best = -1, bd = tol; (d?.strokes ?? []).forEach((st, si) => { for (let i = 0; i + 1 < st.length; i++) { const dd = pointSegDist(w, st[i], st[i + 1]); if (dd < bd) { bd = dd; best = si; } } });
        this.cerSel = best >= 0 ? best : null; this.renderRoads(); this.buildUI(); return true;
      }
      this.grab = { t, kind, pts: [w] }; this.cerLive = [w]; this.renderRoads(); return true;
    }
    if (t === "seatpick") { this.grab = { t, w }; return true; }
    if (t === "range") { this.grab = { t: "rangepick", w }; return true; }
    if (t === "create") { this.grab = { t: "createpick", w }; return true; }
    if (t === "pick" || t === "why") { this.grab = { t, w }; return true; }
    if (t === "pull" || t === "bulge" || t === "dent" || t === "move") {
      const id = this.bodyForTool(), bs = s.bodies[id];
      const c = worldToPostOps(bs.place, w);
      this.grab = { t, id, w0: w, sc0: sc, c, place0: { ...bs.place, pos: [...bs.place.pos] as Vec } };
      return true;
    }
    if (t === "feature") {
      let best: "biwa" | "fuji" | null = null, bd = 34 / this.r.view.zoom;
      for (const f of ["biwa", "fuji"] as const) { const d = pointInPolygon(w, featureWorld(s, f)) ? 0 : dist(featureWorldPos(s, f), w); if (d < bd) { bd = d; best = f; } }
      if (!best) return false;
      this.selFeature = best; this.grab = { t, which: best, off: [featureWorldPos(s, best)[0] - w[0], featureWorldPos(s, best)[1] - w[1]] as Vec };
      this.buildUI(); this.render(); return true;
    }
    if (t === "ridge-sw" || t === "ridge-ne") {   // Stage 9: a new stroke -- the first of the range, or one more (continuing a stroke when started at its end)
      if (!this.onHonshu(w)) return false; const key = t === "ridge-sw" ? "sw" : "ne", lines = [s.ridges[key], ...(s.ridgeExtra?.[key] ?? [])], tol = RIDGE_TOUCH_PX / this.r.view.zoom;
      let si = s.ridges[key] ? -1 : 0, join: "end" | "start" | null = null; const rd = this.ridgeRedraw && this.ridgeRedraw.key === key ? this.ridgeRedraw : null;
      if (rd) { this.grab = { t, key, pts: [w], si: rd.si, join: null, redraw: true }; this.pending = { ridge: { key, pts: [w], si: rd.si } }; this.render(); return true; }   // redrawing a picked stroke: it replaces that stroke, it does not continue another
      lines.forEach((l, i) => { if (!l || l.length < 2 || join) return; if (dist(l[l.length - 1], w) <= tol) { si = i; join = "end"; } else if (dist(l[0], w) <= tol) { si = i; join = "start"; } });
      this.grab = { t, key, pts: [w], si, join }; this.pending = { ridge: { key, pts: [w], si: si >= 0 && join ? si : si } }; this.render(); return true;
    }
    if (t === "ridge-pick") {   // Stage 11: a tap selects the nearest stroke of either range (the same 区間 selection as for the 国道1号)
      let best: { key: "sw" | "ne"; si: number } | null = null, bd = RIDGE_TOUCH_PX / this.r.view.zoom;
      for (const key of ["sw", "ne"] as const) [s.ridges[key], ...(s.ridgeExtra?.[key] ?? [])].forEach((l, si) => { for (let i = 0; l && i + 1 < l.length; i++) { const d = pointSegDist(w, l[i], l[i + 1]); if (d < bd) { bd = d; best = { key, si }; } } });
      this.ridgeSel = best; this.render(); this.buildToolbar(); return true;
    }
    if (t === "ridge-edit") {   // any point of any stroke
      let best: { key: "sw" | "ne"; si: number; i: number } | null = null, bd = RIDGE_TOUCH_PX / this.r.view.zoom;
      for (const key of ["sw", "ne"] as const) [s.ridges[key], ...(s.ridgeExtra?.[key] ?? [])].forEach((l, si) => (l ?? []).forEach((q, i) => { const d = dist(q, w); if (d < bd) { bd = d; best = { key, si, i }; } }));
      if (!best) return false;
      this.grab = { t, ...(best as { key: "sw" | "ne"; si: number; i: number }) }; return true;
    }
    return false;
  }

  private onHonshu(w: Vec) { return pointInPolygon(w, worldParts("honshu", this.s.bodies.honshu)[0]); }
  toolMove(w: Vec, sc: Vec) {
    const g = this.grab; if (!g) return;
    if (g.t === "cer-kokudo1" || g.t === "cer-fudo1" || g.t === "cer-kokudo0") { g.tail = w; if (dist(g.pts[g.pts.length - 1], w) >= 8 / this.r.view.zoom) { g.pts.push(w); this.cerLive = g.pts; this.renderRoads(); } return; }
    if (g.t === "cer-move") { g.strokes[g.si][g.i] = w; g.moved = true; const d = this.cerDraft[g.kind as CerKind]; if (d) { d.strokes = g.strokes; d.pts = d.strokes.flat(); } this.renderRoads(); return; }
    if (g.t === "pick" || g.t === "why" || g.t === "seatpick" || g.t === "rangepick" || g.t === "createpick") { g.w = w; return; }
    if (g.t === "pull" || g.t === "bulge" || g.t === "dent") {
      const scl = g.place0.scale, r = this.brushKm / scl;
      let op: Op;
      if (g.t === "pull") { const dw: Vec = [w[0] - g.w0[0], w[1] - g.w0[1]], d = rotv(dw, -g.place0.rot); op = clampOp({ t: "pull", c: g.c, d: [d[0] / scl, d[1] / scl], r }); }
      else { const dk = dist(w, g.w0) / this.brushKm; op = clampOp({ t: "bulge", c: g.c, r, k: (g.t === "bulge" ? 1 : -1) * Math.min(0.6, 0.15 + 0.5 * dk) }); }
      g.op = op; this.pending = { body: { id: g.id, op } }; this.render();
    } else if (g.t === "move") {
      const place: Place = { ...g.place0, pos: [g.place0.pos[0] + w[0] - g.w0[0], g.place0.pos[1] + w[1] - g.w0[1]] };
      g.place = place; this.pending = { body: { id: g.id, place } }; this.render();
    } else if (g.t === "feature") {
      g.pos = [w[0] + g.off[0], w[1] + g.off[1]]; const f = this.s.features[g.which as "biwa" | "fuji"]; this.pending = { feature: { which: g.which, pos: g.pos, bad: !this.featureOk(g.which, { pos: g.pos, rot: f.rot, scale: featureScales(f)[0], sy: featureScales(f)[1] }) } }; this.render();
    } else if (g.t === "ridge-sw" || g.t === "ridge-ne") {
      if (dist(g.pts[g.pts.length - 1], w) >= 10 / this.r.view.zoom && this.onHonshu(w)) { g.pts.push(w); this.pending = { ridge: { key: g.key, pts: this.ridgeJoined(g), si: g.si } }; this.render(); }
    } else if (g.t === "ridge-edit") {
      const pts = [...(this.ridgeStroke(g.key, g.si) ?? [])]; pts[g.i] = w; g.pts = pts; this.pending = { ridge: { key: g.key, pts, si: g.si } }; this.render();
    }
  }
  toolEnd() {
    const g = this.grab; this.grab = null; if (!g) return;
    this.pending = null; this.cerLive = null;
    if (g.t === "cer-kokudo1" || g.t === "cer-fudo1" || g.t === "cer-kokudo0") { if (g.tail && dist(g.pts[g.pts.length - 1], g.tail) > 0) g.pts.push(g.tail); this.finishDraw(g.kind, g.pts); return; }   // (Stage 46b: the line ends where the finger lifted, not at the last 8-px sample -- the end is free and judged)
    if (g.t === "cer-move") { if (g.moved) this.cerCommit(g.kind, g.strokes, g.before); else this.renderRoads(); return; }
    if (g.t === "seatpick") { this.tapSeat(g.w); return; }
    if (g.t === "rangepick") { this.pickRangeAt(g.w); return; }
    if (g.t === "createpick") { this.tapCreate(g.w); return; }
    if (g.t === "pick") { this.pickScenery(g.w); return; }
    if (g.t === "why") { this.whyAt(g.w); return; }
    if (g.t === "pull" || g.t === "bulge" || g.t === "dent") {
      let op: Op | undefined = g.op;
      if (!op && g.t !== "pull") op = clampOp({ t: "bulge", c: g.c, r: this.brushKm / g.place0.scale, k: g.t === "bulge" ? 0.3 : -0.3 });
      if (op && (op.t !== "pull" || Math.hypot(op.d[0], op.d[1]) > 0.5)) this.store.commit((s) => { s.bodies[g.id as IslandId].ops.push(op!); });
      else this.render();
    } else if (g.t === "move" && g.place) this.store.commit((s) => { s.bodies[g.id as IslandId].place = g.place; });
    else if (g.t === "feature" && g.pos) { const f = this.s.features[g.which as "biwa" | "fuji"]; this.applyFeaturePose(g.which, { pos: g.pos, rot: f.rot, scale: featureScales(f)[0], sy: featureScales(f)[1] }); }
    else if ((g.t === "ridge-sw" || g.t === "ridge-ne") && g.pts.length >= 2) {
      let line = simplifyLine(this.ridgeJoined(g), 4);
      if (g.redraw) {   // Stage 11: the redrawn stroke takes the place of the picked one; a loose end close to an old end joins it again
        const old = this.ridgeStroke(g.key, g.si) ?? [], tol = RIDGE_TOUCH_PX / this.r.view.zoom, snap = (p: Vec) => (old.length ? [old[0], old[old.length - 1]].find((q) => dist(q, p) <= tol) ?? p : p);
        line = [snap(line[0]), ...line.slice(1, -1), snap(line[line.length - 1])]; this.ridgeRedraw = null;
      }
      this.commitEdit((s) => setRidgeStroke(s, g.key, g.si, line)); if (g.redraw) { this.buildToolbar(); this.render(); }
    }
    else if (g.t === "ridge-edit" && g.pts) this.commitEdit((s) => setRidgeStroke(s, g.key, g.si, g.pts));
    else this.render();
  }
  rotateSel(dir: number) {
    if (this.s.step === 3 || this.real) this.commitEdit((s) => { s.features[this.selFeature].rot += dir * ROT_STEP; });
    else { const id = this.bodyForTool(); this.store.commit((s) => { s.bodies[id].place.rot += dir * ROT_STEP; }); }
  }
  /** The few edits the real-Japan game allows before its first road; everything else stays locked. Refused once a simulation exists. */
  commitEdit(mut: (s: Store["state"]) => void): boolean {
    if (!this.real) return this.store.commit(mut);
    if (this.sim || this.pendingSim) { this.toast("道路づくりが始まったあとは、地形は変えられません"); return false; }
    // Issue #20: an edit that would make the map invalid (a lake or a mountain that does not fit) is never committed: the map stays exactly as it was before the
    // operation, no Undo step is added, nothing invalid reaches the save, and terrain generation is never left waiting on a map it will refuse to generate.
    const bad = (s: Store["state"]) => validate(s).filter((i) => i.severity === "error").map((i) => i.code).sort().join(",");
    const cand = JSON.parse(JSON.stringify(this.s)) as Store["state"]; mut(cand);
    const before = bad(this.s), after = bad(cand);
    if (after && after !== before && after.split(",").some((c) => !before.split(",").includes(c))) { this.pending = null; this.toast("置けない配置のため、操作の前の状態に戻しました"); this.render(); this.buildUI(); return false; }
    return this.store.commitLimited(mut);
  }
  undoEdit() { if (this.real && !this.sim) this.store.undoLimited(); else this.store.undo(); }
  redoEdit() { if (this.real && !this.sim) this.store.redoLimited(); else this.store.redo(); }
  /** Put the two Alps ranges where they really are (飛騨山脈=北, 赤石山脈=南). Points are rough ridge lines, not survey data. */
  realAlps() {
    const to = (lon: number, lat: number): Vec => realToWorld("honshu", this.s.bodies.honshu, lonLatToReal(lon, lat));
    const north = [[137.76, 36.76], [137.62, 36.58], [137.65, 36.34], [137.65, 36.29], [137.55, 36.11]].map(([a, b]) => to(a, b)), south = [[138.23, 35.78], [138.24, 35.67], [138.10, 35.60], [138.14, 35.45], [138.10, 35.33]].map(([a, b]) => to(a, b));
    this.commitEdit((s) => { s.ridges.ne = north; s.ridges.sw = south; delete s.ridgeExtra; s.alpsRemoved = { ne: true, sw: true }; });
  }
  /** Resize Lake Biwa (outline) or Mt. Fuji (body / summit height) by a factor, within the allowed range and only if the result is still a valid map (no lake touching the coast). */
  scaleFeature(which: "biwa" | "fuji", what: "scale" | "height", factor: number, axis: "both" | "x" | "y" = "both") {
    const lim = FEATURE_LIMITS[what], clampR = (v: number) => Math.round(Math.max(lim[0], Math.min(lim[1], v)) * 100) / 100;
    if (what === "height") {
      const cur = fujiHeightFactor(this.s.features.fuji), next = clampR(cur * factor); if (next === cur) { this.toast("これ以上は変えられません"); return false; }
      const cand = JSON.parse(JSON.stringify(this.s)) as Store["state"]; cand.features.fuji.height = next;
      if (validate(cand).some((i) => i.severity === "error" && i.step === "features")) { this.toast("富士山が海岸に近づきすぎるため、これ以上大きくできません"); return false; }
      return this.commitEdit((s) => { if (next === 1 && !s.features.fuji.auto) delete s.features.fuji.height; else s.features.fuji.height = next; });
    }
    // Stage 11: the two axes of the feature (its own x, then its y) are sized separately, each up to 5x; the stretch is axis-aligned in the feature's own frame, so the outline is never sheared
    const [kx, ky] = featureScales(this.s.features[which]), nx = axis === "y" ? kx : clampR(kx * factor), ny = axis === "x" ? ky : clampR(ky * factor);
    if (nx === kx && ny === ky) { this.toast("これ以上は変えられません"); return false; }
    const cand = JSON.parse(JSON.stringify(this.s)) as Store["state"]; setFeatureSize(cand.features[which], nx, ny);
    if (validate(cand).some((i) => i.severity === "error" && i.step === "features")) { this.toast(which === "biwa" ? "琵琶湖が海岸に近づきすぎるため、これ以上大きくできません" : "富士山が海岸に近づきすぎるため、これ以上大きくできません"); return false; }
    return this.commitEdit((s) => { setFeatureSize(s.features[which], nx, ny); if (which === "fuji" && s.features.fuji.height === undefined) { if (s.features.fuji.scale === undefined) delete s.features.fuji.auto; else s.features.fuji.auto = true; } });
  }
  // ---- Stage 33: new mountains and lakes on plain ground (500 m / 5 km a press, at most three presses), with the Stage 32 way of choosing a place: tap, 決定 / 微調整 / やり直し ----
  /** What the last terrain said about each creation (key -> status): a notice is shown when it CHANGES, the first terrain after a load only fills this in (the notes row shows the standing state from the terrain itself). */
  private creationStatus = new Map<string, string>(); private creationPrimed = false;
  creationNotes() { return (this.terrain?.creationReport ?? []).filter((r) => r.status !== "ok"); }
  private noteCreations() {
    const rep = this.terrain?.creationReport ?? [], first = !this.creationPrimed; this.creationPrimed = true;
    for (const r of rep) { const was = this.creationStatus.get(r.key) ?? "ok"; this.creationStatus.set(r.key, r.status); if (first || r.status === was || r.status === "ok") continue; this.toast(this.creationMessage(r)); }
    for (const k of [...this.creationStatus.keys()]) if (!rep.some((r) => r.key === k)) this.creationStatus.delete(k);
    this.buildToolbar();
  }
  creationMessage(r: { label: string; wanted: number; cells: number; status: string }): string {
    return r.status === "gone-biwa" ? `琵琶湖との接触により${r.label}が消滅しました` : r.status === "gone-sea" ? `海岸に近すぎて${r.label}は残りませんでした(海との間に陸地が1マス必要です)` : `${r.label}は海岸に近いため${r.wanted}マスから${r.cells}マスに縮小しました`;
  }
  /** Clears what the terrain says is gone: created ones are deleted, a range turned into a lake goes back to plain. */
  clearGoneCreations() {
    const gone = this.creationNotes().filter((r) => r.status.startsWith("gone")); if (!gone.length) return;
    this.commitEdit((st) => { const ids = new Set(gone.filter((r) => r.key.startsWith("c:")).map((r) => Number(r.key.slice(2)))); const l = (st.creations ?? []).filter((c) => !ids.has(c.id)); if (l.length) st.creations = l; else delete st.creations;
      for (const r of gone) if (r.key.startsWith("r:") && st.rangeEdits) { const id = r.key.slice(2); st.rangeEdits = { ...st.rangeEdits, [id]: 0 }; } });
  }
  createKind: CreationKind = "mountain"; creationSel: number | null = null; createPick: { k: number; w: Vec } | null = null;
  private creationGrid() { const g = this.terrain?.grid; return g ? { nx: g.nx, ny: g.ny, cell: g.cell, x0: g.x0, y0: g.y0 } : null; }
  private creationCells(c: Creation) { const g = this.creationGrid(); return g ? creationFootprint(g, c, this.s.seed >>> 0) : []; }
  /** Why the cell is not a place to start a mountain / lake (null = it is): sea, lake, high ground, a former Fuji / Biwa site, a flattened range, or an existing creation. */
  createReason(k: number): string | null {
    const t = this.terrain, g = this.creationGrid(); if (!t || !g || k < 0) return "地形を作り直し中です";
    if (t.land[k] !== 1) return t.land[k] === 2 ? "湖の上には作れません" : "海の上には作れません(陸の平地だけ)";
    if (t.elev[k] > PLAIN_MAX_M) return "平地ではありません(標高が高すぎます)";
    const p: Vec = [g.x0 + ((k % g.nx) + 0.5) * g.cell, g.y0 + (((k / g.nx) | 0) + 0.5) * g.cell], ex = excludedSite(this.s, p); if (ex) return ex;
    if ((this.s.creations ?? []).some((c) => this.creationCells(c).some((f) => f.k === k))) return "すでに作ったものの上です(選んで変えられます)";
    if ((this.s.creations ?? []).length >= MAX_CREATIONS) return `作れるのは${MAX_CREATIONS}個までです`;
    return null;
  }
  creationAtCell(k: number): Creation | null { for (const c of this.s.creations ?? []) if (this.creationCells(c).some((f) => f.k === k)) return c; return null; }
  creationOutline(): { cells: Vec[]; cell: number } | null {
    const g = this.creationGrid(), c = (this.s.creations ?? []).find((x) => x.id === this.creationSel); if (!g || !c) return null;
    return { cell: g.cell, cells: this.creationCells(c).map((f) => [g.x0 + ((f.k % g.nx) + 0.5) * g.cell, g.y0 + (((f.k / g.nx) | 0) + 0.5) * g.cell] as Vec) };
  }
  tapCreate(w: Vec): boolean {
    const t = this.terrain, g = this.creationGrid(); if (!t || !g) return false; const i = Math.floor((w[0] - g.x0) / g.cell), j = Math.floor((w[1] - g.y0) / g.cell); if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) { this.toast("地図の外です"); return false; }
    const k = j * g.nx + i, hit = this.creationAtCell(k);
    if (hit) { this.creationSel = hit.id; this.createPick = null; this.buildToolbar(); this.render(); return true; }
    const why = this.createReason(k); if (why) { this.toast(why); return false; }
    this.creationSel = null; this.createPick = { k, w: [g.x0 + (i + 0.5) * g.cell, g.y0 + (j + 0.5) * g.cell] }; this.createFine = false; this.buildToolbar(); this.render(); return true;
  }
  createFine = false;
  stepCreate(dir: Dir): boolean {
    const p = this.createPick, g = this.creationGrid(); if (!p || !g) return false;
    const k = p.k + (dir === "right" ? 1 : dir === "left" ? -1 : dir === "up" ? g.nx : -g.nx), why = (dir === "right" && p.k % g.nx === g.nx - 1) || (dir === "left" && p.k % g.nx === 0) ? "地図の外です" : this.createReason(k);
    if (why) { this.toast(why); return false; }
    this.createPick = { k, w: [g.x0 + ((k % g.nx) + 0.5) * g.cell, g.y0 + (((k / g.nx) | 0) + 0.5) * g.cell] }; this.r.setView({ cx: this.createPick.w[0], cy: this.createPick.w[1], zoom: this.r.view.zoom }, true); this.buildToolbar(); this.render(); return true;
  }
  confirmCreate(): boolean {
    const p = this.createPick; if (!p) return false; const id = Math.max(0, ...(this.s.creations ?? []).map((c) => c.id)) + 1;
    const ok = this.commitEdit((s) => { s.creations = [...(s.creations ?? []), { id, kind: this.createKind, pos: p.w, level: 1 }]; });
    if (ok) { this.creationSel = id; this.createPick = null; this.createFine = false; this.buildToolbar(); this.render(); } return ok;
  }
  /** One press more (+1) or fewer (-1) on the selected creation, between one and three. */
  stepCreation(dir: 1 | -1): boolean {
    const c = (this.s.creations ?? []).find((x) => x.id === this.creationSel); if (!c) return false; const next = clampLevel(c.level + dir);
    if (next === c.level) { this.toast(dir > 0 ? "これ以上は大きくできません(最大3回)" : "これ以上は小さくできません(なくすには「なくす」)"); return false; }
    return this.commitEdit((s) => { s.creations = (s.creations ?? []).map((x) => (x.id === c.id ? { ...x, level: next } : x)); });
  }
  deleteCreation(): boolean {
    const id = this.creationSel; if (id === null) return false; this.creationSel = null;
    return this.commitEdit((s) => { const l = (s.creations ?? []).filter((x) => x.id !== id); if (l.length) s.creations = l; else delete s.creations; });
  }
  private createPanel(): HTMLElement[] {
    const out: HTMLElement[] = [], cell = this.terrain?.grid.cell ?? 5, sel = (this.s.creations ?? []).find((x) => x.id === this.creationSel);
    out.push(h("div", { class: "grp", id: "create-kind" }, this.tbtn("山", this.createKind === "mountain", () => { this.createKind = "mountain"; this.buildToolbar(); }, "create-mountain", false), this.tbtn("湖", this.createKind === "lake", () => { this.createKind = "lake"; this.buildToolbar(); }, "create-lake", false),
      h("small", { class: "tag", id: "create-note" }, `平地の中心をタップ。1回で${this.createKind === "mountain" ? "標高+500m(最大1500m)" : "直径+5km(最大15km)"}`)));
    if (sel) {
      const rep = this.terrain?.creationReport?.find((x) => x.key === `c:${sel.id}`), n = rep ? rep.cells : creationCells(sel.kind, sel.level, cell), d = creationDiameterKm(sel.kind, sel.level), txt = sel.kind === "mountain" ? `山 ${creationHeightM(sel.level)}m` : `湖 直径${d}km`;
      out.push(h("div", { class: "grp", id: "creation-row" }, h("button", { id: "creation-less", type: "button", "aria-label": "小さく", onclick: () => this.stepCreation(-1) }, "−"), h("small", { class: "tag", id: "creation-level" }, `${txt}(実効${n}マス・約${n * cell * cell}km²${rep && rep.cells < rep.wanted ? `。海岸のため${rep.wanted}マスから縮小` : ""}${rep?.status === "gone-biwa" ? "。琵琶湖との接触で消滅" : ""})`), h("button", { id: "creation-more", type: "button", "aria-label": "大きく", onclick: () => this.stepCreation(1) }, "＋"), h("button", { id: "creation-del", type: "button", onclick: () => this.deleteCreation() }, "なくす")));
      return out;
    }
    const p = this.createPick, fine = this.createFine && !!p;
    out.push(h("div", { class: "note", id: "create-hint" }, p ? `${this.createKind === "mountain" ? "山" : "湖"}を作る場所の候補(まだ決まっていません)` : "作りたい場所を、地図の平地でタップしてください(海・湖・高地・もとの富士山と琵琶湖の跡・平らにした山脈の跡は不可)"));
    if (fine) { const d = (dir: Dir, id: string, t: string) => h("button", { id, type: "button", onclick: () => this.stepCreate(dir) }, t); out.push(h("div", { class: "seat-arrows", id: "create-arrows" }, d("up", "create-up", "▲"), d("left", "create-left", "◀"), d("right", "create-right", "▶"), d("down", "create-down", "▼"))); }
    out.push(h("div", { class: "grp", id: "create-actions" }, h("button", { id: "create-confirm", type: "button", disabled: p ? null : "", onclick: () => this.confirmCreate() }, "決定"),
      h("button", { id: "create-fine", type: "button", disabled: p ? null : "", class: fine ? "mode on" : "mode", onclick: () => { if (!this.createPick) return; this.createFine = true; this.r.setView({ cx: this.createPick.w[0], cy: this.createPick.w[1], zoom: Math.max(this.r.view.zoom, 6) }, true); this.buildToolbar(); } }, "微調整"),
      h("button", { id: "create-retry", type: "button", onclick: () => { this.createPick = null; this.createFine = false; this.buildToolbar(); this.render(); } }, "やり直し")));
    return out;
  }
  /** Stage 30A: choose a range (null = none); the list and the map both come here, so they always agree. */
  selectRange(id: string | null) { this.rangeSel = id; this.rangeListOpen = false; this.buildToolbar(); this.render(); }
  /** screen position of a range's crest midpoint (for tests and for centring) */
  rangeScreenPoint(id: string): Vec | null { const d = rangeById(id); if (!d) return null; const l = rangeWorldLine(this.s, d); return this.r.worldToScreen(l[Math.floor(l.length / 2)]); }
  pickRangeAt(w: Vec) { const r = rangeAt(this.s, w, 14 / this.r.view.zoom); if (r) this.selectRange(this.rangeSel === r.id ? null : r.id); else if (this.rangeSel) this.selectRange(null); }
  /** Raise or wear down the selected range by one step (the same one-edit-one-undo path as Fuji). The floor is the plain: a range at 0 has nothing left to lose. */
  stepRange(dir: 1 | -1): boolean {
    const id = this.rangeSel; if (!id) return false; const cur = rangeFactor(this.s.rangeEdits, id), next = nextRange(cur, dir);
    if (next === cur) { this.toast(dir > 0 ? "これ以上は高くできません" : "これ以上は下げられません(湖になっています)"); return false; }
    return this.setRangeFactor(id, next);
  }
  setRangeFactor(id: string, v: number): boolean { return this.commitEdit((s) => { const e = { ...(s.rangeEdits ?? {}) }; if (v === 1) delete e[id]; else e[id] = v; if (Object.keys(e).length) s.rangeEdits = e; else delete s.rangeEdits; }); }
  clearRanges() { this.commitEdit((s) => { s.ridges.ne = null; s.ridges.sw = null; delete s.ridgeExtra; }); }
  /** Stage 9: one stroke of a range (0 = the first). */
  private ridgeStroke(key: "sw" | "ne", si: number): Vec[] | null { return si === 0 ? this.s.ridges[key] : this.s.ridgeExtra?.[key]?.[si - 1] ?? null; }
  /** The stroke being drawn, joined to the stroke it continues (at its end or its start). */
  private ridgeJoined(g: { key: "sw" | "ne"; si: number; join: "end" | "start" | null; pts: Vec[] }): Vec[] { if (!g.join || g.si < 0) return g.pts; const base = this.ridgeStroke(g.key, g.si) ?? []; return g.join === "end" ? [...base, ...g.pts.slice(1)] : [...[...g.pts].reverse(), ...base.slice(1)]; }
  /**
   * Set one of the three seats (the capital, the sub-capital, the Imperial Palace) to a prefecture. They are independent, except that the capital and the
   * sub-capital must be different prefectures (refused with a message); the palace may share a prefecture with either. Choosing a palace prefecture
   * forgets a hand-placed palace point (it goes back to that prefecture's 県庁所在地).
   */
  setSeat(which: "capital" | "sub" | "sub2" | "palace", pref: string, keepOpen = false): boolean {
    if (!PREF_IDS.includes(pref)) return false; const cur = { ...seatsOf(this.s), ...(this.s.subCapital2 ? { sub2: this.s.subCapital2 } : {}) };
    if (seatConflict(which, pref, cur)) { this.toast("首都と副首都(2か所なら両方)はそれぞれ別の府県にしてください"); this.buildToolbar(); return false; }
    this.centerOnPref(pref);
    const ok = this.commitEdit((s) => { if (which === "capital") s.capital = pref; else if (which === "sub") s.subCapital = pref; else if (which === "sub2") { s.subCapital2 = pref; delete s.subPos2; } else { s.palace = pref; delete s.palacePos; } if (which === "capital") delete s.capitalPos; else if (which === "sub") delete s.subPos; });
    if (!keepOpen) this.seatMode = null; for (const k of ["kokudo1", "fudo1"] as CerKind[]) if (this.cerDraft[k]) this.replanCer(k); this.renderRoads(); this.buildUI(); return ok;
  }
  /** Stage 36 M3: one or two sub-capitals (at the start; a relocation event has its own choice). Two: the second starts in 宮城 (or the first free prefecture) -- the player then moves it. */
  setSubCount(n: 1 | 2) {
    if (n === 1) { this.commitEdit((s) => { delete s.subCapital2; delete s.subPos2; }); if (this.setupTab === "sub2") this.setupTab = "sub"; }
    else if (!this.s.subCapital2) { const st = seatsOf(this.s), free = PREF_IDS.find((p) => p !== st.capital && p !== st.sub && p === "JP-04") ?? PREF_IDS.find((p) => p !== st.capital && p !== st.sub)!; this.commitEdit((s) => { s.subCapital2 = free; }); this.setupTab = "sub2"; }
    this.renderRoads(); this.buildUI();
  }
  // ---- Stage 19: the setup tabs (元号 / 首都 / 副首都 / 皇居) and the choice of a seat on the map ----
  setupTab: "era" | "capital" | "sub" | "sub2" | "palace" | null = null; seatMode: "list" | "map" | null = null; seatPick: { w: Vec; pref: string; name?: string; near?: string; km?: number; islet?: string; claim?: string; snapped?: number } | null = null;
  openSetupTab(tab: "era" | "capital" | "sub" | "sub2" | "palace" | null) {
    if (this.wizardActive() && (tab === null || tab === this.setupTab)) {   // (pressing the open tab again brings a seat tab back to its prefecture list)
      if (tab && tab !== "era" && this.seatMode !== "list") { this.seatMode = "list"; this.seatPick = null; this.r.seatPending = null; if (this.tool === "seatpick") this.tool = "view"; this.buildToolbar(); this.render(); }
      return;
    }   // Stage 31: inside the setup wizard a tab stays open (the stage decides which are offered)
    this.setupTab = this.setupTab === tab ? null : tab; this.seatMode = this.setupTab && this.setupTab !== "era" ? "list" : null; this.seatPick = null; this.r.seatPending = null; if (this.tool === "seatpick") this.tool = "view";   // Stage 21: a seat tab opens its prefecture list at once
    this.eraOpen = this.setupTab === "era";   // Stage 22: so does the era tab
    this.buildToolbar(); this.render();
  }
  chooseSeatMode(m: "list" | "map") {
    if (m === "map" && this.setupTab && this.setupTab !== "era") { const st = seatsOf(this.s), which = this.setupTab; this.centerOnPref(st[which] ?? st.sub, this.posOf(which)); }
    this.seatMode = m; this.seatPick = null; this.r.seatPending = null; this.tool = m === "map" ? "seatpick" : this.tool === "seatpick" ? "view" : this.tool; this.buildToolbar(); this.render();
  }
  /** A tap in the map-choice mode: only land, only inside a prefecture; the point is shown and waits for 決定 (a stray tap changes nothing). */
  tapSeat(w: Vec): boolean {
    this.seatFine = false;
    const world = this.ensureWorld(), which = this.e22Pick ?? this.setupTab; if (!world || !which || which === "era") return false;
    // Stage 20: the hit area is a finger wide (about 24 px) whatever the zoom; the nearest island within it is the one chosen, so a speck of an island can be hit and two close ones are told apart
    let k = world.cellOf(w); const zoom = Math.max(0.02, this.r.view.zoom), hitKm = 24 / zoom, onLand = k >= 0 && world.t.land[k] === 1; let pt: Vec = [w[0], w[1]], isl: { name: string; claim?: string } | undefined, bd = Infinity, offIsl = false;
    for (const s of world.islets ?? []) {
      const d = Math.max(0, Math.hypot(s.pos[0] - w[0], s.pos[1] - w[1]) - Math.max(s.islet.len, s.islet.wid) / 2), own = onLand && s.cells.includes(k);
      if ((own || d <= (onLand ? 8 : 24) / zoom) && (own ? -1 : d) < bd) { bd = own ? -1 : d; isl = { name: s.islet.name, claim: s.islet.claim }; offIsl = !!s.offGrid; if (!own) { pt = [s.pos[0], s.pos[1]]; k = world.cellOf(pt); } }
    }
    if (isl && offIsl) { this.toast(`${isl.name}には定住する人がいないため、県庁所在地には選べません`); return false; }   // Stage 22 (drawn on the map, not part of the simulated land)
    // Stage 32: a tap that is not on land (open sea, a lake) goes to the nearest land of ALL Japan (straight line), whatever the prefecture; the corrected point is the one shown, confirmed and stored
    let snapped: number | undefined; if (!isl && !isSeatCell(world, k)) { const n = nearestLandCell(world, w); if (n) { k = n.k; pt = n.pos; snapped = Math.round(n.km * 10) / 10; } }   /* (the corrected point is always shown with its distance and waits for 決定: nothing is placed silently) */
    return this.setSeatPick(world, which, k, pt, isl?.name, snapped);
  }
  /** Builds the candidate for cell `k` / point `pt` (prefecture from the land under it, the nearest place name) and shows it; false (with the reason) when the place is not allowed. */
  private setSeatPick(world: World, which: "capital" | "sub" | "sub2" | "palace", k: number, pt: Vec, islet?: string, snapped?: number): boolean {
    if (k < 0 || world.t.land[k] !== 1 || !world.prefOf(k)) { this.toast("陸地の点をタップしてください(海や対象外の場所は選べません)"); return false; }
    const pref = world.prefOf(k)!, cur = this.e22Pick && this.e22 ? { capital: this.e22.capital!, sub: this.e22.sub!, palace: this.e22.palace! } : seatsOf(this.s);
    const sub2 = this.e22Pick && this.e22 ? this.e22.sub2 : this.s.subCapital2;
    if (seatConflict(which, pref, { ...cur, ...(sub2 ? { sub2 } : {}) })) { this.toast("首都と副首都(2か所なら両方)はそれぞれ別の府県にしてください"); return false; }
    const inCity = world.cities.filter((c) => c.island === world.t.island[k] && Math.hypot(c.pos[0] - pt[0], c.pos[1] - pt[1]) <= 25).sort((p, q) => Math.hypot(p.pos[0] - pt[0], p.pos[1] - pt[1]) - Math.hypot(q.pos[0] - pt[0], q.pos[1] - pt[1]))[0];   // (a city of the game within 25 km is the place: the 県庁所在地 becomes that city)
    const np = inCity ? { name: inCity.name, place: inCity.name, km: Math.round(Math.hypot(inCity.pos[0] - pt[0], inCity.pos[1] - pt[1]) * 10) / 10 } : nearestPlace(pt, new Set(world.cities.map((c) => c.name)));
    this.seatPick = { w: [pt[0], pt[1]], pref, ...(np ? { name: np.name, near: np.place, km: np.km } : {}), ...(islet ? { islet } : {}), ...(snapped !== undefined ? { snapped } : {}) }; this.r.seatPending = this.seatPick.w; this.buildToolbar(); this.render(); return true;
  }
  /** Stage 32: the points the nationwide view must contain beyond the four big islands: every added island and every islet (the Northern Territories, all of Okinawa...) except the far Pacific specks (Okinotorishima, Minamitorishima) and, since Stage 36, the northern Kurils. The first time they are known, the view is refitted. */
  private fitDone = false;
  updateFitExtra() {
    if (!this.real) return; const w = this.world; if (!w) return; const pts: Vec[] = [];
    for (const id of EXTRA_IDS) for (const q of EXTRA.islands[id]?.parts.flat() ?? []) pts.push(q);
    for (const x of w.islets ?? []) if (x.islet.group !== "その他の東京都の島") { const r = Math.max(x.islet.len, x.islet.wid) / 2; pts.push([x.pos[0] - r, x.pos[1] - r], [x.pos[0] + r, x.pos[1] + r]); }
    this.r.fitExtra = pts; if (!this.fitDone) { this.fitDone = true; this.r.fit(this.s); }
  }
  /** Stage 32: choosing a prefecture brings the map to its administrative capital (the player may then pan anywhere and place the seat in another prefecture). */
  centerOnPref(pref: string, pos?: Vec | null) {
    const w = this.ensureWorld(); const c = pos ?? (w ? seatCity(w, pref)?.pos : null); if (!c) return;
    this.r.setView({ cx: c[0], cy: c[1], zoom: Math.max(this.r.view.zoom, 2) }, true);
  }
  seatFine = false;
  /** Stage 32: the map-choice panel shared by the setup (and the relocation event): hint, 決定 / 微調整 / やり直し / 戻る, and in fine-adjust mode the four arrows. */
  private seatPickPanel(label: string, when: string, back: () => void): HTMLElement[] {
    const p = this.seatPick, fine = this.seatFine && !!p, ll = (q: Vec) => { const [lo, la] = realToLonLat(q); return `東経${lo.toFixed(2)}° 北緯${la.toFixed(2)}°`; };
    const hint = p ? `${label}の候補: ${seatPrefName(p.pref)}${p.name ? ` 「${p.name}」(最寄りの地名: ${p.near}${p.km ? ` ${p.km}km` : ""})` : ""} ${ll(p.w)}${p.snapped !== undefined ? ` ／海を選んだため、最寄りの陸地(約${p.snapped}km先)に補正しました` : ""}(まだ決まっていません)` : `${when}${label}にしたい場所を、地図でタップしてください(日本の陸地ならどの府県でも。海は最寄りの陸地に補正されます)`;
    const out: HTMLElement[] = [h("div", { class: "note", id: "seat-map-hint" }, hint)];
    if (p) out.push(h("div", { class: "note", id: "seat-target" }, `最終位置の府県: ${seatPrefName(p.pref)}(位置から自動で決まります)`));
    if (fine) { const d = (dir: Dir, id: string, t: string) => h("button", { id, type: "button", "aria-label": { up: "北へ", down: "南へ", left: "西へ", right: "東へ" }[dir], onclick: () => this.fineStep(dir) }, t);
      out.push(h("div", { class: "seat-arrows", id: "seat-arrows" }, d("up", "seat-up", "▲"), d("left", "seat-left", "◀"), d("right", "seat-right", "▶"), d("down", "seat-down", "▼")), h("div", { class: "note", id: "seat-fine-note" }, `1回押すと約${this.ensureWorld()?.cell ?? 5}km(地図の1マス)動きます`)); }
    out.push(h("div", { class: "grp", id: "seat-actions" }, h("button", { id: "seat-confirm", type: "button", disabled: p ? null : "", onclick: () => this.confirmSeatPick() }, "決定"),
      h("button", { id: "seat-fine", type: "button", disabled: p ? null : "", class: fine ? "mode on" : "mode", "aria-pressed": fine ? "true" : "false", onclick: () => this.startSeatFine() }, "微調整"),
      h("button", { id: "seat-cancel", type: "button", onclick: () => this.cancelSeatPick() }, "やり直し"), h("button", { id: "seat-back", type: "button", onclick: back }, "戻る")));
    return out;
  }
  startSeatFine() { const p = this.seatPick; if (!p) return; this.seatFine = true; this.r.setView({ cx: p.w[0], cy: p.w[1], zoom: Math.max(this.r.view.zoom, 6) }, true); this.buildToolbar(); this.render(); }
  /** One fine-adjust step: the cell next to the candidate (one grid cell, 5 km), if it is land of a prefecture and does not make capital and sub-capital share one. */
  fineStep(dir: Dir): boolean {
    const world = this.ensureWorld(), p = this.seatPick, which = this.e22Pick ?? this.setupTab; if (!world || !p || !which || which === "era") return false;
    const n = stepSeat(world, p.w, dir); if (!n) { this.toast("その先は陸地ではありません(海・湖・地図の外)"); return false; }
    const ok = this.setSeatPick(world, which, n.k, n.pos); if (ok) this.r.setView({ cx: n.pos[0], cy: n.pos[1], zoom: this.r.view.zoom }, true); return ok;
  }
  confirmSeatPick(): boolean {
    this.seatFine = false;
    if (this.e22Pick && this.e22 && this.seatPick) {   // Stage 22: a seat of the 2200 event, kept in the event's draft until 決める
      const p = this.seatPick, r = this.e22Pick, d = this.e22; if (r === "capital") { d.capital = p.pref; d.capitalPos = p.w; } else if (r === "sub") { d.sub = p.pref; d.subPos = p.w; } else if (r === "sub2") { d.sub2 = p.pref; d.subPos2 = p.w; } else { d.palace = p.pref; d.palacePos = p.w; }
      this.endE22Map(); return true;
    }
    const p = this.seatPick, which = this.setupTab; if (!p || !which || which === "era") return false;
    const ok = this.commitEdit((s) => { if (which === "capital") { s.capital = p.pref; s.capitalPos = p.w; } else if (which === "sub") { s.subCapital = p.pref; s.subPos = p.w; } else if (which === "sub2") { s.subCapital2 = p.pref; s.subPos2 = p.w; } else { s.palace = p.pref; s.palacePos = p.w; } });
    this.seatPick = null; this.r.seatPending = null; if (this.tool === "seatpick") this.tool = "view"; this.seatMode = null;
    for (const k of ["kokudo1", "fudo1"] as CerKind[]) if (this.cerDraft[k]) this.replanCer(k); this.renderRoads(); this.buildUI(); return ok;
  }
  // ---- Stage 22: the 2200 event ----
  /** Stage 24: the seats of the game being played: after 2200 they are the ones the player chose then (sim), before that those of the map state. */
  activeSeats(): { capital: string; sub: string; palace: string } {
    const st = seatsOf(this.s), sim = this.sim; if (!sim?.e2200) return st;
    return { capital: sim.capital ?? st.capital, sub: sim.subCapital ?? st.sub, palace: prefOfSeat(sim.palace?.pref) ?? st.palace };
  }
  /** Where the three seats stand in the world (the 県庁所在地 city of each, or the palace's own point). */
  seatPoints(w: World): { capital: Vec | null; sub: Vec | null; sub2?: Vec | null; palace: Vec | null } {
    const sim = this.sim!, a = this.activeSeats(), pos = (p: string) => w.cities.find((c) => c.pref === p && c.kind === "capital")?.pos ?? null;
    // Issue #88: a seat the player put on the map is drawn at THAT point (it used to be drawn at its prefecture's 県庁所在地, which another seat of the same prefecture may have taken)
    return { capital: sim.capitalPos ?? homeCity(w, a.capital)?.pos ?? pos(a.capital), sub: sim.subPos ?? subCity(w, a.sub)?.pos ?? pos(a.sub), sub2: sim.subCapital2 ? sim.subPos2 ?? subCity(w, sim.subCapital2)?.pos ?? pos(sim.subCapital2) : null, palace: sim.palace?.pos ?? pos(a.palace) };
  }
  /** Stage 41 #8: what this relocation's line is called: 国道0号 (the first), or the next special symbol of the game (A号 ...). `done` = after it was opened (the symbol just used) */
  road0Name(): string { const sim = this.sim; if (!sim?.special41) return "国道0号"; if (this.spMode === "extend" && this.spSym) return `${specialFullNameFor(this.sim, this.spSym)}の延長`; if (this.spMode === "branch" && this.spSym) { const n = nextSpecial(sim); return n ? `${specialFullNameFor(this.sim, n)}(${specialFullNameFor(this.sim, this.spSym)}の支線)` : `${specialFullNameFor(this.sim, this.spSym)}の支線`; } const sym = nextSpecial(sim) ?? "0"; return sim.jnr45 ? specialFullNameFor(sim, sym) : sym === "0" || sym === "1" ? "国道0号" : specialFullNameFor(sim, sym); }
  /** Stage 41 #8: at a relocation the player may build the next special route (a line, or a loop when the line comes back to the capital) or EXTEND one that exists */
  spMode: "new" | "extend" | "branch" = "new"; spSym: string | null = null;
  setSpMode(mode: "new" | "extend" | "branch", sym: string | null = null) { this.spMode = mode; this.spSym = sym; delete this.cerDraft.kokudo0; this.cerResetMode(); this.renderRoads(); this.buildUI(); }
  /** Issue #106: back to 描く with nothing selected (the mode is shared by every drawn line, so it is reset whenever the line being edited changes) */
  cerResetMode() { this.cerMode = "draw"; this.cerSel = null; this.cerRedraw = null; }
  road0Told = false; e22: Choice2200 | null = null; e22Pick: "capital" | "sub" | "sub2" | "palace" | null = null;
  startE22Map(role: "capital" | "sub" | "sub2" | "palace") { { const d = this.e22, pf = d?.[role === "sub" ? "sub" : role], ps = d ? (role === "capital" ? d.capitalPos : role === "sub" ? d.subPos : role === "sub2" ? d.subPos2 : d.palacePos) : null; if (pf) this.centerOnPref(pf, ps ?? null); } this.e22Pick = role; this.seatPick = null; this.r.seatPending = null; this.tool = "seatpick"; this.sheet = null; this.buildSheet(); this.buildToolbar(); this.render(); }
  endE22Map() { this.e22Pick = null; this.seatPick = null; this.r.seatPending = null; if (this.tool === "seatpick") this.tool = "view"; this.sheet = "e2200"; this.buildSheet(); this.buildToolbar(); this.render(); }
  /** 決める / 今のまま: applied to the game; a seat put on the map rebuilds the world with the new 県庁所在地 (people come from the old one, a little) and the runner goes on with it. */
  decideE2200(keep: boolean) {
    const sim = this.sim; if (!sim || sim.e2200?.state !== "pending") return; this.runner?.settle();
    if (!keep && this.e22) { this.rwSnap = JSON.stringify(sim); this.rwDraft = JSON.parse(JSON.stringify(this.e22)); void putRaw(this.saveKey + ":relocsnap", { n: sim.e2200.n, year: sim.e2200.year, json: this.rwSnap, draft: this.rwDraft }); }   // (Stage 35: kept apart from the game's own save, so 戻る works even after a reload)
    const ch = keep ? null : this.e22 ?? null, w0 = this.world, moved = apply2200(sim, ch, false, (pref) => w0?.cities.find((c) => c.pref === pref && c.kind === "capital")?.pos ?? null); this.e22 = null; closeRadio();
    if (moved) { const w = this.ensureWorld(); if (w) { adoptWorld(sim, w); if (this.runner) this.runner.w = w; if (ch && !ch.palacePos) placePalace(sim, w); } }   // (Stage 27: the world was rebuilt: the palace follows its prefecture's new 県庁所在地)
    this.sheet = null; this.rwStage = (sim.e2200?.state as string) === "road0" ? 2 : 0; this.rwSkip = false; this.buildSheet(); if ((sim.e2200?.state as string) === "road0") this.toast("特殊号線を描けます(新首都と新副首都を結ぶ。既存の道・旧道・廃道を優先して使います)");
    this.renderRoads(); this.render(); this.buildUI(); void this.persist(true);
    if ((sim.e2200?.state as string) === "done") void this.takeCheckpoint();   // (Stage 29: 今のまま ends the event here: the save after it is taken now, not when the clock next starts a year)
  }
  // ---- Stage 35: the relocation as a wizard (era/policy -> seats -> 国道0号 -> final review). The seats stage applies the choices (the road is drawn between the NEW seats), after saving a snapshot of the game as it was; 戻る from the road
  // puts that snapshot back, so nothing is lost and nothing half-applied remains. The clock stays stopped until 確定して再開. ----
  rwStage = 0; rwSkip = false; rwSnap: string | null = null; rwDraft: Choice2200 | null = null;
  rwSync() { const st = this.sim?.e2200?.state as string | undefined; if (st === "pending" && this.rwStage > 1) this.rwStage = 0; else if (st === "road0" && this.rwStage < 2) this.rwStage = 2; }   // (a reload mid-wizard: the choices before the seats stage were never applied, so that part starts again; the road stage resumes where it was)
  rwNext() { this.rwStage = 1; this.buildSheet(); }
  rwSkipRoad() { this.rwSkip = true; this.rwReview(true); }
  rwReview(skipped = false) {
    if (this.sim?.e2200?.state !== "road0") return; const d0 = this.cerDraft.kokudo0; if (!skipped && !d0?.prev.ok && !seatOnly46(d0?.prev)) { this.toast("特殊号線を描いて✓が付いてから進んでください"); return; }   // (Stage 46b: a line missing only a seat may go to the final check, where the missing seat is named)
    if (!skipped) this.rwSkip = false; this.rwStage = 3; this.tool = "view"; this.sheet = "rwreview"; this.buildSheet(); this.buildUI(); this.render();
  }
  async rwBack() {
    const st = this.sim?.e2200?.state as string | undefined;
    if (st === "pending") { this.rwStage = Math.max(0, this.rwStage - 1); this.buildSheet(); return; }
    if (st !== "road0") return;
    if (this.rwStage >= 3) { this.rwStage = 2; this.sheet = null; this.buildSheet(); this.buildUI(); this.render(); return; }
    await this.rwRollback();
  }
  /** Puts the game back as it was when the seats were decided (before the choices were applied); the draft choices are kept for editing. */
  private async rwRollback() {
    const sim = this.sim; if (!sim || sim.e2200?.state !== "road0") return; let json = this.rwSnap, draft = this.rwDraft;
    if (!json) { const raw = await getRaw(this.saveKey + ":relocsnap"); try { const j = raw ? JSON.parse(raw) : null; if (j && j.n === sim.e2200.n && j.year === sim.e2200.year && typeof j.json === "string") { json = j.json; draft = j.draft ?? null; } } catch { /* no snapshot */ } }
    if (!json) { this.toast("この状態からは遷都の選び直しができません(特殊号線を作るか、見送って確定してください)"); return; }
    this.runner?.settle(); const back = JSON.parse(json) as SimState; if (back.e2200?.state !== "pending") { this.toast("遷都の選び直しができませんでした"); return; }
    this.sim = back; this.e22 = draft; delete this.cerDraft.kokudo0; this.rwSkip = false; this.rwStage = 1; this.e22Pick = null; const w = this.ensureWorld();
    if (w && this.runner) this.runner = new SimRunner(back, w);
    this.sheet = "e2200"; this.tool = "view"; this.buildSheet(); this.renderRoads(); this.render(); this.buildUI(); void this.persist(true);
  }
  /** 確定して再開: 国道0号 is opened (or given up), the event closes, the game is saved, and the clock may run again. */
  rwConfirm() { if (!this.rwSkip && seatOnly46(this.cerDraft.kokudo0?.prev)) { this.toast(`開通できません: ${this.cerDraft.kokudo0!.prev.reasons[0]}。戻って描き足すか、見送りを選んでください`); return; } const skip = this.rwSkip || !this.cerDraft.kokudo0?.prev.ok; this.openRoad0(skip); if ((this.sim?.e2200?.state as string) === "done") { this.rwStage = 0; this.rwSkip = false; this.rwSnap = null; this.sheet = null; this.buildSheet(); this.buildUI(); } }
  /** Stage 22: 開通の儀 of 国道0号 (or none). */
  openRoad0(skip = false) {
    const sim = this.sim, w = this.world; if (!sim || !w || sim.e2200?.state !== "road0") return;
    if (skip) { close2200(sim); delete this.cerDraft.kokudo0; this.tool = "view"; this.buildUI(); this.renderRoads(); void this.persist(true); void this.takeCheckpoint(); return; }
    const d = this.cerDraft.kokudo0; if (!d?.prev.ok) return; this.runner?.settle();
    const nm = this.road0Name(), done = () => { this.spMode = "new"; this.spSym = null; };
    if ((d.prev as unknown as Preview46).p46) {   // Stage 46: the line drawn freely, opened at once (new / extension / branch)
      const p = d.prev as unknown as Preview46, b = perform46(sim, w, p); if (!b.ok || !b.routeId) { this.toast(`開通できませんでした: ${b.reason}`); return; }
      close2200(sim, { routeId: b.routeId, reusedKm: b.reusedKm, restoredKm: b.restoredKm, newKm: b.newKm, costBu: b.costBu, spurs: 0 }); delete this.cerDraft.kokudo0; this.tool = "view"; done();
      this.toast(`${specialFullNameFor(this.sim, b.sym!)}が${p.kind === "extend" ? "延長して" : ""}即日開通(新設${b.newKm}km・転用${b.reusedKm}km${b.loop ? "・環状" : ""}${b.filled.n ? `・途切れ${b.filled.n}か所を接続` : ""}${b.terminated ? `。${b.terminated}の未完成工事は打切り` : ""}${b.dropped.length ? `。つながらない${b.dropped.length}か所は開通していません` : ""})`);
      this.renderRoads(); this.buildUI(); void this.persist(true); void this.takeCheckpoint(); return;
    }
    if (sim.special41 && (d.prev as ExtPreview & { branch?: true }).branch && this.spSym) {   // Stage 44 (7): a branch: the next symbol, a route of its own from the chosen one
      const b = performBranch(sim, w, this.spSym, d.pts); const r = b.routeId ? sim.routes[b.routeId] : null; if (!b.ok || !r) { this.toast(`分岐できませんでした: ${b.reason}`); return; }
      close2200(sim, { routeId: r.id, reusedKm: 0, restoredKm: 0, newKm: b.newKm, costBu: 0, spurs: 0 }); delete this.cerDraft.kokudo0; this.tool = "view"; done(); this.toast(`${specialFullNameFor(this.sim, b.sym!)}が開通(${specialFullNameFor(this.sim, (r as typeof r & { branchOf?: string }).branchOf ?? "")}の支線・新設${b.newKm}km)`); this.renderRoads(); this.buildUI(); void this.persist(true); void this.takeCheckpoint(); return;
    }
    if (sim.special41 && (d.prev as ExtPreview).ext) {   // an extension: no new symbol, and no need for the previous route to be complete
      const x = performExtension(sim, w, d.prev as ExtPreview), r = specialRoutes(sim)[(d.prev as ExtPreview).sym]; if (!x.ok || !r) { this.toast(`延長できませんでした: ${x.reason}`); return; }
      close2200(sim, { routeId: r.id, reusedKm: x.reusedKm, restoredKm: 0, newKm: x.newKm, costBu: 0, spurs: 0 }); delete this.cerDraft.kokudo0; this.tool = "view"; done(); this.toast(`${nm}が開通(転用${x.reusedKm}km・新設${x.newKm}km${x.loop ? "・環状になりました" : ""})`); this.renderRoads(); this.buildUI(); void this.persist(true); void this.takeCheckpoint(); return;
    }
    const gate0 = sim.special41 ? canBuildNext(sim) : null; if (gate0 && !gate0.ok) { this.toast(`${gate0.reason}。延長を選ぶか、このまま見送って確定してください`); return; }
    const freeExts = (d.prev as NatPreview & { freeExts?: Vec[][] }).freeExts;
    if (freeExts) { const fr = performFree(sim, w, d.prev as NatPreview, freeExts, snapKmFor(this.r.view.zoom)); if (!fr.ok || !fr.info) { this.toast(`開通できませんでした: ${fr.reason}`); return; } done(); const info = fr.info, ext = fr.exts.reduce((t, e) => t + e.newKm, 0); close2200(sim, { ...info, newKm: info.newKm + ext }); delete this.cerDraft.kokudo0; this.tool = "view"; this.toast(`${nm}が開通(転用${info.reusedKm}km・復旧${info.restoredKm}km・新設${info.newKm + ext}km${fr.loop ? "・環状" : ""})`); this.renderRoads(); this.buildUI(); void this.persist(true); void this.takeCheckpoint(); return; }   // Stage 43 (D)
    const back = (d.prev as NatPreview & { loopBack?: Vec[] }).loopBack, lr = back ? performLoop(sim, w, d.prev as NatPreview, back) : null; if (lr && !lr.ok) { this.toast(`環状にできませんでした: ${lr.reason}`); return; }
    const info = lr ? lr.info : performRoad0(sim, w, d.prev as NatPreview); if (!info) { this.toast(`${nm}を開通できませんでした`); return; } done();
    close2200(sim, info); delete this.cerDraft.kokudo0; this.tool = "view"; this.toast(`${nm}が開通(転用${info.reusedKm}km・復旧${info.restoredKm}km・新設${info.newKm}km)`); this.renderRoads(); this.buildUI(); void this.persist(true); void this.takeCheckpoint();   // (Stage 29: the save after the event is taken as soon as 国道0号 is done)
  }
  /** Stage 21: 戻る in the map choice: back to the prefecture list, nothing changed. */
  backToSeatList() { if (this.e22Pick) { this.endE22Map(); return; } this.seatPick = null; this.r.seatPending = null; this.seatMode = "list"; if (this.tool === "seatpick") this.tool = "view"; this.buildToolbar(); this.render(); }
  cancelSeatPick() { this.seatFine = false; this.seatPick = null; this.r.seatPending = null; this.buildToolbar(); this.render(); }
  /** Back to the prefecture's 県庁所在地 for one seat. */
  resetSeatPos(which: "capital" | "sub" | "sub2" | "palace") { this.commitEdit((s) => { if (which === "capital") delete s.capitalPos; else if (which === "sub") delete s.subPos; else if (which === "sub2") delete s.subPos2; else delete s.palacePos; }); this.buildToolbar(); this.render(); }
  scaleSel(dir: number) { const id = this.bodyForTool(); this.store.commit((s) => { s.bodies[id].place.scale = Math.max(0.3, Math.min(3, s.bodies[id].place.scale * (dir > 0 ? 1.05 : 1 / 1.05))); }); }
  suggestRanges() {
    const d = derive(this.s), neRef = rotv([Math.SQRT1_2, Math.SQRT1_2], this.s.bodies.honshu.place.rot), f = axisFrame(d.parts.honshu[0], neRef);
    this.store.commit((s) => { s.ridges.sw = suggestRidge(d.parts.honshu[0], f, "sw"); s.ridges.ne = suggestRidge(d.parts.honshu[0], f, "ne"); });
  }

  // ---------- Stage 2: ceremony, clock, scenery ----------
  /** Strokes accumulate: each new one is appended (its start snapped to the previous end if close), and the whole is re-planned and previewed. */
  private finishDraw(kind: CerKind, pts: Vec[]) {
    const w = this.ensureWorld(); if (!w) return;
    if (pts.length < 2 || pathLen(pts) < 6 / this.r.view.zoom) { this.renderRoads(); return; }   // a tap or a twitch is not a stroke
    const d = this.cerDraft[kind], strokes = (d?.strokes ?? []).map((x) => x.slice()), ri = this.cerRedraw, tol = 40 / this.r.view.zoom;
    let stroke = toControlPoints(pts);
    if (ri !== null && ri < strokes.length) {
      // Stage 9: a redrawn stroke takes the old one's place and is joined to its neighbours' ends, so the rest of the line (and any strait or lake crossing in it) is kept
      const prevS = strokes[ri - 1], nextS = strokes[ri + 1];
      if (prevS) stroke = [prevS[prevS.length - 1], ...stroke]; if (nextS) stroke = [...stroke, nextS[0]];
      strokes[ri] = stroke; this.cerRedraw = null; this.cerSel = ri;
    } else {
      const last = strokes[strokes.length - 1]; if (last && dist(last[last.length - 1], stroke[0]) < tol) stroke[0] = last[last.length - 1];
      strokes.push(stroke);
    }
    this.cerCommit(kind, strokes);
    const nd = this.cerDraft[kind]; if (nd && !nd.prev.ok && !seatOnly46(nd.prev)) this.toast(nd.prev.reasons[0]);   // (Stage 46b: a line that only lacks a seat is still being drawn: no interruption)
  }
  /** One edit of the drawn 国道1号 (a stroke added, moved, deleted or redrawn): one Undo step. */
  cerCommit(kind: CerKind, strokes: Vec[][], before?: Vec[][]) {
    const d = this.cerDraft[kind] ?? { pts: [] as Vec[], prev: null as any, strokes: [] as Vec[][], past: [] as Vec[][][], redo: [] as Vec[][][] };
    d.past.push((before ?? d.strokes).map((x) => x.slice())); if (d.past.length > 60) d.past.shift(); d.redo = []; d.strokes = strokes; this.cerDraft[kind] = d; this.replanCer(kind); this.renderRoads(); this.buildUI();
  }
  cerDeleteSel(kind: CerKind) { const d = this.cerDraft[kind], i = this.cerSel; if (!d || i === null || i >= d.strokes.length) return; const next = d.strokes.filter((_, k) => k !== i).map((x) => x.slice()); this.cerSel = null; this.cerCommit(kind, next); }
  cerRedrawSel() { if (this.cerSel === null) return; this.cerRedraw = this.cerSel; this.cerMode = "draw"; this.toast("選んだ区間を描き直してください。両端は前後の区間に自動でつながります"); this.buildUI(); this.renderRoads(); }
  private replanCer(kind: CerKind) {
    const w = this.ensureWorld(), d = this.cerDraft[kind]; if (!w || !d) return;
    if (!d.strokes.length && !d.past.length && !d.redo.length) { delete this.cerDraft[kind]; this.saveCer(); return; }
    if (!d.strokes.length) { d.pts = []; d.prev = { ok: false, reasons: ["線がありません。描いてください"], cells: [], path: [], lengthKm: 0, passes: [], maxGradePct: 0, endName: "" }; this.saveCer(); return; }
    d.pts = d.strokes.flat(); const st = seatsOf(this.s);
    if (kind === "kokudo0" && this.sim?.s46) {   // Stage 46 (Issue #103): drawn freely (any order, gaps joined, overlaps / loops / branches), at least one of the capital and the sub-capitals; tried on a copy (nothing changes until 確定)
      const sim0 = this.sim, mode = this.spMode === "branch" || this.spMode === "extend" ? this.spMode : "new", p = preview46(sim0, w, d.strokes, mode, mode === "new" ? undefined : this.spSym ?? undefined);
      if (p.ok) { const c = check46(sim0, w, p); if (!c.ok) { p.ok = false; p.reasons = [c.reason]; } else { p.note = [mode === "branch" ? `${specialFullNameFor(sim0, c.sym!)}・${specialFullNameFor(sim0, this.spSym!)}の支線` : "", c.loop ? "環状になります" : "", p.note, "儀式で即日全線開通"].filter(Boolean).join("／"); } }
      d.prev = p as unknown as NatPreview; this.saveCer(); return; }
    if (kind === "kokudo0" && this.sim?.special41 && this.spMode === "branch" && this.spSym) {   // Stage 44 (7): a branch -- the next special route, starting on the chosen one (tried on a copy; the reason when it cannot be made)
      const p = previewExtension(this.sim, w, this.spSym, d.pts, { snapKm: snapKmFor(this.r.view.zoom) }); if (p.ok) { const t = applyBranch(JSON.parse(JSON.stringify(this.sim)) as SimState, w, this.spSym, d.pts); if (!t.ok) { p.ok = false; p.reasons = [t.reason]; } else p.note = `${specialFullNameFor(this.sim, t.sym!)}・${specialFullNameFor(this.sim, this.spSym)}の支線${t.crossings ? `・橋/トンネル${t.crossings}か所` : ""}`; }
      (p as ExtPreview & { branch?: true }).branch = true; d.prev = p; this.saveCer(); return; }
    if (kind === "kokudo0" && this.sim?.special41 && this.spMode === "extend" && this.spSym) {   // Stage 41 #8: an extension of an existing special route (tried on a copy: a line that breaks the one-stroke rule is refused here, with the reason)
      const p = previewExtension(this.sim, w, this.spSym, d.pts, { snapKm: snapKmFor(this.r.view.zoom) }); if (p.ok) { const c = checkExtension(this.sim, w, p); if (!c.ok) { p.ok = false; p.reasons = [c.reason]; } else p.note = c.loop ? "環状になります" : p.closes ? "路線に戻ってつながります" : ""; } d.prev = p; return; }
    if (kind === "kokudo0" && this.sim) { const sim0 = this.sim, ends = [d.pts[0], d.pts[d.pts.length - 1]].filter(Boolean), subFor = sim0.subCapital2 && ends.length ? [sim0.subCapital, sim0.subCapital2].map((p) => ({ p, c: p ? subCity(w, p) : null })).filter((x) => x.c).sort((a, b) => Math.min(...ends.map((q) => Math.hypot(a.c!.pos[0] - q[0], a.c!.pos[1] - q[1]))) - Math.min(...ends.map((q) => Math.hypot(b.c!.pos[0] - q[0], b.c!.pos[1] - q[1]))))[0]?.p : sim0.subCapital;   /* Stage 36 M3: with two sub-capitals 国道0号 runs from the capital to whichever of them the line was drawn to */
    const natOpts = { snapKm: snapKmFor(this.r.view.zoom), roadside: true, roadCells: buildIndex(this.sim, "road").roadCells }, home0 = homeCity(w, sim0.capital), sub0 = subCity(w, subFor ?? sim0.subCapital), lp = sim0.special41 && home0 && sub0 ? splitLoop(d.pts, home0.pos, sub0.pos, natOpts.snapKm) : null;
    if (lp) {   // Stage 41 #8: the line comes back to the capital: a loop (outward part as ever, the way back joined on; tried on a copy first)
      const nat = previewNational(w, lp.out, sim0.capital, subFor ?? sim0.subCapital, natOpts); if (nat.ok) { const c = checkLoop(sim0, w, nat, lp.back, natOpts.snapKm); if (!c.ok) { nat.ok = false; nat.reasons = [c.reason]; } else (nat as NatPreview & { loopBack?: Vec[] }).loopBack = lp.back; } d.prev = nat; return; }
    { const whole = previewNational(w, d.pts, this.sim.capital, subFor ?? this.sim.subCapital, natOpts); d.prev = whole;   // Stage 22: along the roads that are there
      // Stage 43 (D): the line need not begin at the capital nor end at a sub-capital -- it must PASS both (the parts outside are joined on as the same route, one stroke; tried on a copy first)
      if (!whole.ok && sim0.special41 && home0) {
        const subIds = [sim0.subCapital, sim0.subCapital2].filter((p): p is string => !!p), subPos = subIds.map((p) => subCity(w, p)?.pos).filter((p): p is Vec => !!p), fr = splitFree(d.pts, home0.pos, subPos, freePassKm(natOpts.snapKm));
        if (fr.reason) { whole.reasons = [fr.reason]; return; }
        const nat = previewNational(w, fr.mid, sim0.capital, subIds[fr.sub] ?? sim0.subCapital, natOpts); if (!nat.ok) { d.prev = nat; return; }
        const c = checkFree(sim0, w, nat, fr.exts, natOpts.snapKm); if (!c.ok) { nat.ok = false; nat.reasons = [c.reason]; } else { const x = nat as NatPreview & { freeExts?: Vec[][]; note?: string }; x.freeExts = fr.exts; x.lengthKm += c.exts.reduce((t, e) => t + e.newKm + e.reusedKm, 0); x.note = c.loop ? "環状になります" : fr.exts.length ? "首都・副首都の外側の区間も同じ路線になります" : ""; }
        d.prev = nat;
      }
      return; } }
    if (kind === "kokudo1" && this.freeOpening()) { d.prev = previewOpening46(w, this.openingSeats(), d.strokes) as unknown as NatPreview; this.saveCer(); return; }   // Stage 46b: the opening line drawn freely (begun / ended anywhere), judged at the end
    d.prev = this.real ? previewNational(w, d.pts, st.capital, st.sub, { snapKm: snapKmFor(this.r.view.zoom), roadside: true }) : previewCeremony(w, kind, d.pts, this.s.capital); this.saveCer();
  }
  cerUndo(kind: CerKind) { const d = this.cerDraft[kind]; if (!d || !d.past.length) return; d.redo.push(d.strokes); d.strokes = d.past.pop()!; this.cerSel = null; this.replanCer(kind); this.renderRoads(); this.buildUI(); }
  cerRedo(kind: CerKind) { const d = this.cerDraft[kind]; if (!d || !d.redo.length) return; d.past.push(d.strokes); d.strokes = d.redo.pop()!; this.cerSel = null; this.replanCer(kind); this.renderRoads(); this.buildUI(); }
  cerRestart(kind: CerKind) { delete this.cerDraft[kind]; this.cerResetMode(); this.saveCer(); this.renderRoads(); this.buildUI(); }
  /** A ceremony in progress survives a reload (strokes only; the preview is recomputed from them). */
  saveCer() { try { const o: Record<string, { strokes: Vec[][]; past: Vec[][][]; future: Vec[][][] }> = {}; for (const k of ["kokudo1", "fudo1"] as CerKind[]) { const d = this.cerDraft[k]; if (d) o[k] = { strokes: d.strokes, past: d.past.slice(-30), future: d.redo.slice(-30) }; } if (Object.keys(o).length) localStorage.setItem(lsKey("cer"), JSON.stringify(o)); else localStorage.removeItem(lsKey("cer")); } catch { /* ignore */ } }
  private restoreCer() {
    if (this.sim || Object.keys(this.cerDraft).length) return; const w = this.ensureWorld(); if (!w) return;
    try {
      const o = JSON.parse(localStorage.getItem(lsKey("cer")) || "{}"), okPt = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "number" && Number.isFinite(x)), okS = (s: unknown): s is Vec[] => Array.isArray(s) && s.length >= 2 && s.length < 5000 && s.every(okPt);
      for (const k of (this.real ? ["kokudo1"] : ["kokudo1", "fudo1"]) as CerKind[]) { const e = o[k]; if (!e || !Array.isArray(e.strokes)) continue; const strokes = e.strokes.filter(okS), snaps = (x: unknown) => (Array.isArray(x) ? x : []).filter((sn: unknown) => Array.isArray(sn) && sn.every(okS)) as Vec[][][];
        // older drafts kept a redo list of single strokes; each becomes one future snapshot (the strokes plus it)
        const legacy: Vec[][] = Array.isArray(e.redo) ? e.redo.filter(okS) : [], redo = Array.isArray(e.future) ? snaps(e.future) : legacy.map((_: Vec[], i: number) => [...strokes, ...legacy.slice(i).reverse()]), past = snaps(e.past);
        if (!strokes.length) continue; this.cerDraft[k] = { pts: [], prev: null as any, strokes, past: past.length ? past : strokes.map((_: Vec[], i: number) => strokes.slice(0, i)), redo }; this.replanCer(k); }
    } catch { /* ignore */ }
  }
  /** Stage 46b: a new 1800 game's opening line (国道1号 / 国鉄1号線) follows the Stage 46 drawing rules: begun and ended anywhere; the seats are judged only at the end. */
  freeOpening(): boolean { return this.real && START_1800; }
  private openingSeats(): OpeningSeats46 { const st = seatsOf(this.s), pp = palaceWorld(this.s); return { capital: st.capital, sub: st.sub, ...(st.sub2 ? { sub2: st.sub2 } : {}), palace: { pref: st.palace, pos: pp ?? [0, 0] }, rail: this.era86.stance === "shoka", startYear: START_YEAR_1800 }; }
  /** The status line of a freely drawn special line: ✓ when it can open; while only the seats are missing, progress (not an error) -- the drawing is not interrupted. */
  private p46Status(prev: unknown, name: string): { cls: string; text: string } | null {
    const p = prev as Preview46 | null; if (!p?.p46) return null;
    const extra = p.note.split("。").filter((x) => x && x !== p.seats.text).join("／");
    if (p.ok) return { cls: "okc", text: `✓ ${name}: 約${p.lengthKm}km／${p.seats.text}${extra ? `／${extra}` : ""}` };
    if (seatOnly46(p)) return { cls: "", text: `描画中 ${name}: 約${p.lengthKm}km／首都${p.seats.capital ? "✓" : "未"}・副首都${p.seats.sub || p.seats.sub2 ? "✓" : "未"}(起点・終点は自由。描き終えたら判定します)` };
    return null;
  }
  cerReady() { return this.real ? !!this.cerDraft.kokudo1?.prev.ok : !!(this.cerDraft.kokudo1?.prev.ok && this.cerDraft.fudo1?.prev.ok); }
  async doCeremony() {
    const w = this.ensureWorld(), k = this.cerDraft.kokudo1?.prev, f = this.cerDraft.fudo1?.prev;
    if (!w || !this.terrain || !k?.ok || (!this.real && !f?.ok) || !this.s.finalized || this.sim || this.building) return;
    const seats = seatsOf(this.s), palacePos = palaceWorld(this.s);
    this.building = 0.01; this.status(); this.buildUI();
    // the 1950 network is generated in slices (a single long task froze phones); the UI shows progress and stays responsive
    const gen = createSimGen(w, mapStateHash(this.s), this.terrain.hash, this.s.seed, this.real ? { stage3: true, firstEra: this.firstEra, ...(START_1800 ? { era86: { ...this.era86 } } : {}), capital: seats.capital, subCapital: seats.sub, palace: { pref: seats.palace, pos: palacePos ?? [0, 0] }, ...(this.s.capitalPos ? { capitalPos: this.s.capitalPos } : {}), ...(this.s.subPos ? { subPos: this.s.subPos } : {}), ...(this.s.subCapital2 ? { subCapital2: this.s.subCapital2, ...(this.s.subPos2 ? { subPos2: this.s.subPos2 } : {}) } : {}), ...(w.moveSpec ? { moves: w.moveSpec } : {}), ...(START_1800 ? { start1800: true } : {}), align47: true, align48: true } : {}); let sim: SimState | null = null;
    while (!sim) {
      const t0 = performance.now();
      while (performance.now() - t0 < 10) { const r = gen.next(); if (r.done) { sim = r.value; break; } this.building = Math.max(this.building, r.value); }
      this.status(); await new Promise((res) => setTimeout(res, 0));
    }
    this.building = 0;
    if ((k as unknown as Preview46).p46) {   // Stage 46b: planned again on the real network, from the strokes as drawn
      const b = performOpening46(sim, w, this.cerDraft.kokudo1!.strokes); if (!b.ok) { this.toast(`開通の儀を行えませんでした: ${b.reason}`); this.buildUI(); return; }
    } else if (!(this.real ? performNational(sim, w, k as NatPreview) : performCeremony(sim, w, k, f!))) { this.toast("開通の儀を行えませんでした"); this.buildUI(); return; }
    // Stage 10: route-number signs start OFF once the roads exist, unless the player has already chosen (a stored OFF in an older save is kept as it is)
    if (!this.s.layersSet?.includes("signs") && this.s.layers.signs) this.store.set((s) => { s.layers.signs = false; });
    ensureIdentity(sim); sim.speed = 1; this.sim = sim; this.saveLocked = false; this.runner = new SimRunner(sim, w); this.cerDraft = {}; this.saveCer(); this.tool = "view"; this.cerResetMode(); this.acc = 0; this.lastTick = performance.now();
    this.persist(); this.toast("開通の儀を終えました。時間が動き始めます"); this.onChange();
  }
  /** Stage 11: delete the selected stroke of a range (one Undo step), as 区間を消す does for the 国道1号. */
  ridgeDeleteSel() { const sel = this.ridgeSel; if (!sel) return; this.ridgeSel = null; this.commitEdit((s) => removeRidgeStroke(s, sel.key, sel.si)); this.buildToolbar(); this.render(); }
  /** Stage 11: redraw the selected stroke: the next stroke drawn replaces it, its ends snapped to the old ends when they are close (so it joins what it joined before). */
  ridgeRedrawSel() { const sel = this.ridgeSel; if (!sel) return; this.ridgeRedraw = { ...sel }; this.ridgeSel = null; this.tool = sel.key === "ne" ? "ridge-ne" : "ridge-sw"; this.pending = null; this.toast("選んだ区間を描き直してください。両端は元の線の端につながります"); this.buildToolbar(); this.render(); }
  /** Centre the map on a route (from the ledger) and highlight its longest section. */
  focusRoute(routeId: string) {
    const sim = this.sim, w = this.world, r = sim?.routes[routeId]; if (!sim || !w || !r) return;
    const es = r.edges.map((x) => sim.edges[x.edgeId]).filter(Boolean); if (!es.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const e of es) for (const p of edgePoints(w, sim, e)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const { w: sw, h: sh } = this.r.size, zoom = Math.min(2.5, Math.max(0.3, 0.8 * Math.min(sw / (x1 - x0 + 40), (sh * 0.45) / (y1 - y0 + 40))));
    this.selEdge = es.sort((p, q) => q.lengthKm - p.lengthKm)[0].id; this.r.setView({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 - (sh * 0.2) / zoom, zoom }); this.renderRoads();
  }
  /** The player chose an era name at a kaigen. */
  chooseKaigen(idx: number, stance?: EraKey) { const sim = this.sim; if (!sim?.kaigen?.pending) return; const e = settleKaigen(sim, idx, false, stance); this.sheet = null; this.afterPolicy(); if (e) this.toast(`${e.name}元年になりました`); this.buildUI(); }
  afterPolicy() { this.lastTick = performance.now(); this.acc = 0; this.persist(true); this.renderRoads(); this.status(); this.buildSheet(); }
  /** Test/debug hook: advance synchronously (the normal clock is slower than a test can wait). */
  ffYears(n: number) { if (!this.sim || !this.world) return; this.runner?.settle(); advance(this.sim, this.world, 12 * n); this.renderRoads(); this.status(); this.buildUI(); }
  /** Issue #88-4: 「10年ごと」 -- faster than x20. Every month is still computed in full, in the same order (the same game as at any other speed: nothing is approximated); what is left out is the waiting and the redrawing between decades.
   *  It stops by itself wherever the game waits for the player (a policy window, an era change, a relocation -- in the automatic modes those are decided as always and kept as 判断直前 save points) and goes on after the choice. Not saved with the game: a reload starts at x20. */
  turbo = false; turboMonths = 0; private lastTurboDraw = 0; /** Issue #92 (A): the pending decision the sheet last showed */ private shownPending = "";
  setTurbo(on: boolean) { if (!this.sim) return; this.turbo = on; if (!on) this.r.setQuiet(false); if (on && this.sim.speed === 0) this.sim.speed = 20; this.acc = 0; this.lastTick = performance.now(); this.buildUI(); }
  setSpeed(n: 0 | 1 | 5 | 20) { if (!this.sim) return; this.turbo = false; this.r.setQuiet(false); this.sim.speed = n; this.acc = 0; this.lastTick = performance.now(); this.persist(); this.buildUI(); }
  /** Real-time clock: only while this page is visible. Tab hidden or app closed = no simulation; return = capped catch-up. */
  tickClock(frameTime = performance.now()) {
    const now = frameTime, sim = this.sim, w = this.world, run = this.runner;
    if (run && !run.gate) run.gate = (sm) => checkpointDue(sm) !== null;   // Stage 26: the clock stops at a year boundary that owes a checkpoint
    this.rwSync();
    if (sim?.e2200?.state === "pending" && this.sheet !== "e2200" && !this.e22Pick && !document.getElementById("rw-root")) { this.sheet = "e2200"; this.buildSheet(); this.status(); this.toast(`${sim.e2200.year}年: 遷都と復興の時です(時間は止まっています)`); this.road0Told = false; }
    else if (sim?.e2200?.state === "road0" && !this.road0Told) { this.road0Told = true; this.toast("特殊号線を描いて開通させるか、見送るかを選んでください(時間は止まっています)"); }   // Stage 24: choosing the era and seats is not the end of the event
    else if (sim?.kaigen?.pending && (this.sheet !== "kaigen" || this.shownPending !== "k" + sim.kaigen.pending.year)) { this.shownPending = "k" + sim.kaigen.pending.year; this.sheet = "kaigen"; this.buildSheet(); this.toast("改元の時です。元号を選んでください(時間は止まっています)"); }
    else if (sim?.policy?.pending && (this.sheet !== "policy" || this.shownPending !== "p" + sim.policy.pending.year)) { this.shownPending = "p" + sim.policy.pending.year; this.sheet = "policy"; this.buildSheet(); this.toast("10年ごとの政策介入の機会です(時間は止まっています)"); }   // Issue #92 (A): the window opens at once even when the 介入 sheet was already on screen (switching to 介入優先 is done there) -- before, the sheet kept its old page and nothing seemed to happen until it was tapped again
    if (sim && (sim.kaigen?.pending || sim.e2200?.state === "pending") && !this.cpBusy && !this.catching && checkpointDue(sim)) void this.takeCheckpoint();   // Stage 45: an era change or a relocation has just opened: the save point is taken now, before anything is chosen
    if (!sim || !w || !run || !sim.ceremonyDone || sim.speed === 0 || document.hidden || this.catching || this.s.step < 5 || sim.policy?.pending || sim.kaigen?.pending || waiting2200(sim)) { this.lastTick = now; this.r.setQuiet(false); return; }   // (Stage 43: whenever the game waits, the map is drawn live again)
    if (run.waiting) { this.lastTick = now; if (!this.cpBusy) void this.takeCheckpoint(); return; }
    const dt = Math.min(250, Math.max(0, now - this.lastTick)); this.lastTick = now;
    if (this.turbo) this.r.setQuiet(true);   // Stage 43 (C): while the decade mode runs, the map is drawn only when it changes
    if (this.turbo) {   // Issue #88-4: the decade mode -- the same months, computed as fast as the phone allows (no pacing by the clock), the map redrawn only at each decade
      run.request(120, 120); const d0 = Math.floor(yearOf(sim) / 10), doneT = run.pump(TURBO_BUDGET_MS); if (run.waiting && !this.cpBusy) void this.takeCheckpoint(); this.turboMonths += doneT; run.dropped = 0; this.behind = false;
      if (doneT > 0 && (Math.floor(yearOf(sim) / 10) !== d0 || now - this.lastTurboDraw > 2500 || sim.policy?.pending || sim.kaigen?.pending || waiting2200(sim))) { this.lastTurboDraw = now; this.lastRoads = 0; this.lastHud = 0; this.afterTick(now); this.r.kick(); }
      return;
    }
    this.acc += dt * sim.speed; const n = Math.floor(this.acc / MS_PER_MONTH_X1);
    if (n > 0) { this.acc -= n * MS_PER_MONTH_X1; run.request(n); }
    // at most ~8 ms of simulation per frame: the page stays smooth and the clock simply falls behind on a slow phone
    const done = run.pump(8); if (run.waiting && !this.cpBusy) void this.takeCheckpoint(); this.behind = run.dropped > 0 && run.pending >= 20; if (run.pending < 3) run.dropped = 0;
    // a device that cannot keep up for a long stretch switches itself to the light drawing (and says so)
    this.slowTicks = this.behind ? this.slowTicks + 1 : Math.max(0, this.slowTicks - 2);
    if (this.real && !this.lite && this.slowTicks > 1800) { this.setLite(true); this.toast("端末の処理が追いつかないため、軽量表示に切り替えました(レイヤーで戻せます)"); }
    if (done > 0) this.afterTick(now);
  }
  cpBusy = false; private costRoads = 0; private costHud = 0;
  /** Stage 41: the game is about to take a decision by itself (era change / policy window / relocation in an automatic mode): keep the game as it stands with the decision still open (decision41.ts). Writes go one at a time and never while a checkpoint is being written; a failure is announced and the game goes on. */
  private decQueue: Promise<void> = Promise.resolve();
  keepDecisionPoint(d: DecisionPoint) {
    const live = this.sim; if (!live) return; ensureIdentity(live); const copy = d.sim; copy.wid = live.wid; copy.tl = live.tl; if (live.anc) copy.anc = [...live.anc]; else delete copy.anc;
    const json = JSON.stringify(makeSave(this.s, copy)), st = seatsOf(this.s), meta = { capital: seatPrefName(live.capital ?? st.capital), sub: seatPrefName(live.subCapital ?? st.sub), id: identityOf(live) };
    this.decQueue = this.decQueue.then(async () => {
      while (this.cpBusy) await new Promise((r) => setTimeout(r, 60)); this.cpBusy = true;
      try { const r = await writeCheckpoint(idbCpStore, json, { kind: "decision", year: d.year, dk: d.kind }, meta); if (!r.ok) this.toast(`判断直前のセーブポイントを作れませんでした(${r.error})。ゲームはこのまま続けられます`); else if (this.sheet === "menu") this.buildSheet(); }
      catch (e) { this.toast(`判断直前のセーブポイントを作れませんでした(${e instanceof Error ? e.message : "不明"})。ゲームはこのまま続けられます`); }
      finally { this.cpBusy = false; }
    });
  }
  /** Stage 26: the clock has stopped at a year boundary that owes a checkpoint: write it (a failure is announced and the game goes on; the previous checkpoints are never touched by a failed write). */
  async takeCheckpoint() {
    const sim = this.sim, run = this.runner; if (!sim || !run) return; const due = checkpointDue(sim);
    if (!due || this.cpBusy) { run.waiting = false; return; }
    this.cpBusy = true;
    try {
      ensureIdentity(sim); markCheckpoint(sim, due); sim.lastWallMs = Date.now(); const json = JSON.stringify(makeSave(this.s, sim)), st = seatsOf(this.s);   // (serialised in the same breath as the marking)
      const r = await writeCheckpoint(idbCpStore, json, due, { capital: seatPrefName(sim.capital ?? st.capital), sub: seatPrefName(sim.subCapital ?? st.sub), id: identityOf(sim) });
      this.toast(r.ok ? `${due.year}年の自動セーブポイントを作りました${due.kind === "reloc" ? (due.pre ? "(遷都の直前。読み込むと選び直せます)" : "(遷都の直後)") : due.dk === "kaigen" ? "(改元の直前。読み込むと選び直せます)" : ""}` : `自動セーブポイントを作れませんでした(${r.error})。ゲームはこのまま続けられます`);
      if (this.sheet === "menu") this.buildSheet();
    } catch (e) { this.toast(`自動セーブポイントを作れませんでした(${e instanceof Error ? e.message : "不明"})。ゲームはこのまま続けられます`); }
    finally { this.cpBusy = false; run.waiting = false; this.lastTick = performance.now(); this.acc = 0; }
  }
  private afterTick(now = performance.now()) {
    // Stage 26: the redraw and the status line wait longer the more they cost (the network grows with the years: ~1500 edges in 1960, ~2700 by 2250), so each stays about a tenth of the time whatever the era
    if (now - this.lastRoads > (this.lite ? 1200 : Math.min(1500, Math.max(450, this.costRoads * 8)))) { this.lastRoads = now; const t0 = performance.now(); this.renderRoads(); this.costRoads = performance.now() - t0; }   // redrawing the road layer is the costly part: ~2 Hz is plenty
    if (this.nightBtn) this.nightBtn.hidden = !this.sim; if (this.night) this.updateNight();
    if (now - this.lastHud > Math.min(1500, Math.max(500, this.costHud * 20))) { this.lastHud = now; const t0 = performance.now(); this.status(); if (this.sheet === "history" || this.sheet === "roads") this.buildSheet(); this.costHud = performance.now() - t0; }
    if (now - this.lastPersist > 10000) this.persist();
  }
  async catchUp(elapsedMs: number) {
    const sim = this.sim, run = this.runner; if (!sim || !run || !sim.ceremonyDone) return;
    const plan = planCatchUp(elapsedMs, sim.speed); if (plan.months <= 0 && plan.skipped <= 0) return;
    this.catching = true; const target = sim.month + plan.months; if (sim.policy) sim.policy.away = true;
    while (sim.month < target) {
      if (sim.policy?.pending || sim.kaigen?.pending || waiting2200(sim)) break;
      run.request(Math.min(24, target - sim.month - run.pending)); run.pump(12); if (run.waiting) await this.takeCheckpoint();
      this.catchInfo = `放置分を計算中 ${Math.floor((plan.months - (target - sim.month)) / 12)}/${Math.floor(plan.months / 12)}年`; this.status();
      await new Promise((r) => setTimeout(r, 0));
    }
    run.settle(); if (sim.policy) sim.policy.away = false; noteSkipped(sim, plan.skipped, skippedWallMsOf(elapsedMs, plan)); this.catching = false; this.catchInfo = ""; this.lastTick = performance.now(); this.acc = 0;
    if (plan.skipped) this.toast(`放置が長いため、約${(skippedWallMsOf(elapsedMs, plan) / 3600000).toFixed(1)}時間分(実時間)の計算を省略しました`);
    this.renderRoads(); this.status(); this.persist();
  }
  onVisibility() {
    if (document.hidden) { this.hiddenAt = Date.now(); this.persist(true); this.markClean(); return; }
    try { localStorage.setItem(lsKey("run"), String(Date.now())); } catch { /* ignore */ }
    if (this.sim && this.hiddenAt) { const away = Date.now() - this.hiddenAt; this.hiddenAt = 0; void this.catchUp(away); }
  }
  /** Tap a road: show what it is and why it changed (designation, nickname, standard, demand split, old/new road, history). */
  whyAt(world: Vec) {
    const w = this.ensureWorld(), sim = this.sim; if (!w || !sim) return;
    let best: { id: string; d: number } | null = null;
    for (const e of Object.values(sim.edges)) { const pts = edgePoints(w, sim, e); for (let i = 0; i + 1 < pts.length; i++) { const d = pointSegDist(world, pts[i], pts[i + 1]); if (!best || d < best.d) best = { id: e.id, d }; } }
    if (!best || best.d > 16 / this.r.view.zoom) { this.selEdge = null; this.renderRoads(); this.toast("近くに道路がありません"); return; }
    this.selEdge = best.id; this.renderRoads(); this.sheet = "why"; this.buildSheet();
  }
  pickScenery(world: Vec) {
    const w = this.ensureWorld(); if (!w || !this.sim || !this.terrain) return;
    const g = new GeoMap(this.s, this.terrain).toGeo(world); this.pin = world;
    this.scenery = exportScenery(this.sim, w, world, g); this.renderRoads(); this.sheet = "scenery"; this.buildSheet();
  }

  // ---------- UI ----------
  bindStatic() {
    $("btn-prev").onclick = () => this.go(this.s.step - 1);
    $("btn-next").onclick = () => { if (this.canAdvance()) this.go(this.s.step + 1); else { this.openSheet("issues"); this.toast("不正を直すと次の工程へ進めます"); } };
    $("btn-undo").onclick = () => { if (!this.store.undo()) this.toast("取り消せる操作がありません"); };
    $("btn-redo").onclick = () => this.store.redo();
    $("btn-fit").onclick = () => { this.r.fit(this.s); };
    if (this.real) this.buildRealDock(); else document.querySelectorAll<HTMLButtonElement>("#dock [data-sheet]").forEach((b) => (b.onclick = () => this.openSheet(b.dataset.sheet!)));
    $("sheet-close").onclick = () => this.openSheet(null);
    $("city-card-close").onclick = () => this.hideCityCard();
  }
  setLite(on: boolean) { this.lite = on; this.slowTicks = 0; try { localStorage.setItem(lsKey("lite"), on ? "1" : "0"); } catch { /* ignore */ } this.renderRoads(); this.buildSheet(); }
  saveUi() { try { localStorage.setItem(lsKey("ui"), JSON.stringify({ hide: [...this.hide], names: this.names, legendOpen: this.legendOpen, legendShown: this.legendShown, legendSide: this.legendSide, layerOpen: [...this.layerOpen] })); } catch { /* ignore */ } }
  /** Legend filters are display-only: they never touch the simulation. */
  toggleHide(key: string) { if (this.hide.has(key)) this.hide.delete(key); else this.hide.add(key); this.saveUi(); this.renderRoads(); this.buildSheet(); }
  /** Stage 11: which map is shown -- the road map or the terrain map -- is chosen in the settings, kept with the game (`bg`), and restored on load. `keep` = false for the temporary switch while a range is edited. */
  setBg(bg: "terrain" | "roadmap", keep = true) { this.bg = bg; if (keep) { try { localStorage.setItem(lsKey("bg"), bg); } catch { /* ignore */ } if (this.s.bg !== bg) this.store.set((s) => { s.bg = bg; }); } this.r.setBg(bg); this.buildToolbar(); }
  /** Stage 3 dock: the observation tools get their own buttons (the old dock's 検証/取消/やり直し make no sense on a fixed real map). */
  private buildRealDock() {
    const dock = $("dock"), fit = $("btn-fit");   // the old buttons stay in the DOM (other code reads them) but are hidden
    for (const b of Array.from(dock.children)) if (b !== fit) (b as HTMLElement).hidden = true;
    for (const [id, label] of [["layers", "レイヤー"], ["timeline", "年表"], ["ledger", "路線帳"], ["atlas", "都市"], ["policy", "介入"], ["menu", "保存"]] as [string, string][]) dock.insertBefore(h("button", { id: "dock-" + id, onclick: () => this.openSheet(id) }, label), fit);
  }
  // ---- Stage 23: the line chosen in the ledger / number list, drawn in its own colour ----
  sheetKey = ""; hl: HlTarget | null = null; hlList: HlTarget[] = []; ledgerMini = false;
  /** Choose a line (or let go of it when it is the one already chosen). The ledger shrinks to a bar while one is chosen. Nothing in the game changes. */
  toggleHl(t: HlTarget, list?: HlTarget[]) { if (list) this.hlList = list; if (this.hl?.id === t.id) { this.clearHl(); return; } this.hl = t; this.ledgerMini = true; this.buildSheet(); this.fitHl(); this.renderRoads(); }
  /** Move and zoom the map to the chosen line: its east-west width about 80% of the free width (all of it if it is taller than that allows), in the part of the screen the small window and the legend leave free. */
  fitHl() {
    const sim = this.sim, w = this.world, t = this.hl; if (!sim || !w || !t) return; const b = hlBounds(sim, w, t); if (!b) return;
    const { w: sw, h: sh } = this.r.size, st = document.getElementById("status")?.getBoundingClientRect(), sheet = document.getElementById("sheet"), sb = sheet && !sheet.hidden ? sheet.getBoundingClientRect() : null, lg = this.legendInset();
    const top = Math.max(0, Math.min(sh * 0.35, (st?.bottom ?? 0) + 6)), bottom = sb ? Math.max(top + 120, sb.top - 6) : sh - 70, x = lg.left, wd = sw - lg.left - lg.right;
    this.r.setView(fitView(b, { x, y: top, w: Math.max(80, wd), h: bottom - top }, { w: sw, h: sh }));
  }
  /** The width the vertical legend takes from the left / right edge of the map (0 when it is not shown). */
  legendInset(): { left: number; right: number } { const el = document.getElementById("legend-side"); if (!el || el.hidden) return { left: 0, right: 0 }; const r = el.getBoundingClientRect(), left = this.legendSide === "left"; return { left: left ? r.width : 0, right: left ? 0 : r.width }; }
  legendSide: "left" | "right" = "right"; legendShown = false; private legendEl: HTMLElement | null = null;
  /** Stage 24: the vertical legend strip on the map's left or right edge (display only; the choice of side and whether it is shown are kept with the other display settings). */
  setLegendShown(v: boolean) { this.legendShown = v; this.saveUi(); this.drawLegendStrip(); this.buildToolbar(); }
  drawLegendStrip() {
    this.legendEl?.remove(); this.legendEl = null; if (!this.legendShown || !this.real || this.s.step < 5) return;
    const el = buildLegendStrip({ side: this.legendSide, swap: () => { this.legendSide = this.legendSide === "left" ? "right" : "left"; this.saveUi(); this.drawLegendStrip(); if (this.hl) this.fitHl(); }, close: () => this.setLegendShown(false), filters: () => this.openSheet("legend") });
    document.body.append(el); this.legendEl = el; this.placeLegend();
  }
  /** Between the status pills and the control panel at the bottom (measured: both change height). */
  placeLegend() { const el = this.legendEl; if (!el) return; const st = document.getElementById("status")?.getBoundingClientRect(), tw = document.getElementById("tools-wrap")?.getBoundingClientRect(); el.style.top = Math.round((st?.bottom ?? 120) + 4) + "px"; el.style.bottom = Math.round(window.innerHeight - (tw?.top ?? window.innerHeight - 200) + 4) + "px"; }
  clearHl(redraw = true) { if (!this.hl && !this.ledgerMini) return; this.hl = null; this.ledgerMini = false; if (redraw) { this.renderRoads(); this.buildSheet(); } }
  stepHl(dir: 1 | -1) { const l = this.hlList; if (!this.hl || !l.length) return; const i = l.findIndex((x) => x.id === this.hl!.id), n = l[i < 0 ? (dir > 0 ? 0 : l.length - 1) : (i + dir + l.length) % l.length]; this.hl = n; this.renderRoads(); this.buildSheet(); }
  openSheet(name: string | null) { this.hideCityCard(); if (this.hl && name !== "ledger") this.clearHl(false); this.sheet = this.sheet === name ? null : name; this.buildSheet(); this.renderRoads(); }
  buildUI() {
    const i = this.s.step;
    $("step-title").textContent = this.real ? (this.sim ? "酷道・腐道・未成線" : "酷道・腐道・未成線 — 開通の儀") : `${STEP_LABELS[this.stepId]}  (${i + 1}/${STEPS.length})`;
    ($("btn-prev") as HTMLButtonElement).disabled = i === 0;
    ($("btn-next") as HTMLButtonElement).disabled = i >= STEPS.length - 1;
    ($("btn-undo") as HTMLButtonElement).disabled = !this.store.canUndo; ($("btn-redo") as HTMLButtonElement).disabled = !this.store.canRedo;
    this.status(); this.buildToolbar(); this.buildSheet();
  }
  private tbtn(label: string, on: boolean, f: () => void, id?: string, mark = true) { return h("button", { id, type: "button", class: on ? "mode on" : "mode", "aria-pressed": on ? "true" : "false", onclick: f }, on && mark ? "✓ " + label : label); }
  /** Stage 38 (F): 台帳's 「なぜ?」 -- the same tool as before: the sheet is put away so the map can be tapped, and pressing it again stops it. */
  startWhy() { if (this.tool !== "why") this.openSheet(null); this.setTool("why"); }
  isWhyOn() { return this.tool === "why"; }
  private setTool(t: Tool) {
    if (this.setupTab && t !== "seatpick") { this.setupTab = null; this.seatMode = null; this.seatPick = null; this.r.seatPending = null; }   // choosing another tool folds the setup panel away
    const was = this.tool; this.tool = this.tool === t ? "view" : t; this.pending = null;
    if (this.tool !== was) this.cerResetMode();   // Issue #106: a line's edit mode (点を動かす / 区間を選ぶ) never carries over to another tool or line -- every line starts in 描く
    if (this.tool !== "create") { this.createPick = null; this.createFine = false; this.creationSel = null; }
    if (this.tool !== "ridge-pick") this.ridgeSel = null; if (this.ridgeRedraw && !(this.tool === (this.ridgeRedraw.key === "ne" ? "ridge-ne" : "ridge-sw"))) this.ridgeRedraw = null;
    // Stage 11: the drawn ranges are shown on the terrain map only; editing them from the road map switches to the terrain map for the duration and switches back afterwards
    if (isRidgeTool(this.tool) && this.bg === "roadmap") { this.bgBeforeRidge = "roadmap"; this.setBg("terrain", false); this.toast("山脈の編集は地形図で行います(終わると道路図に戻ります)"); }
    else if (!isRidgeTool(this.tool) && this.bgBeforeRidge) { const b = this.bgBeforeRidge; this.bgBeforeRidge = null; this.setBg(b, false); }
    // Stage 10: choosing 北 / 南 for the first time takes the real Alps of that side out of the DEM (one Undo step brings them back; the other side is left alone)
    if ((this.tool === "ridge-ne" || this.tool === "ridge-sw") && !this.sim && !this.pendingSim) { const key = this.tool === "ridge-ne" ? "ne" : "sw"; if (!this.s.alpsRemoved?.[key] && this.commitEdit((s) => { s.alpsRemoved = { ...s.alpsRemoved, [key]: true }; })) this.toast(`${key === "ne" ? "北アルプス(飛騨山脈)" : "南アルプス(赤石山脈)"}の元の山体を地形から取り除きました。描いた山脈だけが障壁になります(元に戻すで復元)`); }
    this.buildToolbar(); this.render();
  }
  /** Stage 22: the list window lives on <body>; it stays only while the toolbar that owns it asks for it. */
  eraOpen = false; private radioShown = false;
  /** Stage 30A: the mountain range being edited (null = none) and whether the pick list is open */
  rangeSel: string | null = null; rangeListOpen = false;
  buildToolbar() { this.radioShown = false; this.buildToolbarInner(); if (!this.radioShown) closeRadio(); requestAnimationFrame(() => (this.legendEl ? this.placeLegend() : this.legendShown ? this.drawLegendStrip() : undefined)); }
  private buildToolbarInner() {
    this.foldChip = null;
    $("toolbar").classList.remove("folded"); $("tools-wrap").classList.remove("folded");   // (Stage 43: only the running game's speed panel folds; set again below when it does)
    if (this.sim && this.e22Pick) {   // Stage 22: choosing a 2200 seat on the map (the same tap, hint and 決定 / 取り消し / 戻る as at the start)
      const tb0 = $("toolbar"); tb0.replaceChildren(); const p = this.seatPick, label = { capital: "首都", sub: "副首都", sub2: "副首都(2か所目)", palace: "皇居" }[this.e22Pick];
      tb0.append(...this.seatPickPanel(label, "2200年の", () => this.endE22Map()), this.bgSwitch("e22-pick-bg"));
      return;
    }
    const tb = $("toolbar"); tb.replaceChildren(); tb.classList.remove("compact"); const st = this.stepId;
    const TOOL_NAMES: Record<Tool, string> = { create: "新規: 平地に山か湖を作る", range: "山脈: 一覧か地図で選んで、増強・減衰", seatpick: "首都・副首都・皇居の位置: 地図をタップ", "cer-kokudo1": `${this.firstLineName()}を描く`, "cer-fudo1": "府道1号を描く", "cer-kokudo0": `${this.road0Name()}を描く`, pick: "風景JSON: 地点を選ぶ", why: "なぜ変化したか: 道路をタップ", view: "表示(パン・ズームのみ)", pull: "引っ張る", bulge: "膨らます", dent: "凹ます", move: "移動", feature: "琵琶湖/富士山の移動", "ridge-sw": "南西の山脈を描く", "ridge-ne": "北東の山脈を描く", "ridge-edit": "山脈の点を動かす", "ridge-pick": "山脈の区間を選ぶ" };
    if (this.store.locked && (st === "honshu" || st === "islands" || st === "features")) {
      tb.append(h("div", { id: "lock-banner", role: "status" }, "🔒 地図は最終確定済みのためロック中(閲覧のみ)"), h("button", { id: "unlock-map", type: "button", onclick: () => this.unlockMap() }, "ロックを解除して編集"));
      return;
    }
    if (st === "roads") { this.buildRoadToolbar(tb, TOOL_NAMES); return; }
    if (st === "honshu" || st === "islands" || st === "features") {
      const tgt = st === "islands" ? `／対象: ${ISLAND_LABEL[this.activeBody]}` : st === "honshu" ? "／対象: 本州" : "";
      tb.append(h("div", { id: "mode-label", role: "status", "aria-live": "polite", "data-tool": this.tool }, `選択中: ${TOOL_NAMES[this.tool]}${tgt}`));
    }
    const tools = (list: [Tool, string][]) => { const g = h("div", { class: "grp" }); for (const [t, l] of list) g.append(this.tbtn(l, this.tool === t, () => this.setTool(t), "tool-" + t)); tb.append(g); };
    const brush = () => tb.append(h("label", {}, "範囲", h("input", { type: "range", min: 40, max: 400, step: 10, value: this.brushKm, id: "brush", oninput: (e: Event) => { this.brushKm = +(e.target as HTMLInputElement).value; } })));
    const xform = () => { const g = h("div", { class: "grp" }); g.append(h("button", { id: "rot-l", onclick: () => this.rotateSel(1) }, "⟲5°"), h("button", { id: "rot-r", onclick: () => this.rotateSel(-1) }, "⟳5°"), h("button", { id: "sc-up", onclick: () => this.scaleSel(1) }, "＋大"), h("button", { id: "sc-dn", onclick: () => this.scaleSel(-1) }, "－小")); tb.append(g); };
    if (st === "honshu") { tools([["pull", "引っ張る"], ["bulge", "膨らます"], ["dent", "凹ます"], ["move", "移動"]]); brush(); xform(); }
    else if (st === "islands") {
      const g = h("div", { class: "grp" });
      for (const id of ["hokkaido", "kyushu", "shikoku"] as IslandId[]) g.append(this.tbtn(ISLAND_LABEL[id], this.activeBody === id, () => { this.activeBody = id; this.buildToolbar(); }, "body-" + id));
      tb.append(g); tools([["move", "移動"], ["pull", "引っ張る"], ["bulge", "膨らます"], ["dent", "凹ます"]]); brush(); xform();
    } else if (st === "features") {
      tools([["feature", "琵琶湖/富士山"], ["ridge-sw", "南西の山脈を描く"], ["ridge-ne", "北東の山脈を描く"], ["ridge-edit", "山脈の点を動かす"]]);
      const g = h("div", { class: "grp" });
      g.append(this.tbtn("琵琶湖を回転対象", this.selFeature === "biwa", () => { this.selFeature = "biwa"; this.buildToolbar(); this.render(); }), this.tbtn("富士山を回転対象", this.selFeature === "fuji", () => { this.selFeature = "fuji"; this.buildToolbar(); this.render(); }));
      g.append(h("button", { id: "rot-l", onclick: () => this.rotateSel(1) }, "⟲5°"), h("button", { id: "rot-r", onclick: () => this.rotateSel(-1) }, "⟳5°"), h("button", { id: "suggest", onclick: () => this.suggestRanges() }, "標準の山脈"));
      tb.append(g);
    } else if (st === "terrain") {
      tb.append(h("div", { class: "grp" }, h("button", { id: "reseed", onclick: () => this.store.commit((s) => { s.seed = (s.seed * 1664525 + 1013904223) >>> 0; }) }, "地形の乱数を変える"), h("span", {}, `seed ${this.s.seed}`)));
    }
  }
  /** 限定の地形編集: the coastline stays the real one; only the capital, Fuji, Lake Biwa and the two Alps ranges can be set, until the first road. */
  private buildTerrainEdit(tb: HTMLElement) {
    const open = this.editOpen;
    const toggle = h("button", { id: "terrain-edit-toggle", type: "button", title: "海岸線は固定。最初の道を引くまで、富士山・琵琶湖・南北アルプスを変えられます", class: open ? "mode on" : "mode", "aria-pressed": open ? "true" : "false", onclick: () => { if (this.wizardActive()) return; this.editOpen = !this.editOpen; this.editMore = false; if (!this.editOpen && this.tool !== "view" && !String(this.tool).startsWith("cer-")) this.tool = "view"; this.buildToolbar(); this.render(); } }, open ? "✕ 地形" : "地形編集");
    if (!open) { tb.append(toggle); return; }
    // Issue #20 (round 2): while editing, the whole toolbar is ONE short row -- [close] [targets] [undo/redo] [more]; the target's own controls appear only while it is
    // selected, and the rarely used ones (real Alps, clear, the note) sit behind "⋯". Nothing else (era, seats, ceremony) is shown until the editor is closed.
    const featOn = (f: "biwa" | "fuji") => this.tool === "feature" && this.selFeature === f;
    const featBtn = (f: "biwa" | "fuji", label: string) => this.tbtn(label, featOn(f), () => { if (featOn(f)) this.setTool("feature"); else { this.selFeature = f; this.tool = "feature"; this.pending = null; this.buildToolbar(); this.render(); } }, "sel-" + f, false);
    const tool = (t: Tool, l: string) => this.tbtn(l, this.tool === t, () => this.setTool(t), "tool-" + t, false);
    tb.append(h("div", { class: "grp", id: "edit-tools" }, toggle, featBtn("biwa", "琵琶湖"), featBtn("fuji", "富士山"),
      this.tbtn("山脈", this.tool === "range", () => { if (this.tool === "range") this.setTool("range"); else { this.setTool("range"); this.rangeListOpen = !this.rangeSel; this.buildToolbar(); } }, "edit-ranges", false),
      this.tbtn("新規", this.tool === "create", () => { if (this.tool === "create") this.setTool("create"); else { this.setTool("create"); } }, "edit-create", false),
      this.bgSwitch("edit-bg"),
      h("button", { id: "edit-undo", type: "button", "aria-label": "元に戻す", disabled: !this.store.canUndo, onclick: () => this.undoEdit() }, "↶"), h("button", { id: "edit-redo", type: "button", "aria-label": "やり直す", disabled: !this.store.canRedo, onclick: () => this.redoEdit() }, "↷")));
    if (this.tool === "feature") {
      const f = this.selFeature, row = h("div", { class: "grp", id: "feature-size" }, h("button", { id: "rot-l", type: "button", "aria-label": "左に回転", onclick: () => this.rotateSel(1) }, "⟲"), h("button", { id: "rot-r", type: "button", "aria-label": "右に回転", onclick: () => this.rotateSel(-1) }, "⟳"));
      // Stage 11: [−][size][＋] sizes both axes together; [横−][横＋][縦−][縦＋] size the feature's own x / y axis alone (each up to 5x; the stretch turns with the feature, never shears it)
      const [fx, fy] = featureScales(this.s.features[f]), sizeTxt = fx === fy ? `×${fx}` : `横×${fx} 縦×${fy}`, fh = Math.round(fujiHeightFactor(this.s.features.fuji) * 100) / 100;
      const nm = f === "biwa" ? "琵琶湖" : "山体";
      const idLess = f === "biwa" ? "biwa-smaller" : "fuji-narrower", idMore = f === "biwa" ? "biwa-bigger" : "fuji-wider";   // the ids the buttons have always had
      row.append(h("button", { id: idLess, type: "button", "aria-label": `${nm}を小さく`, onclick: () => this.scaleFeature(f, "scale", 1 / 1.15) }, "−"), h("button", { class: this.axesOpen ? "tag mode on" : "tag", id: `${f}-size`, type: "button", title: "タップで縦横を別々に変える行を開く", "aria-pressed": this.axesOpen ? "true" : "false", onclick: () => { this.axesOpen = !this.axesOpen; this.buildToolbar(); } }, f === "biwa" ? sizeTxt : `${sizeTxt} 高さ×${fh}(${Math.round(JAPAN.fuji.summitM * fh)}m)`), h("button", { id: idMore, type: "button", "aria-label": `${nm}を大きく`, onclick: () => this.scaleFeature(f, "scale", 1.15) }, "＋"));
      if (f === "fuji") row.append(h("button", { id: "fuji-lower", type: "button", onclick: () => this.scaleFeature("fuji", "height", 1 / 1.1) }, "高−"), h("button", { id: "fuji-higher", type: "button", onclick: () => this.scaleFeature("fuji", "height", 1.1) }, "高＋"));
      tb.append(row, ...(!this.axesOpen ? [] : [h("div", { class: "grp", id: "feature-axes" }, h("button", { id: `${f}-x-less`, type: "button", "aria-label": "横を縮める", onclick: () => this.scaleFeature(f, "scale", 1 / 1.15, "x") }, "横−"), h("button", { id: `${f}-x-more`, type: "button", "aria-label": "横を伸ばす", onclick: () => this.scaleFeature(f, "scale", 1.15, "x") }, "横＋"), h("button", { id: `${f}-y-less`, type: "button", "aria-label": "縦を縮める", onclick: () => this.scaleFeature(f, "scale", 1 / 1.15, "y") }, "縦−"), h("button", { id: `${f}-y-more`, type: "button", "aria-label": "縦を伸ばす", onclick: () => this.scaleFeature(f, "scale", 1.15, "y") }, "縦＋"), h("small", { class: "tag" }, "縦横は別々に最大5倍(回転に従う)"))]));
    }
    // Stage 30A: the 道路図/地形図 switch works while editing too -- it changes only the background, so a selected Fuji / Biwa / range, its outline and its settings stay exactly as they are
    if (this.tool === "range") tb.append(h("div", { class: "grp", id: "edit-range-row" }, ...this.rangeControls()));
    if (this.tool === "range" && this.rangeListOpen) tb.append(this.rangeList());
    if (this.tool === "create") tb.append(...this.createPanel());
    { const notes = this.creationNotes(); if (notes.length) tb.append(h("div", { class: "grp", id: "terrain-notes", role: "status" }, h("small", { class: "tag", id: "terrain-notes-text" }, "⚠ " + notes.map((r) => this.creationMessage(r)).join(" / ")), ...(notes.some((r) => r.status.startsWith("gone")) ? [h("button", { id: "notes-clear", type: "button", onclick: () => this.clearGoneCreations() }, "片付ける")] : []))); }
    const errs = this.issues.filter((i) => i.severity === "error" && (i.step === "features")); if (errs.length) tb.append(h("div", { class: "note badc", id: "edit-errors" }, errs.slice(0, 2).map((e) => e.msg).join(" / ")));
  }
  /** Stage 44 (5, 6, 7): the special-route step of a relocation as ONE compact panel, about the size of 国道1号's: a heading 「特殊号線を作りますか」, the choice
   *  新しく作る / 延長 / 分岐 with the target route when one exists (the target is shown on the map as its green opening-ceremony line), then 描く / ↶ / 描き直す, then
   *  ‹ 戻る / 見送る / 最終確認 ›. No speed buttons (time is stopped until it is decided), no legend / map buttons (they are on the dock and the layer window). The screen
   *  calls it 特殊号線; inside the game the routes keep their own numbers and symbols (国道0号 stays 国道0号). */
  private buildSpecialPanel(tb: HTMLElement) {
    const sim = this.sim!, d0 = this.cerDraft.kokudo0, nat0 = d0?.prev as NatPreview | undefined;
    tb.append(h("div", { class: "note sp44-head", id: "sp44-head", role: "status" }, h("b", {}, "特殊号線を作りますか"), h("small", {}, " 遷都 3/4・時間は止まっています")));
    if (sim.special41) {
      const have = specialRoutes(sim), gate = canBuildNext(sim), existing = SPECIAL_SYMS.filter((sym) => have[sym]?.active), row = h("div", { class: "grp", id: "sp-row" });
      row.append(this.tbtn(`新規: ${gate.sym ? specialFullNameFor(this.sim, gate.sym) : "なし"}`, this.spMode === "new", () => this.setSpMode("new"), "sp-new"));
      if (existing.length) row.append(this.tbtn("分岐", this.spMode === "branch", () => this.setSpMode("branch", this.spSym && have[this.spSym]?.active ? this.spSym : existing[existing.length - 1]), "sp-mode-branch"));
      tb.append(row);
      if (existing.length) { const tr = h("div", { class: "grp", id: "sp-targets" }); for (const sym of existing) tr.append(this.tbtn(`${this.spMode === "branch" ? "分岐元" : "延長"}: ${specialOfficialFor(this.sim, sym)}`, this.spMode !== "new" && this.spSym === sym, () => this.setSpMode(this.spMode === "branch" ? "branch" : "extend", sym), "sp-ext-" + SPECIAL_SYMS.indexOf(sym))); tb.append(tr); }
      tb.append(h("div", { class: "note", id: "sp-help" }, sim.s46 ? (this.spMode === "extend" ? "延長: 路線の近くから自由に描きます(順番・重なり・往復・枝分かれ可。途切れは自動でつなぎます)。儀式で即日開通。" : this.spMode === "branch" ? "分岐: 路線の近くから描きます。新しい記号の別路線になり、儀式で即日開通。" : "新規: 起点・終点は自由。描き終えたら、首都と副首都(2か所あるときはどちらか1か所以上)を通っているか判定します(皇居は任意。描く順番・重なり・往復・環状・枝分かれ可。途切れは自動でつなぎ、つなげない所は理由を表示)。儀式で即日全線開通。") : this.spMode === "extend" ? "延長: 緑の線(この路線)の端か途中から描きます。戻ると環状。" + (sim.s44 ? "海は橋・トンネル(技術の1.5倍まで)で渡れます。" : "") : this.spMode === "branch" ? "分岐: 緑の線(分岐元)の途中から描きます。新しい記号の別路線になります。" : gate.ok ? "新規: 首都と副首都を通るように描きます。首都へ戻ると環状。" : `新規は作れません: ${gate.reason}`));
    }
    const g0 = h("div", { class: "grp", id: "road0-row" });
    g0.append(this.tbtn(`${this.road0Name()}を描く` + (d0 ? (d0.prev.ok ? " 済" : " 要修正") : ""), this.tool === "cer-kokudo0", () => this.setTool("cer-kokudo0"), "tool-cer-kokudo0"));
    tb.append(g0); this.road0EditRows(tb, d0);
    const f0 = d0 ? this.p46Status(d0.prev, this.road0Name()) : null; if (f0) tb.append(h("div", { id: "cer-status-kokudo0", class: "note " + f0.cls }, f0.text)); else if (d0) tb.append(h("div", { id: "cer-status-kokudo0", class: "note " + (d0.prev.ok ? "okc" : "badc") }, d0.prev.ok ? `✓ ${this.road0Name()}: 約${d0.prev.lengthKm}km${(d0.prev as NatPreview & { loopBack?: Vec[] }).loopBack ? "+戻り(環状)" : ""}${(d0.prev as ExtPreview).note ? `／${(d0.prev as ExtPreview).note}` : ""}${nat0?.ferries?.length ? `／フェリー${nat0.ferries.length}本` : ""}` : `✗ ${d0.prev.reasons[0] ?? ""}`));
    if (this.rwStage < 3) tb.append(h("div", { class: "grp", id: "rw-nav" }, h("span", { id: "rw-head", class: "note", hidden: true }, "遷都 3/4  特殊号線"), h("button", { id: "rw-back", type: "button", onclick: () => this.rwBack() }, "‹ 戻る"), h("button", { id: "road0-skip", type: "button", onclick: () => this.rwSkipRoad() }, "見送る"), h("button", { id: "rw-review", type: "button", class: "mode on", disabled: d0?.prev.ok || seatOnly46(d0?.prev) ? null : "", onclick: () => this.rwReview() }, "最終確認 ›")));
  }
  /** Stage 30A: [list ▾] [−] ×1.0 [＋] [標準] for the selected range. */
  private rangeControls(): HTMLElement[] {
    const id = this.rangeSel, d = id ? rangeById(id) : null, m = id ? rangeFactor(this.s.rangeEdits, id) : 1;
    const pick = h("button", { id: "range-pick", type: "button", class: "mode", "aria-expanded": this.rangeListOpen ? "true" : "false", onclick: () => { this.rangeListOpen = !this.rangeListOpen; this.buildToolbar(); } }, `${d ? d.name : "山脈を選ぶ"} ▾`);
    if (!d) return [pick, h("small", { class: "tag", id: "range-hint" }, "一覧か地図でタップ")];
    return [pick, h("button", { id: "range-less", type: "button", "aria-label": "減衰(低く)", disabled: m <= RANGE_LIMITS[0], onclick: () => this.stepRange(-1) }, "減衰"), h("small", { class: "tag", id: "range-level" }, rangeLabel(m)), h("button", { id: "range-more", type: "button", "aria-label": "増強(高く)", disabled: m >= RANGE_LIMITS[1], onclick: () => this.stepRange(1) }, "増強"), h("button", { id: "range-reset", type: "button", disabled: m === 1, onclick: () => this.setRangeFactor(d.id, 1) }, "標準")];
  }
  private rangeList(): HTMLElement {
    const box = h("div", { id: "range-list", class: "range-list", role: "listbox" });
    for (const r of RANGES) { const m = rangeFactor(this.s.rangeEdits, r.id), on = this.rangeSel === r.id; box.append(h("button", { type: "button", id: "range-" + r.id, class: "range-item" + (on ? " on" : ""), role: "option", "aria-selected": on ? "true" : "false", "data-range": r.id, onclick: () => this.selectRange(on ? null : r.id) }, h("small", {}, r.block), `${on ? "✓ " : ""}${r.name}${m !== 1 ? ` ×${m.toFixed(1)}` : ""}`)); }
    return box;
  }
  /** Stage 26: the map switch (道路図 / 地形図) that stays at the end of the setup tab row whatever is being chosen -- it changes only the background; nothing chosen is touched. */
  bgSwitch(id = "setup-bg"): HTMLElement { const to = this.bg === "roadmap" ? "terrain" : "roadmap"; return h("button", { id, type: "button", class: "setup-tab setup-bg", title: "地図の表示を切り替え", onclick: () => { this.setBg(to); this.buildToolbar(); if (this.sheet === "e2200") this.buildSheet(); } }, this.bg === "roadmap" ? "道路図" : "地形図"); }
  /** Stage 19: the four setup tabs in one row (元号 首都 副首都 皇居); only the pressed tab's panel is open, and pressing it again (or 閉じる) closes it. */
  private buildSetupTabs(tb: HTMLElement) {
    const st = seatsOf(this.s), all: ["era" | "capital" | "sub" | "sub2" | "palace", string][] = [["era", "元号"], ["capital", "首都"], ["sub", this.s.subCapital2 ? "副首都1" : "副首都"], ...(this.s.subCapital2 ? [["sub2", "副首都2"] as ["sub2", string]] : []), ["palace", "皇居"]], wiz = this.wizardActive(), tabs = wiz ? all.filter(([k]) => (this.wizStage === 1 ? k === "era" : k !== "era")) : all;
    tb.append(h("div", { class: "setup-tabs", id: "setup-tabs", role: "tablist" }, ...tabs.map(([k, l]) => h("button", { id: "setup-tab-" + k, type: "button", role: "tab", class: "setup-tab" + (this.setupTab === k ? " on" : ""), "aria-selected": this.setupTab === k ? "true" : "false", onclick: () => this.openSetupTab(k) }, l)), this.bgSwitch()));
    const w = this.ensureWorld(), ll = (p: Vec) => { const [lo, la] = realToLonLat(p); return `東経${lo.toFixed(2)}° 北緯${la.toFixed(2)}°`; };
    const where = (which: "capital" | "sub" | "sub2" | "palace") => { const pos = which === "capital" ? this.s.capitalPos : which === "sub" ? this.s.subPos : which === "sub2" ? this.s.subPos2 : this.s.palacePos; return `${seatPrefName(st[which] ?? "")}${pos ? `(地図で指定 ${ll(pos)})` : "(県庁所在地)"}`; };
    if (!this.setupTab) return;   // closed: only the four tabs (each tab's own panel shows what is chosen)
    const panel = h("div", { id: "setup-panel" }), tab = this.setupTab;
    if (tab === "era" && START_1800) {   // Issue #86: the name and the policy are chosen apart (names: the candidates passed over in 1912; a name history adopted is never offered)
      const e = this.era86, cands = firstEraCands(), row = (id: string, title: string, items: [string, string, boolean, () => void, string?][]) => { const r = h("div", { class: "grp", id }); r.append(h("span", { class: "tag" }, title)); for (const [k, l, on, f, why] of items) r.append(h("button", { id: `${id}-${k}`, type: "button", class: on ? "mode on" : "mode", "aria-pressed": on ? "true" : "false", disabled: why ? "" : null, title: why ?? "", onclick: f }, `${on ? "✓ " : ""}${l}`)); return r; };
      const set = (f: () => void) => () => { f(); try { localStorage.setItem(lsKey("era86"), JSON.stringify(this.era86)); } catch { /* storage may be blocked */ } this.buildToolbar(); };
      panel.append(h("div", { class: "note", id: "era-now" }, `最初の元号: ${e.name}(${cands.find((c) => c.name === e.name)?.yomi ?? ""}) ／ 方針: ${STANCE_LABEL86[e.stance]}・${e.focus === "concentrate" ? "集中" : "分散"}・${e.coast === "pacific" ? "太平洋側" : e.coast === "japansea" ? "日本海側" : "中立"}`));
      panel.append(row("e86-name", `元号(${ORIGIN_LABEL.taisho})`, cands.map((c, i) => [String(i), `${c.name}(${c.yomi ?? "読み未確認"})`, e.name === c.name, set(() => { e.name = c.name; }), c.blocked ?? undefined])));
      panel.append(row("e86-stance", "交通方針", STANCE_CHOICES.map((k) => [k, STANCE_LABEL86[k], e.stance === k, set(() => { e.stance = k; })])));
      panel.append(row("e86-focus", "都市", ([["concentrate", "集中"], ["disperse", "分散"]] as const).map(([k, l]) => [k, l, e.focus === k, set(() => { e.focus = k; })])));
      panel.append(row("e86-coast", "地域", ([["pacific", "太平洋側"], ["japansea", "日本海側"], ["neutral", "中立"]] as const).map(([k, l]) => [k, l, e.coast === k, set(() => { e.coast = k; })])));
      panel.append(h("div", { class: "note", id: "e86-help" }, "元号の名前と方針は別々に選べます。名前は1912年の改元で採用されなかった案です(史実で採用された元号は選べません)。"));
      panel.append(h("div", { class: "grp", id: "bg-choice" }, h("span", {}, "地図の表示"), ...(["roadmap", "terrain"] as const).map((m) => h("button", { id: "bg-" + m, type: "button", class: this.bg === m ? "mode on" : "mode", "aria-pressed": this.bg === m ? "true" : "false", onclick: () => { this.setBg(m); this.buildToolbar(); } }, m === "roadmap" ? "道路図" : "地形図"))));
    } else if (tab === "era") {
      panel.append(h("div", { class: "note", id: "era-now" }, `最初の元号: ${CAND_1945[this.firstEra]?.name ?? ""}`), h("button", { id: "era-open", type: "button", onclick: () => { this.eraOpen = true; this.buildToolbar(); } }, "元号を選ぶ"), h("div", { id: "era-desc", class: "note" }, eraDescText(this.firstEra)));
      if (this.eraOpen) { this.radioShown = true; showRadio({ id: "era-list", title: "最初の元号(1926年の候補)", groups: eraRadioGroups(this.firstEra, (i) => { this.firstEra = i; this.buildToolbar(); }), foot: [{ id: "rw-bg", label: this.bg === "roadmap" ? "地形図にする" : "道路図にする", act: () => { this.setBg(this.bg === "roadmap" ? "terrain" : "roadmap"); this.buildToolbar(); } }], close: () => { this.eraOpen = false; this.buildToolbar(); } }); }
      panel.append(h("div", { class: "grp", id: "bg-choice" }, h("span", {}, "地図の表示"), ...(["roadmap", "terrain"] as const).map((m) => h("button", { id: "bg-" + m, type: "button", class: this.bg === m ? "mode on" : "mode", "aria-pressed": this.bg === m ? "true" : "false", onclick: () => { this.setBg(m); this.buildToolbar(); } }, m === "roadmap" ? "道路図" : "地形図"))));
    } else {
      const which = tab, label = { capital: "首都", sub: "副首都", sub2: "副首都(2か所目)", palace: "皇居" }[which];
      if ((which === "sub" || which === "sub2") && this.seatMode !== "map") panel.append(h("div", { class: "grp", id: "sub-count" }, h("span", {}, "副首都の数"), ...([1, 2] as const).map((n) => h("button", { id: "sub-count-" + n, type: "button", class: (this.s.subCapital2 ? 2 : 1) === n ? "mode on" : "mode", "aria-pressed": (this.s.subCapital2 ? 2 : 1) === n ? "true" : "false", onclick: () => this.setSubCount(n) }, n + "か所"))), h("div", { class: "note", id: "sub-count-note" }, "2か所にすると、それぞれの副首都の発展効果は1か所のときの0.7倍になります(首都・皇居の効果は変わりません)"));   // Stage 36 M3
      if (this.seatMode !== "map") {   // Stage 23: the early picker -- one <select> grouped by regional block -- and the way onto the map
        const other = which === "capital" ? st.sub : which === "sub" ? st.capital : which === "sub2" ? st.capital : null;
        panel.append(h("div", { class: "note", id: "seat-now" }, `${label}: ${where(which)}`), h("div", { class: "grp seat-pick" }, prefSelect("seat-sel-" + which, label, st[which] ?? "", other, (pid) => (w ? seatCity(w, pid)?.name ?? "" : ""), (pid) => { this.setSeat(which, pid, true); }), h("button", { id: "pref-map", type: "button", onclick: () => this.chooseSeatMode("map") }, "地図で選ぶ")));
      }
      if (this.seatMode === "map") {
        panel.append(...this.seatPickPanel(label, "", () => this.backToSeatList()));
      }
      if ((which === "capital" && this.s.capitalPos) || (which === "sub" && this.s.subPos) || (which === "sub2" && this.s.subPos2) || (which === "palace" && this.s.palacePos)) panel.append(h("div", { class: "note", id: "seat-current" }, `地図で指定: ${where(which)}`), h("button", { id: "seat-reset", type: "button", onclick: () => this.resetSeatPos(which) }, "県庁所在地に戻す"));
    }
    if (!wiz) panel.append(h("button", { id: "setup-close", type: "button", onclick: () => this.openSetupTab(null) }, "✕ 設定欄を閉じる"));
    tb.append(panel);
  }
  private posOf(which: "capital" | "sub" | "sub2" | "palace") { return which === "capital" ? this.s.capitalPos : which === "sub" ? this.s.subPos : which === "sub2" ? this.s.subPos2 : this.s.palacePos; }
  unlockMap() {
    if (this.sim && !confirm("地図の編集を再開すると、作成済みの道路とシミュレーションは消えます。よろしいですか?")) return;
    this.sim = null; this.pendingSim = null; this.cerDraft = {}; this.wizReset(); this.creationPrimed = false; this.creationStatus.clear(); this.pin = null; this.store.unlock(); this.persist(); this.toast("ロックを解除しました");
  }
  // ---- Stage 31: the setup as four stages and a final review (terrain -> era -> seats -> 国道1号 -> review). Each stage reuses the controls the setup always had; the wizard decides which are on screen, keeps
  // what was chosen (it all lives in the game state, so going back loses nothing), and re-asks only what a change really affects: every confirmed stage remembers a signature of what it depends on. ----
  wizStage = 0; wizReview = false; private wizOk: ({ sig: string } | null)[] = [null, null, null, null];
  readonly WIZ_LABELS = ["地形変更", "元号選択", "首都・副首都・皇居", "1号線の配置", "最終確認"];
  /** Stage 45 (5): the first special line of the game being set up: 国鉄1号線 (a railway; the horse-drawn stone guideway of 1800) when the game starts rail-first, else 国道1号. */
  firstLineName(): string { return this.sim?.ceremonyDone ? (this.sim.jnr45 ? "国鉄1号線" : "国道1号") : START_1800 && this.era86.stance === "shoka" ? "国鉄1号線" : "国道1号"; }
  wizardActive() { return this.real && !this.sim && !this.pendingSim; }
  private wizSig(k: number): string {
    const terr = stateKey(this.s), seats = JSON.stringify([this.s.capital, this.s.subCapital, this.s.palace, this.s.capitalPos ?? null, this.s.subPos ?? null, this.s.palacePos ?? null]);
    return k === 0 ? terr : k === 1 ? String(this.firstEra) + (START_1800 ? JSON.stringify(this.era86) : "") : k === 2 ? seats : terr + "|" + seats + "|" + JSON.stringify(this.cerDraft.kokudo1?.strokes ?? null);   // (the road depends on the terrain and the seats it joins)
  }
  wizValid(k: number) { return this.wizOk[k]?.sig === this.wizSig(k); }
  wizAllValid() { return [0, 1, 2, 3].every((k) => this.wizValid(k)); }
  wizReset() { this.wizStage = 0; this.wizReview = false; this.wizOk = [null, null, null, null]; }
  /** Moves to a stage and puts on screen only what that stage uses. */
  wizGo(n: number) {
    n = Math.max(0, Math.min(4, n)); if (this.seatMode === "map") { this.seatPick = null; this.r.seatPending = null; }
    this.wizStage = n; this.pending = null; this.editOpen = n === 0; this.editMore = false; this.eraOpen = false; this.radioShown = false;
    this.setupTab = n === 1 ? "era" : n === 2 ? (this.setupTab && this.setupTab !== "era" ? this.setupTab : "capital") : null;
    this.seatMode = n === 2 ? "list" : null;   /* (the era list is a full-height window: it opens only when asked, or it would cover 戻る / 決定) */ this.tool = "view"; this.cerSel = null;
    this.buildToolbar(); this.render(); this.renderRoads();
  }
  wizEdit(k: number) { this.wizReview = true; this.wizGo(k); }
  wizBack() { if (this.wizReview) { this.wizReview = false; this.wizGo(4); } else this.wizGo(this.wizStage - 1); }
  wizConfirm() {
    const k = this.wizStage; if (k > 3) return;
    if (k === 0) { if (this.generating || !this.terrain) { this.toast("地形を作り直し中です。終わるまでお待ちください"); return; } if (this.issues.some((i) => i.severity === "error" && i.step === "features")) { this.toast("地形に不正があります。直してから決定してください"); return; } }
    if (k === 3 && !this.cerReady() && seatOnly46(this.cerDraft.kokudo1?.prev)) { this.toast(`${this.firstLineName()}はまだ開通できません: ${this.cerDraft.kokudo1!.prev.reasons[0]}`); return; }
    if (k === 3 && !this.cerReady()) { this.toast(`${this.firstLineName()}を描いて、✓が付いてから決定してください`); return; }
    this.wizOk[k] = { sig: this.wizSig(k) };
    const back = this.wizReview; this.wizReview = false; this.wizGo(back ? 4 : k + 1); if (!back && k + 1 === 3) this.r.fit(this.s);   // (the road is drawn across the country: the whole map, whatever prefecture the seat stage left the view on)
  }
  private wizSummary(k: number): string {
    const s = this.s, st = seatsOf(s);
    if (k === 0) { const n = Object.keys(s.rangeEdits ?? {}).length, ridge = (s.ridges.ne ? 1 : 0) + (s.ridges.sw ? 1 : 0) + (s.ridgeExtra?.ne.length ?? 0) + (s.ridgeExtra?.sw.length ?? 0), f = s.features; return `富士山${f.fuji.pos || f.fuji.scale !== undefined || f.fuji.height !== undefined ? "変更あり" : "そのまま"}・琵琶湖${f.biwa.pos || f.biwa.scale !== undefined ? "変更あり" : "そのまま"}・山脈${n}件・稜線${ridge}本`; }
    if (k === 1) return START_1800 ? `${this.era86.name}・${STANCE_LABEL86[this.era86.stance]}` : CAND_1945[this.firstEra]?.name ?? "";
    if (k === 2) return `首都${seatPrefName(st.capital)}・副首都${seatPrefName(st.sub)}・皇居${seatPrefName(st.palace)}`;
    const d = this.cerDraft.kokudo1; const nm = this.firstLineName(); return d ? (d.prev.ok ? `${nm} 約${d.prev.lengthKm}km` : `${nm} 要修正`) : "まだ描いていません";
  }
  private buildWizard(tb: HTMLElement) {
    const n = this.wizStage, nav = h("div", { class: "grp", id: "wiz-nav" });
    this.editOpen = n === 0; if (n === 1) this.setupTab = "era"; else if (n === 2 && (!this.setupTab || this.setupTab === "era")) { this.setupTab = "capital"; this.seatMode = "list"; } else if (n !== 1 && n !== 2) this.setupTab = null;   // (a load or a reset may leave the screen out of step with the stage)
    tb.append(h("div", { id: "wiz-head", class: "note", role: "status", "aria-live": "polite" }, n < 4 ? `初期設定 ${n + 1}/4  ${this.WIZ_LABELS[n]}${this.wizReview ? "(最終確認から修正中)" : ""}` : "初期設定 最終確認"));
    if (n === 0) { tb.classList.add("compact"); this.buildTerrainEdit(tb); }
    else if (n === 1 || n === 2) this.buildSetupTabs(tb);
    else if (n === 3) {
      tb.append(h("div", { id: "mode-label", role: "status", "aria-live": "polite", "data-tool": this.tool }, this.freeOpening() ? `${this.firstLineName()}を描く: 起点・終点は自由。首都と副首都を通れば開通${this.firstLineName() === "国鉄1号線" ? "(1800年は馬が引く石の案内路。架空の先行技術)" : ""}` : `${this.firstLineName()}を描く: 起点=首都の県庁所在地、終点=副首都${this.firstLineName() === "国鉄1号線" ? "(1800年は馬が引く石の案内路。架空の先行技術)" : ""}`));
      this.buildCerControls(tb, false);
    } else {
      const box = h("div", { id: "wiz-review", class: "wiz-review" });
      for (let k = 0; k < 4; k++) { const ok = this.wizValid(k); box.append(h("div", { class: "wiz-row" + (ok ? "" : " bad"), id: "wiz-row-" + k }, h("span", { class: "wiz-name" }, `${k + 1}. ${this.WIZ_LABELS[k]}`), h("span", { class: "wiz-sum" }, this.wizSummary(k)), h("span", { class: "wiz-st" }, ok ? "✓" : "要確認"), h("button", { type: "button", id: "wiz-edit-" + k, onclick: () => this.wizEdit(k) }, "修正"))); }
      tb.append(box, h("button", { id: "cer-go", type: "button", disabled: !(this.wizAllValid() && this.cerReady()), onclick: () => void this.doCeremony() }, "この設定で開通の儀を行う"));
      if (!this.wizAllValid()) tb.append(h("div", { class: "note badc", id: "wiz-warn" }, "「要確認」の段階を開き、確かめて「これで決定」を押してください(前の段階を直すと、影響を受ける段階だけ確認し直しになります)"));
    }
    nav.append(h("button", { id: "wiz-back", type: "button", disabled: n === 0 && !this.wizReview, onclick: () => this.wizBack() }, "‹ 戻る"));
    if (n < 4) nav.append(h("button", { id: "wiz-ok", type: "button", class: "mode on", onclick: () => this.wizConfirm() }, this.wizReview ? "これで決定(確認へ)" : "これで決定 ›"));
    tb.append(nav);
  }
  /** The 国道1号 controls (draw tool, status, undo / redo / restart); `withGo` adds the 開通の儀 button (Stage 31: the setup wizard puts it on the final review instead). */
  private buildCerControls(tb: HTMLElement, withGo: boolean) {
      const g = h("div", { class: "grp" });
      for (const k of (this.real ? ["kokudo1"] : ["kokudo1", "fudo1"]) as CerKind[]) { const t = ("cer-" + k) as Tool, d = this.cerDraft[k], w2 = this.world; g.append(this.tbtn(this.real ? (this.freeOpening() ? `${this.firstLineName()}(首都と副首都を結ぶ)` : cerLabel(k, w2 ? homeCity(w2, seatsOf(this.s).capital) : null, w2 ? subCity(w2, seatsOf(this.s).sub) : null)) + (d ? (d.prev.ok ? " 済" : " 要修正") : "") : CER_LABEL[k] + (d ? (d.prev.ok ? " 済" : " 要修正") : ""), this.tool === t, () => this.setTool(t), "tool-" + t)); }
      tb.append(g);
      for (const k of (this.real ? ["kokudo1"] : ["kokudo1", "fudo1"]) as CerKind[]) { const d = this.cerDraft[k], nat = d?.prev as NatPreview | undefined, f46 = d ? this.p46Status(d.prev, this.firstLineName()) : null; if (f46) { tb.append(h("div", { id: "cer-status-" + k, class: "note " + f46.cls }, f46.text)); continue; } if (d) tb.append(h("div", { id: "cer-status-" + k, class: "note " + (d.prev.ok ? "okc" : "badc") }, d.prev.ok ? `✓ ${this.real ? this.firstLineName() : CER_LABEL[k]}: 約${d.prev.lengthKm}km／終点: ${d.prev.endName}${nat?.ferries?.length ? `／フェリー${nat.ferries.length}本` : ""}${nat?.lakes?.length ? `／湖は${nat.lakes.map((l) => (l.kind === "bridge" ? "橋" : "湖上フェリー")).join("・")}で横断` : ""}${nat?.through?.length ? `／経由: ${nat.through.map((n) => n.replace(/市$/, "")).join("・")}` : ""}${nat?.spurs?.length ? `／取付路${nat.spurs.length}本` : ""}${nat?.reversed ? "／副首都側から描いた線を向き直しました" : ""}` : `✗ ${d.prev.reasons[0] ?? "経路を作れません"}`)); }
      const ak = this.tool === "cer-kokudo1" ? "kokudo1" : this.tool === "cer-fudo1" ? "fudo1" : null;
      // one compact row: [stroke count] undo / redo / restart / go -- the panel must stay short, or it covers the map being drawn on
      const row = h("div", { class: "grp", id: "cer-controls" });
      if (ak) this.cerEditRows(tb, row, ak);
      if (withGo) row.append(h("button", { id: "cer-go", type: "button", disabled: !this.cerReady(), onclick: () => void this.doCeremony() }, "開通の儀を行う")); tb.append(row);
  }
  /** Issue #106: while the special line is being drawn it gets the same edit rows as line 1; otherwise (another tool on) only the compact ↶ / 描き直す. */
  private road0EditRows(tb: HTMLElement, d0: CerDraft | undefined) {
    if (this.tool === "cer-kokudo0") { const row = h("div", { class: "grp", id: "cer-controls" }); this.cerEditRows(tb, row, "kokudo0"); tb.append(row); return; }
    if (d0) tb.append(h("div", { class: "grp", id: "road0-edit" }, h("button", { id: "road0-undo", type: "button", disabled: !d0.past.length, onclick: () => this.cerUndo("kokudo0") }, "↶"), h("button", { id: "road0-restart", type: "button", onclick: () => this.cerRestart("kokudo0") }, "描き直す")));
  }
  /** Stage 9 / Issue #106: the edit rows of a drawn line -- 描く / 点を動かす / 区間を選ぶ (then 区間を消す / 描き直す), and 線N本 / ↶ 戻す / ↷ やり直す / 最初から.
   *  Shared by the opening lines (国道1号 / 国鉄1号線 / 腐道1号) and the relocation's special line (国道0号 / 国鉄0号線 and later symbols), so line 0 is edited exactly like line 1. */
  private cerEditRows(tb: HTMLElement, row: HTMLElement, ak: CerKind) {
    const dd = this.cerDraft[ak];
    const mode = (m: "draw" | "move" | "pick", label: string) => h("button", { id: "cer-mode-" + m, type: "button", class: this.cerMode === m ? "mode on" : "mode", "aria-pressed": this.cerMode === m ? "true" : "false", onclick: () => { this.cerMode = m; if (m === "draw") this.cerSel = null; this.cerRedraw = null; this.buildUI(); this.renderRoads(); } }, label);
    const mrow = h("div", { class: "grp", id: "cer-modes" }, mode("draw", "描く"), mode("move", "点を動かす"), mode("pick", "区間を選ぶ"));
    if (this.cerMode === "pick" && this.cerSel !== null && dd) mrow.append(h("button", { id: "cer-del", type: "button", onclick: () => this.cerDeleteSel(ak) }, `区間${this.cerSel + 1}を消す`), h("button", { id: "cer-redraw", type: "button", onclick: () => this.cerRedrawSel() }, `区間${this.cerSel + 1}を描き直す`));
    if (this.cerRedraw !== null) mrow.append(h("span", { class: "note", id: "cer-redraw-note" }, `区間${this.cerRedraw + 1}を描き直し中`));
    tb.append(mrow);
    row.append(h("span", { class: "note", id: "cer-count" }, `線${dd?.strokes.length ?? 0}本`), h("button", { id: "cer-undo", type: "button", disabled: !dd?.past.length, onclick: () => this.cerUndo(ak) }, "↶ 戻す"), h("button", { id: "cer-redo", type: "button", disabled: !dd?.redo.length, onclick: () => this.cerRedo(ak) }, "↷ やり直す"), h("button", { id: "cer-restart", type: "button", disabled: !dd, onclick: () => this.cerRestart(ak) }, "最初から"));
  }
  private buildRoadToolbar(tb: HTMLElement, names: Record<Tool, string>) {
    const label = (t: string) => tb.append(h("div", { id: "mode-label", role: "status", "aria-live": "polite", "data-tool": this.tool }, t));
    if (this.real && !this.sim) { this.buildWizard(tb); return; }   // Stage 31: the setup is four stages and a final review (it stays on screen while the terrain is being remade)
    if (!this.s.finalized || !this.terrain) { const bad = this.issues.some((i) => i.severity === "error"); label(!this.s.finalized ? "地図を最終確定すると道路を始められます" : bad ? "地図に不正があるため地形を作れません(元に戻すで直せます)" : "地形を生成中…"); if (bad && this.real && !this.sim) this.buildTerrainEdit(tb); return; }
    if (!this.sim) {
      if (this.real && this.editOpen) { tb.classList.add("compact"); this.buildTerrainEdit(tb); return; }   // the editor alone: nothing else competes with the map
      label(`選択中: ${names[this.tool]}`);
      if (this.real) this.buildSetupTabs(tb);
      else tb.append(h("div", { id: "era-note", class: "note" }, `${eraLabel(1950)}(1950年)開始。${ERA.note}。元号による政策差はごく小さな初期値のみです。`));
      if (this.real) this.buildTerrainEdit(tb);
      this.buildCerControls(tb, true);
      return;
    }
    if (this.real && this.sim.e2200?.state === "road0") { this.buildSpecialPanel(tb); return; }   // Stage 44 (5, 6, 7): the special-route step is one small panel of its own (no speed buttons: time is stopped)
    // Stage 43 (E1): the speed panel folds away. Folded, only a small chip remains at the bottom left, showing the speed (or 停止中) -- one tap opens the panel again. The state is remembered on this phone.
    { const sp0 = this.sim.speed, now = sp0 === 0 ? "⏸ 停止中" : this.turbo ? "▶ 10年⏩" : `▶ ×${sp0}`, busy = this.sim.e2200?.state === "road0" || this.tool !== "view";
      const open = this.toolsOpen || busy, chip = h("button", { id: "speed-chip", type: "button", class: "mode" + (open ? " on" : ""), "aria-expanded": open ? "true" : "false", "aria-label": open ? "速度パネルをたたむ" : "速度パネルを開く", onclick: () => this.setToolsOpen(!this.toolsOpen) }, open ? "▼" : `${now} ▲`);
      tb.classList.toggle("folded", this.real && !open); $("tools-wrap").classList.toggle("folded", this.real && !open);
      if (this.real && !open) { tb.append(chip); return; }
      if (this.real && !busy) this.foldChip = chip; else this.foldChip = null; }   // (open: a small ▼ at the end of the speed row, so the open panel is no taller than before Stage 43 -- as a row of its own it added 46 px over the map on a phone)
    label(`選択中: ${names[this.tool]}`);
    const sp = h("div", { class: "grp" });
    for (const [n, l] of [[0, "停止"], [1, "×1"], [5, "×5"], [20, "×20"]] as [0 | 1 | 5 | 20, string][]) sp.append(this.tbtn(l, this.sim.speed === n && !this.turbo, () => this.setSpeed(n), "speed-" + n));
    sp.append(this.tbtn("10年⏩", this.turbo && this.sim.speed !== 0, () => this.setTurbo(!this.turbo), "speed-turbo"));
    if (this.foldChip) sp.append(this.foldChip);
    tb.append(sp);
    if (this.sim.e2200?.state === "road0") {   // Stage 22: 国道0号 -- drawn like 国道1号, either way round; opened by its own ceremony
      const d0 = this.cerDraft.kokudo0, nat0 = d0?.prev as NatPreview | undefined, g0 = h("div", { class: "grp", id: "road0-row" });
      g0.append(this.tbtn(`${this.road0Name()}を描く` + (d0 ? (d0.prev.ok ? " 済" : " 要修正") : ""), this.tool === "cer-kokudo0", () => this.setTool("cer-kokudo0"), "tool-cer-kokudo0"), h("button", { id: "road0-skip", type: "button", onclick: () => this.rwSkipRoad() }, `${this.road0Name()}はつくらない`));
      if (this.sim.special41) {   // Stage 41 #8: the next special route, or an extension of one that exists
        const have = specialRoutes(this.sim), gate = canBuildNext(this.sim), row = h("div", { class: "grp", id: "sp-row" });
        row.append(this.tbtn(`新規: ${gate.sym ? specialFullNameFor(this.sim, gate.sym) : "なし"}`, this.spMode === "new", () => this.setSpMode("new"), "sp-new"));
        for (const sym of SPECIAL_SYMS) if (have[sym]?.active) row.append(this.tbtn(`延長: ${specialOfficialFor(this.sim, sym)}`, this.spMode === "extend" && this.spSym === sym, () => this.setSpMode("extend", sym), "sp-ext-" + SPECIAL_SYMS.indexOf(sym)));
        tb.append(row); tb.append(h("div", { class: "note", id: "sp-help" }, this.sim?.s46 ? (this.spMode === "extend" ? "延長: 路線の近くから自由に描きます(順番・重なり・往復・枝分かれ可。途切れは自動でつなぎます)。儀式で即日開通。" : this.spMode === "branch" ? "分岐: 路線の近くから描きます。新しい記号の別路線になり、儀式で即日開通。" : "新規: 起点・終点は自由。描き終えたら、首都と副首都(2か所あるときはどちらか1か所以上)を通っているか判定します(皇居は任意。描く順番・重なり・往復・環状・枝分かれ可。途切れは自動でつなぎ、つなげない所は理由を表示)。儀式で即日全線開通。") : this.spMode === "extend" ? "延長: 路線の端(または路線上)から描き始めます。路線に戻ると環状になります。枝分かれは一筆書きにできないため作れません。" : gate.ok ? "新規: 首都から副首都へ描きます。寄り道は描いたとおりに通ります。首都へ戻るように描くと環状になります。" : `新規は作れません: ${gate.reason}`));
      }
      if (this.rwStage < 3) tb.append(h("div", { class: "grp", id: "rw-nav" }, h("span", { id: "rw-head", class: "note", role: "status", "aria-live": "polite" }, `遷都 3/4  ${specialLineWord(this.sim)}`), h("button", { id: "rw-back", type: "button", onclick: () => this.rwBack() }, "‹ 戻る"), h("button", { id: "rw-review", type: "button", class: "mode on", disabled: d0?.prev.ok || seatOnly46(d0?.prev) ? null : "", onclick: () => this.rwReview() }, "最終確認 ›")));   // (the review sheet has its own 戻る / 確定)
      tb.append(g0); this.road0EditRows(tb, d0); const f0 = d0 ? this.p46Status(d0.prev, this.road0Name()) : null; if (f0) tb.append(h("div", { id: "cer-status-kokudo0", class: "note " + f0.cls }, f0.text)); else if (d0) tb.append(h("div", { id: "cer-status-kokudo0", class: "note " + (d0.prev.ok ? "okc" : "badc") }, d0.prev.ok ? `✓ ${this.road0Name()}: 約${d0.prev.lengthKm}km${(d0.prev as NatPreview & { loopBack?: Vec[] }).loopBack ? "+戻り(環状)" : ""}${(d0.prev as ExtPreview).note ? `／${(d0.prev as ExtPreview).note}` : ""}${nat0?.ferries?.length ? `／フェリー${nat0.ferries.length}本` : ""}${nat0?.through?.length ? `／経由: ${nat0.through.map((n) => n.replace(/市$/, "")).join("・")}` : ""}(既存の道・旧道・廃道を優先して転用)` : `✗ ${d0.prev.reasons[0] ?? "経路を作れません"}`));
    }
    const g = h("div", { class: "grp" });
    if (this.real) {
      g.append(h("button", { id: "btn-legend", type: "button", "aria-pressed": this.legendShown ? "true" : "false", class: this.legendShown ? "mode on" : "mode", onclick: () => this.setLegendShown(!this.legendShown) }, "凡例"),
        h("button", { id: "btn-bg", type: "button", "aria-pressed": this.bg === "roadmap" ? "true" : "false", class: this.bg === "roadmap" ? "mode on" : "mode", onclick: () => this.setBg(this.bg === "roadmap" ? "terrain" : "roadmap") }, this.bg === "roadmap" ? "✓ 道路地図" : "背景:地形"));
      tb.append(g); if (this.tool === "why") tb.append(h("div", { class: "grp", id: "why-hint" }, h("span", { class: "note" }, "なぜ?: 線路・道路をタップ"), h("button", { id: "why-stop", type: "button", class: "mode on", onclick: () => this.setTool("why") }, "やめる"))); return;   // Stage 38 (F): the 「なぜ?」 button lives in the 台帳 now (toolbar shows only the running state)
    }
    g.append(h("button", { id: "btn-history", type: "button", onclick: () => this.openSheet("history") }, "年表"), h("button", { id: "btn-roads", type: "button", onclick: () => this.openSheet("roads") }, "路線一覧"), h("button", { id: "btn-legend", type: "button", onclick: () => this.openSheet("legend") }, "凡例"));
    tb.append(g);
    const g2 = h("div", { class: "grp" }); g2.append(this.tbtn("なぜ?(道路をタップ)", this.tool === "why", () => this.setTool("why"), "tool-why"), this.tbtn("風景JSON", this.tool === "pick", () => this.setTool("pick"), "tool-pick")); tb.append(g2);
  }
  buildSheet() {
    const sh = $("sheet"), body = $("sheet-body");
    const mini = this.sheet === "ledger" && !!this.hl && this.ledgerMini, key = this.sheet + ":" + mini + ":" + ui3.ledgerMode + ":" + ui3.numClass, keep = this.sheetKey === key ? sh.scrollTop : 0; this.sheetKey = key;   // (Stage 24: the same list is rebuilt after a tap: it stays where the finger left it)
    sh.hidden = this.sheet === null; sh.classList.toggle("mini", mini); sh.classList.toggle("mini-num", mini && ui3.ledgerMode === "numbers"); body.replaceChildren(); if (!this.sheet) return;
    queueMicrotask(() => { if (keep) sh.scrollTop = keep; });
    if (this.sheet === "layers") {
      if (this.real && this.s.step === 6) { this.buildLayers43(body); return; }   // Stage 43 (B2/B3): the real game's layer window in three folding groups
      body.append(h("h3", {}, "表示レイヤー"));
      const wrap = h("div", { class: "row" });
      for (const k of this.s.step === 6 ? [...LAYER_KEYS, ...ROAD_LAYER_KEYS] : LAYER_KEYS) wrap.append(h("label", { class: "layer" }, h("input", { type: "checkbox", id: "layer-" + k, checked: this.s.layers[k], onchange: (e: Event) => { const v = (e.target as HTMLInputElement).checked; this.store.set((s) => { s.layers[k] = v; if (!s.layersSet?.includes(k)) s.layersSet = [...(s.layersSet ?? []), k]; }); } }), LAYER_LABELS[k]));
      body.append(wrap, h("small", {}, "河川・府県境・標高は「1E 地形生成」以降に表示されます。"));
      // (Stage 43: the night view and its grain slider live on the moon button now, not in this window)
      if (this.real) body.append(h("label", { class: "layer" }, h("input", { type: "checkbox", id: "layer-lite", checked: this.lite, onchange: (e: Event) => this.setLite((e.target as HTMLInputElement).checked) }), "軽量表示(動作が重いとき。点線を実線にし、ラベルと港・空港を減らす)"));
    } else if (this.sheet === "issues") {
      body.append(h("h3", {}, "検証結果"));
      body.append(h("div", { class: "row" }, h("button", { id: "revalidate", onclick: () => { this.terrain = null; this.terrainKey = ""; this.onChange(); this.toast("再検証しました"); } }, "全工程を再検証")));
      if (!this.issues.length) body.append(h("div", { class: "issue" }, "問題はありません"));
      for (const is of this.issues) body.append(h("div", { class: "issue " + is.severity }, `[${STEP_LABELS[is.step]}] ${is.msg}`));
      if (this.terrain?.warnings.length) { body.append(h("h3", {}, "地形生成の記録(簡易近似の限界)")); for (const w of this.terrain.warnings) body.append(h("div", { class: "issue warn" }, w)); }
      if (this.s.step < 3 && this.issues.some((i) => i.step === "features" || i.step === "islands")) body.append(h("small", {}, "後続工程の不整合は、その工程に進んで直してください。"));
    } else if (this.sheet === "history") this.buildHistory(body);
    else if (this.sheet === "roads") this.buildRoadList(body);
    else if (this.sheet === "scenery") this.buildScenery(body);
    else if (this.sheet === "legend") this.buildLegend(body);
    else if (this.sheet === "why") this.buildWhy(body);
    else if (this.sheet === "menu") this.buildMenu(body);
    else if (this.sheet === "timeline") buildTimeline(this, body);
    else if (this.sheet === "ledger") buildLedger(this, body);
    else if (this.sheet === "atlas") buildAtlas(this, body);
    else if (this.sheet === "policy") buildPolicy(this, body);
    else if (this.sheet === "kaigen") buildKaigen(this, body);
    else if (this.sheet === "e2200") buildE2200(this, body);
    else if (this.sheet === "rwreview") buildRwReview(this, body);
  }
  /** Stage 43 (B2/B3): the layer window of the real game. Three groups -- 地形 / 交通 / その他 -- each a button that opens and closes it (remembered on this phone). Every row is
   *  "checkbox · name · a sample of the line or mark exactly as the map draws it" (the samples are built from the same style constants the map uses). Transport has eight rows, each its own switch:
   *  高速道路 / 一般道路 / 新幹線・リニア / 一般鉄道 / 空路・幹線 / 空路・地方路線 / 海路・幹線 / 海路・地方航路. The states (計画・未成・廃止) stay under 交通 as before. Older settings carry over:
   *  a road / railway / flight / sea switch that was off shows its rows off, and turning one row on turns only that row on. */
  private layerOpen = new Set<string>(["traffic"]);
  /** Stage 43 (E1): is the speed panel open (remembered on this phone; open until first folded) */
  toolsOpen = true; private foldChip: HTMLElement | null = null;
  setToolsOpen(v: boolean) { this.toolsOpen = v; try { localStorage.setItem(lsKey("toolsOpen"), v ? "1" : "0"); } catch { /* ignore */ } this.buildToolbar(); this.placeLegend?.(); }
  private buildLayers43(body: HTMLElement) {
    body.append(h("h3", {}, "表示レイヤー"));
    const L = this.s.layers, hid = (k: string) => this.hide.has(k), setHide = (keys: string[], hide: boolean) => { for (const k of keys) { if (hide) this.hide.add(k); else this.hide.delete(k); } };
    const svg = (inner: string) => { const sp = h("span", { class: "lsample" }); sp.innerHTML = `<svg width="56" height="14" viewBox="0 0 56 14" aria-hidden="true">${inner}</svg>`; return sp; };
    const ln = (st: { colour: number; width: number; alpha: number; dash?: number[] } | undefined, extra = "") => (st ? `<line x1="3" y1="7" x2="53" y2="7" stroke="${hex(st.colour)}" stroke-width="${st.width}" stroke-opacity="${st.alpha}"${st.dash ? ` stroke-dasharray="${st.dash.join(" ")}"` : ""} stroke-linecap="butt"${extra}/>` : "");
    const lineSample = (kind: Kind) => { const st = edgeStyle(kind, "sub", "open", 90); return svg(ln(st.casing) + ln(st.body) + ln(st.centre)); };
    const arcPath = (st: { colour: number; width: number; alpha: number }, dash: string) => `<path d="M3 11 Q28 1 53 11" fill="none" stroke="${hex(st.colour)}" stroke-width="${st.width}" stroke-opacity="${st.alpha}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
    const row = (id: string, label: string, on: boolean, fn: (v: boolean) => void, sample?: HTMLElement) => h("label", { class: "layer lrow" }, h("input", { type: "checkbox", id, checked: on, onchange: (e: Event) => fn((e.target as HTMLInputElement).checked) }), h("span", { class: "lname" }, label), sample ?? h("span", { class: "lsample" }));
    const refresh = () => { this.saveUi(); this.renderRoads(); this.buildSheet(); };
    const group = (key: string, title: string, rows: HTMLElement[]) => {
      const open = this.layerOpen.has(key), box = h("div", { class: "lgroup", id: "lgroup-" + key });
      box.append(h("button", { type: "button", class: "lhead", id: "lhead-" + key, "aria-expanded": open ? "true" : "false", onclick: () => { if (this.layerOpen.has(key)) this.layerOpen.delete(key); else this.layerOpen.add(key); this.saveUi(); this.buildSheet(); } }, `${open ? "▼" : "▶"} ${title}`));
      if (open) box.append(h("div", { class: "lbody" }, ...rows)); body.append(box);
    };
    // 地形
    const terrainKeys = LAYER_KEYS.filter((k) => k !== "cities");
    group("terrain", "地形", [...terrainKeys.map((k) => row("layer-" + k, LAYER_LABELS[k], L[k], (v) => this.store.set((s) => { s.layers[k] = v; if (!s.layersSet?.includes(k)) s.layersSet = [...(s.layersSet ?? []), k]; }))),
      row("layer-islandNames", "島名", L.islandNames !== false, (v) => this.store.set((s) => { s.layers.islandNames = v; if (!s.layersSet?.includes("islandNames")) s.layersSet = [...(s.layersSet ?? []), "islandNames"]; }))]);   // Stage 44 (2): the islands' names, apart from the city names
    // 交通 (eight rows)
    const roadRow = (id: string, label: string, keys: string[], kind: Kind) => row(id, label, L.roads && !keys.every(hid), (v) => { if (v && !L.roads) { this.store.set((s) => { s.layers.roads = true; }); setHide(["k:road", "k:hwy"].filter((k) => !keys.includes(k)), true); } setHide(keys, !v); refresh(); }, lineSample(kind));
    const railRow = (id: string, label: string, keys: string[], kind: Kind) => row(id, label, (L.rail ?? true) && !keys.every(hid), (v) => { if (v && L.rail === false) { this.store.set((s) => { s.layers.rail = true; }); setHide(["k:rail", "k:hsr", "k:maglev"].filter((k) => !keys.includes(k)), true); } setHide(keys, !v); refresh(); }, lineSample(kind));
    const airRow = (id: string, label: string, tier: "trunk" | "local") => row(id, label, (L.lanes ?? true) && !hid("air:" + tier), (v) => { if (v && L.lanes === false) { this.store.set((s) => { s.layers.lanes = true; }); setHide(["air:" + (tier === "trunk" ? "local" : "trunk")], true); } setHide(["air:" + tier], !v); refresh(); }, svg(tier === "trunk" ? arcPath(AIR_TRUNK_STYLE.casing!, "") + arcPath(AIR_TRUNK_STYLE.body, "") : arcPath(AIR_LOCAL_STYLE.body, "6 5")));
    const seaRow = (id: string, label: string, tier: "trunk" | "local") => row(id, label, !hid("fac:ferry") && !hid("sea:" + tier), (v) => { if (v && hid("fac:ferry")) { setHide(["fac:ferry"], false); setHide(["sea:" + (tier === "trunk" ? "local" : "trunk")], true); } setHide(["sea:" + tier], !v); refresh(); }, svg(ln(tier === "trunk" ? SEA_TRUNK_STYLE : SEA_LOCAL_STYLE)));
    const stRow = (id: string, label: string, keys: string[]) => row(id, label, !keys.every(hid), (v) => { setHide(keys, !v); refresh(); });
    group("traffic", "交通", [
      roadRow("lr-hwy", "高速道路", ["k:hwy"], "hwy"), roadRow("lr-road", "一般道路", ["k:road"], "road"), railRow("lr-hsr", "新幹線・リニア", ["k:hsr", "k:maglev"], "hsr"), railRow("lr-rail", "一般鉄道", ["k:rail"], "rail"),
      airRow("lr-air-trunk", "空路・幹線", "trunk"), airRow("lr-air-local", "空路・地方路線", "local"), seaRow("lr-sea-trunk", "海路・幹線", "trunk"), seaRow("lr-sea-local", "海路・地方航路", "local"),
      h("small", { class: "lnote" }, "状態(道路・鉄道)"),
      stRow("lr-s-planned", "計画・工事中・中断", ["st:concept", "st:planned", "st:building", "st:suspended"]), stRow("lr-s-unbuilt", "未成", ["st:unbuilt"]), stRow("lr-s-lost", "廃線・廃道(閉鎖・遺構)", ["st:closed", "st:lost"]),
      row("layer-plans", LAYER_LABELS.plans ?? "建設計画・未成線", L.plans, (v) => this.store.set((s) => { s.layers.plans = v; })),
      h("small", { class: "lnote" }, "国際線(地図の外へ。線の先に行き先の名前)"),
      row("layer-intl", "国際線(すべて)", L.intl !== false, (v) => this.store.set((s) => { s.layers.intl = v; if (!s.layersSet?.includes("intl")) s.layersSet = [...(s.layersSet ?? []), "intl"]; })),
      ...(L.intl !== false ? ([["road", "国際線・道路"], ["rail", "国際線・鉄道"], ["air", "国際線・空路"], ["sea", "国際線・海路"]] as const).map(([k, label]) => stRow("lr-intl-" + k, label, ["intl:" + k])) : []),   // Stage 44 (14): each mode on its own; switching off hides only the drawing
      h("small", { class: "lnote" }, "空港・港があっても、路線がなければ線は出ません。国際線は地図の外へ向かう線と行き先の名前で示します(下の「国際線」)。"),
    ]);
    const setLayer = (k: string, v: boolean) => this.store.set((s) => { (s.layers as Record<string, boolean>)[k] = v; if (!s.layersSet?.includes(k)) s.layersSet = [...(s.layersSet ?? []), k]; });
    // その他
    group("other", "その他", [
      row("layer-cities", LAYER_LABELS.cities ?? "都市", L.cities, (v) => setLayer("cities", v)),
      row("layer-econ", "都市の丸(金の輪=首都)と都市圏", L.econ ?? true, (v) => setLayer("econ", v)),
      row("layer-ports", "港湾", L.ports ?? true, (v) => setLayer("ports", v), svg(`<rect x="22" y="2" width="10" height="10" fill="${hex(PORT_COL2[1])}" stroke="#fff" stroke-width="1.2"/>`)),
      row("layer-airports", "空港", L.airports ?? true, (v) => setLayer("airports", v), svg(`<polygon points="10.3,5.7 15.8,5.7 15.8,0.2 18.0,0.2 18.0,5.7 22.4,5.7 22.4,7.9 18.0,7.9 18.0,13.4 15.8,13.4 15.8,7.9 10.3,7.9" fill="#ffffff" stroke="#222" stroke-width="0.9"/><polygon points="32.9,5.1 39.4,5.1 39.4,-1.4 42.0,-1.4 42.0,5.1 47.2,5.1 47.2,7.7 42.0,7.7 42.0,14.2 39.4,14.2 39.4,7.7 32.9,7.7" fill="#ffc83a" stroke="#222" stroke-width="1"/>`)),
      row("layer-signs", LAYER_LABELS.signs ?? "路線番号標識", L.signs, (v) => setLayer("signs", v)),
      row("layer-abandoned", LAYER_LABELS.abandoned ?? "廃線・廃道", L.abandoned ?? true, (v) => setLayer("abandoned", v)),
      row("lg-names", "路線名の文字(全路線)", this.names, (v) => { this.names = v; this.saveUi(); this.renderRoads(); }),
      row("layer-lite", "軽量表示(動作が重いとき)", this.lite, (v) => this.setLite(v)),
    ]);
    body.append(h("small", {}, "夜景は右上の月のボタンで切り替えます。"));
  }
  private buildHistory(body: HTMLElement) {
    body.append(h("h3", {}, "年表(新しい順)"));
    if (!this.sim) { body.append(h("small", {}, "開通の儀のあとに記録されます")); return; }
    if (this.sim.skippedMonths) body.append(h("div", { class: "issue warn" }, `${skippedLabel(this.sim)}(放置した実時間のうち、計算しきれず飛ばした分)`));
    for (const e of [...this.sim.events].reverse().slice(0, 80)) body.append(h("div", { class: "issue" }, `${ymLabel(this.sim.startYear, e.month)} ${e.text}`, h("br"), h("small", {}, `原因: ${e.cause}`)));
  }
  private buildRoadList(body: HTMLElement) {
    body.append(h("h3", {}, "路線一覧")); const sim = this.sim; if (!sim) return;
    const km = (r: typeof sim.routes[string]) => Math.round(r.edges.reduce((a, x) => a + (sim.edges[x.edgeId]?.lengthKm ?? 0), 0));
    for (const r of Object.values(sim.routes).filter((x) => x.active).sort((a, b) => (a.grade === b.grade ? a.number - b.number : a.grade === "national" ? -1 : 1))) {
      const es = r.edges.map((x) => sim.edges[x.edgeId]), q = Math.round(es.reduce((a, e) => a + e.quality, 0) / (es.length || 1));
      body.append(h("div", { class: "issue" }, `${routeLabel(r)} ${km(r)}km 品質${q}${r.oldEdges.length ? ` 旧道${r.oldEdges.length}` : ""} ${es.some((e) => e.lost) ? "(廃道あり)" : ""}`, h("br"), h("small", {}, `路線ID ${r.id} / 指定${ymLabel(sim.startYear, r.since)}`)));
    }
    body.append(h("h3", {}, "建設計画・未成線"));
    for (const p of Object.values(sim.projects).filter((x) => x.status !== "open").slice(-30)) body.append(h("div", { class: "issue warn" }, `[${PROJECT_LABEL[p.status]}/${KIND_LABEL[p.kind]}/${prefName(p.region)}] ${sim.nodes[p.from]?.name ?? "地点"}〜${sim.nodes[p.to]?.name ?? "地点"} (${Math.round((p.spentBu / (p.costBu || 1)) * 100)}%)`, h("br"), h("small", {}, p.reason)));
  }
  private buildLegend(body: HTMLElement) {
    if (this.real) { this.buildLegend23(body); return; }   // Stage 23: three axes (kind, tier, state); the classic legend below stays for the map-making game
    if (this.real) {
      const det = h("details", { id: "legend-ops", ...(this.legendOpen ? { open: "" } : {}) }, h("summary", {}, "表示の切替(地図に即反映・保存されます)")) as HTMLDetailsElement;
      det.addEventListener("toggle", () => { this.legendOpen = det.open; this.saveUi(); });
      const chk = (id: string, label: string, on: boolean, fn: (v: boolean) => void) => h("label", { class: "layer" }, h("input", { type: "checkbox", id, checked: on, onchange: (e: Event) => fn((e.target as HTMLInputElement).checked) }), label);
      const grp = (title: string, items: HTMLElement[]) => det.append(h("div", { class: "legend-group" }, h("b", {}, title), ...items));
      grp("種類", [chk("lg-roads", "道路", this.s.layers.roads, (v) => this.store.set((s) => { s.layers.roads = v; })), chk("lg-rail", "鉄道", this.s.layers.rail, (v) => this.store.set((s) => { s.layers.rail = v; })), chk("lg-ferry", "フェリー航路", !this.hide.has("fac:ferry"), () => this.toggleHide("fac:ferry")), chk("lg-names", "路線名の文字(全路線)", this.names, (v) => { this.names = v; this.saveUi(); this.renderRoads(); })]);
      grp("港湾・空港・航路・都市", [chk("lg-econ", "都市の丸(金の輪=首都)と都市圏", this.s.layers.econ ?? true, (v) => this.store.set((s) => { s.layers.econ = v; })), chk("lg-ports", "港湾", this.s.layers.ports, (v) => this.store.set((s) => { s.layers.ports = v; })), chk("lg-airports", "空港", this.s.layers.airports, (v) => this.store.set((s) => { s.layers.airports = v; })), chk("lg-lanes", "国内空路", this.s.layers.lanes, (v) => this.store.set((s) => { s.layers.lanes = v; })), chk("lg-lake", "湖上フェリー", !this.hide.has("fac:lake"), () => this.toggleHide("fac:lake"))]);
      // Stage 9: the map shows kinds; the administrative grades stay in the ledger, the route details and the history
      const K: [string, string][] = [["road", "道路"], ["hwy", "高速道路"], ["rail", "鉄道"], ["hsr", "新幹線"], ["maglev", "リニア"]];
      grp("道路・鉄道の種類", K.map(([k, l]) => chk("lg-k-" + k, l, !this.hide.has("k:" + k), () => this.toggleHide("k:" + k))));
      const ST: [string, string][] = [["open", "供用中"], ["building", "工事中"], ["planned", "計画"], ["unbuilt", "未成"], ["closed", "廃止(閉鎖)"], ["lost", "廃道・遺構"], ["dormant", "休止"]];
      grp("状態", ST.map(([k, l]) => chk("lg-s-" + k, l, !this.hide.has("st:" + k), () => this.toggleHide("st:" + k))));
      body.append(det);
    }
    body.append(h("h3", {}, "凡例(色だけに頼らず、線の種類と文字で区別します)"));
    const row = (svg: string, text: string) => { const d = h("div", { class: "legend-row" }); d.innerHTML = `<svg width="64" height="14" viewBox="0 0 64 14" aria-hidden="true">${svg}</svg><span>${text}</span>`; body.append(d); };
    const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
    body.append(h("h3", {}, "色=現在の状態(品質)"));
    for (const c of COND) row(`<line x1="2" y1="7" x2="62" y2="7" stroke="${hex(c.col)}" stroke-width="5" stroke-linecap="round"/>`, `${c.label}(品質${c.min}以上${c.label === "荒廃" ? "〜" : ""})`);
    body.append(h("h3", {}, "線の種類=供用状態"));
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#ffe14a" stroke-width="5" stroke-linecap="round"/>`, "実線: 供用中");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#ffe14a" stroke-width="4" stroke-dasharray="10 6"/>`, "長い破線: 休止(需要がほぼゼロ)");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#9aa4ad" stroke-width="2" stroke-dasharray="5 4"/>`, "灰色の破線: 閉鎖");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#2b2b2b" stroke-width="2" stroke-dasharray="2 5"/>`, "極細の点線: 廃道");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#ffe14a" stroke-width="4" stroke-dasharray="9 3 2 3"/>`, "一点鎖線: 旧道(バイパスができた区間)");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#5bd66b" stroke-width="5"/><line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="1"/>`, "白い中心線: バイパス・新道");
    body.append(h("h3", {}, "太さ=規格 / 縁の色=行政指定"));
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#bbb" stroke-width="2"/>`, `細い: ${STANDARD_LABEL.rural}`); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#bbb" stroke-width="4"/>`, `中: ${STANDARD_LABEL.standard}`); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#bbb" stroke-width="7"/>`, `太い: ${STANDARD_LABEL.highgrade}`);
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="${hex(CASING.national)}" stroke-width="8"/><line x1="2" y1="7" x2="62" y2="7" stroke="#ffe14a" stroke-width="4"/>`, "赤茶の縁: 国道"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="${hex(CASING.ken)}" stroke-width="8"/><line x1="2" y1="7" x2="62" y2="7" stroke="#ffe14a" stroke-width="4"/>`, "緑の縁: 県道"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="${hex(CASING.fu)}" stroke-width="8"/><line x1="2" y1="7" x2="62" y2="7" stroke="#ffe14a" stroke-width="4"/>`, "紫の縁: 府道"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="${hex(CASING.none)}" stroke-width="6"/><line x1="2" y1="7" x2="62" y2="7" stroke="#ffe14a" stroke-width="3"/>`, "灰の縁・細め: 市町村道(指定なし)");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#2f8fd8" stroke-width="3" stroke-dasharray="7 5"/>`, "青の破線: フェリー航路(海の上。道路ではありません)"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#1b3f8f" stroke-width="2.4" stroke-dasharray="7 5"/>`, "紺の破線: 鉄道連絡船");
    body.append(h("h3", {}, "道路・鉄道の種類"));
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#3d3d3d" stroke-width="6"/><line x1="2" y1="7" x2="62" y2="7" stroke="#5bd66b" stroke-width="3.5"/>`, "道路(国道・府県道などの区分は路線帳と路線の詳細に記録)");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#0b7a3e" stroke-width="8"/><line x1="2" y1="7" x2="62" y2="7" stroke="#5bd66b" stroke-width="4.5"/><line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="1"/>`, "高速道路(緑の縁取り＋白い中心線)");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="6"/><line x1="2" y1="7" x2="62" y2="7" stroke="#12284d" stroke-width="3.5"/><line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 5"/>`, "鉄道(国鉄・私鉄の区別は路線帳と路線の詳細に記録)");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="7"/><line x1="2" y1="7" x2="62" y2="7" stroke="#1e6fd9" stroke-width="5"/><line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="1.2"/>`, "新幹線(青＋白い中心線)");
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="7"/><line x1="2" y1="7" x2="62" y2="7" stroke="#a52fd0" stroke-width="5"/><line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="1.6" stroke-dasharray="6 4"/>`, "リニア(紫＋白い破線。2000年以降、技術が追いつけば)");
    body.append(h("h3", {}, "港湾・空港・航路"));
    row(`<rect x="6" y="4" width="6" height="6" fill="#4f95d6" stroke="#fff"/><rect x="26" y="1" width="11" height="11" fill="#0f3f8c" stroke="#fff"/>`, "四角: 港(小=地方・重要港湾、大=国際拠点港湾以上)");
    row(`<text x="6" y="12" font-size="11" fill="#fff" stroke="#222" stroke-width="0.5">✈</text><text x="30" y="13" font-size="16" fill="#ffc83a" stroke="#222" stroke-width="0.5">✈</text>`, "飛行機: 空港(小=地方空港、大＝金色=国際ハブ空港)");
    row(`<path d="M2 10 Q20 2 34 8 T62 6" fill="none" stroke="#2f8fd8" stroke-width="3" stroke-dasharray="7 5"/>`, "青の破線: 国内のフェリー航路(海岸から離れた海の上を通る)。国際航路は計算だけで、地図には描きません");
    body.append(h("h3", {}, "建設計画"));
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#39d6c8" stroke-width="3" stroke-dasharray="2 4"/>`, "水色の点線: 計画"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#3aa0ff" stroke-width="3" stroke-dasharray="7 4"/>`, "青の破線: 工事中"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#ff8f1f" stroke-width="3" stroke-dasharray="7 4"/>`, "橙の破線: 中断"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#b04bff" stroke-width="3" stroke-dasharray="7 4"/>`, "紫の破線: 未成線");
    body.append(h("h3", {}, "比較表示の縁取り"));
    row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#ff3b3b" stroke-width="8" stroke-opacity=".6"/>`, "赤: 品質が大きく低下"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#111" stroke-width="8" stroke-opacity=".6"/>`, "黒: 休止・閉鎖・廃道に悪化"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#39a0ff" stroke-width="8" stroke-opacity=".6"/>`, "青: 基準年にはなかった道路"); row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#39e08a" stroke-width="8" stroke-opacity=".6"/>`, "緑: 改善・復旧");
    if (this.real) {
      body.append(h("h3", {}, "鉄道(紺の線＋白い点線)"));
      row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="6"/><line x1="2" y1="7" x2="62" y2="7" stroke="#12284d" stroke-width="3.5"/><line x1="2" y1="7" x2="62" y2="7" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 5"/>`, "紺: 供用中(状態が悪いほど灰色に近づく)");
      row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#3a4f78" stroke-width="3.5" stroke-dasharray="10 6"/>`, "紺の長い破線: 運休(利用がほぼゼロ)");
      row(`<line x1="2" y1="7" x2="62" y2="7" stroke="#9aa4ad" stroke-width="2" stroke-dasharray="5 4"/>`, "灰色の破線: 廃止 ／ 極細の点線: 廃線跡");
      body.append(h("small", {}, "鉄道の標識: 紺の四角=国鉄「鉄N」、白地に枠=私鉄(事業者名の頭文字＋番号)。通称「酷鉄」(国鉄)・「死鉄」(私鉄)は、利用が少なく保守が行き届かない線に後から付く呼び名で、正式名称ではありません。"));
    }
    body.append(h("small", {}, "標識: 国=丸(赤)・県=角丸(緑)・府=五角形(紫)。通称(酷・険・腐)は荒れた細い道に後から付く呼び名で、行政指定ではありません。"));
  }
  /** Stage 23: the legend of the real game on three axes -- kind (6) × tier (メイン/サブ/ローカル = thick/medium/thin) × state (供用中/計画/廃線/未成 = the line style) -- with one sample per value, not one per combination.
   *  What the game keeps inside (休止, 旧道, 工事中, 中断, 廃道 ...) is drawn as before and named under the four states; the switches act on exactly those keys. */
  private buildLegend23(body: HTMLElement) {
    const det = h("details", { id: "legend-ops", ...(this.legendOpen ? { open: "" } : {}) }, h("summary", {}, "表示の切替(地図に即反映・保存されます)")) as HTMLDetailsElement;
    det.addEventListener("toggle", () => { this.legendOpen = det.open; this.saveUi(); });
    const chk = (id: string, label: string, on: boolean, fn: (v: boolean) => void) => h("label", { class: "layer" }, h("input", { type: "checkbox", id, checked: on, onchange: (e: Event) => fn((e.target as HTMLInputElement).checked) }), label);
    const multi = (id: string, label: string, keys: string[]) => chk(id, label, !keys.every((k) => this.hide.has(k)), () => { const allHidden = keys.every((k) => this.hide.has(k)); for (const k of keys) { if (allHidden) this.hide.delete(k); else this.hide.add(k); } this.saveUi(); this.renderRoads(); this.buildSheet(); });
    const grp = (title: string, items: HTMLElement[]) => det.append(h("div", { class: "legend-group" }, h("b", {}, title), ...items));
    grp("交通種別", [multi("lg-k-hwy", "高速道路", ["k:hwy"]), multi("lg-k-road", "一般道路", ["k:road"]), multi("lg-k-hsr", "新幹線・リニア", ["k:hsr", "k:maglev"]), multi("lg-k-rail", "一般鉄道", ["k:rail"]), multi("lg-air-trunk", "空路・幹線", ["air:trunk"]), multi("lg-air-local", "空路・地方路線", ["air:local"]), multi("lg-ferry", "海路・幹線", ["sea:trunk"]), multi("lg-sea-local", "海路・地方航路", ["sea:local", "fac:lake"]), chk("lg-lanes", "空路(全体)", this.s.layers.lanes, (v) => this.store.set((s) => { s.layers.lanes = v; }))]);   // Stage 43: the same eight rows as the layer window
    grp("状態", [multi("lg-s-open", "供用中(休止を含む)", ["st:open", "st:dormant"]), multi("lg-s-planned", "計画(構想・計画・工事中・中断)", ["st:concept", "st:planned", "st:building", "st:suspended"]), multi("lg-s-lost", "廃線(閉鎖・廃道・遺構)", ["st:closed", "st:lost"]), multi("lg-s-unbuilt", "未成", ["st:unbuilt"])]);
    grp("そのほか", [chk("lg-econ", "都市の丸(金の輪=首都、紫の輪=政令特区・政令指定都市)と都市圏", this.s.layers.econ ?? true, (v) => this.store.set((s) => { s.layers.econ = v; })), chk("lg-ports", "港湾", this.s.layers.ports, (v) => this.store.set((s) => { s.layers.ports = v; })), chk("lg-airports", "空港", this.s.layers.airports, (v) => this.store.set((s) => { s.layers.airports = v; })), chk("lg-names", "路線名の文字(全路線)", this.names, (v) => { this.names = v; this.saveUi(); this.renderRoads(); })]);
    body.append(det);
    body.append(h("small", { id: "legend-note" }, "凡例(線のサンプル)は、地図の端の縦長の帯に出ます。メニューの「凡例」ボタンで出し入れし、帯の ◀▶ で左右を切り替えます。ここは、地図に出す種類と状態を切り替える画面です。休止・旧道・工事中・中断・廃道などの細かな状態は、ゲームの内部では区別したまま記録され、線の描き方も従来どおりです(凡例が4状態にまとめているだけです)。"));
    body.append(h("div", { class: "row" }, h("button", { id: "legend-open-strip", type: "button", onclick: () => { this.setLegendShown(true); this.openSheet(null); } }, "縦長の凡例を出す")));
  }
  private buildWhy(body: HTMLElement) {
    const sim = this.sim, w = this.world; body.append(h("h3", {}, "この道路は、なぜ今こうなのか")); if (!sim || !w || !this.selEdge || !sim.edges[this.selEdge]) { body.append(h("small", {}, "「なぜ?」を選び、道路をタップしてください")); return; }
    const e = sim.edges[this.selEdge], nm = (id: string) => sim.nodes[id]?.name ?? "地点", routes = Object.values(sim.routes).filter((r) => r.active && (r.edges.some((x) => x.edgeId === e.id) || r.oldEdges.includes(e.id)));
    const line = (t: string, id?: string) => body.append(h("div", { class: "issue", id }, t));
    line(`${nm(e.a)}〜${nm(e.b)}(${Math.round(e.lengthKm)}km・${prefName(e.region)})`, "why-title");
    line(`行政指定: ${routes.length ? routes.map((r) => routeOfficial(r) + (r.oldEdges.includes(e.id) ? "の旧道" : "")).join("・") : "市町村道(指定なし)"}${e.nick && routes[0] ? ` ／ 通称: ${NICK_LABEL[routes[0].grade]}(細く荒れた道に後から付いた呼び名)` : ""}`, "why-designation");
    const rail = e.mode === "rail", unit = rail ? "人/日" : "台/日";
    if (rail) line(`事業者: ${sim.operators[e.op ?? "jnr"]?.name ?? "国鉄"}${e.nick ? " ／ 通称: " + (e.op === "jnr" ? "酷鉄" : "死鉄") + "(利用が少なく保守が行き届かない線に後から付く呼び名)" : ""}`, "why-operator");
    line(`規格: ${rail ? STANDARD_LABEL_RAIL[e.standard] : STANDARD_LABEL[e.standard]}${rail ? "" : ` ／ 路面: ${SURFACE_LABEL[e.surface]}`} ／ 品質${Math.round(e.quality)}・${rail ? "荒廃" : "風化"}${Math.round(e.weathering)}・最大勾配${e.maxGradePct}%${e.curv ? `・曲がり${e.curv}rad/km` : ""}${e.facility ? ` ／ 施設: ${e.facilityName ? displayName(e) : ""}(${e.facility === "tunnel" ? "トンネル" : "橋"})${fictionMark(facilityFiction(e, e.builtMonth !== null ? monthToYM(sim.startYear, e.builtMonth).year : yearOf(sim)))}` : ""}`);
    line(`状態: ${e.built < 1 ? `工事中(${Math.round(e.built * 100)}%)` : STATE_LABEL[e.state]}${e.builtMonth !== null ? ` ／ 供用${monthToYM(sim.startYear, e.builtMonth).year}年〜` : ""}`, "why-state");
    line(`需要(${unit}): 旅客の通過${Math.round(e.through)}・沿線${Math.round(e.local)}${sim.stage3 ? ` ／ 貨物${Math.round(e.freight)}` : ""} ／ 通過のピーク${Math.round(e.peakThrough)} ／ 需要ゼロ${e.zeroYears}年`, "why-demand");
    if (e.bypassedBy.length) line(`旧道: ${e.bypassedBy.map((id) => `${nm(sim.edges[id]?.a)}〜${nm(sim.edges[id]?.b)}`).join("、")}のバイパス開通で通過交通が移った。沿線需要${Math.round(e.local)}台/日${e.local >= 40 ? "が残るため管理継続" : "は小さい"}`, "why-old");
    if (e.bypassOf.length) line("バイパス・新道: 旧道の通過交通を引き受けている", "why-new");
    if ((e.facility === "bridge" || e.facility === "tunnel") && e.cells.length >= 2) {   // Stage 46c: the lines that share this bridge / tunnel (drawn as one structure on the map)
      const all = Object.values(sim.edges).filter((x) => (x.facility === "bridge" || x.facility === "tunnel") && x.built >= 1 && x.state !== "lost" && x.state !== "closed");
      const grp = sharedGroups46(all.includes(e) ? all : [...all, e], (c) => w.cellPos(c)).get(e.id), fac = e.facility === "tunnel" ? "トンネル" : "橋";
      if (grp && grp.members.length > 1) {
        body.append(h("h3", { id: "why-shared-head" }, `この${fac}を通る交通(${grp.members.length}本・地図では1本で表示)`));
        const KL: Record<string, string> = { road: "道路", hwy: "高速道路", rail: "鉄道", hsr: "新幹線", maglev: "リニア" };
        grp.members.forEach((id, i) => {
          const m = sim.edges[id]; if (!m) return; const rs = Object.values(sim.routes).filter((r) => r.active && (r.edges.some((x) => x.edgeId === id) || r.oldEdges.includes(id)));
          const yr = m.builtMonth !== null ? `${monthToYM(sim.startYear, m.builtMonth).year}年〜` : "", hist = m.hist.slice(-3).map((hh) => `${ymLabel(sim.startYear, hh.m)} ${hh.t}`).join(" ／ ");
          body.append(h("div", { class: "issue", id: "why-shared-" + i }, h("b", {}, `${KL[kindOf(m)] ?? "道路"}`), ` ${rs.length ? rs.map((r) => routeOfficial(r)).join("・") : m.mode === "rail" ? sim.operators[m.op ?? "jnr"]?.name ?? "鉄道" : "指定なし"} ${yr}${id === e.id ? "(表示中)" : ""}`,
            hist ? h("br") : "", hist ? h("small", {}, hist) : "", id === e.id ? "" : h("button", { type: "button", class: "why-shared-pick", onclick: () => { this.selEdge = id; this.renderRoads(); this.buildSheet(); } }, "この路線を見る")));
        });
      }
    }
    body.append(h("h3", {}, "この道路の履歴(永続記録)"));
    for (const hh of [...e.hist].reverse()) body.append(h("div", { class: "issue" }, `${ymLabel(sim.startYear, hh.m)} ${hh.t}`));
    const evs = sim.events.filter((x) => x.refs.edge === e.id).slice(-6).reverse(); if (evs.length) { body.append(h("h3", {}, "関連する年表の出来事")); for (const x of evs) body.append(h("div", { class: "issue" }, `${ymLabel(sim.startYear, x.month)} ${x.text}`, h("br"), h("small", {}, `原因: ${x.cause}`))); }
  }
  private buildScenery(body: HTMLElement) {
    body.append(h("h3", {}, "風景用JSON")); if (!this.scenery) { body.append(h("small", {}, "「風景JSON」を選び、地図上の地点をタップしてください")); return; }
    const txt = JSON.stringify(this.scenery, null, 1);
    body.append(h("pre", { id: "scenery-json", style: "white-space:pre-wrap;font-size:11px;max-height:34dvh;overflow:auto" }, txt),
      h("div", { class: "row" }, h("button", { onclick: async () => { try { await navigator.clipboard.writeText(txt); this.toast("コピーしました"); } catch { this.toast("コピーできません"); } } }, "コピー"),
        h("button", { onclick: () => this.download(txt, "kfm-scenery.json") }, "保存")));
  }
  private download(text: string, name: string) { const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  private menuTok = 0;
  /** Stage 26: the menu is built from several awaits; two builds in flight (the clock finishing a checkpoint while the sheet is being opened) used to append their rows twice -- only the latest one is put on the sheet. */
  async buildMenu(body: HTMLElement) {
    const tok = ++this.menuTok, tmp = document.createElement("div"); await this.buildMenuInner(tmp);
    if (tok === this.menuTok && this.sheet === "menu") body.append(...Array.from(tmp.childNodes));
  }
  private async buildMenuInner(body: HTMLElement) {
    const ops = h("div", { id: "menu-ops" });   // Stage 38 (G): the three operation buttons of this panel -- JSON export (with JSON import), 道路だけやり直す, 最初からやり直す -- are at the TOP now (names, order and actions unchanged)
    ops.append(h("div", { class: "row" },
      h("button", { id: "export", onclick: () => this.exportFile() }, "JSONエクスポート"),
      h("label", {}, "JSON読込 ", h("input", { type: "file", accept: ".json,application/json", id: "import", onchange: async (e: Event) => { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; const p = parseSave(await f.text()); if (!p.ok) { this.toast("読み込めません: " + p.problems[0]); return; } void this.adopt(p); } }))));
    if (this.s.finalized) ops.append(h("div", { class: "row" }, this.real ? "" : h("button", { id: "unlock-menu", onclick: () => this.unlockMap() }, "地図のロックを解除して編集"), this.sim ? h("button", { id: "restart-roads", onclick: () => { if (confirm("道路を消して開通の儀からやり直します(地図は維持)。よろしいですか?")) { this.sim = null; this.cerDraft = {}; this.persist(); this.go(6); this.onChange(); } } }, "道路だけやり直す") : h("small", {}, "")));
    ops.append(h("div", { class: "row" }, h("button", { id: "reset", onclick: () => { if (confirm("初期状態に戻します。よろしいですか?")) { this.sim = null; this.pendingSim = null; this.cerDraft = {}; this.wizReset(); this.store.replace(this.real ? realState(this.s.seed) : defaultState(this.s.seed)); this.r.fit(this.s); } } }, "最初からやり直す")));
    body.append(ops);
    if (this.real && this.sim?.stage3) body.append(h("div", { class: "note", id: "reloc-diag" }, relocDiag(this.sim)));   // Stage 29: the schedule of the relocation events, and whether this game began with it
    body.append(h("h3", {}, "セーブ / ロード / 出力"));
    const pfx = this.real ? "s3:" : "", slots = [1, 2, 3, 4, 5].map((i) => `${pfx}slot${i}`), have = new Set(await listSlots()), metas = await Promise.all(slots.map((n) => (have.has(n) ? slotMeta(n) : Promise.resolve(null))));
    const NUM = ["①", "②", "③", "④", "⑤"];   // Stage 23: one line a slot -- number, the capital and sub-capital OF THAT SAVE, the year it was saved, 保存 / 読込
    slots.forEach((n, i) => {
      const m = metas[i], used = have.has(n), text = m ? `${m.capital} / ${m.sub} / ${m.year === null ? "開始前" : m.year + "年"}` : used ? "(読めないデータ)" : "(空)";
      body.append(h("div", { class: "slot-row", id: "slot-" + (i + 1) }, h("span", { class: "slot-no" }, NUM[i]), h("span", { class: "slot-text" + (used ? "" : " empty"), title: text }, text),
        h("button", { class: "slot-save", onclick: async () => { if (used && !confirm(`${NUM[i]}は使用中です(${text})。上書きしますか?`)) return; this.toast((await saveGame(n, this.snapshot())) ? "セーブしました" : "セーブできません(ブラウザの保存が無効)"); this.buildSheet(); } }, "保存"),
        h("button", { class: "slot-load", disabled: !used, onclick: async () => { const l = await loadGame(n); if (l) void this.adopt(l); else this.toast("ロードできません"); } }, "読込")));
    });
    if (this.real) await this.buildCheckpoints(body);
    { const od = await listOldData(pfx); if (od.length) { const d = h("details", { id: "old-data" }, h("summary", {}, `旧版のデータ(${od.length}件・読み込みません)`));
      for (const o of od) d.append(h("div", { class: "slot-row old-row" }, h("span", { class: "slot-text", title: o.reason }, `${o.label}${o.savedAt ? " / " + new Date(o.savedAt).toLocaleDateString("ja-JP") : ""} … ${o.reason}`)));
      d.append(h("small", {}, "これらは消していません。別の版で開き直すと読めることがあります。")); body.append(d); } }
    if (this.stepId === "confirm") {
      const errs = this.issues.filter((i) => i.severity === "error").length, ready = errs === 0 && !!this.terrain;
      body.append(h("h3", {}, "最終確定"));
      body.append(h("div", { class: "row" }, h("button", { id: "finalize", disabled: !ready, onclick: () => this.finalize() }, this.s.finalized ? "確定済み(再確定)" : "この地図を最終確定"), h("small", {}, ready ? "確定すると地理IDと座標変換APIが固定されます" : errs ? "不正を直してください" : "地形生成の完了を待ってください")));
      if (this.terrain) { const t = this.terrain.stats; body.append(h("small", {}, `陸地${t.landCells}セル / 河川${t.riverCount}本 / 府県${t.prefCount} / 都市補正${t.citiesMoved} / hash ${this.terrain.hash}`)); }
    }
  }
  /** Stage 26: the 自動セーブポイント list -- year, 50-year or just-before-relocation, the seats it was saved with; 読込 continues the game from there. Kept apart from the numbered slots. */
  private async buildCheckpoints(body: HTMLElement) {
    const all = await listCheckpoints(idbCpStore), id = this.sim ? identityOf(this.sim) : null; body.append(h("h3", { id: "cp-title" }, "自動セーブポイント"));
    const list = id ? all.filter((e) => inHistory(e, id)) : [], old = id ? all.filter((e) => !e.wid) : all.filter((e) => !e.wid);
    const mb = (e: CpEntry) => `${(e.bytes / 1048576).toFixed(1)}MB`;
    const row = (e: CpEntry, legacy: boolean) => {
      const label = e.kind === "decision" ? e.v === 3 && e.dk === "kaigen" ? `${e.year}年 改元の直前` : `${e.year}年 判断直前(${e.dk === "kaigen" ? "改元" : e.dk === "policy" ? "政策介入" : e.dk === "reloc" ? "遷都" : "判断"})` : e.kind === "reloc" ? `${e.year}年 遷都の${e.v === 3 ? "直前" : e.v ? "直後" : "直前(旧)"}(第${e.n ?? "?"}回)` : `${e.year}年 50年ごと`, text = `${label} / ${e.capital} / ${e.sub} / ${mb(e)}`;
      body.append(h("div", { class: "slot-row cp-row" + (legacy ? " cp-legacy" : ""), id: `cp-${e.year}-${e.kind}${e.dk ? "-" + e.dk : ""}` + (legacy ? "-old" : "") }, h("span", { class: "slot-text", title: text }, text),
        h("button", { class: "slot-load cp-load", onclick: async () => { if (!confirm(`${label}から再開します。今のゲームは、保存していなければ失われます。よろしいですか?`)) return; const j = await readCheckpoint(idbCpStore, e); if (!j) { this.toast("読み込めません(データが見つかりません)"); return; } const p = parseSave(j); if (p.ok && p.sim) { if (e.kind === "decision") prepareDecisionLoad(p.sim); void this.adopt(p); } else this.toast("読み込めません: " + (p.problems[0] ?? "壊れたデータ")); } }, "読込")));
    };
    if (!list.length) body.append(h("div", { class: "slot-row", id: "cp-empty" }, h("span", { class: "slot-text empty" }, "(この世界ではまだありません)")));
    for (const e of list) row(e, false);
    if (old.length) { const d = h("details", { id: "cp-old" }, h("summary", {}, `出所不明の旧データ(${old.length}件)`)); body.append(d); const keep = body; const tmp = h("div", {}); body.append(tmp); for (const e of old) row(e, true); const rows = [...body.querySelectorAll(".cp-legacy")]; for (const r of rows) d.append(r); tmp.remove(); void keep; }
  }
  private saveAfterAttach = false;
  private async adopt(l: { map: any; sim: SimState | null; quarantine: unknown; problems: string[] }) {
    // the two games keep separate data: a file from the other one is refused rather than half-loaded
    if (this.real !== !!l.map?.real) { this.toast(this.real ? "旧版(架空の日本列島)のデータです。URLの末尾に ?legacy=1 を付けた旧版で開いてください" : "実在の日本版のデータです。?legacy=1 を付けない通常のURLで開いてください"); return; }
    // Stage 29: a load the player asked for is the game AS IT WAS SAVED: the real time since it was saved (hours, a day) is never played forward -- the catch-up that carries a running game across a time away used to
    // run on a loaded 2050 checkpoint too, simulated up to 30 years at once and put the game back at about 2080
    if (l.sim) { l.sim.lastWallMs = 0;
      // Stage 30A: a load restores the world and timeline it was saved in; if that timeline already holds a later checkpoint, the game goes on as a new branch (a save from before Stage 30A becomes a world of its own)
      let br = false; try { br = assignBranch(l.sim, await listCheckpoints(idbCpStore)); } catch { ensureIdentity(l.sim); } if (br) l.problems = [...l.problems, "別の分岐として続けます"]; }
    // Stage 45: a load (a save taken just before an era change or a relocation, above all) starts the decision afresh: nothing of a choice made on the screen before the load is carried into it
    this.e22 = null; this.e22Pick = null; this.rwStage = 0; this.rwSkip = false; this.rwSnap = null; this.rwDraft = null; this.spMode = "new"; this.spSym = null; this.shownPending = ""; this.road0Told = false; if (this.sheet === "e2200" || this.sheet === "kaigen" || this.sheet === "rwreview" || this.sheet === "policy") { this.sheet = null; this.buildSheet(); }
    this.sim = null; this.cerDraft = {}; this.pin = null; this.store.replace(l.map); this.creationPrimed = false; this.creationStatus.clear(); this.pendingSim = l.sim; this.saveAfterAttach = !!l.sim; this.r.fit(l.map);
    if (l.quarantine) putRaw(this.saveKey + ":quarantine", { savedAt: Date.now(), quarantine: l.quarantine });
    if (l.quarantine) this.toast(`道路データは読み込めませんでした(地図だけ読み込み。保存データは消していません): ${l.problems.find((p) => !/退避/.test(p)) ?? l.problems[0] ?? "原因不明"}`);   // Stage 37: a refused road network is never reported as a successful load
    else this.toast("読み込みました" + (l.problems.length ? `(${l.problems[0]})` : "")); this.onChange();
    if (this.terrain && this.pendingSim) this.attachPendingSim();   // Stage 26: the same map (a checkpoint, or a slot of this very map) needs no new terrain, so nothing else would ever attach the loaded game
  }
  finalize() {
    if (!this.terrain || this.issues.some((i) => i.severity === "error")) return;
    this.store.set((s) => { s.finalized = true; }); this.persist(); this.toast("最終確定しました。JSONエクスポートで書き出せます");
  }
  exportFile() {
    const geo = this.s.finalized && this.terrain ? new GeoMap(this.s, this.terrain).summary() : undefined;
    const blob = new Blob([exportGame(this.snapshot(), { geo })], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: this.s.finalized ? "kfm-map-final.json" : "kfm-map-draft.json" });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
}
export { tOf };
