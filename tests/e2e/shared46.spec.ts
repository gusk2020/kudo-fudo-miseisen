/** Stage 46c (shared crossings) on a Pixel 7-size portrait screen (Chromium emulation, not the phone): a road bridge with an expressway, a railway and a 新幹線 added beside it is
 *  drawn as ONE structure; switching the road or rail layer off leaves the other mode's line drawn; a bridge elsewhere stays separate; tapping the bridge with なぜ? lists every
 *  line on it with its history and lets you pick one; zooming out/in, saving and reloading keep it. The network itself keeps every edge (display only). */
import { expect, test, type Page } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page: Page, n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`) as Promise<[number, number]>, scr = (page: Page, p: [number, number]) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p) as Promise<[number, number]>;
async function drawLine(page: Page, from: string, to: string) { const a = await pos(page, from), b = await pos(page, to); await page.evaluate(([p, q]) => (window as any).__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, zoom: 0.9 }), [a, b] as const); await page.waitForTimeout(400); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(A[0] + ((B[0] - A[0]) * i) / 24, A[1] + ((B[1] - A[1]) * i) / 24); await page.mouse.up(); await page.waitForTimeout(400); }
async function newGame(page: Page, stance: string) {
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`);
  await page.click("#tool-cer-kokudo1"); await drawLine(page, "東京", "大阪市");
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`);
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
}
/** an ordinary road section (the original) made into a bridge, and the given companions beside it on the same cells; returns their ids */
const ADD = `a => { const s = a.sim; a.runner.settle(); s.speed = 0;
  const cand = Object.values(s.edges).filter((e) => e.cells.length > 5 && e.facility !== 'ferry' && (e.mode ?? 'road') === 'road' && !e.id.startsWith('e.t46'));
  const f = cand[0], far = cand.find((e) => { const p = a.world.cellPos(e.cells[2]), q = a.world.cellPos(f.cells[2]); return Math.hypot(p[0] - q[0], p[1] - q[1]) > 120; });
  const mk = (src, id, mode, std, name) => { s.edges[id] = { ...src, id, facility: 'bridge', facilityName: name, standard: std, built: 1, state: 'open', open: true, hist: [{ m: s.month, t: name + ' 開通' }], ...(mode ? { mode, op: 'jnr' } : {}) }; if (!mode) delete s.edges[id].mode; return id; };
  // the original road section itself becomes the road bridge (opened), so nothing else is drawn on those cells; a copy keeps its ordinary-road original for the record
  Object.assign(f, { facility: 'bridge', facilityName: 'link:試験大橋', standard: 'standard', built: 1, state: 'open', open: true }); f.hist = [...(f.hist ?? []), { m: s.month, t: '試験大橋 開通' }];
  const ids = [f.id, mk(f, 'e.t46.hwy', null, 'highgrade', 'link:試験大橋(併設)'), mk(f, 'e.t46.rail', 'rail', 'standard', 'link:試験大橋(併設)'), mk(f, 'e.t46.hsr', 'rail', 'highgrade', 'link:試験大橋(併設)')];
  const other = mk(far, 'e.t46.far', null, 'standard', 'link:別の大橋');
  const p = a.world.cellPos(f.cells[Math.floor(f.cells.length / 2)]); a.r.setView({ cx: p[0], cy: p[1], zoom: 1.5 }); a.renderRoads(); a.r.roads.redraw(1.5);
  window.__t46road = f.id; return { ids, other, at: p }; }`;
const drawn = (page: Page, zoom: number) => kfm(page, `a => { a.renderRoads(); a.r.roads.redraw(${zoom}); const d = a.r.roads.sharedDrawn; const nm = (id) => id === window.__t46road ? 'road' : id.startsWith('e.t46.') ? id.slice(6) : null; const t = (x) => x.map(nm).filter((v) => v); return { reps: t(d.reps), hidden: t(d.hidden) }; }`) as Promise<{ reps: string[]; hidden: string[] }>;

for (const stance of ["shubun", "shoka"] as const) test(`Stage 46c: a shared bridge draws as one structure (${stance})`, async ({ page }) => {
  test.setTimeout(900000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await newGame(page, stance); await kfm(page, "a => { a.ffYears(10); a.runner.settle(); a.sim.speed = 0; return 1; }");
  const before = Object.keys(await kfm(page, "a => a.sim.edges") as object).length;
  const t = await kfm(page, ADD) as { ids: string[]; other: string; at: [number, number] }; await page.waitForTimeout(400);
  // 1. all layers on: the 新幹線 is the one drawn, the other three are hidden behind it; the bridge elsewhere is drawn on its own
  let d = await drawn(page, 1.5); console.log("S46c all", JSON.stringify(d));
  expect(d.reps).toEqual(["hsr"]); expect(d.hidden.sort()).toEqual(["hwy", "rail", "road"]); expect(d.hidden).not.toContain('far'); expect(d.reps).not.toContain('far');
  // the network still has every edge (display only)
  expect(Object.keys(await kfm(page, "a => a.sim.edges") as object).length).toBe(before + 4);
  // 2. zoomed out to the national view and back in: still one
  // (at the national zoom a minor road with no route number is thinned out by the existing level-of-detail rule, so it is not drawn at all; the rest are still one structure)
  d = await drawn(page, 0.4); console.log("S46c far", JSON.stringify(d)); expect(d.reps).toEqual(["hsr"]); expect(d.hidden).toEqual(expect.arrayContaining(["hwy", "rail"])); expect(d.hidden.every((k) => ["road", "hwy", "rail"].includes(k))).toBe(true);
  // (whether the road section itself stays at this zoom depends on its route designation; when it has none it is thinned out, when it has one it is hidden behind the 新幹線 too)
  expect(d.hidden.includes("road")).toBe(await kfm(page, "a => !!Object.values(a.sim.routes).some((r) => r.active && r.edges.some((x) => x.edgeId === window.__t46road))") as boolean);
  d = await drawn(page, 1.5); expect(d.reps).toEqual(["hsr"]); await kfm(page, `a => { a.r.setView({ cx: ${t.at[0]}, cy: ${t.at[1]}, zoom: 2.5 }); a.renderRoads(); a.r.roads.redraw(2.5); return 1; }`); await page.waitForTimeout(800); await page.screenshot({ path: test.info().outputPath(`shared-${stance}.png`) });
  // 3. layers: roads only -> the expressway stands for the two roads; rail only -> the 新幹線 for the two railways
  await kfm(page, "a => { a.store.set((s) => { s.layers.rail = false; }); return 1; }"); d = await drawn(page, 1.5); console.log("S46c roads", JSON.stringify(d));
  expect(d.reps).toEqual(["hwy"]); expect(d.hidden).toEqual(["road"]);
  await kfm(page, "a => { a.store.set((s) => { s.layers.rail = true; s.layers.roads = false; }); return 1; }"); d = await drawn(page, 1.5); console.log("S46c rail", JSON.stringify(d));
  expect(d.reps).toEqual(["hsr"]); expect(d.hidden).toEqual(["rail"]);
  await kfm(page, "a => { a.store.set((s) => { s.layers.roads = true; }); return 1; }");
  // 4. tap the bridge with なぜ?: every line on it, its history, and a switch to one line
  await kfm(page, `a => { a.r.setView({ cx: ${t.at[0]}, cy: ${t.at[1]}, zoom: 1.5 }); a.setTool('why'); return 1; }`); await page.waitForTimeout(400);
  const P = await scr(page, t.at); await page.mouse.click(P[0], P[1]); await page.waitForSelector("#why-shared-head", { timeout: 20000 });
  const head = await page.textContent("#why-shared-head"); console.log("S46c why", head); expect(head).toContain("4本"); expect(head).toContain("地図では1本");
  const body = await page.locator("[id^=why-shared-]").allTextContents(); const all = body.join("|");
  for (const k of ["道路", "高速道路", "鉄道", "新幹線", "開通"]) expect(all, k).toContain(k);
  const sel0 = await kfm(page, "a => a.selEdge"); await page.locator(".why-shared-pick").first().click(); const sel1 = await kfm(page, "a => a.selEdge");
  expect(t.ids).toContain(sel1); void sel0;
  await kfm(page, "a => { a.setTool('view'); a.openSheet(null); return 1; }");
  // 5. save and reload: still one structure, every edge kept
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 120000 });
  await kfm(page, `a => { window.__t46road = '${t.ids[0]}'; a.sim.speed = 0; a.r.setView({ cx: ${t.at[0]}, cy: ${t.at[1]}, zoom: 1.5 }); return 1; }`); await page.waitForTimeout(500);
  d = await drawn(page, 1.5); console.log("S46c reload", JSON.stringify(d)); expect(d.reps).toEqual(["hsr"]); expect(d.hidden.length).toBe(3);
  expect(await kfm(page, `a => ${JSON.stringify(t.ids)}.concat(['e.t46.far']).every((k) => !!a.sim.edges[k])`)).toBe(true);
  expect(errs).toEqual([]);
});
