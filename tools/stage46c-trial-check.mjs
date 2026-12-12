#!/usr/bin/env node
/** Stage 46c trial (Issue #106): the relocation special line (国道0号 / 国鉄0号線) edited exactly like line 1, in the /stage46c/ build, in a real (emulated, Pixel 7 size, touch) browser.
 *  Per stance (shubun = 国道, shoka = 国鉄):
 *  - line 1 drawn, a section picked, a point moved, and left in 点を動かす (as a player may);
 *  - at the relocation, line 0 starts in 描く;
 *  - two strokes drawn by TOUCH drags are both added, and the map does not move under them;
 *  - the seat check is not made while drawing;
 *  - pick → 区間を消す → ↶ → ↷ → ↶; pick → 区間を描き直す (replaced in place); 点を動かす;
 *  - 最終確認 refuses naming the missing seat and keeps the line; back, draw more, open, save / reload; storage names; page errors.
 *  usage: node tools/stage46c-trial-check.mjs <COMPOSITE_DIR> [--origin https://gusk2020.github.io] [--trial stage46c/] [--ns stage46ctrial] [--port 4199]. Exit 0 only if every check passed. Not the phone. */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { chromium } from "playwright";
const DIR = path.resolve(process.argv[2]), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = "/kudo-fudo-miseisen/", TRIAL = BASE + arg("--trial", "stage46c/"), NS = arg("--ns", "stage46ctrial"), PORT = Number(arg("--port", "4199")), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); if (!u.pathname.startsWith(BASE)) { res.writeHead(404); return res.end(); }
  let rel = decodeURIComponent(u.pathname.slice(BASE.length)); if (!rel || rel.endsWith("/")) rel += "index.html"; const f = path.join(DIR, rel);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(PORT);
const ORIGIN = arg("--origin", `http://localhost:${PORT}`);
const results = []; const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  " + detail : "")); };
const kfm = (page, f) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page, n) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`), scr = (page, p) => page.evaluate((q) => window.__kfm.r.worldToScreen(q), p);
/** centre the given world points in the map above the bottom panel */
const frame = async (page, ps) => { const cx = ps.reduce((t, p) => t + p[0], 0) / ps.length, cy = ps.reduce((t, p) => t + p[1], 0) / ps.length; await page.evaluate(([cx, cy]) => { const H = window.innerHeight, top = Math.min(H, document.getElementById("toolbar")?.getBoundingClientRect().top ?? H); window.__kfm.r.setView({ cx, cy: cy + (top / 2 - H / 2) / 0.9, zoom: 0.9 }); }, [cx, cy]); await page.waitForTimeout(400); };
async function mouseLine(page, from, to) { const a = await pos(page, from), b = await pos(page, to); await frame(page, [a, b]); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(B[0], B[1], { steps: 16 }); await page.mouse.up(); await page.waitForTimeout(400); }
/** a real touch drag (CDP touch events -> pointer events with pointerType "touch", as on the phone) */
async function touchLine(page, cdp, from, to) { const a = await pos(page, from), b = await pos(page, to); await frame(page, [a, b]); const A = await scr(page, a), B = await scr(page, b), vb = await kfm(page, "a => JSON.stringify(a.r.view)");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: A[0], y: A[1] }] });
  for (let i = 1; i <= 20; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: A[0] + ((B[0] - A[0]) * i) / 20, y: A[1] + ((B[1] - A[1]) * i) / 20 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(500); return vb === (await kfm(page, "a => JSON.stringify(a.r.view)")); }
async function touchTap(page, cdp, w) { await frame(page, [w]); const S = await scr(page, w); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: S[0], y: S[1] }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(400); }
async function touchDrag(page, cdp, a, b) { await frame(page, [a]); const A = await scr(page, a), B = await scr(page, b);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: A[0], y: A[1] }] }); for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: A[0] + ((B[0] - A[0]) * i) / 10, y: A[1] + ((B[1] - A[1]) * i) / 10 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(500); }
const strokes = (page, k) => kfm(page, `a => JSON.parse(JSON.stringify(a.cerDraft.${k}?.strokes ?? []))`);
const nk = (page, k) => kfm(page, `a => a.cerDraft.${k}?.strokes.length ?? 0`);
const waitN = (page, k, n) => page.waitForFunction(([k, n]) => (window.__kfm.cerDraft[k]?.strokes.length ?? 0) === n, [k, n], { timeout: 20000 }).catch(() => {});
const midOf = (s) => { const i = Math.floor((s.length - 1) / 2); return [(s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2]; };
const statusOf = (page, k) => page.locator(`#cer-status-${k}`).evaluate((e) => ({ text: e.textContent ?? "", bad: e.classList.contains("badc") }));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (const stance of ["shubun", "shoka"]) {
    const L = stance === "shoka" ? "国鉄" : "国道";
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 }); const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page); const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
    await page.goto(`${ORIGIN}${TRIAL}?nointro`); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 120000 });
    await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`); await page.click("#tool-cer-kokudo1");
    // ---- line 1: draw, pick, move, and leave it in 点を動かす ----
    await touchLine(page, cdp, "東京", "名古屋市"); await waitN(page, "kokudo1", 1); await touchLine(page, cdp, "名古屋市", "大阪市"); await waitN(page, "kokudo1", 2);
    check(`[${L}] line 1: two touch strokes recorded`, (await nk(page, "kokudo1")) === 2);
    await page.click("#cer-mode-pick"); { const s = await strokes(page, "kokudo1"); await touchTap(page, cdp, midOf(s[1])); } check(`[${L}] line 1: 区間を選ぶ selects section 2`, (await kfm(page, "a => a.cerSel")) === 1);
    await page.click("#cer-mode-move"); { const s = await strokes(page, "kokudo1"), p = s[0][Math.floor(s[0].length / 2)]; await touchDrag(page, cdp, p, [p[0], p[1] - 15]); const t = await strokes(page, "kokudo1"); check(`[${L}] line 1: 点を動かす moves a point (2 strokes kept)`, JSON.stringify(t[0]) !== JSON.stringify(s[0]) && t.length === 2); }
    check(`[${L}] line 1 accepted`, await kfm(page, "a => a.cerDraft.kokudo1.prev.ok"));
    await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = window.__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok");
    await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`); await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 120000 });
    // ---- the relocation ----
    await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); const s = a.sim; s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = 1940; s.policy.mode = 'priority'; s.month = (1900 - s.startYear) * 12; s.speed = 20; return 1; }");
    await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "pending", null, { timeout: 180000 }); await page.waitForSelector("#e22-box");
    await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.waitForSelector("#e22-decide"); await page.click("#e22-decide");
    await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
    await page.click("#sp-new"); await page.click("#tool-cer-kokudo0");
    check(`[${L}] line 0 starts in 描く (line 1 was left in 点を動かす)`, (await kfm(page, "a => a.cerMode")) === "draw" && (await page.getAttribute("#cer-mode-draw", "aria-pressed")) === "true");
    const ids = ["#cer-mode-draw", "#cer-mode-move", "#cer-mode-pick", "#cer-undo", "#cer-redo", "#cer-restart", "#cer-count"]; const have = []; for (const id of ids) have.push((await page.locator(id).count()) === 1);
    check(`[${L}] line 0 has line 1's edit buttons (描く/点を動かす/区間を選ぶ/戻す/やり直す/最初から/線N本)`, have.every(Boolean), JSON.stringify(have));
    await touchLine(page, cdp, "宇都宮市", "東京"); await waitN(page, "kokudo0", 1);
    const still = await touchLine(page, cdp, "神戸市", "大阪市"); await waitN(page, "kokudo0", 2); const n2 = await nk(page, "kokudo0");
    check(`[${L}] line 0: the 2nd touch stroke is added (no switch to selecting), mode still 描く`, n2 === 2 && (await kfm(page, "a => a.cerMode")) === "draw", `strokes ${n2}`);
    check(`[${L}] line 0: the touch drag drew, the map did not pan under it`, still);
    { const s = await statusOf(page, "kokudo0"); check(`[${L}] line 0 while drawing: 描画中, no ✗ and no seat error (the seat check waits for the end)`, s.text.includes("描画中") && !s.bad && !s.text.includes("✗"), s.text); }
    // pick -> delete -> undo -> redo -> undo
    await page.click("#cer-mode-pick"); { const s = await strokes(page, "kokudo0"); await touchTap(page, cdp, midOf(s[1])); } const sel = await kfm(page, "a => a.cerSel");
    check(`[${L}] line 0: 区間を選ぶ selects section 2`, sel === 1 && (await page.locator("#cer-del").count()) === 1 && (await page.locator("#cer-redraw").count()) === 1);
    await page.click("#cer-del"); await waitN(page, "kokudo0", 1); const nDel = await nk(page, "kokudo0");
    await page.click("#cer-undo"); await waitN(page, "kokudo0", 2); const nUndo = await nk(page, "kokudo0");
    await page.click("#cer-redo"); await waitN(page, "kokudo0", 1); const nRedo = await nk(page, "kokudo0");
    await page.click("#cer-undo"); await waitN(page, "kokudo0", 2); const nBack = await nk(page, "kokudo0");
    check(`[${L}] line 0: 区間を消す / ↶ 戻す / ↷ やり直す`, nDel === 1 && nUndo === 2 && nRedo === 1 && nBack === 2, JSON.stringify({ nDel, nUndo, nRedo, nBack }));
    // pick -> redraw section 2 in place
    await page.click("#cer-mode-pick"); { const s = await strokes(page, "kokudo0"); await touchTap(page, cdp, midOf(s[1])); }
    { const before = await strokes(page, "kokudo0"); await page.click("#cer-redraw"); const m = await kfm(page, "a => [a.cerMode, a.cerRedraw]"); await mouseLine(page, "神戸市", "大阪市"); await page.waitForTimeout(500); const after = await strokes(page, "kokudo0");
      check(`[${L}] line 0: 区間を描き直す replaces section 2 in place`, m[0] === "draw" && m[1] === 1 && after.length === 2 && JSON.stringify(after[0]) === JSON.stringify(before[0]) && JSON.stringify(after[1]) !== JSON.stringify(before[1]), JSON.stringify({ m, n: after.length }));
      const stR = (await statusOf(page, "kokudo0")).text;   // (a redrawn section is joined to its neighbours at both ends, so here the line may already reach the sub-capital)
      await page.click("#cer-undo"); await page.waitForTimeout(400); const u1 = JSON.stringify(await strokes(page, "kokudo0")) === JSON.stringify(before);
      await page.click("#cer-redo"); await page.waitForTimeout(400); const r1 = JSON.stringify(await strokes(page, "kokudo0")) === JSON.stringify(after);
      await page.click("#cer-undo"); await page.waitForTimeout(400); const u2 = JSON.stringify(await strokes(page, "kokudo0")) === JSON.stringify(before);
      check(`[${L}] line 0: the redraw is undone (↶), redone (↷) and undone again`, u1 && r1 && u2, JSON.stringify({ u1, r1, u2, afterRedraw: stR })); }
    // move a point
    await page.click("#cer-mode-move"); { const s = await strokes(page, "kokudo0"), p = s[0][Math.floor(s[0].length / 2)]; await touchDrag(page, cdp, p, [p[0] + 12, p[1]]); const t = await strokes(page, "kokudo0"); check(`[${L}] line 0: 点を動かす moves a point (2 strokes kept)`, JSON.stringify(t[0]) !== JSON.stringify(s[0]) && t.length === 2); }
    // final check: refused, named, kept
    await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForSelector("#toast:not([hidden])"); const toast = await page.textContent("#toast");
    check(`[${L}] 最終確認: 確定 is refused naming the missing seat, the line kept`, toast.includes("開通できません") && toast.includes("副首都") && (await kfm(page, "a => a.sim.e2200?.state")) === "road0" && (await nk(page, "kokudo0")) === 2, toast);
    await page.waitForSelector("#toast", { state: "hidden", timeout: 10000 }).catch(() => {});
    await page.click("#rw-back"); await page.waitForSelector("#sp-row"); const kept = await nk(page, "kokudo0"); await page.click("#tool-cer-kokudo0");
    check(`[${L}] back: the line is still there and drawing resumes in 描く`, kept === 2 && (await kfm(page, "a => a.cerMode")) === "draw" && (await kfm(page, "a => a.tool")) === "cer-kokudo0", `strokes ${kept}`);
    await touchLine(page, cdp, "名古屋市", "横浜市"); await waitN(page, "kokudo0", 3); await touchLine(page, cdp, "京都市", "名古屋市"); await waitN(page, "kokudo0", 4);
    { const p = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { n: a.cerDraft.kokudo0.strokes.length, ok: p.ok, r: p.reasons }; }"); check(`[${L}] drawn on: 4 strokes and the line is accepted`, p.n === 4 && p.ok, JSON.stringify(p)); }
    await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForFunction(() => window.__kfm.sim.e2200?.state === "done", null, { timeout: 60000 }).catch(() => {});
    const r0 = await kfm(page, "a => { const s = a.sim, r = Object.values(s.routes).find((r) => r.special === '0' && r.active !== false) ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 0); return r ? { id: r.id, grade: r.grade, open: r.edges.every((x) => s.edges[x.edgeId].built >= 1), edges: JSON.stringify(r.edges) } : null; }");
    check(`[${L}] line 0 opens as ${L}, every section open`, (await kfm(page, "a => a.sim.e2200?.state")) === "done" && r0 && r0.open && r0.grade === (stance === "shoka" ? "jnr" : "national"), JSON.stringify(r0 && { grade: r0.grade, open: r0.open }));
    await page.evaluate(async () => { await window.__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => window.__kfm?.sim, null, { timeout: 120000 });
    check(`[${L}] save and reload keep line 0`, !!r0 && (await kfm(page, `a => JSON.stringify(a.sim.routes['${r0?.id}']?.edges)`)) === r0.edges);
    const st = await page.evaluate(async () => ({ ls: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
    check(`[${L}] storage: only ${NS} names (no bare kfm., no other trial's)`, st.ls.every((k) => !k.startsWith("kfm") || k.startsWith(`kfm-${NS}.`)) && st.dbs.every((n) => !n.startsWith("kfm") || n === `kfm-stage1-${NS}`), JSON.stringify(st));
    check(`[${L}] no page errors`, errs.length === 0, errs.join(" | ")); await ctx.close();
  }
} finally { await b.close(); server.close(); }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); process.exit(bad.length ? 1 : 0);
