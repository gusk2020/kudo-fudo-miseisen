#!/usr/bin/env node
/** Stage 45 trial: the Stage 45 items in NEW 1800 games of the /stage45/ build, in a real (emulated, Pixel 7 size) browser, served as it would be deployed.
 *  usage: node tools/stage45-trial-check.mjs <COMPOSITE_DIR> [--port 4193]. Exit code 0 only if every check passed. Not the phone: Chromium emulation. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { chromium } from "playwright";
const DIR = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = "/kudo-fudo-miseisen/", TRIAL = BASE + (process.argv.includes("--trial") ? process.argv[process.argv.indexOf("--trial") + 1] : "stage45/"), PORT = Number(arg("--port", "4195")), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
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
async function drawLine(page, from, to) { const a = await pos(page, from), c = await pos(page, to); await page.evaluate(([p, q]) => window.__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, zoom: 0.9 }), [a, c]); await page.waitForTimeout(400);
  const A = await scr(page, a), B = await scr(page, c); await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(B[0], B[1], { steps: 16 }); await page.mouse.up(); }
async function newGame(page, stance) {
  await page.goto(`${ORIGIN}${TRIAL}?nointro`); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 120000 });
  await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`); const label = await page.textContent("#mode-label");
  await page.click("#tool-cer-kokudo1"); await drawLine(page, "東京", "大阪市");
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = window.__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`); await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 120000 }); return label; }
const line1 = (page) => kfm(page, "a => { const r = Object.values(a.sim.routes).find((r) => r.special === '1'); return r && { g: r.grade, n: r.name, rail: r.edges.map((x) => a.sim.edges[x.edgeId]).filter((e) => e.facility !== 'ferry').every((e) => e.mode === 'rail' && e.horse45 === 0) }; }");
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  { const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
    const label = await newGame(page, "shoka");
    check("(5) rail-first setup: the first line is 国鉄1号線", label.includes("国鉄1号線を描く"), label);
    check("new 1800 game carries the Stage 45 rules (s45, jnr45) on top of Stage 44's", await kfm(page, "a => a.sim.startYear === 1800 && a.sim.s45 === true && a.sim.jnr45 === true && a.sim.s44 === true"));
    const r1 = await line1(page); check("(5) 国鉄1号線 is a railway of the national railway, every section a horse-drawn stone guideway", r1 && r1.g === "jnr" && r1.n.includes("国鉄1号線") && r1.rail, JSON.stringify(r1));
    await kfm(page, "a => { a.sim.speed = 0; a.openSheet(null); a.openSheet('ledger'); return 1; }"); await page.click("#led-mode-numbers"); await page.click("#num-cls-special"); const t = await page.textContent("#sp-list");
    check("(5) the ledger lists 国鉄1号線 with its track (石の案内路, 架空の先行技術)", t.includes("国鉄1号線") && t.includes("石の案内路") && t.includes("架空の先行技術")); await kfm(page, "a => { a.openSheet(null); return 1; }");
    await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
    check("(5) save and reload keep 国鉄1号線", (await line1(page))?.g === "jnr" && (await kfm(page, "a => a.sim.jnr45")) === true);
    const st = await page.evaluate(async () => ({ ls: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
    const NS = TRIAL.slice(BASE.length).replace(/\/$/, "") + "trial";   // (Stage 46: the same check run on a later trial's build uses that trial's names)
    check(`storage: only ${NS} names (no bare kfm., no other trial's)`, st.ls.every((k) => !k.startsWith("kfm") || k.startsWith(`kfm-${NS}.`)) && st.dbs.every((n) => !n.startsWith("kfm") || n === `kfm-stage1-${NS}`), JSON.stringify(st));
    check("no page errors (rail-first game)", errs.length === 0, errs.join(" | ")); await ctx.close(); }
  { const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
    const label = await newGame(page, "heisei"); const r1 = await kfm(page, "a => { const r = Object.values(a.sim.routes).find((r) => r.grade === 'national' && r.number === 1); return r && { g: r.grade, n: r.name, road: r.edges.map((x) => a.sim.edges[x.edgeId]).filter((e) => e.facility !== 'ferry').every((e) => (e.mode ?? 'road') === 'road'), modes: [...new Set(r.edges.map((x) => a.sim.edges[x.edgeId]).map((e) => e.mode + ':' + e.facility))] }; }");
    check("(5) a balanced start keeps 国道1号 (a road, not 国鉄)", label.includes("国道1号を描く") && (await kfm(page, "a => !a.sim.jnr45")) && r1 && r1.n.includes("国道1号") && r1.road, JSON.stringify(r1));
    check("no page errors (balanced game)", errs.length === 0, errs.join(" | ")); await ctx.close(); }
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
