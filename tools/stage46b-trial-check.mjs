#!/usr/bin/env node
/** Stage 46b trial: the OPENING line (国道1号 / 国鉄1号線) of a new 1800 game drawn freely -- begun at 神戸, ended at 宇都宮, the seats passed in the middle, out of order with a gap --
 *  progress shown while a seat is missing (no message), the missing seat named on 決定, an overlap and a loop, the ceremony opening the line as drawn, save / reload; then the
 *  relocation special line under the same rule (ends beyond the seats, reverse order, middle added last, the 150 km join, the final check naming the missing seat); storage names. In the /stage46b/ build,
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
async function drawPath(page, names) { const ps = []; for (const n of names) ps.push(await pos(page, n)); const cx = ps.reduce((t, p) => t + p[0], 0) / ps.length, cy = ps.reduce((t, p) => t + p[1], 0) / ps.length;
  await page.evaluate(([cx, cy]) => { const H = window.innerHeight, top = Math.min(H, document.getElementById("toolbar")?.getBoundingClientRect().top ?? H); window.__kfm.r.setView({ cx, cy: cy + (top / 2 - H / 2) / 0.9, zoom: 0.9 }); }, [cx, cy]); await page.waitForTimeout(400);   // (in the map above the panel)
  const S = []; for (const p of ps) S.push(await scr(page, p)); await page.mouse.move(S[0][0], S[0][1]); await page.mouse.down(); for (let i = 1; i < S.length; i++) await page.mouse.move(S[i][0], S[i][1], { steps: 16 }); await page.mouse.up(); await page.waitForTimeout(400); }
const drawLine = (page, from, to) => drawPath(page, [from, to]);
const nk = (page, k) => kfm(page, `a => a.cerDraft.${k}?.strokes.length ?? 0`);
const waitN = (page, k, n) => page.waitForFunction(([k, n]) => (window.__kfm.cerDraft[k]?.strokes.length ?? 0) >= n, [k, n], { timeout: 30000 }).catch(() => {});
const statusOf = (page, k) => page.locator(`#cer-status-${k}`).evaluate((e) => ({ text: e.textContent ?? "", bad: e.classList.contains("badc") }));
/** the line's shape: the walk's two end cells against 宇都宮 / 神戸, and which named places are on it */
const SHAPE = (sym, places) => `a => { const s = a.sim, w = a.world, r = (Object.values(s.routes).find((r) => r.special === '${sym}' && r.active !== false) ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === ${sym})), P = (n) => w.cities.find((c) => c.name === n).pos, d = (k, p) => Math.hypot(w.cellPos(k)[0] - p[0], w.cellPos(k)[1] - p[1]);
  const ends = (i, j) => { const e = s.edges[r.edges[i].edgeId].cells, f = s.edges[r.edges[j].edgeId].cells, fe = [f[0], f[f.length - 1]]; return fe.includes(e[0]) && !fe.includes(e[e.length - 1]) ? e[e.length - 1] : e[0]; };
  const n = r.edges.length, A = ends(0, Math.min(1, n - 1)), B = ends(n - 1, Math.max(0, n - 2)), on = {}; for (const nm of ${JSON.stringify(places)}) on[nm] = r.edges.some((x) => s.edges[x.edgeId].cells.some((k) => d(k, P(nm)) < 30));
  return { grade: r.grade, open: r.edges.every((x) => s.edges[x.edgeId].built >= 1), endUtsu: Math.round(Math.min(d(A, P('宇都宮市')), d(B, P('宇都宮市')))), endKobe: Math.round(Math.min(d(A, P('神戸市')), d(B, P('神戸市')))), on, edges: n, uniq: new Set(r.edges.map((x) => x.edgeId)).size, hist: r.history.map((h) => h.text) }; }`;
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
    await waitN(page, "kokudo1", 4);
    // an overlap (名古屋〜京都 drawn again the other way) and a loop (東京 -> 八王子 -> 川越 -> 東京)
    await drawLine(page, "名古屋市", "京都市"); await waitN(page, "kokudo1", 5); await drawPath(page, ["東京", "八王子市", "川越市", "東京"]); await waitN(page, "kokudo1", 6);
    const prev = await kfm(page, "a => { const p = a.cerDraft.kokudo1.prev; return { n: a.cerDraft.kokudo1.strokes.length, ok: p.ok, opening: !!p.opening, filled: p.filled?.n ?? 0, cap: p.seats?.capital, sub: p.seats?.sub, r: p.reasons }; }");
    check(`[${stance}] six strokes out of order with a gap, an overlap and a loop: accepted once the capital and the sub-capital are on it`, prev.n === 6 && prev.ok && prev.opening && prev.cap && prev.sub && prev.filled >= 1, JSON.stringify(prev));
    await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = window.__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok");
    await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`); await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 120000 });
    const res = await kfm(page, `a => { const s = a.sim, r = ${R1}, w = a.world, near = (n) => { const p = w.cities.find((c) => c.name === n).pos; return r.edges.some((x) => s.edges[x.edgeId].cells.some((k) => Math.hypot(w.cellPos(k)[0] - p[0], w.cellPos(k)[1] - p[1]) < 30)); }; return { done: s.ceremonyDone, s46: s.s46, grade: r.grade, open: r.edges.every((x) => s.edges[x.edgeId].built >= 1), kobe: near('神戸市'), utsu: near('宇都宮市'), nagoya: near('名古屋市'), hist: r.history.map((h) => h.text), debt: s.cer46Debt ?? 0, edges: r.edges.length }; }`);
    check(`[${stance}] the ceremony opens the line as drawn (神戸〜宇都宮 kept, every section open, no debt) as ${stance === "shoka" ? "国鉄1号線" : "国道1号"}`, res.done && res.s46 && res.open && res.kobe && res.utsu && res.nagoya && res.debt === 0 && res.grade === (stance === "shoka" ? "jnr" : "national") && res.hist.join().includes("開通の儀で開通"), JSON.stringify(res));
    await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
    const back = await kfm(page, `a => { const r = ${R1}; return { edges: r.edges.length, hist: r.history.map((h) => h.text), grade: r.grade }; }`);
    check(`[${stance}] save and reload keep the opening line and its history`, back.edges === res.edges && JSON.stringify(back.hist) === JSON.stringify(res.hist) && back.grade === res.grade, JSON.stringify(back));
    { const sh = await kfm(page, SHAPE("1", ["八王子市", "川越市", "京都市", "大阪市", "東京"]));
      check(`[${stance}] opening shape: ends at 神戸 and 宇都宮 (beyond the seats), the loop (八王子・川越) and every drawn part kept`, sh.endKobe < 30 && sh.endUtsu < 30 && Object.values(sh.on).every(Boolean) && sh.open, JSON.stringify({ ...sh, hist: sh.hist.length })); }
    // ===== the relocation special line: the same free rule on the second screen =====
    await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); const s = a.sim; s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = 1940; s.policy.mode = 'priority'; s.month = (1900 - s.startYear) * 12; s.speed = 20; return 1; }");
    await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "pending", null, { timeout: 180000 }); await page.waitForSelector("#e22-box");
    await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.waitForSelector("#e22-decide"); await page.click("#e22-decide");
    await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
    const seats = await kfm(page, "a => { const w = a.world, s = a.sim, c = (p) => w.cities.find((x) => x.pref === p && x.kind === 'capital')?.name; return [c(s.capital ?? 'JP-13'), c(s.subCapital)]; }");
    await page.click("#sp-new"); await page.click("#tool-cer-kokudo0").catch(() => {});
    await drawLine(page, "宇都宮市", "東京"); await waitN(page, "kokudo0", 1);
    { const s1 = await statusOf(page, "kokudo0"), hid = await page.locator("#toast").isHidden(); check(`[${stance}] relocation (${seats.join("・")}): begun beyond the capital, the sub-capital missing -> progress only, nothing pops up`, s1.text.includes("描画中") && s1.text.includes("副首都未") && !s1.bad && hid, JSON.stringify(s1)); }
    await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); const row = await page.textContent("div#rw-review");
    await page.click("#rw-confirm"); await page.waitForSelector("#toast:not([hidden])"); const t2 = await page.textContent("#toast");
    check(`[${stance}] relocation final check: 要修正 shown, 確定 refused naming the sub-capital, the game stays, the drawing is kept`, row.includes("要修正") && t2.includes("開通できません") && t2.includes("副首都(") && (await kfm(page, "a => a.sim.e2200?.state")) === "road0" && (await nk(page, "kokudo0")) === 1, t2);
    await page.waitForSelector("#toast", { state: "hidden", timeout: 10000 }); await page.click("#rw-back"); await page.waitForSelector("#sp-row"); await page.click("#tool-cer-kokudo0").catch(() => {});
    await drawLine(page, "神戸市", "大阪市"); await waitN(page, "kokudo0", 2); await drawLine(page, "名古屋市", "横浜市"); await waitN(page, "kokudo0", 3);
    { const p = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, dropped: (p.dropped ?? []).map((d) => d.reason) }; }"), s3 = await statusOf(page, "kokudo0");
      check(`[${stance}] relocation: a piece more than 150 km from the rest is not joined yet (still being drawn, kept)`, !p.ok && p.dropped.some((r) => r.includes("150km")) && s3.text.includes("描画中") && !s3.bad && (await nk(page, "kokudo0")) === 3, JSON.stringify(p)); }
    await drawLine(page, "京都市", "名古屋市"); await waitN(page, "kokudo0", 4);
    { const p = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, filled: p.filled?.n ?? 0, km: p.filled?.km ?? 0, r: p.reasons }; }");
      check(`[${stance}] relocation: the middle added last joins the gaps (each within 150 km) and the line is accepted`, p.ok && p.filled >= 1, JSON.stringify(p)); }
    await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "done", null, { timeout: 60000 });
    const r0 = await kfm(page, SHAPE("0", ["東京", "横浜市", "名古屋市", "京都市", "大阪市"]));
    check(`[${stance}] relocation line opens as drawn: ends at 宇都宮 and 神戸, 東京・横浜・名古屋・京都・大阪 on it, every section open, as ${stance === "shoka" ? "国鉄" : "国道"}`, r0.endUtsu < 30 && r0.endKobe < 30 && Object.values(r0.on).every(Boolean) && r0.open && r0.grade === (stance === "shoka" ? "jnr" : "national"), JSON.stringify({ ...r0, hist: r0.hist.length }));
    const r1now = await kfm(page, `a => JSON.stringify(${R1}.edges)`);   // (the opening line as it is now: later junctions split its sections over the century)
    await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
    { const b0 = await kfm(page, SHAPE("0", ["東京", "横浜市", "名古屋市", "京都市", "大阪市"])), b1 = await kfm(page, `a => JSON.stringify(${R1}.edges)`);
      check(`[${stance}] save and reload keep the relocation line (and the opening line)`, JSON.stringify(b0) === JSON.stringify(r0) && b1 === r1now, JSON.stringify({ edges: b0.edges, r1same: b1 === r1now })); }
    const st = await page.evaluate(async () => ({ ls: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
    check(`[${stance}] storage: only ${NS} names (no bare kfm., no other trial's)`, st.ls.every((k) => !k.startsWith("kfm") || k.startsWith(`kfm-${NS}.`)) && st.dbs.every((n) => !n.startsWith("kfm") || n === `kfm-stage1-${NS}`), JSON.stringify(st));
    check(`[${stance}] no page errors`, errs.length === 0, errs.join(" | ")); await ctx.close();
  }
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
