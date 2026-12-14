#!/usr/bin/env node
/** Stage 46d trial (shared bridges/tunnels drawn as one structure, display only), in the /stage46d/ build, in a real (emulated, Pixel 7 size) browser, per stance (shubun / shoka):
 *  - a road bridge with an expressway, a railway and a 新幹線 on the same cells draws as ONE structure; a bridge elsewhere stays separate; the network keeps every edge;
 *  - roads only -> the expressway stands for the road; rail only -> the 新幹線 for the railway; zoom 0.4 / 1.5 / 2.5;
 *  - a tap with なぜ? lists every line on it with its history, and 「この路線を見る」 picks one;
 *  - save and reload keep it; stage46dtrial storage names only; no page errors.
 *  usage: node tools/stage46d-trial-check.mjs <COMPOSITE_DIR> [--origin https://gusk2020.github.io] [--trial stage46d/] [--ns stage46dtrial] [--port 4198]. Exit 0 only if every check passed. Not the phone. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { chromium } from "playwright";
const DIR = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = "/kudo-fudo-miseisen/", TRIAL = BASE + arg("--trial", "stage46d/"), NS = arg("--ns", "stage46dtrial"), PORT = Number(arg("--port", "4198")), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); if (!u.pathname.startsWith(BASE)) { res.writeHead(404); return res.end(); }
  let rel = decodeURIComponent(u.pathname.slice(BASE.length)); if (!rel || rel.endsWith("/")) rel += "index.html"; const f = path.join(DIR, rel);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(PORT);
const ORIGIN = arg("--origin", `http://localhost:${PORT}`);
const results = []; const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  " + detail : "")); };
const kfm = (page, f) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page, n) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`), scr = (page, p) => page.evaluate((q) => window.__kfm.r.worldToScreen(q), p);
async function drawLine(page, from, to) { const a = await pos(page, from), b = await pos(page, to); await page.evaluate(([p, q]) => window.__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, zoom: 0.9 }), [a, b]); await page.waitForTimeout(400); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(A[0] + ((B[0] - A[0]) * i) / 24, A[1] + ((B[1] - A[1]) * i) / 24); await page.mouse.up(); await page.waitForTimeout(400); }
const ADD = `a => { const s = a.sim; a.runner.settle(); s.speed = 0;
  const cand = Object.values(s.edges).filter((e) => e.cells.length > 5 && e.facility !== 'ferry' && (e.mode ?? 'road') === 'road' && !e.id.startsWith('e.t46'));
  const f = cand[0], far = cand.find((e) => { const p = a.world.cellPos(e.cells[2]), q = a.world.cellPos(f.cells[2]); return Math.hypot(p[0] - q[0], p[1] - q[1]) > 120; });
  const mk = (src, id, mode, std, name) => { s.edges[id] = { ...src, id, facility: 'bridge', facilityName: name, standard: std, built: 1, state: 'open', open: true, hist: [{ m: s.month, t: name + ' 開通' }], ...(mode ? { mode, op: 'jnr' } : {}) }; if (!mode) delete s.edges[id].mode; return id; };
  Object.assign(f, { facility: 'bridge', facilityName: 'link:試験大橋', standard: 'standard', built: 1, state: 'open', open: true }); f.hist = [...(f.hist ?? []), { m: s.month, t: '試験大橋 開通' }];
  const ids = [f.id, mk(f, 'e.t46.hwy', null, 'highgrade', 'link:試験大橋(併設)'), mk(f, 'e.t46.rail', 'rail', 'standard', 'link:試験大橋(併設)'), mk(f, 'e.t46.hsr', 'rail', 'highgrade', 'link:試験大橋(併設)')];
  const other = mk(far, 'e.t46.far', null, 'standard', 'link:別の大橋');
  const p = a.world.cellPos(f.cells[Math.floor(f.cells.length / 2)]); a.r.setView({ cx: p[0], cy: p[1], zoom: 1.5 }); a.renderRoads(); a.r.roads.redraw(1.5);
  window.__t46road = f.id; return { ids, other, at: p }; }`;
const drawn = (page, zoom) => kfm(page, `a => { a.renderRoads(); a.r.roads.redraw(${zoom}); const d = a.r.roads.sharedDrawn; const nm = (id) => id === window.__t46road ? 'road' : id.startsWith('e.t46.') ? id.slice(6) : null; const t = (x) => x.map(nm).filter((v) => v); return { reps: t(d.reps), hidden: t(d.hidden) }; }`);
const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (const stance of ["shubun", "shoka"]) {
    const L = stance === "shoka" ? "国鉄" : "国道";
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
    await page.goto(`${ORIGIN}${TRIAL}?nointro`); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 120000 });
    await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`); await page.click("#tool-cer-kokudo1"); await drawLine(page, "東京", "大阪市");
    if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = window.__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
    await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`); await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 120000 });
    await kfm(page, "a => { a.ffYears(10); a.runner.settle(); a.sim.speed = 0; return 1; }");
    const before = Object.keys(await kfm(page, "a => a.sim.edges")).length;
    const t = await kfm(page, ADD); await page.waitForTimeout(400);
    let d = await drawn(page, 1.5);
    check(`[${L}] 4 lines on one bridge -> 1 drawn (新幹線), 3 hidden`, d.reps.length === 1 && d.reps[0] === "hsr" && eq([...d.hidden].sort(), ["hwy", "rail", "road"]), JSON.stringify(d));
    check(`[${L}] a bridge elsewhere stays separate`, !d.hidden.includes("far") && !d.reps.includes("far"));
    check(`[${L}] the network keeps every edge (display only)`, Object.keys(await kfm(page, "a => a.sim.edges")).length === before + 4);
    d = await drawn(page, 0.4); check(`[${L}] national zoom: still one`, d.reps.length === 1 && d.reps[0] === "hsr" && d.hidden.includes("hwy") && d.hidden.includes("rail"), JSON.stringify(d));
    d = await drawn(page, 2.5); check(`[${L}] close zoom: still one`, d.reps.length === 1 && d.reps[0] === "hsr" && d.hidden.length === 3, JSON.stringify(d));
    d = await drawn(page, 1.5);
    await kfm(page, "a => { a.store.set((s) => { s.layers.rail = false; }); return 1; }"); d = await drawn(page, 1.5); check(`[${L}] roads only: the expressway stands for the road`, eq(d.reps, ["hwy"]) && eq(d.hidden, ["road"]), JSON.stringify(d));
    await kfm(page, "a => { a.store.set((s) => { s.layers.rail = true; s.layers.roads = false; }); return 1; }"); d = await drawn(page, 1.5); check(`[${L}] rail only: the 新幹線 stands for the railway`, eq(d.reps, ["hsr"]) && eq(d.hidden, ["rail"]), JSON.stringify(d));
    await kfm(page, "a => { a.store.set((s) => { s.layers.roads = true; }); return 1; }");
    // なぜ? tap
    await kfm(page, `a => { a.r.setView({ cx: ${t.at[0]}, cy: ${t.at[1]}, zoom: 1.5 }); a.setTool('why'); return 1; }`); await page.waitForTimeout(400);
    const P = await scr(page, t.at); await page.mouse.click(P[0], P[1]); await page.waitForSelector("#why-shared-head", { timeout: 20000 }).catch(() => {});
    const head = (await page.locator("#why-shared-head").textContent().catch(() => "")) ?? ""; const all = (await page.locator("[id^=why-shared-]").allTextContents()).join("|");
    check(`[${L}] なぜ?: 4 lines listed, one on the map`, head.includes("4本") && head.includes("地図では1本"), head);
    check(`[${L}] なぜ?: every kind and its history shown`, ["道路", "高速道路", "鉄道", "新幹線", "開通"].every((k) => all.includes(k)));
    await page.locator(".why-shared-pick").first().click().catch(() => {}); check(`[${L}] 「この路線を見る」 picks one line`, t.ids.includes(await kfm(page, "a => a.selEdge")));
    await kfm(page, "a => { a.setTool('view'); a.openSheet(null); return 1; }");
    await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
    await kfm(page, `a => { window.__t46road = '${t.ids[0]}'; a.sim.speed = 0; a.r.setView({ cx: ${t.at[0]}, cy: ${t.at[1]}, zoom: 1.5 }); return 1; }`); await page.waitForTimeout(500);
    d = await drawn(page, 1.5); check(`[${L}] save and reload: still one structure, all edges kept`, eq(d.reps, ["hsr"]) && d.hidden.length === 3 && (await kfm(page, `a => ${JSON.stringify(t.ids)}.concat(['e.t46.far']).every((k) => !!a.sim.edges[k])`)), JSON.stringify(d));
    const st = await page.evaluate(async () => ({ ls: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
    check(`[${L}] storage: only ${NS} names (no bare kfm., no other trial's)`, st.ls.every((k) => !k.startsWith("kfm") || k.startsWith(`kfm-${NS}.`)) && st.dbs.every((n) => !n.startsWith("kfm") || n === `kfm-stage1-${NS}`), JSON.stringify(st));
    check(`[${L}] no page errors`, errs.length === 0, errs.join(" | ")); await ctx.close();
  }
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
