// Stage 48 visual evidence (adapted from stage47-visual.mjs): modes s47 (Stage 47 as it was: a47 on, a48 off) and s48 (a47 + a48: straighter 新幹線/リニア, laid with the centre line). Pairs of the five kinds as the planner lays them. Stage 47 text follows:
// Stage 47 visual evidence: the REAL game (vite dev server, Chromium), same world/seed/end points, lines of the five kinds laid the way the planner lays them
// (pathfindAligned + layPath, built and open), once with the Stage 46d way (a47 off = plain path finder) and once with Stage 47 (a47 on), then drawn by the real renderer.
// usage: node tools/stage47-visual.mjs <outdir>     (dev server on http://127.0.0.1:5173)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "docs/stage48-evidence"; mkdirSync(out, { recursive: true });
const PAIRS = process.env.PAIRS ? JSON.parse(process.env.PAIRS) : { plain: ["東京", "名古屋市"], mountain: ["長野市", "名古屋市"] };   // PAIRS / MODES / PREFIX: round 3 draws more pairs, and only the current code (a47 on)
const MODES = process.env.MODES ? process.env.MODES.split(",") : ["s47", "s48"], PREFIX = process.env.PREFIX ?? "";
const KINDS = [["road", "road", "standard"], ["hwy", "road", "highgrade"], ["rail", "rail", "standard"], ["hsr", "rail", "highgrade"], ["maglev", "rail", "highgrade"]];
const VIEWS = { phone: { width: 412, height: 915 }, wide: { width: 1280, height: 800 } };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"] });
const report = [];
for (const mode of MODES) for (const [region, [from, to]] of Object.entries(PAIRS)) {
  const ctx = await browser.newContext({ viewport: VIEWS.phone, deviceScaleFactor: 2 }), page = await ctx.newPage(); await page.addInitScript(() => { window.process = { env: {} }; });   /* (dev server only: the production build defines process.env) */ page.on("dialog", (d) => void d.accept()); const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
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
  const info = await page.evaluate(async ([mode, region, from, to, KINDS]) => {
    const a = window.__kfm, sim = a.sim, w = a.world; const al = await import("/src/sim/align47.ts"), net = await import("/src/sim/network.ts");
    const had47 = !!sim.a47; sim.a47 = true; if (mode === "s48") sim.a48 = true; else delete sim.a48;
    const cell = (n) => w.cities.find((c) => c.name === n).cell, res = [];
    for (const [name, md, std] of KINDS) {
      const kind = al.alignKind(sim, md, std, name === "maglev"), path = al.pathfindAligned(w, cell(from), cell(to), { rail: md === "rail", margin: 16 }, kind, undefined, mode === "s48");
      const l = net.layPath(sim, w, path, { facilities: true, open: true, surface: "paved", quality: 90, built: 1, month: sim.month, standard: std, mode: md, op: "jnr", ...(mode === "s48" && std === "highgrade" && md === "rail" ? { centre48: true } : {}) });
      if (name === "maglev") for (const id of l.created) sim.edges[id].maglev = true;
      const ed = l.created.map((id) => sim.edges[id]), pts = []; for (const e of ed) for (const q of net.edgePoints(w, sim, e)) pts.push(q); const cs = (await import("/src/sim/align48.ts")).cornerStats(pts); res.push({ name, kind, ...al.alignMetrics(w, path), drawnKm: ed.reduce((t, e) => t + e.lengthKm, 0), drawnCorners: cs.corners, drawnMaxTurnDeg: cs.maxTurnDeg });
    }
    a.renderRoads(); return { had47, res };
  }, [mode, region, from, to, KINDS]);
  report.push({ mode, region, a47start: info.had47, kinds: info.res });
  for (const [vn, vs] of Object.entries(VIEWS)) {
    await page.setViewportSize(vs);
    await page.waitForTimeout(800); await page.evaluate(() => window.dispatchEvent(new Event("resize"))); await page.waitForTimeout(800);
    const z = await page.evaluate(([f, t, W, H]) => { const a = window.__kfm, p = a.world.cities.find((c) => c.name === f).pos, q = a.world.cities.find((c) => c.name === t).pos, dx = Math.abs(p[0] - q[0]) + 40, dy = Math.abs(p[1] - q[1]) + 40, z = Math.min((W - 60) / dx, (H * (W < 600 ? 0.42 : 0.7)) / dy); a.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2 - (W < 600 ? H * 0.12 : 0) / z, zoom: z }); return z; }, [from, to, vs.width, vs.height]);
    await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${PREFIX}${mode}-${region}-${vn}.png` }); report.at(-1)["zoom_" + vn] = z;
  }
  if (errs.length) report.at(-1).errors = errs; await ctx.close();
}
await browser.close(); console.log("REPORT " + JSON.stringify(report, null, 1));
