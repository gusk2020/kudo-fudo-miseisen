/**
 * Stage 23: choosing a line to see on the map. One piece of code serves both ways in: a row of the ledger and a number of the 路線番号一覧 are turned into the same HlTarget
 * (the edges the game still has the position of, plus the two ends of a flight) and handed to App.toggleHl. Choosing never changes the game: it only says which edges to draw in the highlight colour.
 * While a line is chosen the ledger shrinks to a small bar (name, ◀ ▶ to the next line of the list, 解除, 通常サイズ) so the map stays visible.
 */
import type { App } from "./app";
import { h } from "./app";
import { NUM_CLASSES, NUM_STATE_LABEL, chipOf, histOf, labelOf, maxNumber, routeEdges, type ChipKind, type NumClass, type NumEntry } from "../sim/numreg";
import { routeLabel } from "../sim/engine";
import type { SimProject, SimRoute, SimState } from "../sim/types";
import { edgePoints } from "../sim/network";
import { seaPath } from "../render/seaPath";
import { isLakeFerry } from "../sim/ferry";
import type { Vec } from "../core/types";
import type { World } from "../sim/world";
import { readingOf, shownSymbol, specialFullNameFor, specialRoutes, symsOf, routeComplete } from "../sim/special41";
import { trackLabel45 } from "../sim/track45";
import { foreignName } from "../sim/hubs";

export interface HlTarget { id: string; label: string; edges: string[]; air?: [Vec, Vec] }
export const targetOfRoute = (r: SimRoute): HlTarget => ({ id: "r:" + r.id, label: routeLabel(r), edges: [...r.edges.map((x) => x.edgeId), ...r.oldEdges] });
export const targetOfProject = (sim: SimState, p: SimProject): HlTarget => ({ id: "p:" + p.id, label: `${sim.nodes[p.from]?.name ?? "地点"}〜${sim.nodes[p.to]?.name ?? "地点"}`, edges: p.edgeIds });
export function targetOfEdges(id: string, label: string, edges: string[]): HlTarget { return { id, label, edges }; }
const className = (c: NumClass) => NUM_CLASSES.find((x) => x[0] === c)![1];
/** The same target for a numbered line, from the register: the route's current edges when it is one, else the edges last known; a flight or sea lane between two cities gets its two ends only if both are known. */
export function targetOfEntry(sim: SimState, w: World | null, cls: NumClass, en: NumEntry): HlTarget {
  const edges = en.key.startsWith("r:") ? routeEdges(sim, en.key.slice(2)) : en.edges.slice();
  const t: HlTarget = { id: en.key, label: `${className(cls)}${en.n}号 ${labelOf(sim, en)}`, edges };
  if (en.ends && w) { const a = w.cityById.get(en.ends[0])?.pos, b = w.cityById.get(en.ends[1])?.pos; if (a && b) { t.air = [a, b]; t.label = `${className(cls)}${en.n}号 ${w.cityById.get(en.ends[0])!.name}〜${w.cityById.get(en.ends[1])!.name}`; } }
  return t;
}

export const CHIP_GLYPH: Record<ChipKind, string> = { active: "●", planned: "◐", unbuilt: "▲", abolished: "×", void: "欠", revived: "★", gap: "欠" };
export const CHIP_LABEL: Record<ChipKind, string> = { active: "供用中", planned: "計画中", unbuilt: "未成", abolished: "廃線", void: "欠番(統合)", revived: "復活", gap: "欠番" };
const PAGE = 100;

/** The small bar the ledger becomes while a line is chosen: its name, and ◀ ▶ (the next line of the list), 解除, 通常サイズ -- on two short lines, so the map stays visible. */
export function buildMini(app: App, body: HTMLElement) {
  const t = app.hl!;
  body.append(h("div", { class: "led-mini", id: "led-mini" }, h("b", { id: "led-mini-name", title: t.label }, t.label),
    h("div", { class: "row" },
      h("button", { id: "hl-prev", type: "button", onclick: () => app.stepHl(-1) }, "◀"), h("button", { id: "hl-next", type: "button", onclick: () => app.stepHl(1) }, "▶"),
      h("button", { id: "hl-clear", type: "button", onclick: () => app.clearHl() }, "解除"), h("button", { id: "hl-full", type: "button", onclick: () => { app.ledgerMini = false; app.buildSheet(); } }, "通常サイズ"))));
  if (!t.edges.length && !t.air) body.append(h("small", {}, "位置の記録が残っていないため、地図には描けません"));
}

/** 台帳の先頭の切替: 通常台帳 / 路線番号一覧. */
export function modeBar(app: App, mode: "normal" | "numbers", set: (m: "normal" | "numbers") => void): HTMLElement {
  const modes = (["normal", "numbers"] as const).map((m) => h("button", { id: "led-mode-" + m, type: "button", class: mode === m ? "mode on" : "mode", "aria-pressed": mode === m ? "true" : "false", onclick: () => { if (mode !== m) { app.clearHl(false); set(m); app.buildSheet(); } } }, m === "normal" ? "通常の路線帳" : "路線番号一覧"));
  // Stage 38 (F): 「なぜ?」 moved here from the basic display (same row as the two modes, so the ledger is no taller)
  const why = h("button", { id: "tool-why", type: "button", title: "なぜ?(線路・道路をタップ)", class: app.isWhyOn() ? "mode on" : "mode", "aria-pressed": app.isWhyOn() ? "true" : "false", onclick: () => app.startWhy() }, "なぜ?(タップ)");
  return h("div", { class: "row", id: "led-modes" }, ...modes, why);
}

/** 路線番号一覧: the six classes, each counted from 1; a page of at most 100 numbers at a time. */
export function buildNumberList(app: App, body: HTMLElement, st: { numClass: NumClass; numPage: number }, compact = false) {
  const sim = app.sim!, reg = sim.numreg; const w = app.world;
  if (!compact) body.append(h("small", {}, "分類ごとに1番から。一度発行された番号は別の路線に使い回されません。番号をタップすると地図で強調し、自動で拡大します(もう一度で解除)。"));
  body.append(h("div", { class: "row", id: "num-classes" }, ...NUM_CLASSES.map(([c, l]) => h("button", { id: "num-cls-" + c, type: "button", class: st.numClass === c ? "mode on" : "mode", "aria-pressed": st.numClass === c ? "true" : "false", onclick: () => { app.clearHl(false); st.numClass = c; st.numPage = 0; app.buildSheet(); } }, l))));
  if (!compact) { const extra = h("div", { class: "row", id: "num-classes-44" }); for (const [c, l] of [["special", "特殊号線"], ["intl", "国際"]] as const) extra.append(h("button", { id: "num-cls-" + c, type: "button", class: (st.numClass as string) === c ? "mode on" : "mode", "aria-pressed": (st.numClass as string) === c ? "true" : "false", onclick: () => { app.clearHl(false); (st as { numClass: string }).numClass = c; st.numPage = 0; app.buildSheet(); } }, l)); body.append(extra); }   // Stage 44 (8, 13)
  if ((st.numClass as string) === "special") { buildSpecialList(app, body); return; }
  if ((st.numClass as string) === "intl") { buildIntlList(app, body); return; }
  if (!reg) { body.append(h("div", { class: "issue" }, "番号の記録は次の年の初めに作られます")); return; }
  const cls = st.numClass, max = maxNumber(sim, cls), list = reg.list[cls], by = new Map(list.map((e) => [e.n, e]));
  const count: Record<ChipKind, number> = { active: 0, planned: 0, unbuilt: 0, abolished: 0, void: 0, revived: 0, gap: 0 };
  for (let n = 1; n <= max; n++) count[chipOf(by.get(n))]++;
  if (!compact) body.append(h("div", { class: "issue", id: "num-summary" }, `${className(cls)}: 最大発行番号 ${max} ／ 供用中${count.active + count.revived}(うち復活${count.revived}) ・計画中${count.planned} ・未成${count.unbuilt} ・廃線${count.abolished} ・欠番${count.void + count.gap}${list.some((e) => e.est) ? " ／ ※一部は旧データから推定した番号です" : ""}`));
  const pages = Math.max(1, Math.ceil(max / PAGE)); st.numPage = Math.min(st.numPage, pages - 1);
  if (pages > 1) body.append(h("div", { class: "row", id: "num-pages" }, ...Array.from({ length: pages }, (_, k) => h("button", { id: "num-pg-" + k, type: "button", class: st.numPage === k ? "mode on" : "mode", onclick: () => { st.numPage = k; app.buildSheet(); } }, `${k * PAGE + 1}–${Math.min(max, (k + 1) * PAGE)}`))));
  const grid = h("div", { class: "num-grid", id: "num-grid" }), targets: HlTarget[] = [], lo = st.numPage * PAGE + 1, hi = Math.min(max, lo + PAGE - 1);
  const ns: number[] = []; if (cls === "road" && by.has(0) && st.numPage === 0) ns.push(0); for (let n = lo; n <= hi; n++) ns.push(n);
  for (const n of ns) {
    const en = by.get(n), k = chipOf(en), on = !!en && app.hl?.id === en.key;
    const chip = h("button", { id: `num-${cls}-${n}`, type: "button", class: `chip ${k}${on ? " sel" : ""}`, title: `${className(cls)}${n}号 ${CHIP_LABEL[k]}`, onclick: () => {
      if (!en) { app.toast(`${className(cls)}${n}号は欠番です(対応する路線はありません)`); return; }
      const all = list.filter((e) => e.state !== "void").map((e) => targetOfEntry(sim, w, cls, e)); app.toggleHl(targetOfEntry(sim, w, cls, en), all);
    } }, h("span", { class: "g" }, CHIP_GLYPH[k]), String(n));
    grid.append(chip); if (en && en.state !== "void") targets.push(targetOfEntry(sim, w, cls, en));
  }
  body.append(grid); if (!compact) body.append(h("small", { id: "num-key" }, "● 供用中　◐ 計画中　▲ 未成　× 廃線　★ 復活　欠 欠番"));
  const sel = list.find((e) => app.hl?.id === e.key);
  if (sel && !compact) body.append(h("div", { class: "issue", id: "num-detail" }, `${className(cls)}${sel.n}号 ${labelOf(sim, sel)}`, h("br"), h("small", {}, `${NUM_STATE_LABEL[sel.state]}${sel.revived ? `(${sel.revived}年に復活)` : ""} ／ ${sel.est ? "推定" : ""}${sel.since}年〜 ／ 履歴: ${histOf(sel).map((x) => `${x.y}年${NUM_STATE_LABEL[x.s]}`).join(" → ")}`)));
}

/** The ground a chosen line covers, as a box in world km: every edge whose position the game has (a sea route by its drawn path), or the two ends of a flight. null = nothing known to show. */
export function hlBounds(sim: SimState, w: World, t: HlTarget): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const add = (p: Vec) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); };
  for (const id of t.edges) { const e = sim.edges[id]; if (!e) continue; for (const p of e.facility === "ferry" ? seaPath(w, sim.nodes[e.a].cell, sim.nodes[e.b].cell, isLakeFerry(e)) : edgePoints(w, sim, e)) add(p); }
  if (t.air) { add(t.air[0]); add(t.air[1]); }
  return x0 <= x1 ? { x0, y0, x1, y1 } : null;
}
/** The view that shows a box in the free part of the screen: its east-west width about `fillX` of the free width (never past the nearest zoom), the whole of it if it is taller than that allows, centred in the free part. */
export function fitView(b: { x0: number; y0: number; x1: number; y1: number }, free: { x: number; y: number; w: number; h: number }, screen: { w: number; h: number }, fillX = 0.8, maxZoom = 12, minZoom = 0.15): { cx: number; cy: number; zoom: number } {
  const bw = Math.max(b.x1 - b.x0, 4), bh = Math.max(b.y1 - b.y0, 4), zoom = Math.max(minZoom, Math.min(maxZoom, (fillX * free.w) / bw, (0.92 * free.h) / bh)), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
  return { cx: mx - (free.x + free.w / 2 - screen.w / 2) / zoom, cy: my + (free.y + free.h / 2 - screen.h / 2) / zoom, zoom };
}

/** Stage 44 (8): the special routes (国道1号, 国道0号, A号 ... the 60 symbols) in the order they were made, each with its symbol (a reading when the phone has no glyph for it), state, year, and the route it branches from; a tap shows it on the map. */
export function buildSpecialList(app: App, body: HTMLElement) {
  const sim = app.sim!, have = specialRoutes(sim), made = (r: SimRoute) => (r.history?.length ? Math.min(...r.history.map((x) => x.month)) : 0);
  const order = [...new Set([...symsOf(sim), ...Object.keys(have)])].filter((k) => have[k]).sort((a, b) => made(have[a]) - made(have[b]) || (a < b ? -1 : 1));
  body.append(h("small", {}, "特殊号線(首都・副首都を通る特別な路線)の一覧。作られた順。タップで地図に強調(もう一度で解除)。"));
  if (!order.length) { body.append(h("div", { class: "issue", id: "sp-list-empty" }, "特殊号線はまだありません")); return; }
  const grid = h("div", { class: "sp-list", id: "sp-list" }), all = order.map((k) => targetOfRoute(have[k]));
  for (const k of order) {
    const r = have[k], br = (r as SimRoute & { branchOf?: string }).branchOf, cut = (r as SimRoute & { cut46?: { km: number } }).cut46, st = !r.active ? (cut ? "未完成のまま打切り" : "廃止") : routeComplete(sim, r) ? (cut ? `開通区間のみ(未完成${cut.km}kmは打切り)` : "全線開通") : "工事中", y = r.gen ?? (r.history?.length ? sim.startYear + Math.floor(Math.min(...r.history.map((x) => x.month)) / 12) : sim.startYear);
    const jnr = r.grade === "jnr", label = jnr ? `国鉄${shownSymbol(k)}号線(${readingOf(k)})` : k === "1" || k === "0" ? `国道${k}号${r.gen ? `(${r.gen}年)` : ""}` : `${shownSymbol(k)}号(${readingOf(k)})`, on = app.hl?.id === "r:" + r.id;   // (Stage 45: a 国鉄特殊線 is a railway: 国鉄A号線)
    const trk = jnr ? r.edges.map((x) => sim.edges[x.edgeId]).find((e) => e?.horse45 !== undefined) : undefined, trkTxt = trk ? trackLabel45(trk) : null;
    grid.append(h("button", { id: "sp-item-" + r.id.replace(/[^A-Za-z0-9_-]/g, "_"), type: "button", class: "issue" + (on ? " sel" : ""), title: specialFullNameFor(sim, k), onclick: () => app.toggleHl(targetOfRoute(r), all) },
      h("b", {}, label), ` ${jnr ? "鉄道 ／ " : ""}${st} ／ ${y}年〜 ／ ${new Set(r.edges.map((x) => x.edgeId)).size}区間`, br ? h("small", {}, ` ／ ${jnr ? `国鉄${shownSymbol(br)}号線` : br === "1" || br === "0" ? `国道${br}号` : `${shownSymbol(br)}号`}の支線`) : "", trkTxt ? h("small", { class: "sp-track" }, ` ／ ${trkTxt}`) : ""));
  }
  body.append(grid);
}
/** Stage 44 (13): the international routes: fixed links (road / railway, with their construction and opening years) and the international flights and sea lanes by destination. */
export function buildIntlList(app: App, body: HTMLElement) {
  const sim = app.sim!, links = sim.intl44?.links ?? [], ST: Record<string, string> = { concept: "構想", building: "工事中", suspended: "工事中断", open: "開通" };
  body.append(h("small", {}, "国際線: 地図の外へ向かう線。外国の地図は描かず、行き先の名前だけを示します。"));
  const box = h("div", { id: "intl-list" });
  if (!links.length) box.append(h("div", { class: "issue", id: "intl-none" }, sim.s44 ? "国際連絡路(道路・鉄道)はまだありません(長い道路重視の積み重ねと技術で着工します)" : "このゲームには国際連絡路の仕組みがありません(Stage 44以降の新しいゲームのみ)"));
  for (const L of links) box.append(h("div", { class: "issue", id: "intl-" + L.id }, h("b", {}, `${L.name} → ${L.destName}`), h("br"), h("small", {}, `${ST[L.state] ?? L.state} ／ ${L.mode === "road+rail" ? "道路・鉄道" : L.mode === "road" ? "道路" : "鉄道"} ／ ${L.method} ／ 着工${L.started ?? "-"}年${L.opened ? ` ／ 開通${L.opened}年` : ` ／ 進捗${Math.round(L.progress * 100)}%`}`)));
  const routes = (sim.hubs?.routes ?? []).filter((r) => r.intl && r.state === "open"), by = new Map<string, { air: number; sea: number }>();
  for (const r of routes) { const x = by.get(r.b) ?? { air: 0, sea: 0 }; x[r.mode as "air" | "sea"]++; by.set(r.b, x); }
  if (by.size) box.append(h("div", { class: "issue", id: "intl-hubs" }, h("b", {}, "国際空路・国際航路(就航中)"), h("br"), h("small", {}, [...by].map(([d, x]) => `${foreignName(d)}: 空路${x.air}・航路${x.sea}`).join(" ／ "))));
  body.append(box);
}
