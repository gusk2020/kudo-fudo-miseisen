#!/usr/bin/env node
/** Stage 46b trial: the OPENING line (国道1号 / 国鉄1号線) of a new 1800 game drawn freely -- begun at 神戸, ended at 宇都宮, the seats passed in the middle, out of order with a gap --
 *  progress shown while a seat is missing (no message), the missing seat named on 決定, the ceremony opening the line as drawn, save / reload, storage names. In the /stage46b/ build,
 *  in a real (emulated, Pixel 7 size) browser, served as it would be deployed.
 *  usage: node tools/stage46b-trial-check.mjs <COMPOSITE_DIR> [--origin https://gusk2020.github.io] [--port 4198]. Exit code 0 only if every check passed. Not the phone: Chromium emulation. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { chromium } from "playwright";
const DIR = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = "/kudo-fudo-miseisen/", TRIAL = BASE + (process.argv.includes("--trial") ? process.argv[process.argv.indexOf("--trial") + 1] : "stage46b/"), PORT = Number(arg("--port", "4198")), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); if (!u.pathname.startsWith(BASE)) { res.writeHead(404); return res.end(); }
  let rel = decodeURIComponent(u.pathname.slice(BASE.length)); if (rel === "blank-isolation-probe.html") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end("<!doctype html><title>probe</title>"); } if (!rel || rel.endsWith("/")) rel += "index.html"; const f = path.join(DIR, rel);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(PORT);
/** --origin https://gusk2020.github.io runs the same checks against the LIVE site (after a deployment); default: the local copy served above */
const ORIGIN = arg("--origin", `http://localhost:${PORT}`);
const NS = arg("--ns", "stage46btrial");
const results = []; const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  " + detail : "")); };
const kfm = (page, f) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page, n) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`), scr = (page, p) => page.evaluate((q) => window.__kfm.r.worldToScreen(q), p);
async function drawLine(page, from, to) { const a = await pos(page, from), c = await pos(page, to);
  await page.evaluate(([p, q]) => { const H = window.innerHeight, top = Math.min(H, document.getElementById("toolbar")?.getBoundingClientRect().top ?? H); window.__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2 + (top / 2 - H / 2) / 0.9, zoom: 0.9 }); }, [a, c]); await page.waitForTimeout(400);   // (in the map above the panel)
  const A = await scr(page, a), B = await scr(page, c); await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(B[0], B[1], { steps: 16 }); await page.mouse.up(); await page.waitForTimeout(400); }
const n1 = (page) => kfm(page, "a => a.cerDraft.kokudo1?.strokes.length ?? 0");
const R1 = "(Object.values(a.sim.routes).find((r) => r.special === '1') ?? Object.values(a.sim.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 1))";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (const stance of ["shubun", "shoka"]) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
    await page.goto(`${ORIGIN}${TRIAL}?nointro`); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 120000 });
    await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`);
    const label = await page.textContent("#mode-label"); check(`[${stance}] the opening step says start and end are free (no 起点=首都)`, label.includes("起点・終点は自由") && !label.includes("起点=首都"), label);
    await page.click("#tool-cer-kokudo1"); await drawLine(page, "神戸市", "大阪市"); await page.waitForFunction(() => (window.__kfm.cerDraft.kokudo1?.strokes.length ?? 0) >= 1, null, { timeout: 30000 });
    const st1 = await page.locator("#cer-status-kokudo1").evaluate((e) => ({ text: e.textContent ?? "", bad: e.classList.contains("badc") })), toast1 = await page.locator("#toast").isHidden();
    check(`[${stance}] begun at 神戸 (not a seat): progress is shown, not an error, and nothing pops up`, st1.text.includes("描画中") && st1.text.includes("首都未") && !st1.bad && toast1, JSON.stringify(st1));
    await page.click("#wiz-ok"); await page.waitForSelector("#toast:not([hidden])"); const t = await page.textContent("#toast");
    check(`[${stance}] 決定 names the missing seat (the capital) and keeps the drawing`, t.includes("まだ開通できません") && t.includes("首都(") && (await n1(page)) === 1, t);
    await page.waitForSelector("#toast", { state: "hidden", timeout: 10000 });
    for (const [x, y] of [["名古屋市", "東京"], ["京都市", "名古屋市"], ["東京", "宇都宮市"]]) await drawLine(page, x, y);
    await page.waitForFunction(() => (window.__kfm.cerDraft.kokudo1?.strokes.length ?? 0) >= 4, null, { timeout: 30000 }).catch(() => {});
    const prev = await kfm(page, "a => { const p = a.cerDraft.kokudo1.prev; return { n: a.cerDraft.kokudo1.strokes.length, ok: p.ok, opening: !!p.opening, filled: p.filled?.n ?? 0, cap: p.seats?.capital, sub: p.seats?.sub, r: p.reasons }; }");
    check(`[${stance}] four strokes out of order with a gap: accepted once the capital and the sub-capital are on it`, prev.n === 4 && prev.ok && prev.opening && prev.cap && prev.sub && prev.filled >= 1, JSON.stringify(prev));
    await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = window.__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok");
    await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`); await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 120000 });
    const res = await kfm(page, `a => { const s = a.sim, r = ${R1}, w = a.world, near = (n) => { const p = w.cities.find((c) => c.name === n).pos; return r.edges.some((x) => s.edges[x.edgeId].cells.some((k) => Math.hypot(w.cellPos(k)[0] - p[0], w.cellPos(k)[1] - p[1]) < 30)); }; return { done: s.ceremonyDone, s46: s.s46, grade: r.grade, open: r.edges.every((x) => s.edges[x.edgeId].built >= 1), kobe: near('神戸市'), utsu: near('宇都宮市'), nagoya: near('名古屋市'), hist: r.history.map((h) => h.text), debt: s.cer46Debt ?? 0, edges: r.edges.length }; }`);
    check(`[${stance}] the ceremony opens the line as drawn (神戸〜宇都宮 kept, every section open, no debt) as ${stance === "shoka" ? "国鉄1号線" : "国道1号"}`, res.done && res.s46 && res.open && res.kobe && res.utsu && res.nagoya && res.debt === 0 && res.grade === (stance === "shoka" ? "jnr" : "national") && res.hist.join().includes("開通の儀で開通"), JSON.stringify(res));
    await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
    const back = await kfm(page, `a => { const r = ${R1}; return { edges: r.edges.length, hist: r.history.map((h) => h.text), grade: r.grade }; }`);
    check(`[${stance}] save and reload keep the opening line and its history`, back.edges === res.edges && JSON.stringify(back.hist) === JSON.stringify(res.hist) && back.grade === res.grade, JSON.stringify(back));
    const st = await page.evaluate(async () => ({ ls: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
    check(`[${stance}] storage: only ${NS} names (no bare kfm., no other trial's)`, st.ls.every((k) => !k.startsWith("kfm") || k.startsWith(`kfm-${NS}.`)) && st.dbs.every((n) => !n.startsWith("kfm") || n === `kfm-stage1-${NS}`), JSON.stringify(st));
    check(`[${stance}] no page errors`, errs.length === 0, errs.join(" | ")); await ctx.close();
  }
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
