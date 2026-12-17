// Stage 47 visual evidence: the REAL game (vite dev server, Chromium), same world/seed/end points, lines of the five kinds laid the way the planner lays them
// (pathfindAligned + layPath, built and open), once with the Stage 46d way (a47 off = plain path finder) and once with Stage 47 (a47 on), then drawn by the real renderer.
// usage: node tools/stage47-visual.mjs <outdir>     (dev server on http://127.0.0.1:5173)
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] || "/tmp/exp/measure.json"; const SETS = JSON.parse(process.env.SETS || '{"base":{}}');
const VIEWS = { phone: { width: 412, height: 915 }, wide: { width: 1280, height: 800 } };
const PAIRS = { plain: [["東京","宇都宮市"],["東京","水戸市"],["東京","前橋市"],["大阪市","岡山市"],["東京","名古屋市"],["仙台市","福島市"],["福岡市","熊本市"],["広島市","岡山市"]], mountain: [["長野市","名古屋市"],["富山市","岐阜市"],["甲府市","静岡市"],["福井市","岐阜市"],["長野市","甲府市"],["松本市","名古屋市"],["金沢市","福井市"],["盛岡市","秋田市"]] };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"] });
{
  const ctx = await browser.newContext({ viewport: VIEWS.phone, deviceScaleFactor: 1 }), page = await ctx.newPage(); await page.addInitScript(() => { window.process = { env: {} }; });   /* (dev server only: the production build defines process.env) */ page.on("dialog", (d) => void d.accept()); const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto("http://127.0.0.1:5173/?nointro"); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 400000 });
  await page.evaluate(() => { const a = window.__kfm; a.era86.stance = "shubun"; if (a.wizGo) a.wizGo(3); });
  const drawLine = async (f, t) => page.evaluate(([f, t]) => { const a = window.__kfm, p = a.world.cities.find((c) => c.name === f).pos, q = a.world.cities.find((c) => c.name === t).pos; a.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, zoom: 0.9 }); }, [f, t]);
  await page.click("#tool-cer-kokudo1"); await drawLine("東京", "大阪市"); await page.waitForTimeout(400);
  // draw the first national road with the mouse as the e2e suites do
  const sc = await page.evaluate(() => { const a = window.__kfm, p = a.world.cities.find((c) => c.name === "東京").pos, q = a.world.cities.find((c) => c.name === "大阪市").pos; return [a.r.worldToScreen(p), a.r.worldToScreen(q)]; });
  await page.mouse.move(sc[0][0], sc[0][1]); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(sc[0][0] + (sc[1][0] - sc[0][0]) * i / 24, sc[0][1] + (sc[1][1] - sc[0][1]) * i / 24); await page.mouse.up(); await page.waitForTimeout(400);
  if (await page.locator("#wiz-ok").count()) { await page.evaluate(() => window.__kfm.wizGo(0)); await page.waitForFunction(() => !window.__kfm.generating && !!window.__kfm.terrain, null, { timeout: 400000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await page.evaluate(() => { window.__kfm.era86.stance = "shubun"; });
  await page.click("#cer-go"); await page.waitForFunction(() => window.__kfm.sim, null, { timeout: 400000 });
  const res = await page.evaluate(async ([PAIRS, SETS]) => {
    const a = window.__kfm, w = a.world, al = await import("/src/sim/align47.ts"), out = {}, orig = JSON.parse(JSON.stringify(al.ALIGN47));
    const cell = (n) => w.cities.find((c) => c.name === n)?.cell;
    for (const [sn, ov] of Object.entries(SETS)) { Object.assign(al.ALIGN47, orig, ov);
      for (const [terr, ps] of Object.entries(PAIRS)) for (const [from, to] of ps) { const f = cell(from), t = cell(to); if (f === undefined || t === undefined) continue;
        for (const [name, rail, kind] of [["road", false, "curvy"], ["hwy", false, "straight"], ["rail", true, "curvy"], ["hsr", true, "straight"], ["maglev", true, "maglev"]]) {
          const o = al.pathfindAligned(w, f, t, { rail, margin: 16 }, "plain"), n = al.pathfindAligned(w, f, t, { rail, margin: 16 }, kind); if (!o || !n) continue;
          (out[sn] ??= []).push({ terr, from, to, name, old: al.alignMetrics(w, o), now: al.alignMetrics(w, n) }); } } }
    Object.assign(al.ALIGN47, orig); return out; }, [PAIRS, SETS]);
  writeFileSync(out, JSON.stringify(res)); console.log("saved", out); await ctx.close();
}
await browser.close();
