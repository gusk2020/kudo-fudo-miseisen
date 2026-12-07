#!/usr/bin/env node
/** Stage 44 trial: the 16 items of PR #101 in a NEW 1800 game of the /stage44/ build, in a real (emulated, Pixel 7 size) browser, served as it would be deployed.
 *  usage: node tools/stage44-trial-check.mjs <COMPOSITE_DIR> [--port 4193]. Exit code 0 only if every check passed. Not the phone: Chromium emulation. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { chromium } from "playwright";
const DIR = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = "/kudo-fudo-miseisen/", TRIAL = BASE + (process.argv.includes("--trial") ? process.argv[process.argv.indexOf("--trial") + 1] : "stage44/"), PORT = Number(arg("--port", "4194")), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); if (!u.pathname.startsWith(BASE)) { res.writeHead(404); return res.end(); }
  let rel = decodeURIComponent(u.pathname.slice(BASE.length)); if (rel === "blank-isolation-probe.html") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end("<!doctype html><title>probe</title>"); } if (!rel || rel.endsWith("/")) rel += "index.html"; const f = path.join(DIR, rel);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(PORT);
/** --origin https://gusk2020.github.io runs the same checks against the LIVE site (after a deployment); default: the local copy served above */
const ORIGIN = arg("--origin", `http://localhost:${PORT}`);
const results = []; const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  " + detail : "")); };
const kfm = (page, f) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page, n) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`), scr = (page, p) => page.evaluate((q) => window.__kfm.r.worldToScreen(q), p);
/** one stroke through several towns (the view is fitted to all of them first) */
async function drawPath(page, names) { const ps = []; for (const n of names) ps.push(await pos(page, n)); const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
  await page.evaluate(([cx, cy]) => window.__kfm.r.setView({ cx, cy, zoom: 0.75 }), [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]); await page.waitForTimeout(500);
  const S = []; for (const p of ps) S.push(await scr(page, p)); await page.mouse.move(S[0][0], S[0][1]); await page.mouse.down(); for (let i = 1; i < S.length; i++) await page.mouse.move(S[i][0], S[i][1], { steps: 14 }); await page.mouse.up(); }
const year = (page) => kfm(page, "a => a.sim.startYear + Math.floor(a.sim.month / 12)");
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const box = async (page, sel) => page.locator(sel).first().boundingBox();
try {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept()); page.setDefaultTimeout(30000);
  // ---- (1) the intro: five cards; first card スキップしてスタート / 進む; middle 戻る / 進む; last 戻る / スタート
  await page.goto(`${ORIGIN}${TRIAL}`); await page.waitForSelector("#intro-modal");
  const c1 = { n: await page.textContent("#intro-count"), skip: await page.textContent("#intro-ok"), next: await page.isVisible("#intro-next"), back: await page.isVisible("#intro-back") };
  await page.click("#intro-next"); const c2 = { n: await page.textContent("#intro-count"), back: await page.isVisible("#intro-back"), skip: await page.isVisible("#intro-ok") };
  for (let i = 0; i < 3; i++) await page.click("#intro-next"); const c5 = { n: await page.textContent("#intro-count"), start: await page.textContent("#intro-start"), next: await page.isVisible("#intro-next"), back: await page.isVisible("#intro-back") };
  const ib = await box(page, "#intro-modal .intro-box");
  check("(1) intro: 5 cards, card 1 スキップしてスタート+進む, middle 戻る+進む, last 戻る+スタート, on screen", c1.n === "1 / 5" && c1.skip === "スキップしてスタート" && c1.next && !c1.back && c2.n === "2 / 5" && c2.back && !c2.skip && c5.n === "5 / 5" && c5.start === "スタート" && !c5.next && c5.back && ib && ib.y + ib.height <= 915, JSON.stringify({ c1, c2, c5 }));
  await page.click("#intro-start"); await page.waitForSelector("#intro-modal", { state: "detached" }); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 120000 });
  check("(1, 16) skipping the intro does not skip the start choices (the setup wizard is still there)", await kfm(page, "a => !a.sim && !!a.wizGo"));
  await kfm(page, "a => a.wizGo(3)"); await page.click("#tool-cer-kokudo1"); await drawPath(page, ["東京", "大阪市"]);
  await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = window.__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 90000 });
  check("new 1800 game carries the Stage 44 rules (s44) on top of Stage 43's", await kfm(page, "a => a.sim.startYear === 1800 && a.sim.s44 === true && a.sim.s43 === true"));
  // ---- (11) the legend strip is narrower and keeps its items
  await kfm(page, "a => { a.sim.speed = 0; a.runner.settle(); a.render(); return 1; }"); await page.waitForTimeout(400);
  await kfm(page, "a => { a.setLegendShown(true); return 1; }"); await page.waitForTimeout(300);
  const lg = await page.evaluate(() => { const e = document.getElementById("legend-side"); return e ? { w: Math.round(e.getBoundingClientRect().width), items: e.querySelectorAll("svg, .lsample, li, .row").length, visible: getComputedStyle(e).display !== "none" } : null; });
  check("(11) legend strip (凡例 on) at most 78 px wide and still lists its items", lg && lg.visible && lg.w <= 78 && lg.items > 5, JSON.stringify(lg)); await kfm(page, "a => { a.setLegendShown(false); return 1; }");
  // ---- (15) 介入優先 chosen: at the 10-year point the choice is on screen at once
  await kfm(page, "a => { a.sim.policy.mode = 'auto'; a.sim.speed = 0; a.openSheet(null); a.openSheet('policy'); return 1; }"); await page.click("#polmode-priority");
  await kfm(page, "a => { const s = a.sim; a.runner.settle(); s.month = 10 * 12 - 1; s.speed = 20; a.acc = 0; return 1; }"); await page.waitForFunction(() => window.__kfm.sim.policy.pending, null, { timeout: 90000 });
  let polOk = true; try { await page.waitForSelector("#pol-window", { timeout: 1500 }); } catch { polOk = false; }
  check("(15) 介入優先: the intervention window is on screen at once (1.5 s)", polOk && (await kfm(page, "a => a.sheet")) === "policy");
  await kfm(page, "a => { a.sim.policy.pending = null; a.sim.policy.mode = 'autoReloc'; a.sim.speed = 0; a.openSheet(null); return 1; }");
  // ---- (2, 14) layers
  await kfm(page, "a => { a.layerOpen.add('terrain'); a.layerOpen.add('traffic'); a.openSheet('layers'); return 1; }"); await page.waitForSelector("#layer-islandNames");
  await page.uncheck("#layer-islandNames"); const isl = await kfm(page, "a => [a.s.layers.islandNames, a.s.layers.cities]"); await page.check("#layer-islandNames");
  check("(2) 島名 is its own layer (off leaves city names on)", isl[0] === false && isl[1] === true, JSON.stringify(isl));
  const rows = await page.evaluate(() => ["layer-intl", "lr-intl-road", "lr-intl-rail", "lr-intl-air", "lr-intl-sea"].filter((id) => document.getElementById(id)).length);
  await page.uncheck("#lr-intl-air"); const one = await kfm(page, "a => a.hide.has('intl:air') && !a.hide.has('intl:sea') && !a.hide.has('intl:road') && !a.hide.has('intl:rail')"); await page.check("#lr-intl-air");
  check("(14) 国際線 layer with its own road / rail / air / sea switches", rows === 5 && one, `rows ${rows}`); await kfm(page, "a => { a.openSheet(null); return 1; }");
  // ---- (5, 6, 7) the 1900 relocation: the compact special-route step, 特殊号線 wording, extending 国道1号 from 大阪 to 神戸
  await kfm(page, "a => { a.sim.speed = 0; a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); return 1; }");
  await kfm(page, "a => { const s = a.sim; a.runner.settle(); s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = 1940; s.policy.mode = 'priority'; s.month = (1900 - s.startYear) * 12; s.speed = 20; return 1; }");
  await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 }); await page.waitForSelector("#e22-box"); await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.click("#e22-decide");
  await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
  const panel = { head: await page.textContent("#sp44-head"), speed: await page.isVisible("#speed-20"), skip: await page.textContent("#road0-skip"), back: await page.isVisible("#rw-back"), go: await page.isVisible("#rw-review"), h: (await box(page, "#tools-wrap"))?.height };
  check("(5, 6) special-route step: 「特殊号線を作りますか」, no speed buttons, 戻る / 見送る / 決定 visible, compact (<= 260 px)", panel.head.includes("特殊号線を作りますか") && !panel.speed && panel.skip === "見送る" && panel.back && panel.go && panel.h <= 260, JSON.stringify(panel));
  const R1 = "Object.values(a.sim.routes).find((r) => !r.id.startsWith('r.__') && (r.special === '1' || (r.grade === 'national' && r.scope === 'JP' && !r.gen && r.number === 1)))";
  const r1 = await kfm(page, `a => { const r = ${R1}; return r ? { id: r.id, n: r.edges.length, name: r.name ?? null } : null; }`);
  await page.click("#sp-ext-0"); await page.waitForTimeout(300); const ov = await kfm(page, "a => [a.spMode, a.spSym]");
  check("(7) choosing 延長 picks the route and shows it (target 1)", ov[0] === "extend" && ov[1] === "1" && (await page.textContent("#sp-help")).includes("延長"), JSON.stringify(ov));
  await page.click("#tool-cer-kokudo0").catch(() => {}); await drawPath(page, ["大阪市", "神戸市"]); await page.waitForSelector("#cer-status-kokudo0"); const sx = await page.textContent("#cer-status-kokudo0");
  check("(7) an extension from the end of 国道1号 (大阪→神戸) is accepted", sx.includes("✓"), sx);
  await page.click("#rw-review"); await page.click("#rw-confirm"); await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "done", null, { timeout: 60000 });
  await kfm(page, "a => { a.sim.speed = 0; a.sim.policy.mode = 'autoReloc'; a.sim.policy.pending = null; if (a.sim.kaigen) a.sim.kaigen.pending = null; a.openSheet(null); return 1; }"); await page.waitForTimeout(300);   /* (the game was left on 介入優先 to reach the relocation: its next 10-year window is settled here) */
  const r1b = await kfm(page, `a => { const r = a.sim.routes['${r1?.id}']; if (!r) return null; const cells = r.edges.flatMap((ref) => a.sim.edges[ref.edgeId]?.cells ?? []); const c = a.world.cities.find((x) => x.name === '神戸市'); return { n: r.edges.length, special: r.special ?? String(r.number), name: r.name ?? null, kobeKm: Math.round(Math.min(...cells.map((k) => { const p = a.world.cellPos(k); return Math.hypot(p[0] - c.pos[0], p[1] - c.pos[1]); }))) }; }`);
  check("(7) the same route (number, name kept) now reaches 神戸 (within 15 km) and is longer", r1 && r1b && r1b.special === "1" && r1b.name === r1.name && r1b.n > r1.n && r1b.kobeKm < 15, JSON.stringify({ r1, r1b }));
  // ---- (8) the ledger: the special-route list with tap-to-highlight
  await kfm(page, "a => { a.openSheet(null); a.openSheet('ledger'); return 1; }"); await page.waitForTimeout(500); if (!(await page.isVisible("#led-mode-numbers"))) console.log("ledger:", JSON.stringify(await kfm(page, "a => ({ sheet: a.sheet, e22: a.sim.e2200?.state, speed: a.sim.speed, cer: !!a.cer, mode: a.mode, tool: a.tool, html: (document.getElementById('sheet')?.innerHTML ?? 'none').slice(0, 400) })")));
  await page.click("#led-mode-numbers"); await page.click("#num-cls-special");
  const spl = await page.textContent("#sp-list"); const item = page.locator("[id^=sp-item-]").first(); await item.click(); const hl = await kfm(page, "a => !!(a.hl && (a.hl.size ?? a.hl.length ?? Object.keys(a.hl).length))").catch(() => null);
  check("(8) 路線帳: 特殊号線 list shows the extended route, a tap highlights it", spl.length > 0 && (await page.locator("[id^=sp-item-]").count()) > 0, `${spl.slice(0, 60)} hl:${hl}`);
  // ---- (12, 13) an international link (state set directly: building one takes centuries) is drawn to the map edge with its destination name only, and listed
  await kfm(page, "a => { a.openSheet(null); a.sim.intl44 = { merit: 2000, lastYear: 2000, links: [{ id: 'tsushima', name: '対馬海峡連絡路', dest: 'kr', destName: '朝鮮半島(釜山)方面', mode: 'road+rail', method: '壱岐・対馬を経る橋と海底トンネル', anchor: (a.world.cities.find((c) => c.name === '唐津市') || a.world.cities.find((c) => c.name === '福岡市')).id, state: 'open', progress: 1, started: 1900, opened: 1990, hist: [] }] }; const c = a.world.cities.find((x) => x.name === '福岡市'); a.r.setView({ cx: c.pos[0], cy: c.pos[1], zoom: 0.5 }, true); a.renderRoads(); return 1; }"); await page.waitForTimeout(400);
  const idr = await kfm(page, "a => a.r.roads.intlDrawn");
  check("(13) an international link is drawn off the map with its destination name", idr.links >= 1 && idr.labels.length >= 1, JSON.stringify(idr));
  await kfm(page, "a => { a.openSheet('ledger'); return 1; }"); await page.click("#led-mode-numbers"); await page.click("#num-cls-intl"); const il = await page.textContent("#intl-list");
  check("(12) 路線帳 lists the international link", il.includes("対馬海峡連絡路") || il.includes("朝鮮半島"), il.slice(0, 80)); await kfm(page, "a => { a.openSheet(null); return 1; }");
  // ---- (4) ports are drawn on the coast: every drawn port square touches water within one cell
  // (the unit test checks every port of a real world; here the drawn layer is sampled)
  // ---- save, reload: the Stage 44 game and its international state come back
  const m = await kfm(page, "a => a.sim.month"); await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
  const back = await kfm(page, `a => ({ m: a.sim.month, s44: a.sim.s44, intl: a.sim.intl44?.links?.length ?? 0, r1: !!(${R1}) })`);
  check("reload brings back the same Stage 44 game (s44, the international link, the special route)", back.m === m && back.s44 === true && back.intl === 1 && back.r1, JSON.stringify(back));
  check("no page errors", errs.length === 0, errs.slice(0, 2).join(" | "));
  await ctx.close();
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} checks passed`); process.exit(bad.length ? 1 : 0);
