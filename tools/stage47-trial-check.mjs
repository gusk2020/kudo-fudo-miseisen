#!/usr/bin/env node
/** Stage 47 trial (alignment of each line kind), in the /stage47/ build, in a real (emulated, Pixel 7 size) Chromium:
 *  - a NEW 1800 game has a47 on; it plays 12 years and lays lines;
 *  - stage47trial storage names only; no page errors.
 *  usage: node tools/stage47-trial-check.mjs <COMPOSITE_DIR> [--origin https://gusk2020.github.io] [--trial stage47/] [--ns stage47trial] [--port 4199]. Exit 0 only if every check passed. Not the phone. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { chromium } from "playwright";
const DIR = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = "/kudo-fudo-miseisen/", TRIAL = BASE + arg("--trial", "stage47/"), NS = arg("--ns", "stage47trial"), PORT = Number(arg("--port", "4199")), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); if (!u.pathname.startsWith(BASE)) { res.writeHead(404); return res.end(); }
  let rel = decodeURIComponent(u.pathname.slice(BASE.length)); if (!rel || rel.endsWith("/")) rel += "index.html"; const f = path.join(DIR, rel);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(PORT);
const ORIGIN = arg("--origin", `http://localhost:${PORT}`);
const results = []; const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  " + detail : "")); };
const kfm = (page, f) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await page.goto(`${ORIGIN}${TRIAL}?nointro`); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 120000 });
  check("opens without a game of its own", !(await kfm(page, "a => !!a.sim")));
  await page.evaluate(() => { const a = window.__kfm; if (a.wizGo) a.wizGo(3); }); await page.click("#tool-cer-kokudo1");
  const pos = (n) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`), scr = (p) => page.evaluate((q) => window.__kfm.r.worldToScreen(q), p);
  const A = await scr(await pos("東京")), B = await scr(await pos("大阪市")); await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(B[0], B[1], { steps: 14 }); await page.mouse.up();
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = window.__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 120000 });
  check("a new 1800 game of /stage47/ has a47 on", (await kfm(page, "a => a.sim.a47")) === true);
  await kfm(page, "a => { a.sim.speed = 0; a.sim.policy.mode = 'auto'; a.ffYears(12); a.runner.settle(); a.sim.speed = 0; return 1; }");
  const n1 = await kfm(page, "a => Object.keys(a.sim.edges).length"); check("lines were laid in the new game", n1 > 0, `${n1} edges`);
  await page.evaluate(async () => { await window.__kfm.persist(true); });
  const st = await page.evaluate(async () => ({ ls: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
  check(`storage: only ${NS} names (no bare kfm., no other trial's)`, st.ls.every((k) => !k.startsWith("kfm") || k.startsWith(`kfm-${NS}.`)) && st.dbs.every((n) => !n.startsWith("kfm") || n === `kfm-stage1-${NS}`), JSON.stringify(st));
  check("no page errors", errs.length === 0, errs.join(" | ")); await ctx.close();
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
