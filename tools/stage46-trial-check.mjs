#!/usr/bin/env node
/** Stage 46 trial: the Stage 46 items (free drawing, immediate opening, the previous line cut back) in NEW 1800 games of the /stage46/ build, in a real (emulated, Pixel 7 size) browser, served as it would be deployed.
 *  usage: node tools/stage46-trial-check.mjs <COMPOSITE_DIR> [--port 4193]. Exit code 0 only if every check passed. Not the phone: Chromium emulation. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { chromium } from "playwright";
const DIR = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = "/kudo-fudo-miseisen/", TRIAL = BASE + (process.argv.includes("--trial") ? process.argv[process.argv.indexOf("--trial") + 1] : "stage46/"), PORT = Number(arg("--port", "4197")), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); if (!u.pathname.startsWith(BASE)) { res.writeHead(404); return res.end(); }
  let rel = decodeURIComponent(u.pathname.slice(BASE.length)); if (rel === "blank-isolation-probe.html") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end("<!doctype html><title>probe</title>"); } if (!rel || rel.endsWith("/")) rel += "index.html"; const f = path.join(DIR, rel);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(PORT);
/** --origin https://gusk2020.github.io runs the same checks against the LIVE site (after a deployment); default: the local copy served above */
const ORIGIN = arg("--origin", `http://localhost:${PORT}`);
const NS = arg("--ns", "stage46trial");   // (Stage 46b: the same checks on the /stage46b/ build, under its own storage names)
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

async function toRoad0(page) {
  await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); const s = a.sim; s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = 1940; s.policy.mode = 'priority'; s.month = (1900 - s.startYear) * 12; s.speed = 20; return 1; }");
  await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 }); await page.waitForSelector("#e22-box");
  await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.waitForSelector("#e22-decide"); await page.click("#e22-decide");
  await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row"); }
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (const stance of ["shubun", "shoka"]) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
    await newGame(page, stance); check(`[${stance}] new 1800 game carries the Stage 46 rules (s46) on top of Stage 45's`, await kfm(page, "a => a.sim.s46 === true && a.sim.s45 === true"));
    await kfm(page, "a => { const r = (Object.values(a.sim.routes).find((r) => r.special === '1') ?? Object.values(a.sim.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 1)); for (const x of r.edges.slice(1, 4)) { const e = a.sim.edges[x.edgeId]; if (e.facility !== 'ferry') { e.built = 0.4; e.state = 'closed'; e.open = false; } } return 1; }");
    await toRoad0(page); check(`[${stance}] the relocation offers a new special line while the previous one is unfinished`, (await page.textContent("#sp-help")).includes("首都と副首都(2か所あるときはどちらか1か所以上)"));
    await page.click("#sp-new"); await page.click("#tool-cer-kokudo0").catch(() => {}); await drawLine(page, "京都市", "大阪市"); await page.waitForFunction(() => (window.__kfm.cerDraft.kokudo0?.strokes.length ?? 0) >= 1, null, { timeout: 30000 });
    const lone = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, r: p.reasons }; }");
    check(`[${stance}] a line through the sub-capital alone is refused (the capital and a sub-capital are needed)`, !lone.ok && lone.r.join().includes("首都("), JSON.stringify(lone));
    await drawLine(page, "名古屋市", "大阪市"); await page.waitForTimeout(400); await drawLine(page, "東京", "静岡市");
    // drawn twice the other way (back and forth, overlapping) and closed into a triangle (a loop): 大阪→京都, 京都→名古屋
    await page.waitForTimeout(400); await drawLine(page, "大阪市", "京都市"); await page.waitForTimeout(400); await drawLine(page, "京都市", "名古屋市");
    await page.waitForFunction(() => (window.__kfm.cerDraft.kokudo0?.strokes.length ?? 0) >= 5, null, { timeout: 30000 });
    const prev = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, p46: !!p.p46, note: p.note ?? '', r: p.reasons }; }");
    check(`[${stance}] pieces drawn out of order, backwards, twice over and in a loop, with a gap, are joined (preview)`, prev.ok && prev.p46 && prev.note.includes("即日全線開通"), JSON.stringify(prev));
    if (prev.ok) { await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "done", null, { timeout: 60000 }); }
    const res = await kfm(page, "a => { const s = a.sim, r0 = (Object.values(s.routes).find((r) => r.special === '0') ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 0)), r1 = (Object.values(s.routes).find((r) => r.special === '1') ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 1)); if (!r0) return null; const es = r0.edges.map((x) => s.edges[x.edgeId]); return { grade: r0.grade, open: es.every((e) => e.built >= 1 && e.state === 'open'), rail: es.filter((e) => e.facility !== 'ferry').every((e) => e.mode === 'rail'), cut: !!r1.cut46 }; }");
    check(`[${stance}] the line opens at once, every section, as a ${stance === "shoka" ? "国鉄 railway" : "国道"}`, res && res.open && res.grade === (stance === "shoka" ? "jnr" : "national") && res.rail === (stance === "shoka"), JSON.stringify(res));
    check(`[${stance}] the previous special line is cut back to its open sections`, res && res.cut);
    await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
    check(`[${stance}] save and reload keep the opened line`, await kfm(page, "a => { const r = (Object.values(a.sim.routes).find((r) => r.special === '0') ?? Object.values(a.sim.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 0)); return !!r && a.sim.s46 === true && r.edges.every((x) => a.sim.edges[x.edgeId].built >= 1); }"));
    const shape = await kfm(page, "a => { const s = a.sim, r = (Object.values(s.routes).find((r) => r.special === '0') ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 0)); const ids = r.edges.map((x) => x.edgeId); const near = (n) => { const c = a.world.cities.find((c) => c.name === n).pos; return ids.some((id) => s.edges[id].cells.some((k) => { const p = a.world.cellPos(k); return Math.hypot(p[0] - c[0], p[1] - c[1]) < 25; })); }; return { sections: new Set(ids).size, steps: ids.length, kyoto: near('京都市'), nagoya: near('名古屋市'), shizuoka: near('静岡市') }; }");
    check(`[${stance}] the opened line runs through every drawn place (京都・名古屋・静岡) as one continuous route`, shape && shape.kyoto && shape.nagoya && shape.shizuoka, JSON.stringify(shape));
    // structures beside existing bridges / tunnels: decades of play, then the companions (鉄道・高速道路・新幹線・道路 beside a link) are there, open and drawn without errors
    await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(70); a.runner.settle(); return 1; }");
    const comp = await kfm(page, "a => { const s = a.sim, es = Object.values(s.edges), c = es.filter((e) => (e.facilityName ?? '').endsWith('併設)')), kinds = {}; for (const e of c) { const k = (e.mode ?? 'road') + ':' + (e.standard ?? ''); kinds[k] = (kinds[k] ?? 0) + 1; } const openC = c.filter((e) => e.built >= 1 && e.state === 'open'); const base = openC.filter((e) => es.some((f) => f !== e && f.facility === e.facility && f.cells[0] === e.cells[0] && f.cells[f.cells.length - 1] === e.cells[e.cells.length - 1] && !(f.facilityName ?? '').endsWith('併設)'))).length; a.renderRoads(); return { year: s.startYear + Math.floor(s.month / 12), all: c.length, open: openC.length, onBase: base, kinds }; }");
    check(`[${stance}] structures are built beside existing bridges / tunnels (併設), each beside its own link`, comp && comp.open > 0 && comp.onBase === comp.open, JSON.stringify(comp));
    const st = await page.evaluate(async () => ({ ls: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
    check(`[${stance}] storage: only ${NS} names (no bare kfm., no other trial's)`, st.ls.every((k) => !k.startsWith("kfm") || k.startsWith(`kfm-${NS}.`)) && st.dbs.every((n) => !n.startsWith("kfm") || n === `kfm-stage1-${NS}`), JSON.stringify(st));
    check(`[${stance}] no page errors`, errs.length === 0, errs.join(" | ")); await ctx.close();
  }
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
