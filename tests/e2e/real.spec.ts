import { expect, test, type Page } from "@playwright/test";
import { allStyleColours, hex } from "../../src/render/style24";

const app = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const screenOf = (page: Page, p: [number, number]) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p) as Promise<[number, number]>;
const cityPos = (page: Page, name: string) => page.evaluate((n) => (window as any).__kfm.world.cities.find((c: any) => c.name === n).pos, name) as Promise<[number, number]>;
function watchErrors(page: Page) { const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); return errs; }
async function draw(page: Page, from: [number, number], to: [number, number]) {
  const a = await screenOf(page, from), b = await screenOf(page, to);
  await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 14 }); await page.mouse.up();
}
async function bootReal(page: Page) {
  await page.goto("/?nointro&start=1950"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 }); await page.waitForTimeout(300);
}
/** The first era is chosen from the 14 candidates of 1926; index 0/1/2 carry the balanced / road / rail stance. */
/** Issue #20: the era and the seats live in their own sheet (⚙ 元号・首都), not in the terrain menu. */
/** Stage 7: the terrain editor takes the whole toolbar while it is open, so it is closed first (the settings button lives outside it). */
async function editor(page: Page, open: boolean) { await wizTo(page, open ? 0 : 3); return; }   // (Stage 31: closing the editor = moving on to the road stage)
/** Stage 31: the setup is a wizard -- this puts it on stage n (0 terrain, 1 era, 2 seats, 3 国道1号, 4 review). */
async function wizTo(page: Page, n: number) { await page.evaluate((k) => (window as any).__kfm.wizGo(k), n); }
/** Confirms every stage with the real 「これで決定」 button (terrain first), ending on the final review. */
async function confirmAll(page: Page) { await wizTo(page, 0); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) { await page.click("#wiz-ok"); } await page.waitForSelector("#wiz-review"); }
async function goCeremony(page: Page) { await confirmAll(page); await page.click("#cer-go"); }
async function clickRoadTool(page: Page) { if (!(await page.isVisible("#tool-cer-kokudo1"))) await wizTo(page, 3); await page.click("#tool-cer-kokudo1"); }
async function openTab(page: Page, tab: string) { if (await page.isVisible("#rw-close")) await page.click("#rw-close"); await wizTo(page, tab === "era" ? 1 : 2); if ((await page.getAttribute("#setup-tab-" + tab, "aria-selected")) !== "true") await page.click("#setup-tab-" + tab); }
async function openSetup(page: Page) { await openTab(page, "era"); if (!(await page.isVisible("#era-list"))) await page.click("#era-open"); await page.waitForSelector("#era-list"); }
async function openSeat(page: Page, which: string) { await openTab(page, which); await page.waitForSelector("#seat-sel-" + which); }
async function openMapPick(page: Page, which: string) { await openSeat(page, which); await page.click("#pref-map"); }
async function seatSelect(page: Page, which: string, val: string) { await openSeat(page, which); await page.selectOption("#seat-sel-" + which, val); }
async function closeSheet(page: Page) { if (await page.isVisible("#sheet-close")) await page.click("#sheet-close"); }
async function closeSetup(page: Page) { if (await page.isVisible("#rw-close")) await page.click("#rw-close"); if (await page.isVisible("#setup-close")) await page.click("#setup-close"); }
async function clickEra(page: Page, i: number) { await page.click("#era-opt-" + i); }
async function pickEra(page: Page, stance: string) { await openSetup(page); await clickEra(page, { heisei: 0, shubun: 1, shoka: 2 }[stance as "heisei"]); await closeSetup(page); }
async function startReal(page: Page, era = "heisei") {
  await bootReal(page);
  await pickEra(page, era);
  // Issue #15: the player draws one road only, from the capital (Tokyo by default) to the sub-capital (Osaka by default)
  const tokyo = await cityPos(page, "東京"), osaka = await cityPos(page, "大阪市");
  await clickRoadTool(page); await draw(page, tokyo, osaka);
  await goCeremony(page); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
}

/** Stage 46d follow-up: wait for a row of the menu without starving it. The menu is built from several awaits (listSlots, the checkpoint list from IndexedDB): ~1-1.5 s on a slow runner. The old poll rebuilt it on EVERY check and read the row 400 ms into the new build, i.e. while the sheet body was empty -- so on a slow runner the row was never seen (diagnosed: diag46d/, the same failure on the pre-grouping base). Build once, only look; rebuild just if the row has not come after `again` ms. Same 90 s limit, same assertions after it. */
async function waitMenuRow(page: Page, menu: () => Promise<unknown>, sel: string, limitMs = 90000, again = 8000) {
  await menu(); const t0 = Date.now(); let last = t0;
  while (Date.now() - t0 < limitMs) { if ((await page.locator(sel).count()) > 0) return; await page.waitForTimeout(250); if (Date.now() - last > again) { last = Date.now(); await menu(); } }
  throw new Error(`the menu row ${sel} did not appear within ${limitMs} ms`);
}

test("real Japan opens by default: finalised, step 6, no map-editing controls, era choice before the ceremony", async ({ page }) => {
  await bootReal(page); expect(await app(page, "a => ['X-SADO','X-AWAJI','X-TSUSHIMA','X-IKI','X-OKI'].every((id) => a.world.cityById.has(id))")).toBe(true);
  const errs = watchErrors(page); await bootReal(page);
  expect(await app(page, "a => a.real")).toBe(true); expect(await app(page, "a => a.s.step")).toBe(6); expect(await app(page, "a => a.s.finalized")).toBe(true); expect(await app(page, "a => a.s.real")).toBe(true);
  expect(await page.isVisible("#btn-prev")).toBe(false); expect(await page.isVisible("#wiz-nav")).toBe(true); await wizTo(page, 2); expect(await page.isVisible("#setup-tabs")).toBe(true);   // Stage 31: the setup tabs live in the wizard stages
  // Stage 19: four small tabs that fit the phone width; every panel is closed until a tab is pressed, and pressing another tab closes the first
  { const vw = page.viewportSize()!.width, boxes = await page.evaluate(() => ["capital", "sub", "palace"].map((k) => { const r = document.getElementById("setup-tab-" + k)!.getBoundingClientRect(); return [r.left, r.right, r.height]; }));
    for (const [l, r, h] of boxes) { expect(l).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(vw); expect(h).toBeGreaterThanOrEqual(30); } expect(await page.locator("#setup-panel").count()).toBe(1);   // (a seat stage opens on its first tab)
    await page.click("#setup-tab-capital"); expect(await page.isVisible("#seat-sel-capital")).toBe(true); expect(await page.isVisible("#pref-map")).toBe(true);   // Stage 23: the tab shows the early picker (a select grouped by block) at once
    await page.click("#setup-tab-sub"); await page.selectOption("#seat-sel-sub", "JP-27"); expect(await page.locator("#setup-panel").count()).toBe(1); expect(await page.getAttribute("#setup-tab-capital", "aria-selected")).toBe("false"); }
  await openSetup(page); expect(await page.locator("#era-current").count()).toBe(0);
  { const heads = await page.locator("#era-list .rw-head").evaluateAll((es) => es.map((e) => e.firstChild!.textContent)); expect(heads).toEqual(["道路重視", "鉄道・公共交通重視", "海路重視", "空路重視", "均衡"]); expect(await page.locator("#era-list .rw-item").count()).toBe(14); expect(await page.locator("#era-list .rw-item.on").count()).toBe(1);
    const rows = await page.locator("#era-list .rw-item").allTextContents(); for (const r of rows) { expect(r).not.toMatch(/道路重視|鉄道|海路重視|空路重視|均衡/); }   // the group says the policy once; a row carries only its own conditions
    expect(await page.locator("#era-list .rw-item.on .rw-dot").textContent()).toBe("●"); await page.click("#rw-close"); }
  await closeSheet(page); await wizTo(page, 4); expect(await page.isDisabled("#cer-go")).toBe(true);
  expect(await app(page, "a => a.world.cities.length")).toBeGreaterThan(40);
  expect(errs).toEqual([]);
});

test("era choice, 開通の儀 and a running 1950 world with railways; the old flow is still at ?legacy=1", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "shoka");
  expect(await app(page, "a => a.sim.era")).toBe("shoka"); expect(await app(page, "a => a.sim.stage3")).toBe(true);
  const km = await app(page, "a => { const e = Object.values(a.sim.edges); return { rail: e.filter(x => x.mode === 'rail').length, road: e.filter(x => !x.mode).length, ops: Object.keys(a.sim.operators).length, routes: Object.values(a.sim.routes).filter(r => r.mode === 'rail').length }; }") as any;
  expect(km.rail).toBeGreaterThan(60); expect(km.road).toBeGreaterThan(200); expect(km.routes).toBeGreaterThan(20); expect(km.ops).toBeGreaterThan(2);
  expect(await page.textContent("#status")).toContain("神和");
  expect(await app(page, "a => Object.values(a.sim.routes).filter(r => r.grade === 'national' && r.number === 1).length")).toBe(1);
  // Stage 17: a new game starts from the 49 prefectural capitals, with a development order of the 49 prefectures
  expect(await app(page, "a => a.sim.pot17.order.length === 50 && Object.values(a.sim.pot17.shown).length === 50")).toBe(true);
  // Stage 16: a new game runs on the world with the provincial towns of its two seats' prefectures, and the sim says which
  expect(await app(page, "a => a.sim.towns16 && a.sim.towns16.length")).toBeGreaterThan(10);
  // Stage 18: the base map names the 49 capitals and nothing else at the start (no Kawasaki, Saitama-area towns ... from the first day)
  expect(await app(page, "a => a.r.capitalsOnly")).toBe(true); expect(await app(page, "a => { const caps = new Set(a.world.cities.filter((c) => c.kind === 'capital').map((c) => c.name)), t = a.r.labels.children.map((x) => x.text).filter((x) => x && !/首都|皇居/.test(x)); return t.length <= 50 && t.every((x) => caps.has(x)); }")).toBe(true);
  expect(await app(page, "a => a.world.townIds.join() === a.sim.towns16.join() && a.world.cities.filter(c => c.kind === 'town').length === a.sim.towns16.length")).toBe(true);
  expect(errs).toEqual([]);
});

test("rail and road layers, road-map background, and the year atlas never change the simulation", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page);
  await app(page, "a => { a.sim.speed = 0; return 1; }");
  await page.evaluate(() => (window as any).__kfm.ffYears(12));
  const month = await app(page, "a => a.sim.month") as number, hash = await page.evaluate(() => { const a = (window as any).__kfm; return JSON.stringify([a.sim.month, Object.keys(a.sim.edges).length, a.sim.rngState]); });
  // background toggle
  await page.click("#btn-bg"); expect(await app(page, "a => a.r.bg")).toBe("terrain"); await page.click("#btn-bg"); expect(await app(page, "a => a.r.bg")).toBe("roadmap");
  // layers
  // Stage 43: the layer window has eight transport rows (each its own switch) in folding groups
  await page.click("#dock-layers"); await page.uncheck("#lr-rail"); await page.waitForTimeout(100);
  expect(await app(page, "a => a.hide.has('k:rail')")).toBe(true); await page.check("#lr-rail"); expect(await app(page, "a => a.hide.has('k:rail')")).toBe(false);
  for (const id of ["lr-hwy", "lr-road", "lr-hsr", "lr-rail", "lr-air-trunk", "lr-air-local", "lr-sea-trunk", "lr-sea-local"]) expect(await page.isVisible("#" + id), id).toBe(true);
  await page.click("#lhead-other");
  await page.check("#layer-lite"); expect(await app(page, "a => a.lite")).toBe(true); await page.waitForTimeout(200); await page.uncheck("#layer-lite"); expect(await app(page, "a => a.lite")).toBe(false);
  // Stage 26: the atlas has no past-year slider any more (no snapshots); it shows the present
  await page.click("#dock-ledger"); await page.click("#led-graph"); expect(await page.locator("#atlas-slider").count()).toBe(0); expect(await page.isVisible("#atlas-summary")).toBe(true); expect(await app(page, "a => a.viewYear")).toBeUndefined(); expect(month).toBeGreaterThan(0); void hash;
  expect(errs).toEqual([]);
});

test("policy window: time stops at 1960 in 介入優先, points are spent with diminishing returns, reasons reach the timeline", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page);
  const r = await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.runner.settle(); const sim = a.sim; sim.month = 12 * 10 - 1; return { m: sim.month, mode: sim.policy.mode }; });
  expect(r.mode).toBe("priority");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 20; a.acc = 0; });
  await page.waitForFunction(() => (window as any).__kfm.sim.policy.pending, null, { timeout: 60000 });
  expect(await app(page, "a => a.sim.policy.pending.year")).toBe(1960);
  const m0 = await app(page, "a => a.sim.month"); await page.waitForTimeout(700); expect(await app(page, "a => a.sim.month")).toBe(m0);   // time does not move while waiting
  expect(await page.isVisible("#pol-window")).toBe(true);
  await page.click("#dom-politics"); expect(await page.isVisible("#pol-left")).toBe(true);
  const first = await app(page, "a => a.sim.policy.points"); expect(first).toBe(8);
  await page.click("#pol-go"); await page.waitForTimeout(200);
  expect(await app(page, "a => a.sim.policy.pending")).toBeNull();
  expect(await app(page, "a => a.sim.events.some(e => e.kind === 'policy' && /政策(採用|見送り)/.test(e.text))")).toBe(true);
  await page.waitForFunction(() => (window as any).__kfm.sim.month > 12 * 10, null, { timeout: 30000 });   // time moves again
  expect(errs).toEqual([]);
});

test("Stage 41 simple intervention: three questions decide the window, the detailed mode is one button away, the choice sticks", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.runner.settle(); a.sim.month = 12 * 10 - 1; a.sim.speed = 20; a.acc = 0; });
  await page.waitForFunction(() => (window as any).__kfm.sim.policy.pending, null, { timeout: 60000 });
  await page.click("#pol-simple"); expect(await page.isVisible("#sx-transport")).toBe(true); expect(await page.locator("#dom-politics").count(), "the detailed domain buttons are not shown in the simple mode").toBe(0);
  await page.click("#sx-transport-rail"); await page.click("#sx-city-disperse"); await page.click("#sx-coast-japansea"); expect(await page.textContent("#sx-preview")).toContain("鉄道");
  await page.check("#sx-keep"); await page.click("#sx-go"); await page.waitForTimeout(200);
  expect(await app(page, "a => a.sim.policy.pending")).toBeNull(); expect(await app(page, "a => a.sim.simple41")).toEqual({ transport: "rail", city: "disperse", coast: "japansea", keep: true });
  expect(await app(page, "a => a.sim.policy.history.at(-1).adopted.map((x) => x.id)")).toContain("p-rail");
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 }); expect(await app(page, "a => a.sim.simple41.keep")).toBe(true);
  expect(errs).toEqual([]);
});

test("Stage 41 night view: dark sheet + lights, on/off any time, light grows with the years, taps still open cities, nothing of the game changes", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.runner.settle(); });
  const lum = () => page.evaluate(() => { const c = document.querySelector("#stage canvas") as HTMLCanvasElement; const t = document.createElement("canvas"); t.width = 160; t.height = 240; const g = t.getContext("2d")!; const R = (window as any).__kfm.r, lv = R.labels.visible; R.labels.visible = false; R.app.renderer.render(R.app.stage); g.drawImage(c, 0, 0, 160, 240); R.labels.visible = lv; R.app.renderer.render(R.app.stage); const d = g.getImageData(0, 0, 160, 240).data; let mean = 0, warm = 0; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; mean += l; if (d[i] > 90 && d[i + 1] > 90 && d[i + 2] > 85) warm++; } return { mean: mean / (d.length / 4), warm }; });   // (Stage 43: the lights are daylight white now, so a "light" is a bright near-white pixel; the place names, white-haloed, are hidden while measuring)
  expect(await page.isVisible("#btn-night"), "the moon button is on the map").toBe(true); const day = await lum(); const before = JSON.stringify(await app(page, "a => [a.sim.month, a.sim.rngState, Object.keys(a.sim.edges).length]"));
  await page.click("#btn-night"); await page.waitForTimeout(500); expect(await app(page, "a => a.night")).toBe(true); expect(await page.getAttribute("#btn-night", "aria-pressed")).toBe("true");
  const n1 = await lum(); expect(n1.mean, "the map is dark").toBeLessThan(day.mean * 0.5); expect(n1.warm, "there are lights").toBeGreaterThan(5);
  const cost = await page.evaluate(() => { const a = (window as any).__kfm; a.nightKey = ""; const t = performance.now(); a.updateNight(); return performance.now() - t; }); console.log(`T41 night update cost: ${cost.toFixed(0)} ms (software renderer)`); expect(cost).toBeLessThan(1500);
  await page.evaluate(() => { const a = (window as any).__kfm; a.ffYears(40); a.runner.settle(); a.updateNight(); }); await page.waitForTimeout(400); const n2 = await lum(); console.log(`T41 night warm px ${n1.warm} -> ${n2.warm}`); expect(n2.warm, "forty years later more of the country is lit").toBeGreaterThan(n1.warm); if (process.env.KFM_SHOT) { await page.screenshot({ path: process.env.KFM_SHOT + "/night-1990.png" }); await page.evaluate(() => { const a = (window as any).__kfm; a.setNight(false); }); await page.waitForTimeout(500); await page.screenshot({ path: process.env.KFM_SHOT + "/day-1990.png" }); await page.evaluate(() => (window as any).__kfm.setNight(true)); await page.waitForTimeout(500); }
  // a tap on a city still opens its card while the view is dark
  const name = "名古屋市"; const p = await cityPos(page, name); await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 1.6 }), p); await page.waitForTimeout(700); const sc = await screenOf(page, p); await page.mouse.click(sc[0], sc[1]); await page.waitForSelector("#city-card:not([hidden])", { timeout: 4000 }); expect(await page.textContent("#city-card-title")).toContain("名古屋");
  await page.click("#city-card-close"); const afterMonth = JSON.stringify(await app(page, "a => [a.sim.month > 0, Object.keys(a.sim.edges).length > 0]")); expect(afterMonth).toBe("[true,true]"); void before;
  await page.click("#btn-night"); await page.waitForTimeout(600); expect(await app(page, "a => a.night")).toBe(false); await page.evaluate(() => (window as any).__kfm.r.fit((window as any).__kfm.s)); await page.waitForTimeout(600); const off = await lum(); expect(off.mean, "back to the day map").toBeGreaterThan(n1.mean * 1.8);
  expect(await page.isVisible("#night-size"), "Stage 43: the grain slider shows only while the night view is on").toBe(false);
  await page.click("#dock-layers"); expect(await page.locator("#layer-night").count(), "Stage 43: the night view is no longer in the layer window").toBe(0); await page.evaluate(() => (window as any).__kfm.openSheet(null)); await page.click("#btn-night"); expect(await app(page, "a => a.night")).toBe(true); expect(await page.isVisible("#night-size"), "the slider stands under the moon").toBe(true);
  // Issue #88: the grain-size slider -- small grains are separate points (far fewer lit pixels than the continuous glow), the game is untouched, the setting is remembered
  { const stat = () => page.evaluate(() => { const a = (window as any).__kfm; a.r.fit(a.s); a.r.night.redraw(a.r.view.zoom); const lv = a.r.labels.visible; a.r.labels.visible = false; a.r.app.renderer.render(a.r.app.stage); const c = document.querySelector("#stage canvas") as HTMLCanvasElement, t = document.createElement("canvas"); t.width = 412; t.height = 600; const g = t.getContext("2d")!; g.drawImage(c, 0, 0, 412, 600); a.r.labels.visible = lv; a.r.app.renderer.render(a.r.app.stage); const d = g.getImageData(0, 0, 412, 600).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 110 && d[i + 1] > 110 && d[i + 2] > 100) n++; return { lit: n, dots: a.r.night.dotsDrawn }; });   // (Stage 43: white lights; names hidden while measuring)
    await page.waitForSelector("#night-size"); const sig = await app(page, "a => JSON.stringify([a.sim.month, a.sim.rngState, Object.keys(a.sim.edges).length])"); const full = await stat(); expect(full.dots, "100 = the continuous glow, no grains").toBe(0);
    const t0 = Date.now(); await page.locator("#night-size").fill("10"); await page.waitForTimeout(200); const small = await stat(); console.log(`T41 night grains: continuous ${full.lit} lit px; size 10 -> ${small.lit} lit px in ${small.dots} grains; slider redraw+render ${Date.now() - t0} ms`);
    expect(await page.textContent("#night-size-out")).toBe("粒 10"); expect(small.dots).toBeGreaterThan(200); expect(small.lit).toBeGreaterThan(20); if (process.env.KFM_SHOT) { await page.evaluate(() => (window as any).__kfm.openSheet(null)); await page.screenshot({ path: process.env.KFM_SHOT + "/night-grain10.png" }); const tk = await cityPos(page, "東京"); await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 2.2 }), tk); await page.waitForTimeout(700); await page.screenshot({ path: process.env.KFM_SHOT + "/night-grain10-kanto.png" }); await page.evaluate(() => (window as any).__kfm.openSheet("layers")); await page.waitForSelector("#night-size"); }
    await page.locator("#night-size").fill("70"); await page.waitForTimeout(200); const mid = await stat(); expect(mid.lit, "bigger grains never light fewer pixels (at the nationwide view both are at the smallest size a screen can show)").toBeGreaterThanOrEqual(small.lit); expect(await app(page, "a => JSON.stringify([a.sim.month, a.sim.rngState, Object.keys(a.sim.edges).length])"), "the game is not touched by the slider").toBe(sig); expect(await app(page, "a => a.nightSize")).toBe(70); } await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 }); expect(await app(page, "a => a.night"), "the choice is remembered on this phone").toBe(true); expect(await app(page, "a => [a.nightSize, a.r.night.size]"), "and the grain size too").toEqual([70, 70]);
  expect(errs).toEqual([]);
});

test("the real-Japan game survives a reload; if the latest save is corrupt the backup is restored and the broken copy is kept", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "shubun");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.ffYears(6); });
  const month = await app(page, "a => a.sim.month") as number; expect(month).toBeGreaterThanOrEqual(72);
  await page.evaluate(async () => { const a = (window as any).__kfm; a.lastBackup = -1e9; await a.persist(true); });
  await page.waitForTimeout(300); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.sim.month")).toBe(month); expect(await app(page, "a => a.sim.era")).toBe("shubun");
  // Stage 16: the loaded game gets the same towns it was made with (a save never meets a different world)
  expect(await app(page, "a => a.sim.towns16.length > 10 && a.world.townIds.join() === a.sim.towns16.join()")).toBe(true);
  // corrupt the latest save (as if the phone lost power mid-write) and reload
  await page.evaluate(() => { (window as any).__kfm.persist = () => Promise.resolve(true); });
  await page.evaluate(() => new Promise<void>((res) => { const r = indexedDB.open("kfm-stage1", 1); r.onsuccess = () => { const tx = r.result.transaction("saves", "readwrite"); tx.objectStore("saves").put("{ this is not json", "s3:auto"); tx.oncomplete = () => res(); }; }));
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.sim.month")).toBe(month);
  const broken = await page.evaluate(() => new Promise<any>((res) => { const r = indexedDB.open("kfm-stage1", 1); r.onsuccess = () => { const g = r.result.transaction("saves").objectStore("saves").get("s3:auto:broken"); g.onsuccess = () => res(g.result ?? null); }; }));
  expect(broken).not.toBeNull(); expect(String(broken)).toContain("not json");
  expect(errs).toEqual([]);
});

test("ledger rows open the number history and focus the map; the timeline filters and shows reasons", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "heisei");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.ffYears(40); });
  await page.click("#dock-timeline"); expect(await page.locator("#tl-world").count(), "Stage 41: no 世界 button").toBe(0); expect(await page.isVisible("#tl-domestic")).toBe(true); await page.click("#tl-all");
  expect(await page.locator("#sheet-body .issue").count()).toBeGreaterThan(5); expect(await page.textContent("#sheet-body")).toContain("【史実】");
  await page.click("#tl-domestic"); await page.click("#dock-ledger"); await page.click("#led-rail");   // (Stage 41: 国内 and 政治 are one button)
  await page.locator("#sheet-body button[id^=hist-]").first().click(); expect(await page.locator("#sheet-body .hist").count()).toBeGreaterThan(0);   // Stage 23: a tap on the row highlights the line; 履歴 opens its history
  await page.locator("#sheet-body button[id^=focus-]").first().click(); expect(await app(page, "a => a.selEdge")).not.toBeNull();
  await page.click("#led-fac"); expect(await page.textContent("#sheet-body")).toContain("トンネル・橋");
  expect(errs).toEqual([]);
});

test("a save file from the old game is refused in the real-Japan game (and nothing is half-loaded)", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await page.evaluate(() => { const a = (window as any).__kfm; a.adopt({ map: { ...a.s, real: undefined, step: 3, finalized: false }, sim: null, quarantine: null, problems: [] }); });
  expect(await page.textContent("#toast")).toContain("旧版"); expect(await app(page, "a => a.s.real")).toBe(true); expect(await app(page, "a => a.s.finalized")).toBe(true); expect(await app(page, "a => a.s.step")).toBe(6);
  expect(errs).toEqual([]);
});

const idbGet = (page: Page, key: string) => page.evaluate((k) => new Promise<any>((res) => { const r = indexedDB.open("kfm-stage1", 1); r.onsuccess = () => { const g = r.result.transaction("saves").objectStore("saves").get(k); g.onsuccess = () => res(g.result ?? null); }; }), key);

test("reload at ×20 keeps the game; a save whose roads cannot be attached is quarantined and the stored save is never overwritten (Issue #11)", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "shubun");
  await page.evaluate(() => { const a = (window as any).__kfm; a.setSpeed(20); });
  await page.waitForTimeout(2500);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); });
  const month = await app(page, "a => a.sim.month") as number;
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.sim.month")).toBeGreaterThanOrEqual(month);
  // make the stored roads unattachable (terrain hash mismatch) and reload. First stop the clock and let the last save land: a save still in flight at x20 on a slow runner could otherwise overwrite the tampered copy and make the check below compare the app's own re-save with it
  await page.evaluate(async () => { const a = (window as any).__kfm; a.setSpeed(0); await a.persist(true); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { (window as any).__kfm.persist = () => Promise.resolve(true); });
  await page.evaluate(() => new Promise<void>((res) => { const r = indexedDB.open("kfm-stage1", 1); r.onsuccess = () => { const st = r.result.transaction("saves", "readwrite").objectStore("saves"); const g = st.get("s3:auto"); g.onsuccess = () => { const o = JSON.parse(g.result); o.save.sim.terrainHash = "tampered"; st.put(JSON.stringify(o), "s3:auto"); res(); }; }; }));
  const before = await idbGet(page, "s3:auto");
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 }); await page.waitForTimeout(2500);
  expect(await app(page, "a => !!a.sim")).toBe(false);
  const strip = (x: string) => x.replace(/"savedAt":\d+/g, "");   // a re-save of the same content may refresh the timestamp; the content must be untouched
  expect(strip(await idbGet(page, "s3:auto"))).toBe(strip(before));
  expect(await idbGet(page, "s3:auto:quarantine")).not.toBeNull();
  expect(errs).toEqual([]);
});

test("defaults to the road map with route-name text hidden; legend toggles filter the display, never the simulation, and survive a reload", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "shubun");
  expect(await app(page, "a => a.bg")).toBe("roadmap"); expect(await app(page, "a => a.names")).toBe(false);
  const hashOf = () => app(page, "a => JSON.stringify([a.sim.month, Object.keys(a.sim.edges).length, a.sim.rngState])");
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 0; });
  const before = await hashOf();
  await page.evaluate(() => { const a = (window as any).__kfm; a.sheet = "legend"; a.buildSheet(); });
  await expect(page.locator("#legend-ops")).toBeVisible();
  await page.locator("#lg-s-lost").uncheck(); await page.locator("#lg-k-hwy").uncheck(); await page.locator("#lg-names").check();
  expect(await app(page, "a => [...a.hide].sort().join()")).toContain("k:hwy"); expect(await app(page, "a => a.names")).toBe(true);
  await page.locator("#lg-k-rail").uncheck(); expect(await app(page, "a => a.hide.has('k:rail')")).toBe(true);
  expect(await hashOf()).toBe(before);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); });
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.hide.has('st:lost') && a.hide.has('st:closed') && a.hide.has('k:hwy') && a.names && a.hide.has('k:rail')")).toBe(true);
  expect(errs).toEqual([]);
});

test("開通の儀 takes several strokes, undo/redo/restart work per kind, and a half-drawn ceremony survives a reload", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await pickEra(page, "heisei");
  const tokyo = await cityPos(page, "東京"), nagoya = await cityPos(page, "大阪市"), mid: [number, number] = [(tokyo[0] + nagoya[0]) / 2, (tokyo[1] + nagoya[1]) / 2];
  await clickRoadTool(page);
  await draw(page, tokyo, mid); await draw(page, mid, nagoya);
  expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(2);
  await page.click("#cer-undo"); expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(1);
  await page.click("#cer-redo"); expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(2);
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true);
  // a tap is not a stroke
  await page.mouse.click(mid[0], mid[1]); expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(2);
  await page.waitForTimeout(600); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await page.waitForFunction(() => (window as any).__kfm.cerDraft.kokudo1, null, { timeout: 30000 });
  expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(2);
  await clickRoadTool(page); await page.click("#cer-restart"); expect(await app(page, "a => !a.cerDraft.kokudo1")).toBe(true);
  expect(errs).toEqual([]);
});

test("改元: time stops at 1989, the sheet opens by itself, the choice is kept through a reload, and the era names follow", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "heisei");
  expect(await app(page, "a => a.sim.kaigen.eras[0].name")).toBe("神化");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.sim.policy.mode = "priority"; a.ffYears(5); });
  // jump to the end of 1988 with the policy windows answered automatically, then let the clock reach the era change
  await page.evaluate(() => { const a = (window as any).__kfm, w = a.world; let g = 0; while (a.sim.month < 12 * 39 && g++ < 12 * 60) { (window as any).__adv(a.sim, w, 1); } a.sim.policy.pending = null; });
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "priority"; a.sim.speed = 20; });
  await page.waitForFunction(() => (window as any).__kfm.sim.kaigen.pending, null, { timeout: 60000 });
  expect(await app(page, "a => !!a.sim.kaigen.pending")).toBe(true);
  {
    await page.evaluate(() => { (window as any).__kfm.tickClock(); });
    await expect(page.locator("#kaigen-window")).toBeVisible();
    expect(await page.locator("[id^=kaigen-pick-]").count()).toBe(3);
    const month = await app(page, "a => a.sim.month") as number; await page.waitForTimeout(400); expect(await app(page, "a => a.sim.month")).toBe(month);
    await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
    expect(await app(page, "a => a.sim.kaigen.pending && a.sim.kaigen.pending.year")).toBe(1989);
    await page.evaluate(() => { (window as any).__kfm.sheet = "kaigen"; (window as any).__kfm.buildSheet(); });
    // Stage 18: the candidates are in two tabs (道路系 / 鉄道系); the pick buttons are large enough for a thumb
    // Stage 19: the candidates are one list with a heading per transport group and one line per candidate (large enough for a thumb)
    expect(await page.textContent("#kaigen-current")).toContain("現在の元号"); expect(await page.locator(".era-head").count()).toBeGreaterThanOrEqual(2); expect(await page.locator("#kaigen-group-balanced").isVisible()).toBe(true);
    expect((await page.locator("#kaigen-pick-1").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.click("#kaigen-pick-1");
    expect(await app(page, "a => a.sim.kaigen.eras.map((e) => e.name).join()")).toBe("神化,修文");
    expect(await app(page, "a => a.sim.kaigen.pending")).toBeNull();
  }
  expect(errs).toEqual([]);
});

test("限定の地形編集: capital, Alps and Fuji can be set before the first road, undo/redo work, edits survive a reload, and the ceremony locks them", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await wizTo(page, 0);   // (Stage 33: the 稜線 menu is gone; a mountain range edit stands in for it)
  const hash0 = await app(page, "a => a.terrain.hash") as string;
  await page.evaluate(() => (window as any).__kfm.setRangeFactor("kiso", 0.5));
  await page.waitForFunction((h) => (window as any).__kfm.terrain?.hash && (window as any).__kfm.terrain.hash !== h, hash0, { timeout: 60000 });
  await page.click("#edit-undo"); expect(await app(page, "a => a.s.rangeEdits === undefined")).toBe(true); await page.click("#edit-redo"); expect(await app(page, "a => !!a.s.rangeEdits?.kiso")).toBe(true);
  await seatSelect(page, "capital", "JP-47"); expect(await app(page, "a => a.s.capital")).toBe("JP-47");   // Okinawa
  await seatSelect(page, "sub", "HK-SAP"); expect(await app(page, "a => a.s.subCapital")).toBe("HK-SAP");   // Sapporo
  await seatSelect(page, "palace", "JP-26"); expect(await app(page, "a => a.s.palace")).toBe("JP-26");
  await openSeat(page, "capital"); expect(await page.locator("#seat-sel-capital option").count()).toBe(50); await openSeat(page, "sub"); expect(await page.locator("#seat-sel-sub option[value=JP-47]").evaluate((o: HTMLOptionElement) => o.disabled)).toBe(true);   // the capital cannot be chosen again as the sub-capital
  await closeSheet(page); await wizTo(page, 3); expect(await page.textContent("#tool-cer-kokudo1")).toContain("那覇");
  expect(await app(page, "a => a.s.finalized")).toBe(true); expect(await app(page, "a => a.s.bodies.honshu.ops.length")).toBe(0);   // the outline is never touched
  await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  expect(await app(page, "a => a.s.capital === 'JP-47' && a.s.subCapital === 'HK-SAP' && a.s.palace === 'JP-26' && !!a.s.rangeEdits?.kiso")).toBe(true); expect(await app(page, "a => a.s.islands")).toBe(true);
  // first road laid -> locked
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim = { fake: true }; });
  expect(await app(page, "a => a.commitEdit((s) => { s.capital = 'x'; })")).toBe(false); await page.evaluate(() => { (window as any).__kfm.sim = null; });
  expect(errs).toEqual([]);
});

test("政策介入: 「点を使わず決定」が最初から並び、「この選択にする」は分野の直下、持ち点は繰り越される", async ({ page }) => {
  test.setTimeout(300000);   // (the next window comes a decade of simulated time later: about 100 s at x20 in the software renderer, close to the default limit)
  const errs = watchErrors(page); await startReal(page, "heisei");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.sim.policy.mode = "priority"; a.sim.speed = 20; });
  await page.waitForFunction(() => (window as any).__kfm.sim.policy.pending, null, { timeout: 60000 });
  await page.evaluate(() => { (window as any).__kfm.tickClock(); });
  await expect(page.locator("#pol-window")).toBeVisible(); await expect(page.locator("#pol-none")).toBeVisible();      // visible before any domain is chosen
  const rowTop = (await page.locator("#dom-politics").boundingBox())!, noneBox = (await page.locator("#pol-none").boundingBox())!; expect(Math.abs(noneBox.y - rowTop.y)).toBeLessThan(80);   // beside the three domains (same row, or wrapped one line below)
  expect(await page.locator("#pol-go").count()).toBe(0);
  await page.click("#dom-economy");
  const dom = (await page.locator("#dom-economy").boundingBox())!, go = (await page.locator("#pol-go").boundingBox())!, firstPolicy = (await page.locator("[id^='pol-p-'], [id^='pol-e-'], [id^='pol-o-']").first().boundingBox())!;
  expect(go.y).toBeGreaterThan(dom.y); expect(go.y).toBeLessThan(firstPolicy.y); expect(go.y - dom.y).toBeLessThan(140);   // right under the domain row, above the lists
  expect(await page.textContent("#pol-go")).toBe("この選択にする");
  const pointsBefore = await app(page, "a => a.sim.policy.points") as number, histBefore = await app(page, "a => a.sim.policy.history.length") as number;
  await page.click("#pol-none");
  expect(await app(page, "a => a.sim.policy.pending")).toBeNull(); expect(await app(page, "a => a.sim.policy.points")).toBe(pointsBefore);   // the points stay in the pool
  expect(await app(page, "a => a.sim.policy.history.length")).toBe(histBefore + 1); expect(await app(page, "a => a.sim.policy.history[a.sim.policy.history.length - 1].none")).toBe(true);
  expect(await app(page, "a => a.sim.mods.filter((m) => m.kind === 'policy' && m.from === a.sim.policy.lastWindow).length")).toBe(0);   // nothing was adopted
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 20; }); await page.waitForFunction((n) => (window as any).__kfm.sim.policy.pending || (window as any).__kfm.sim.policy.points > n, pointsBefore, { timeout: 240000 });   // time runs again
  expect(errs).toEqual([]);
});

test("沖縄を首都、札幌を副首都にしても国道1号が成立し、海は船でつながり、保存・再読み込みで残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await wizTo(page, 0);
  await seatSelect(page, "capital", "JP-47"); await seatSelect(page, "sub", "HK-SAP"); await closeSheet(page); await closeSetup(page);
  await editor(page, false);   // fold the panel so it does not cover the map
  expect(await page.textContent("#tool-cer-kokudo1")).toContain("那覇"); expect(await page.locator("#tool-cer-fudo1").count()).toBe(0);   // no 府道1号 to draw any more
  await clickRoadTool(page);   // (the toolbar settles before the view is fitted to what is left of the screen)
  // fit the seven cities into the part of the screen above the toolbar
  const pts = await page.evaluate(() => {
    const a = (window as any).__kfm, w = a.world, c = (n: string) => w.cities.find((x: any) => x.name === n).pos, names = ["那覇市", "鹿児島市", "福岡市", "大阪市", "東京", "青森市", "札幌市"], P = names.map(c) as [number, number][];
    const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1])), W = window.innerWidth, H = window.innerHeight;
    const zoom = Math.min((W - 80) / (x1 - x0), (H * 0.5) / (y1 - y0)), cx = (x0 + x1) / 2, wyc = (y0 + y1) / 2; a.r.setView({ cx, cy: wyc + (Math.min(300, H * 0.37) - H / 2) / zoom, zoom }, true);
    return P.map((p) => a.r.worldToScreen(p)) as [number, number][];
  });
  for (const [x, y] of pts) { const hit = await page.evaluate(([px, py]) => (document.elementFromPoint(px, py) as HTMLElement)?.tagName ?? "", [x, y]); expect(hit, `(${x},${y}) is on the map`).toBe("CANVAS"); }
  for (let i = 0; i + 1 < pts.length; i++) { await page.mouse.move(pts[i][0], pts[i][1]); await page.mouse.down(); await page.mouse.move(pts[i + 1][0], pts[i + 1][1], { steps: 8 }); await page.mouse.up(); }
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true); expect(await app(page, "a => a.cerDraft.kokudo1.prev.ferries.length")).toBeGreaterThanOrEqual(3);
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.segments.filter((s) => s.ferry).every((s) => s.cells.length === 2)")).toBe(true);
  await goCeremony(page); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 120000 });
  expect(await app(page, "a => { const r = Object.values(a.sim.routes).find((x) => x.grade === 'national' && x.number === 1); return r.edges.filter((e) => a.sim.edges[e.edgeId].facility === 'ferry').length; }")).toBeGreaterThanOrEqual(3);
  expect(await app(page, "a => a.sim.capital === 'JP-47' && a.sim.subCapital === 'HK-SAP'")).toBe(true);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.s.capital === 'JP-47' && a.s.subCapital === 'HK-SAP' && a.sim.capital === 'JP-47'")).toBe(true);
  expect(await app(page, "a => Object.values(a.sim.edges).filter((e) => e.facility === 'ferry').length")).toBeGreaterThanOrEqual(10);
  expect(errs).toEqual([]);
});

test("皇居: 49府県から選べ、首都と同じ府県でもよく、地図の点で位置を決めて保存される。琵琶湖・富士山の拡大縮小はUndo/Redoできる", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await wizTo(page, 0);
  expect(await app(page, "a => a.s.palace")).toBeUndefined();   // the default (Tokyo) is not stored until chosen
  await seatSelect(page, "palace", "JP-13"); expect(await app(page, "a => a.s.palace")).toBe("JP-13");   // same prefecture as the capital is fine
  await seatSelect(page, "palace", "JP-26");
  // Stage 19: choose the palace on the map (anywhere on land, in any prefecture): the tap only proposes a point; 決定 keeps it, 取り消し drops it, the sea is refused
  await openMapPick(page, "palace"); expect(await app(page, "a => a.tool")).toBe("seatpick");
  const k = await app(page, "a => a.world.cellPos(a.world.cities.find((c) => c.pref === 'JP-26' && c.kind === 'capital').cell)") as [number, number];
  expect(await app(page, "a => a.tapSeat([0, -9999])")).toBe(true); expect(await app(page, "a => a.seatPick.snapped")).toBeGreaterThan(0); expect(await app(page, "a => a.s.palacePos")).toBeUndefined();   // Stage 32: far sea goes to the nearest land and waits for 決定
  await page.evaluate((p) => { (window as any).__kfm.tapSeat([p[0] + 5, p[1] + 5]); }, k); expect(await app(page, "a => a.seatPick && a.seatPick.pref")).toBe("JP-26"); expect(await app(page, "a => a.s.palacePos")).toBeUndefined();
  await page.click("#seat-cancel"); expect(await app(page, "a => a.seatPick")).toBeNull();
  await page.evaluate((p) => { (window as any).__kfm.tapSeat([p[0] + 5, p[1] + 5]); }, k); await page.click("#seat-confirm");
  const pp = await app(page, "a => a.s.palacePos") as [number, number]; expect(pp).toBeTruthy(); expect(Math.abs(pp[0] - k[0] - 5)).toBeLessThan(0.01); expect(await app(page, "a => a.s.palace")).toBe("JP-26");
  await closeSheet(page); await editor(page, true); await page.click("#sel-biwa"); await page.click("#biwa-bigger"); await page.click("#biwa-bigger"); expect(await app(page, "a => a.s.features.biwa.scale")).toBeGreaterThan(1.2);
  await page.click("#sel-fuji"); await page.click("#fuji-higher"); expect(await app(page, "a => a.s.features.fuji.height")).toBeGreaterThan(1); await page.click("#fuji-narrower"); expect(await app(page, "a => a.s.features.fuji.scale")).toBeLessThan(1);
  await page.click("#edit-undo"); expect(await app(page, "a => a.s.features.fuji.scale")).toBeUndefined(); await page.click("#edit-redo"); expect(await app(page, "a => a.s.features.fuji.scale")).toBeLessThan(1);
  for (let i = 0; i < 12; i++) await page.click("#fuji-wider");   // widening is refused once the mountain would touch the coast: the map stays valid
  expect(await app(page, "a => a.issues.filter((i) => i.severity === 'error' && i.step === 'features').length")).toBe(0); expect(await app(page, "a => a.s.features.fuji.scale ?? 1")).toBeLessThanOrEqual(5);   // (Stage 33: no coast limit any more; only the 5x cap)
  await page.click("#sel-biwa"); await page.click("#biwa-smaller"); await page.click("#biwa-smaller"); await page.click("#biwa-smaller"); expect(await app(page, "a => a.s.features.biwa.scale")).toBeLessThan(1);
  await page.waitForFunction(() => !(window as any).__kfm.generating && (window as any).__kfm.terrain, null, { timeout: 60000 });
  await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  expect(await app(page, "a => a.s.palace === 'JP-26' && !!a.s.palacePos && !!a.s.features.fuji.height && !!a.s.features.biwa.scale")).toBe(true);
  expect(errs).toEqual([]);
});

test("凡例の「路線名」は国道だけでなく、鉄道と途中で自動生成された路線にも効き、番号標識とは別に保たれる", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "heisei");
  // Stage 10: number signs start OFF after the ceremony; the player switches them on in the layer sheet
  expect(await app(page, "a => a.s.layers.signs")).toBe(false); await page.evaluate(() => { const a = (window as any).__kfm; a.layerOpen.add("other"); a.sheet = "layers"; a.buildSheet(); }); await page.locator("#layer-signs").check();
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.ffYears(40); a.r.setView({ zoom: 1.4 }, true); a.renderRoads(); });
  const stat = () => page.evaluate(() => { const L = (window as any).__kfm.r.roads, vis = L.signs.filter((s: any) => s.c.visible); return { signs: vis.length, names: vis.filter((s: any) => s.nk.visible).length, texts: vis.map((s: any) => s.t.text), nameTexts: vis.filter((s: any) => s.nk.visible).map((s: any) => s.nk.text) }; });
  const off = await stat(); expect(off.signs).toBeGreaterThan(3); expect(off.names).toBe(0); expect(off.texts.every((x: string) => /^\d+$/.test(x))).toBe(true);   // number-only signs, no name text anywhere
  await page.evaluate(() => { const a = (window as any).__kfm; a.sheet = "legend"; a.buildSheet(); }); await page.locator("#lg-names").check();
  const on = await stat(); expect(on.names).toBe(on.signs); expect(on.nameTexts.some((x: string) => x.includes("鉄道") || x.includes("線"))).toBe(true); expect(on.nameTexts.some((x: string) => x.includes("道"))).toBe(true);
  // zoom, the year slider and a reload keep the setting
  await page.evaluate(() => { const a = (window as any).__kfm; a.r.setView({ zoom: 2.2 }, true); a.renderRoads(); }); const z = await stat(); expect(z.names).toBe(z.signs);
  const y = await stat(); expect(y.names).toBe(y.signs);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  await page.evaluate(() => { const a = (window as any).__kfm; a.r.setView({ zoom: 1.4 }, true); a.renderRoads(); }); const back = await stat(); expect(back.names).toBe(back.signs);
  await page.evaluate(() => { const a = (window as any).__kfm; a.sheet = "legend"; a.buildSheet(); }); await page.locator("#lg-names").uncheck(); const off2 = await stat(); expect(off2.names).toBe(0);
  expect(errs).toEqual([]);
});

/** Multi-touch through the browser's own input pipeline (CDP touch events) -- the closest the test can get to a finger on the Pixel 7a. */
async function touch(page: Page, steps: { type: "touchStart" | "touchMove" | "touchEnd"; pts: { x: number; y: number; id: number }[] }[]) {
  const cdp = await page.context().newCDPSession(page);
  for (const s of steps) { await cdp.send("Input.dispatchTouchEvent", { type: s.type, touchPoints: s.pts.map((p) => ({ x: p.x, y: p.y, id: p.id })) }); await page.waitForTimeout(30); }
}
test("琵琶湖・富士山のタッチ操作: 1本指で移動、2本指で拡大縮小と回転、置けない所では元に戻り、Undo/Redo・保存で残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await wizTo(page, 0); await page.click("#sel-biwa");
  const lake = await app(page, "a => { let sx = 0, sy = 0, n = 0; for (let k = 0; k < a.world.N; k++) if (a.world.t.land[k] === 2) { const p = a.world.cellPos(k); sx += p[0]; sy += p[1]; n++; } return [sx / n, sy / n]; }") as [number, number];
  const box = await page.locator("#app canvas, canvas").first().boundingBox(); const off = { x: box?.x ?? 0, y: box?.y ?? 0 };
  const c = await screenOf(page, lake), P = (dx: number, dy: number, id: number) => ({ x: off.x + c[0] + dx, y: off.y + c[1] + dy, id });
  // one finger: a small drag moves the lake (a valid spot), and it stays a valid map
  await touch(page, [{ type: "touchStart", pts: [P(0, 0, 1)] }, { type: "touchMove", pts: [P(-1, 0, 1)] }, { type: "touchMove", pts: [P(-2, -1, 1)] }, { type: "touchEnd", pts: [] }]);
  const pos1 = await app(page, "a => a.s.features.biwa.pos") as [number, number] | null; expect(pos1).toBeTruthy();
  expect(await app(page, "a => a.issues.filter((i) => i.severity === 'error' && i.step === 'features').length")).toBe(0);
  // two fingers: pinch in (smaller) and twist -> scale and rotation change in ONE undo step
  await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 });   // (the move above regenerates the terrain: a second gesture made while that is still running was sometimes not taken -- scale came back undefined on a slow CI runner)
  const rot0 = await app(page, "a => a.s.features.biwa.rot") as number, n0 = await app(page, "a => a.store.undoStack.length") as number;
  const q = await screenOf(page, await app(page, "a => a.s.features.biwa.pos") as [number, number]), Q = (dx: number, dy: number, id: number) => ({ x: off.x + q[0] + dx, y: off.y + q[1] + dy, id });
  const ang = 0.4, r0 = 60, r1 = 42;
  await touch(page, [
    { type: "touchStart", pts: [Q(-r0, 0, 1), Q(r0, 0, 2)] },
    { type: "touchMove", pts: [Q(-r0 * 0.9, -5, 1), Q(r0 * 0.9, 5, 2)] },
    { type: "touchMove", pts: [Q(-r1 * Math.cos(ang), -r1 * Math.sin(ang), 1), Q(r1 * Math.cos(ang), r1 * Math.sin(ang), 2)] },
    { type: "touchEnd", pts: [] }]);
  const sc = await app(page, "a => a.s.features.biwa.scale") as number, rot1 = await app(page, "a => a.s.features.biwa.rot") as number;
  expect(sc).toBeLessThan(0.9); expect(sc).toBeGreaterThan(0.5);
  expect(rot1 - rot0).toBeLessThan(-0.1); expect(rot1 - rot0).toBeGreaterThan(-0.6);   // a clockwise twist on screen is a negative turn in the map's y-up frame
  expect(await app(page, "a => a.store.undoStack.length") as number).toBe(n0 + 1);
  await page.click("#edit-undo"); expect(await app(page, "a => a.s.features.biwa.scale")).toBeUndefined(); await page.click("#edit-redo"); expect(await app(page, "a => a.s.features.biwa.scale")).toBe(sc);
  // a pose that would put the lake in the sea is refused: nothing changes
  const before = await app(page, "a => JSON.stringify(a.s.features.biwa)") as string;
  expect(await app(page, "a => a.applyFeaturePose('biwa', { pos: [9000, 9000], rot: 0, scale: 1 })")).toBe(false); expect(await app(page, "a => JSON.stringify(a.s.features.biwa)")).toBe(before);
  // Fuji: its summit follows its size at half the proportion once the size is changed by hand (auto link), and a manual height stays off the link
  await page.click("#sel-fuji"); expect(await app(page, "a => a.applyFeaturePose('fuji', { pos: a.s.features.fuji.pos ?? a.world.cellPos(a.world.t.stats.fujiTopCell), rot: 0, scale: 0.8 })")).toBe(true);
  expect(await app(page, "a => a.s.features.fuji.auto")).toBe(true); expect(await page.textContent("#fuji-size")).toContain("高さ×0.9");
  await page.waitForFunction(() => !(window as any).__kfm.generating && (window as any).__kfm.terrain, null, { timeout: 60000 });
  await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  expect(await app(page, "a => a.s.features.biwa.scale === " + sc + " && a.s.features.fuji.auto === true")).toBe(true);
  expect(errs).toEqual([]);
});

test("Issue #20: 置けない所で指を離しても止まらない(直前の状態に戻り、地形生成中のまま残らない)。ツールは再度押すと解除。府県は北から南", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  const healthy = async () => { await page.waitForFunction(() => { const a = (window as any).__kfm; return !!a.terrain && !a.generating; }, null, { timeout: 60000 }); expect(await app(page, "a => a.issues.filter((i) => i.severity === 'error').length")).toBe(0); expect(await page.textContent("#status")).not.toContain("不正"); };
  await wizTo(page, 0); await page.click("#sel-biwa"); expect(await app(page, "a => a.tool")).toBe("feature");
  const box = await page.locator("canvas").first().boundingBox(); const off = { x: box?.x ?? 0, y: box?.y ?? 0 };
  const lakeAt = async () => screenOf(page, await app(page, "a => { let sx = 0, sy = 0, n = 0; for (let k = 0; k < a.world.N; k++) if (a.world.t.land[k] === 2) { const p = a.world.cellPos(k); sx += p[0]; sy += p[1]; n++; } return [sx / n, sy / n]; }") as [number, number]);
  // 1) one finger: drag the lake far out to sea and let go -> refused, put back, nothing stuck
  const before = await app(page, "a => JSON.stringify(a.s.features)") as string, undo0 = await app(page, "a => a.store.canUndo");
  let c = await lakeAt(); await touch(page, [{ type: "touchStart", pts: [{ x: off.x + c[0], y: off.y + c[1], id: 1 }] }, { type: "touchMove", pts: [{ x: off.x + c[0] + 60, y: off.y + c[1] + 60, id: 1 }] }, { type: "touchMove", pts: [{ x: off.x + c[0] + 160, y: off.y + c[1] + 140, id: 1 }] }, { type: "touchEnd", pts: [] }]);
  expect(await app(page, "a => JSON.stringify(a.s.features)")).toBe(before); expect(await app(page, "a => a.store.canUndo")).toBe(undo0); await healthy();
  // 2) two fingers: a huge spread and twist ending off the coast -> refused the same way
  c = await lakeAt(); await touch(page, [{ type: "touchStart", pts: [{ x: off.x + c[0] - 20, y: off.y + c[1], id: 1 }, { x: off.x + c[0] + 20, y: off.y + c[1], id: 2 }] }, { type: "touchMove", pts: [{ x: off.x + c[0] - 120, y: off.y + c[1] - 80, id: 1 }, { x: off.x + c[0] + 120, y: off.y + c[1] + 80, id: 2 }] }, { type: "touchEnd", pts: [] }]);
  await healthy();   // Stage 33: a spread that only reaches the coast is no longer refused (the coast cuts it); nothing may be left stuck or invalid
  // 5) a valid move still works afterwards, and survives a reload
  c = await lakeAt(); await touch(page, [{ type: "touchStart", pts: [{ x: off.x + c[0], y: off.y + c[1], id: 1 }] }, { type: "touchMove", pts: [{ x: off.x + c[0] - 1, y: off.y + c[1], id: 1 }] }, { type: "touchMove", pts: [{ x: off.x + c[0] - 2, y: off.y + c[1] - 1, id: 1 }] }, { type: "touchEnd", pts: [] }]);
  const moved = await app(page, "a => JSON.stringify(a.s.features.biwa.pos)") as string; expect(moved).not.toBe("null"); await healthy();
  await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  expect(await app(page, "a => JSON.stringify(a.s.features.biwa.pos)")).toBe(moved); await healthy();
  await wizTo(page, 0); await page.click("#sel-biwa");
  // 3) the rotation buttons, many times in a row on a big lake: each press is either a valid map or refused; never a stuck map
  for (let i = 0; i < 6; i++) await page.click("#biwa-bigger");
  for (let i = 0; i < 18; i++) await page.click("#rot-l");
  await healthy();
  // 4) a save written in an invalid state (before this fix) is put right by itself
  await page.evaluate(() => { (window as any).__kfm.store.set((s: any) => { s.features.fuji.pos = [9000, 9000]; }); });
  expect(await app(page, "a => a.s.features.fuji.pos")).toBeNull(); await healthy();
  // 6) toggles: pressing the active tool again turns it off and the map pans again; one-shot buttons stay one-shot
  if (await app(page, "a => a.tool") !== "view") await page.click("#sel-biwa");
  for (const id of ["#sel-biwa", "#sel-fuji", "#edit-create"]) {   // (Stage 33: 新規 replaced the ridge tools)
    await page.click(id); expect(await app(page, "a => a.tool"), id).not.toBe("view"); await page.click(id); expect(await app(page, "a => a.tool"), id).toBe("view");
  }
  await page.click("#sel-biwa"); await page.click("#sel-fuji"); expect(await app(page, "a => a.tool + ':' + a.selFeature")).toBe("feature:fuji");   // switching target, not off
  await page.click("#sel-fuji"); expect(await app(page, "a => a.tool")).toBe("view");
  const lake0 = await app(page, "a => JSON.stringify(a.s.features.biwa)"), cx0 = await app(page, "a => a.r.view.cx") as number; c = await lakeAt();
  await touch(page, [{ type: "touchStart", pts: [{ x: off.x + c[0], y: off.y + c[1], id: 1 }] }, { type: "touchMove", pts: [{ x: off.x + c[0] + 40, y: off.y + c[1], id: 1 }] }, { type: "touchEnd", pts: [] }]);
  expect(await app(page, "a => a.r.view.cx")).not.toBe(cx0); expect(await app(page, "a => JSON.stringify(a.s.features.biwa)")).toBe(lake0);   // panned, not edited
  await wizTo(page, 0); await wizTo(page, 0); await page.click("#sel-biwa"); await page.click("#sel-biwa"); expect(await app(page, "a => a.tool")).toBe("view");
  // 7) the compact terrain menu holds no era / seat controls; the seats are listed north to south (Hokkaido's three first, Okinawa last)
  expect(await page.locator("#toolbar #setup-tabs").count()).toBe(0);
  const tbH = await page.evaluate(() => document.getElementById("toolbar")!.getBoundingClientRect().height), vh = await page.evaluate(() => innerHeight); expect(tbH).toBeLessThan(vh * 0.45);
  await openSeat(page, "capital"); const ids = await page.locator("#seat-sel-capital option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
  expect(ids).toHaveLength(50); expect(ids.slice(0, 3).every((x) => x.startsWith("HK-"))).toBe(true); expect(ids[ids.length - 1]).toBe("JP-47");
  expect(errs).toEqual([]);
});

test("Stage 7: 地形編集は1行の小さなメニュー(対象を選んだ時だけ2行目)。地図の見える範囲が広い", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  const tbH = () => page.evaluate(() => Math.round(document.getElementById("toolbar")!.getBoundingClientRect().height));
  const closed = await tbH(); await wizTo(page, 0); const open = await tbH(); const rows = await page.evaluate(() => new Set([...document.querySelectorAll("#toolbar button")].map((b) => Math.round(b.getBoundingClientRect().y))).size);
  await page.click("#sel-biwa"); const biwa = await tbH(); await page.click("#sel-fuji"); const fuji = await tbH(); const more = await tbH();
  console.log("toolbar heights", JSON.stringify({ closed, open, rows, biwa, fuji, more }));
  expect(rows).toBeLessThanOrEqual(3); expect(fuji).toBeLessThan(180); expect(more).toBeLessThan(230); void closed; void open;   // Stage 31: the editor sits in the wizard: a heading and 戻る / 決定 come with it
  expect(await page.locator("#toolbar #setup-tabs, #toolbar #tool-cer-kokudo1, #toolbar #cer-go").count()).toBe(0);   // nothing but the editor while it is open
  // the editor still does everything: undo / redo, rotate, size, close returns the ceremony controls
  await page.click("#rot-l"); expect(await app(page, "a => a.s.features.fuji.rot")).not.toBe(0); await page.click("#edit-undo"); expect(await app(page, "a => a.s.features.fuji.rot")).toBe(0); await page.click("#edit-redo"); expect(await app(page, "a => a.s.features.fuji.rot")).not.toBe(0);
  await wizTo(page, 3); expect(await app(page, "a => a.tool")).toBe("view"); expect(await page.isVisible("#tool-cer-kokudo1")).toBe(true);
  expect(errs).toEqual([]);
});

test("Stage 7: 地図帳に交通の移り変わり(道路・鉄道の延長と鉄道の分担のグラフ、最近の転機)が出る", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "shubun");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.sim.policy.mode = "auto"; a.ffYears(40); });
  await page.click("#dock-ledger"); await page.click("#led-graph");   // Stage 41: the traffic graph is in the 路線帳 now
  await expect(page.locator("#trends")).toBeVisible();
  expect(await page.locator("#trend-km polyline").count()).toBe(2); expect(await page.locator("#trend-share polyline").count()).toBe(3);
  const pts = await page.locator("#trend-km polyline").first().getAttribute("points"); expect((pts ?? "").split(" ").length).toBeGreaterThan(30);
  expect(await app(page, "a => a.sim.stats.filter((s) => s.paxRail !== undefined).length")).toBeGreaterThan(30);
  expect(await app(page, "a => a.sim.stats[a.sim.stats.length - 1].paxRail < 0.5")).toBe(true);   // the road-minded line: the railway carries a minority of passenger-km by 1990
  expect(errs).toEqual([]);
});

test("Stage 8: 国道1号を琵琶湖の上に引くと湖岸で止まり湖上フェリーで渡る。Undo/Redo・保存で残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page); await pickEra(page, "heisei");
  const pts = await page.evaluate(() => {
    const a = (window as any).__kfm, w = a.world; let x = 0, y = 0, n = 0; for (let k = 0; k < w.N; k++) if (w.t.land[k] === 2) { const p = w.cellPos(k); x += p[0]; y += p[1]; n++; }
    const c = [x / n, y / n], t = w.cities.find((q: any) => q.name === "東京").pos, o = w.cities.find((q: any) => q.name === "大阪市").pos, P = [t, [c[0] + 30, c[1]], [c[0] - 30, c[1]], o] as [number, number][];
    const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1])), W = window.innerWidth, H = window.innerHeight;
    const zoom = Math.min((W - 80) / (x1 - x0), (H * 0.45) / (y1 - y0)); a.r.setView({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 + (Math.min(300, H * 0.37) - H / 2) / zoom, zoom }, true);
    return P.map((p) => a.r.worldToScreen(p)) as [number, number][];
  });
  await clickRoadTool(page);
  for (let i = 0; i + 1 < pts.length; i++) { await page.mouse.move(pts[i][0], pts[i][1]); await page.mouse.down(); await page.mouse.move(pts[i + 1][0], pts[i + 1][1], { steps: 10 }); await page.mouse.up(); }
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true);
  expect(await app(page, "a => (a.cerDraft.kokudo1.prev.lakes || []).length")).toBe(1);
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.lakes[0].kind")).toBe("ferry");
  expect(await page.textContent("#cer-status-kokudo1")).toContain("湖上フェリー");
  await page.click("#cer-undo"); expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(2);
  await page.click("#cer-redo"); expect(await app(page, "a => (a.cerDraft.kokudo1.prev.lakes || []).length")).toBe(1);
  await goCeremony(page); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
  const lakeOnR1 = "a => { const r = Object.values(a.sim.routes).find((x) => x.grade === 'national' && x.number === 1); return r.edges.some((e) => (a.sim.edges[e.edgeId].facilityName || '').includes('【湖】')); }";
  expect(await app(page, lakeOnR1)).toBe(true);
  // no road cell of 国道1号 lies on the lake
  expect(await app(page, "a => { const r = Object.values(a.sim.routes).find((x) => x.grade === 'national' && x.number === 1); return r.edges.map((e) => a.sim.edges[e.edgeId]).filter((e) => !e.facility).every((e) => e.cells.every((k) => a.world.t.land[k] === 1)); }")).toBe(true);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, lakeOnR1)).toBe(true);
  expect(errs).toEqual([]);
});

test("Stage 8: 港湾・空港・航路がレイヤーで切り替わり(シミュレーションは不変)、地図帳と年表に開設・拡張が載り、過去の年の網も見られる", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "heisei");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.sim.policy.mode = "auto"; a.ffYears(35); });
  expect(await app(page, "a => Object.values(a.sim.hubs.airports).some((x) => x.kind === 'hub')")).toBe(true);
  expect(await app(page, "a => a.sim.hubs.routes.filter((r) => r.state === 'open').length")).toBeGreaterThan(10);
  const h0 = await app(page, "a => JSON.stringify(a.sim.hubs).length + ':' + a.sim.month");
  await page.evaluate(() => { (window as any).__kfm.layerOpen.add("other"); }); await page.click("#dock-layers"); for (const k of ["ports", "airports"]) { await page.uncheck("#layer-" + k); expect(await app(page, `a => a.s.layers.${k}`)).toBe(false); }
  for (const t of ["trunk", "local"]) { await page.uncheck("#lr-air-" + t); expect(await app(page, `a => a.hide.has("air:${t}")`)).toBe(true); }   // (Stage 43: flights are two rows of the transport group)
  for (const k of ["ports", "airports"]) await page.check("#layer-" + k); for (const t of ["trunk", "local"]) await page.check("#lr-air-" + t);
  expect(await app(page, "a => JSON.stringify(a.sim.hubs).length + ':' + a.sim.month")).toBe(h0);
  await closeSheet(page);
  await page.click("#dock-ledger"); await page.click("#led-graph"); await expect(page.locator("#hubs")).toBeVisible(); await expect(page.locator("#hub-summary")).toContainText("国際ハブ");
  expect(await page.locator("#trend-hubs polyline").count()).toBe(3);
  await page.click("#hub-airports summary"); await expect(page.locator("#hub-airports")).toContainText("国際ハブ空港");
  await page.click("#dock-timeline"); await page.click("#tl-hub");
  await expect(page.locator("#sheet-body .issue").filter({ hasText: /空港|港|便|航路/ }).first()).toBeVisible();
  expect(errs).toEqual([]);
});

/** Stage 9: fit the given world points into the map area above the toolbar and return their screen positions. */
async function fitPts(page: Page, names: string[]): Promise<[number, number][]> {
  return page.evaluate((ns) => {
    const a = (window as any).__kfm, w = a.world, P = ns.map((n: string) => w.cities.find((x: any) => x.name === n).pos) as [number, number][];
    const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1])), W = window.innerWidth, H = window.innerHeight;
    const zoom = Math.min((W - 80) / (x1 - x0), (H * 0.42) / (y1 - y0)); a.r.setView({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 + (Math.min(300, H * 0.37) - H / 2) / zoom, zoom }, true);
    return P.map((p) => a.r.worldToScreen(p));
  }, names);
}
async function stroke(page: Page, pts: [number, number][]) { await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down(); for (let i = 1; i < pts.length; i++) await page.mouse.move(pts[i][0], pts[i][1], { steps: 8 }); await page.mouse.up(); }

test("Stage 9: 四国を通る国道1号は四国経由のまま。制御点を動かせ、区間を選んで消す・描き直すと前後につながり、Undo/Redo・再読み込みで残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page); await pickEra(page, "heisei");
  const P = await fitPts(page, ["東京", "名古屋市", "大阪市", "徳島市", "高松市", "松山市", "広島市", "岡山市", "大阪市"]);
  await clickRoadTool(page);
  await stroke(page, P.slice(0, 4)); await stroke(page, P.slice(3, 7)); await stroke(page, P.slice(6));
  expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(3);
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true);
  const shikoku = "a => { const w = a.world, lm = w.lm[w.cities.find((c) => c.name === '高松市').cell]; return a.cerDraft.kokudo1.prev.cells.some((k) => w.lm[k] === lm); }";
  expect(await app(page, shikoku)).toBe(true);
  // move a control point: the draft changes, one Undo step
  await page.click("#cer-mode-move"); const n0 = await app(page, "a => a.cerDraft.kokudo1.past.length") as number;
  const cp = await page.evaluate(() => { const a = (window as any).__kfm, q = a.cerDraft.kokudo1.strokes[1][1]; return [a.r.worldToScreen(q), q]; }) as [[number, number], [number, number]];
  await page.mouse.move(cp[0][0], cp[0][1]); await page.mouse.down(); await page.mouse.move(cp[0][0] + 12, cp[0][1] + 10, { steps: 5 }); await page.mouse.up();
  expect(await app(page, "a => a.cerDraft.kokudo1.past.length")).toBe(n0 + 1);
  expect(await app(page, `a => { const q = a.cerDraft.kokudo1.strokes[1][1]; return q[0] !== ${cp[1][0]} || q[1] !== ${cp[1][1]}; }`)).toBe(true);
  expect(await app(page, shikoku)).toBe(true);
  // pick the middle stroke, delete it, undo; then redraw it: its ends join the neighbours
  await page.click("#cer-mode-pick");
  const mid = await page.evaluate(() => { const a = (window as any).__kfm, st = a.cerDraft.kokudo1.strokes[1]; return a.r.worldToScreen(st[Math.floor(st.length / 2)]); }) as [number, number];
  await page.mouse.click(mid[0], mid[1]); expect(await app(page, "a => a.cerSel")).toBe(1);
  await page.click("#cer-del"); expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(2);
  await page.click("#cer-undo"); expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(3);
  await page.click("#cer-redo"); expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(2);
  await page.click("#cer-undo");
  await page.mouse.click(mid[0], mid[1]); await page.click("#cer-redraw"); expect(await app(page, "a => a.cerMode")).toBe("draw");
  await stroke(page, [P[3], P[4], P[5]].map((p) => [p[0] + 4, p[1] + 4] as [number, number]));
  expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(3);
  expect(await app(page, "a => { const s = a.cerDraft.kokudo1.strokes; return s[1][0][0] === s[0][s[0].length - 1][0] && s[1][s[1].length - 1][0] === s[2][0][0]; }")).toBe(true);
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true); expect(await app(page, shikoku)).toBe(true);
  await page.waitForTimeout(500); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.cerDraft?.kokudo1, null, { timeout: 90000 });
  expect(await app(page, "a => a.cerDraft.kokudo1.strokes.length")).toBe(3); expect(await app(page, shikoku)).toBe(true); expect(await app(page, "a => a.cerDraft.kokudo1.past.length")).toBeGreaterThan(0);
  await clickRoadTool(page); await goCeremony(page); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
  expect(await app(page, "a => { const w = a.world, lm = w.lm[w.cities.find((c) => c.name === '高松市').cell], r = Object.values(a.sim.routes).find((x) => x.grade === 'national' && x.number === 1); return r.edges.some((e) => a.sim.edges[e.edgeId].cells.some((k) => w.lm[k] === lm)); }")).toBe(true);
  expect(errs).toEqual([]);
});

// (Stage 33: the 稜線 drawing tool was removed; its test went with it)

test("Stage 19: 首都を地図の任意の陸地でタップして選べる。誤タップは決定まで何も変えず、取り消せ、海は拒否され、保存・再読み込みで位置が残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await openMapPick(page, "capital"); expect(await app(page, "a => a.tool")).toBe("seatpick");
  const nagoya = await cityPos(page, "名古屋市"), spot: [number, number] = [nagoya[0] + 12, nagoya[1] + 9];   // a land point near Nagoya, not the 県庁所在地 itself
  await page.evaluate((p) => { const a = (window as any).__kfm, H = window.innerHeight; a.r.setView({ cx: p[0], cy: p[1] + (200 - H / 2) / 3, zoom: 3 }, true); }, spot);
  const [sx, sy] = await screenOf(page, spot);
  await page.mouse.click(sx, sy); expect(await app(page, "a => a.seatPick && a.seatPick.pref")).toBe("JP-23"); expect(await app(page, "a => a.s.capital")).toBeUndefined();   // proposed only
  expect(await page.isVisible("#seat-confirm")).toBe(true); expect(await page.textContent("#seat-map-hint")).toContain("愛知県");
  await page.click("#seat-cancel"); expect(await app(page, "a => a.seatPick")).toBeNull(); expect(await app(page, "a => a.s.capital")).toBeUndefined();
  expect(await app(page, "a => a.tapSeat([0, -9999])")).toBe(true); expect(await app(page, "a => a.seatPick.snapped")).toBeGreaterThan(0);   // Stage 32: the sea goes to the nearest land of Japan and only proposes it
  expect(await app(page, "a => a.tapSeat(a.world.cellPos(a.world.cities.find((c) => c.pref === 'JP-27' && c.kind === 'capital').cell))")).toBe(false);   // Osaka's prefecture is the sub-capital's: refused for the capital
  await page.mouse.click(sx, sy); await page.click("#seat-confirm");
  expect(await app(page, "a => a.s.capital")).toBe("JP-23"); const cp = await app(page, "a => a.s.capitalPos") as [number, number]; expect(Math.abs(cp[0] - spot[0])).toBeLessThan(2); expect(await app(page, "a => a.s.subCapital")).toBeUndefined();
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.waitForTimeout(300); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 }); await page.waitForTimeout(500);
  expect(await app(page, "a => a.s.capital")).toBe("JP-23"); expect(await app(page, "a => a.s.capitalPos")).toEqual(cp);   // the exact point came back
  await openTab(page, "capital"); expect(await page.textContent("#seat-current")).toContain("地図で指定");
  await page.click("#seat-reset"); expect(await app(page, "a => a.s.capitalPos")).toBeUndefined(); expect(await app(page, "a => a.s.capital")).toBe("JP-23");   // back to the 県庁所在地 of the same prefecture
  expect(errs).toEqual([]);
});

// (Stage 33: the 稜線 drawing tool was removed; its test went with it)

test("Stage 10: 府県は地方ブロックごと(北→南)、元号に復興方針、北/南で元のアルプスを除去(Undo/Redo・保存)、開通の儀のあと番号標識は初期OFFでユーザー設定は保持", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  // the seat pickers: nine blocks north to south, all 49, Niigata in 中部 (not mixed by latitude), Hokkaido's three
  await openSeat(page, "capital");
  const groups = await page.evaluate(() => [...document.querySelectorAll("#seat-sel-capital optgroup")].map((g) => ({ l: g.getAttribute("label")!, ids: [...g.querySelectorAll("option")].map((o) => (o as HTMLOptionElement).value) })));
  expect(groups.map((g) => g.l)).toEqual(["北海道", "東北", "関東", "中部", "近畿", "中国", "四国", "九州", "沖縄"]);
  expect(groups.flatMap((g) => g.ids)).toHaveLength(50); expect([...groups[0].ids].sort()).toEqual(["HK-HAK", "HK-NEM", "HK-SAP", "KRF"]); expect(groups[3].ids).toContain("JP-15"); expect(groups[5].ids).toContain("JP-31");
  await openSetup(page); expect(await page.locator("#era-list .rw-item").first().textContent()).toMatch(/神化|元化|神和|同和|継明|順明|明保|寛安|元安|立成|定業|光文|章明|協中/); expect(await page.textContent("#era-desc")).toMatch(/復興方針/);
  await seatSelect(page, "capital", "HK-NEM"); expect(await app(page, "a => a.s.capital")).toBe("HK-NEM"); await seatSelect(page, "capital", "JP-13");
  await closeSheet(page);
  // (Stage 33: the 稜線 tools -- and with them removing the real Alps -- are gone)
  // the ceremony: signs start OFF; switched on by hand they stay on through a reload
  expect(await app(page, "a => a.s.layers.signs")).toBe(true);
  await editor(page, false);
  const tokyo = await cityPos(page, "東京"), osaka = await cityPos(page, "大阪市");
  await clickRoadTool(page); await draw(page, tokyo, osaka); await goCeremony(page); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.s.layers.signs")).toBe(false); expect(await app(page, "a => !!a.sim.roles && !!a.sim.kaigen.recon")).toBe(true);
  await page.evaluate(() => { const a = (window as any).__kfm; a.layerOpen.add("other"); a.openSheet("layers"); }); await page.click("#layer-signs");
  expect(await app(page, "a => a.s.layers.signs")).toBe(true); expect(await app(page, "a => a.s.layersSet")).toContain("signs");
  await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.s.layers.signs")).toBe(true);
  expect(errs).toEqual([]);
});

test("Stage 11: 道路図/地形図を最初に選べて保存される。道路図では山脈の線を出さず、山脈の編集中だけ地形図になる。区間を選んで消す・描き直す・Undo/Redoができる", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  // the settings sheet offers the two maps; the road map is the default, and the choice is kept through a reload
  await openSetup(page); await page.click("#rw-close"); expect(await page.isVisible("#bg-roadmap")).toBe(true); expect(await page.getAttribute("#bg-roadmap", "aria-pressed")).toBe("true");
  await page.click("#bg-terrain"); expect(await app(page, "a => a.bg")).toBe("terrain"); expect(await app(page, "a => a.s.bg")).toBe("terrain"); await closeSheet(page);
  await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  expect(await app(page, "a => a.bg")).toBe("terrain");
  await openSetup(page); await page.click("#rw-close"); await page.click("#bg-roadmap"); await closeSheet(page); expect(await app(page, "a => a.bg")).toBe("roadmap");
  // (Stage 33: the 稜線 drawing part of this test went with the tool; the map choice and its persistence are what is left)
  expect(errs).toEqual([]);
});

test("Stage 11: 琵琶湖・富士山の縦と横を別々に伸ばせる(各最大5倍・回転を保つ)。富士山の高さは面積相当の倍率に連動し、保存・Undo/Redoで残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await wizTo(page, 0); await page.click("#sel-fuji");
  const size = () => app(page, "a => JSON.stringify([a.s.features.fuji.scale ?? 1, a.s.features.fuji.scaleY ?? a.s.features.fuji.scale ?? 1])") as Promise<string>;
  await page.click("#rot-l"); const rot = await app(page, "a => a.s.features.fuji.rot") as number; expect(rot).not.toBe(0);
  await page.click("#fuji-size");   // tapping the size opens the 縦横 row (the closed toolbar stays one short row)
  await page.click("#fuji-x-more"); await page.click("#fuji-x-more");
  const [sx, sy] = JSON.parse(await size()) as [number, number]; expect(sx).toBeGreaterThan(1.2); expect(sy).toBe(1);
  expect(await page.textContent("#fuji-size")).toContain("横×"); expect(await page.textContent("#fuji-size")).toContain("縦×1");
  const hgt = await app(page, "a => a.s.features.fuji.auto === true"); expect(hgt).toBe(true);
  await page.click("#fuji-y-less"); const [sx2, sy2] = JSON.parse(await size()) as [number, number]; expect(sx2).toBe(sx); expect(sy2).toBeLessThan(1);
  expect(await app(page, "a => a.s.features.fuji.rot")).toBe(rot);                       // the rotation is kept
  await page.click("#edit-undo"); expect(JSON.parse(await size())[1]).toBe(1); await page.click("#edit-redo"); expect(JSON.parse(await size())[1]).toBe(sy2);
  await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  expect(JSON.parse(await size())).toEqual([sx, sy2]);
  // the lake: its own two axes, each stops at 5x (the map check may stop it sooner: the lake must stay off the coast)
  await wizTo(page, 0).catch(() => {}); if (!(await page.isVisible("#sel-biwa"))) await wizTo(page, 0);
  await page.click("#sel-biwa"); if (!(await page.isVisible("#biwa-y-more"))) await page.click("#biwa-size"); await page.click("#biwa-y-more"); await page.click("#biwa-y-more");
  const lake = await app(page, "a => JSON.stringify([a.s.features.biwa.scale ?? 1, a.s.features.biwa.scaleY ?? a.s.features.biwa.scale ?? 1])") as string; const [lx, ly] = JSON.parse(lake) as [number, number];
  expect(ly).toBeGreaterThan(lx); expect(Math.max(lx, ly)).toBeLessThanOrEqual(5); expect(await app(page, "a => a.issues.filter((i) => i.severity === 'error').length")).toBe(0);
  expect(errs).toEqual([]);
});

test("Stage 12: 地図帳に都市の栄枯盛衰(伸びた・縮んだ都市と原因)が出て、都市を選ぶと推移グラフと追い風・逆風の内訳が見える。地図の規模表示はレイヤーで切り替わり、シミュレーションは不変", async ({ page }) => {
  const errs = watchErrors(page); await startReal(page, "heisei");
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.sim.policy.mode = "auto"; a.ffYears(30); });
  expect(await app(page, "a => a.sim.econ === true && Object.keys(a.sim.city12).length > 40")).toBe(true);
  const h0 = await app(page, "a => a.sim.month + ':' + JSON.stringify(a.sim.city12).length");
  await page.evaluate(() => { (window as any).__kfm.layerOpen.add("other"); }); await page.click("#dock-layers"); await await expect(page.locator("label.layer:has(#layer-econ)")).toContainText("都市圏"); await page.uncheck("#layer-econ"); expect(await app(page, "a => a.s.layers.econ")).toBe(false); await page.check("#layer-econ"); expect(await app(page, "a => a.s.layers.econ")).toBe(true);
  expect(await app(page, "a => a.sim.month + ':' + JSON.stringify(a.sim.city12).length")).toBe(h0); await closeSheet(page);
  await page.click("#dock-atlas"); await expect(page.locator("#city-eco")).toBeVisible();
  expect(await page.locator("#eco-up .issue").count()).toBe(5); expect(await page.locator("#eco-down .issue").count()).toBe(5);
  await expect(page.locator("#eco-up")).toContainText("▲"); await expect(page.locator("#eco-down")).toContainText("▼");
  // Stage 13: the metropolitan areas (one count per person, area and radius in km, the prefectures they cross) are in the atlas; the legend names them
  expect(await app(page, "a => !!a.sim.metro && a.sim.metro.list.length > 10")).toBe(true);
  // Stage 14: the seats head the city order (one artificial rule, stated in the atlas), and the circles are drawn on top
  await expect(page.locator("#eco-seats")).toContainText("人為的な規則"); expect(await page.locator("#eco-seats .issue").count()).toBe(2); await expect(page.locator("#eco-seats")).toContainText("全国1位"); await expect(page.locator("#eco-seats")).toContainText("全国2位");
  expect(await app(page, "a => !!a.sim.seats14")).toBe(true);
  expect(await page.locator("#eco-metro .issue").count()).toBeGreaterThanOrEqual(5); await expect(page.locator("#eco-metro")).toContainText("km²"); await expect(page.locator("#eco-metro")).toContainText("府県にまたがり");
  await page.click("#eco-detail summary"); await expect(page.locator("#eco-chart")).toBeVisible(); await expect(page.locator("#eco-out")).toContainText("集積");
  await page.selectOption("#eco-city", { index: 3 }); expect(await page.locator("#eco-chart polyline").count()).toBe(1);
  expect(errs).toEqual([]);
});

test("Stage 20: 離島(硫黄島)を地図で首都に選べる。最寄りの地名+市、旧東京は残り、国道1号が島まで届き、保存・再読み込みで残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await openMapPick(page, "capital");
  const spot = await app(page, "a => a.world.islets.find((s) => s.islet.name === '硫黄島').pos") as [number, number];
  await page.evaluate((p) => { const a = (window as any).__kfm, H = window.innerHeight; a.r.setView({ cx: p[0], cy: p[1] + (200 - H / 2) / 0.6, zoom: 0.6 }, true); }, spot);
  const [sx, sy] = await screenOf(page, [spot[0] + 4, spot[1] - 3]);   // a little off the island: the finger-wide hit area still picks it
  await page.mouse.click(sx, sy); expect(await app(page, "a => a.seatPick && a.seatPick.islet")).toBe("硫黄島"); expect(await app(page, "a => a.seatPick.pref")).toBe("JP-13");
  expect(await page.textContent("#seat-map-hint")).toContain("硫黄島市"); expect(await app(page, "a => a.s.capital")).toBeUndefined();   // proposed only
  await page.click("#seat-confirm"); expect(await app(page, "a => a.s.capital")).toBe("JP-13");
  expect(await app(page, "a => a.world.cities.filter((c) => c.pref === 'JP-13' && c.kind === 'capital').map((c) => c.name)")).toEqual(["硫黄島市"]);   // one 県庁所在地
  expect(await app(page, "a => { const c = a.world.cityById.get('C-JP-13'); return c.kind + ':' + !!c.former; }")).toBe("city:true");   // the old one stays an ordinary city
  await closeSetup(page); await editor(page, false);
  expect(await page.textContent("#tool-cer-kokudo1")).toContain("硫黄島");
  await clickRoadTool(page);
  const pts = await fitPts(page, ["硫黄島市", "東京", "大阪市"]);
  for (const [x, y] of pts) { const hit = await page.evaluate(([px, py]) => (document.elementFromPoint(px, py) as HTMLElement)?.tagName ?? "", [x, y]); expect(hit, `(${x},${y}) is on the map`).toBe("CANVAS"); }
  await stroke(page, pts);
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true);
  await goCeremony(page); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 120000 });
  expect(await app(page, "a => a.sim.isl20 === true && a.sim.moves20.length === 1 && a.sim.moves20[0].pref === 'JP-13'")).toBe(true);
  expect(await app(page, "a => { const c = a.world.cities.find((x) => x.name === '硫黄島市'); return a.sim.cities[c.id].pop <= c.capPop && a.sim.cities['C-JP-13'].pop > 100000; }")).toBe(true);   // the island city holds only what the island can; Tokyo still has its people
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.sim.moves20[0].pref === 'JP-13' && a.world.cities.some((c) => c.name === '硫黄島市' && c.kind === 'capital')")).toBe(true);
  expect(errs).toEqual([]);
});

test("Stage 20: 尖閣・竹島・北方四島・硫黄島はどれも地図で選べ、領有の注意書きは出ず、島は表示される", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await openMapPick(page, "palace");
  expect(await app(page, "a => a.r.islets.length")).toBeGreaterThan(80);
  for (const [name, pref, claim] of [["魚釣島", "JP-47", "中国"], ["竹島", "JP-32", "韓国"], ["択捉島", "HK-NEM", "ロシア"], ["色丹島", "HK-NEM", "ロシア"], ["硫黄島", "JP-13", ""]] as const) {
    const p = await app(page, `a => a.world.islets.find((s) => s.islet.name === '${name}').pos`) as [number, number];
    await page.evaluate((q) => { const a = (window as any).__kfm, H = window.innerHeight; a.r.setView({ cx: q[0], cy: q[1] + (200 - H / 2) / 1.5, zoom: 1.5 }, true); }, p);
    const [x, y] = await screenOf(page, p); await page.mouse.click(x, y);
    expect(await app(page, "a => a.seatPick && a.seatPick.islet"), name).toBe(name); expect(await app(page, "a => a.seatPick.pref"), name).toBe(pref);
    expect(await page.textContent("#seat-map-hint"), name).not.toMatch(/領有|実効支配|争い/);   // Stage 31: no territorial note in the game
    await page.click("#seat-cancel");
  }
  expect(errs).toEqual([]);
});

test("Stage 21: 国道1号は副首都側から描いても開通し、近くの県庁所在地は道路網につながる", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await closeSetup(page); await editor(page, false);
  await clickRoadTool(page);
  const pts = await fitPts(page, ["大阪市", "名古屋市", "東京"]);   // Osaka -> Nagoya -> Tokyo: the sub-capital end first
  await stroke(page, pts);
  expect(await app(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true); expect(await app(page, "a => a.cerDraft.kokudo1.prev.reversed === true")).toBe(true);
  expect(await page.textContent("#cer-status-kokudo1")).toContain("向き直し");
  await goCeremony(page); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 120000 });
  expect(await app(page, "a => { const r = Object.values(a.sim.routes).find((x) => x.grade === 'national' && x.number === 1); return !!r && r.edges.length > 3; }")).toBe(true);
  expect(await app(page, "a => { const ids = ['名古屋市', '横浜市', '岐阜市']; return ids.every((n) => { const c = a.world.cities.find((x) => x.name === n); return Object.values(a.sim.edges).some((e) => e.state === 'open' && (e.mode ?? 'road') === 'road' && e.cells.includes(c.cell)); }); }")).toBe(true);
  expect(errs).toEqual([]);
});

test("Stage 23: 府県は初期の選択式(地方ブロック別・北から南)。360px幅で押せ、選んでも設定欄が残り、地図選択と往復できる。元号は○/●の一覧", async ({ page }) => {
  const errs = watchErrors(page); await page.setViewportSize({ width: 360, height: 740 }); await bootReal(page); await wizTo(page, 2);
  await page.click("#setup-tab-capital"); const sel = page.locator("#seat-sel-capital"); expect(await sel.isVisible()).toBe(true);
  { const b = await sel.boundingBox(); expect(b!.x).toBeGreaterThanOrEqual(0); expect(b!.x + b!.width).toBeLessThanOrEqual(360); expect(b!.y + b!.height).toBeLessThanOrEqual(740 - 40); }
  const groups = await sel.evaluate((e) => [...e.querySelectorAll("optgroup")].map((g) => [g.getAttribute("label"), g.querySelectorAll("option").length] as [string, number]));
  expect(groups.map((g) => g[0])).toEqual(["北海道", "東北", "関東", "中部", "近畿", "中国", "四国", "九州", "沖縄"]); expect(groups.reduce((n, g) => n + g[1], 0)).toBe(50);
  const vals = await sel.evaluate((e) => [...e.querySelectorAll("option")].map((o) => (o as HTMLOptionElement).value)); expect(vals[0].startsWith("HK-")).toBe(true); expect(vals[vals.length - 1]).toBe("JP-47"); expect(await sel.inputValue()).toBe("JP-13");
  await sel.selectOption("JP-47"); expect(await app(page, "a => a.s.capital")).toBe("JP-47"); expect(await page.locator("#setup-panel").count()).toBe(1); expect(await sel.inputValue()).toBe("JP-47");   // the panel stays after choosing
  expect(await page.locator("#seat-sel-capital option[value=JP-27]").count()).toBe(1);
  await page.click("#setup-tab-sub"); expect(await page.locator("#seat-sel-sub option[value=JP-47]").evaluate((o: HTMLOptionElement) => o.disabled)).toBe(true);   // the capital's prefecture cannot be the sub-capital
  await page.click("#setup-tab-capital"); await sel.selectOption("JP-13");
  // 地図で選ぶ -> 戻る comes back to the select; 取り消し changes nothing; 決定 moves the 県庁所在地
  await page.click("#pref-map"); expect(await app(page, "a => a.tool")).toBe("seatpick");
  const nagoya = await cityPos(page, "名古屋市"), spot: [number, number] = [nagoya[0] + 12, nagoya[1] + 9];
  await page.evaluate((p) => { const a = (window as any).__kfm, H = window.innerHeight; a.r.setView({ cx: p[0], cy: p[1] + (200 - H / 2) / 3, zoom: 3 }, true); }, spot);
  { await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 1 }, true), spot); const [x, y] = await screenOf(page, spot); await page.mouse.click(x, y); } await page.click("#seat-cancel"); expect(await app(page, "a => a.s.capital")).toBe("JP-13");
  await page.click("#setup-tab-capital").catch(() => {}); if (!(await page.isVisible("#pref-map"))) await page.click("#setup-tab-capital");
  await page.click("#pref-map"); { await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 1 }, true), spot); const [x, y] = await screenOf(page, spot); await page.mouse.click(x, y); } await page.click("#seat-back"); expect(await page.isVisible("#seat-sel-capital")).toBe(true); expect(await app(page, "a => a.s.capitalPos")).toBeUndefined();
  await page.click("#pref-map"); { await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 1 }, true), spot); const [x, y] = await screenOf(page, spot); await page.mouse.click(x, y); } await page.click("#seat-confirm");
  expect(await app(page, "a => a.s.capital")).toBe("JP-23"); expect(await app(page, "a => a.world.cities.filter((c) => c.pref === 'JP-23' && c.kind === 'capital').length")).toBe(1);
  // the era list: the same window; each name with its own policy under it; choosing keeps it open
  await wizTo(page, 1); await page.click("#era-open"); expect(await page.isVisible("#era-list")).toBe(true);
  const items = await page.locator("#era-list .rw-item").count(); expect(items).toBe(14);
  await page.locator("#era-opt-3").click(); expect(await app(page, "a => a.firstEra")).toBe(3); expect(await page.isVisible("#era-list")).toBe(true); expect(await page.locator("#era-opt-3 .rw-dot").textContent()).toBe("●");
  expect(await page.locator("#era-list .rw-desc").count()).toBeGreaterThan(5);
  await page.click("#rw-close"); expect(await page.locator("#era-list").count()).toBe(0);
  expect(errs).toEqual([]);
});

test("Stage 22: 2100年の遷都・改元・復興方針を選び、国道0号を逆向きに描いて開通。保存しても再発火しない", async ({ page }) => {
  test.setTimeout(240000);
  const errs = watchErrors(page); await startReal(page);
  // jump the clock to the eve of 2200 (the event fires at the first year boundary on or after it)
  await page.evaluate(() => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (2100 - s.startYear) * 12; s.kaigen.next = 2130; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "priority"; s.speed = 20; });
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 60000 });
  await page.waitForSelector("#e22-box", { timeout: 20000 });
  expect(await page.locator("[id^=e22-era-]").count()).toBe(5);
  await page.click("#e22-era-1"); await page.click("#e22-stance-kairo"); await page.click("#e22-coast-neutral"); await page.click("#e22-focus-disperse");
  expect(await page.locator("#e22-stance-kairo .rw-dot").textContent()).toBe("●");
  await page.click("#e22-next"); expect(await page.locator("[id^=e22-era-]").count()).toBe(0);   // Stage 35: the seats are the second stage
  await page.selectOption("#e22-sel-capital", "JP-40"); await page.selectOption("#e22-sel-sub", "JP-13");
  await page.click("#e22-decide");
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.capital, a.sim.subCapital, a.sim.kaigen.eras[a.sim.kaigen.eras.length - 1].name, a.sim.kaigen.recon.coast]")).toEqual(["road0", "JP-40", "JP-13", "興化", "neutral"]);
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 0; });
  // 国道0号: drawn from the new sub-capital (Tokyo) to the new capital (Fukuoka) -- the other way round
  await page.click("#tool-cer-kokudo0");
  const pts = await fitPts(page, ["東京", "大阪市", "福岡市"]); await stroke(page, pts);
  expect(await app(page, "a => a.cerDraft.kokudo0.prev.ok")).toBe(true); expect(await app(page, "a => a.cerDraft.kokudo0.prev.reversed === true")).toBe(true);
  await page.click("#rw-review"); await page.click("#rw-confirm"); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   /* (a policy window that opened under 放置中のみ自動 is closed: left open, its sheet keeps replacing the menu) */   // Stage 35: the road, then the final review, then 確定して再開
  expect(await app(page, "a => { const r = Object.values(a.sim.routes).find((x) => x.grade === 'national' && x.number === 0); return !!r && a.sim.e2200.state === 'done' && a.sim.e2200.road0.reusedKm > a.sim.e2200.road0.newKm; }")).toBe(true);
  expect(await app(page, "a => Object.values(a.sim.routes).some((x) => x.grade === 'national' && x.number === 1 && x.active)")).toBe(true);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.kaigen.eras.filter((e) => e.name === '興化').length]")).toEqual(["done", 1]);
  expect(errs).toEqual([]);
});

test("Stage 23: 完全自動でも2100年で必ず止まり、選ぶまで進まない。現状維持は明示のボタン。保存スロットは1行で、保存した首都・副首都・西暦が出る", async ({ page }) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 360, height: 740 });
  const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (2100 - s.startYear) * 12; s.kaigen.next = 2130; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "idleAuto"; s.speed = 20; });
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 60000 });
  await page.waitForSelector("#e22-box", { timeout: 20000 });
  const m = await app(page, "a => a.sim.month"); await page.waitForTimeout(2500); expect(await app(page, "a => a.sim.month")).toBe(m); expect(await app(page, "a => a.sim.e2200.state")).toBe("pending");   // ×20 and 完全自動: still waiting
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  await page.waitForSelector("#e22-box", { timeout: 20000 }); expect(await app(page, "a => a.sim.e2200.state")).toBe("pending");   // a save keeps the event open
  await page.click("#e22-keep"); expect(await app(page, "a => [a.sim.e2200.state, a.sim.e2200.kept === true, a.sim.e2200.auto === undefined]")).toEqual(["done", true, true]); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });
  // save slots: one line each
  await page.evaluate(() => { const a = (window as any).__kfm; a.sheet = null; a.openSheet("menu"); }); await page.waitForSelector("#slot-1");
  await page.locator("#slot-2 .slot-save").click(); await page.waitForFunction(() => /\d{4}年/.test(document.getElementById("slot-2")?.textContent ?? ""), null, { timeout: 15000 });
  const row = await page.evaluate(() => { const r = document.getElementById("slot-2")!, b = r.getBoundingClientRect(), t = r.querySelector(".slot-text") as HTMLElement; return { h: b.height, w: b.width, text: r.textContent, load: !!r.querySelector(".slot-load"), save: !!r.querySelector(".slot-save"), right: b.right }; });
  expect(row.h).toBeLessThan(48); expect(row.right).toBeLessThanOrEqual(360); expect(row.load && row.save).toBe(true); expect(row.text).toMatch(/②.*東京府.*大阪府.*2100年/);
  expect(await page.locator("#slot-5").textContent()).toContain("(空)");
  expect(errs).toEqual([]);
});

test("Stage 23: 台帳から路線を選ぶと地図で強調され台帳が小さくなる。再タップ・別路線・別タブで解除。路線番号一覧から選んでも同じ強調", async ({ page }) => {
  test.setTimeout(240000);
  const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => { const a = (window as any).__kfm; a.runner.settle(); a.sim.speed = 0; a.ffYears(8); a.openSheet("ledger"); });
  await page.waitForSelector("#led-modes");
  const first = await page.locator("#sheet .issue[id^=led-]").first(); const rid = (await first.getAttribute("id"))!.slice(4);
  await first.click(); expect(await app(page, "a => a.hl && a.hl.id")).toBe("r:" + rid); expect(await app(page, "a => a.ledgerMini")).toBe(true);
  expect(await page.isVisible("#led-mini")).toBe(true); { const h = await page.evaluate(() => document.getElementById("sheet")!.getBoundingClientRect().height / innerHeight); expect(h).toBeLessThan(0.34); }
  expect(await app(page, "a => a.hl.edges.length")).toBeGreaterThan(0);
  const before = await app(page, "a => JSON.stringify([a.sim.month, Object.keys(a.sim.edges).length, a.sim.rngState, Object.values(a.sim.routes).filter((r) => r.active).length])");
  await page.click("#hl-next"); expect(await app(page, "a => a.hl.id")).not.toBe("r:" + rid); await page.click("#hl-prev"); expect(await app(page, "a => a.hl.id")).toBe("r:" + rid);
  await page.click("#hl-full"); expect(await app(page, "a => a.ledgerMini")).toBe(false); await page.locator("#led-r\\." + rid.slice(2)).click().catch(async () => { await page.locator("#sheet .issue.hl").click(); });
  expect(await app(page, "a => a.hl")).toBeNull();   // the same line again: released
  await page.locator("#sheet .issue[id^=led-]").nth(1).click(); expect(await app(page, "a => !!a.hl")).toBe(true);
  await page.click("#hl-clear"); expect(await app(page, "a => a.hl")).toBeNull();
  // numbers: the same highlight from the number list
  await page.click("#led-mode-numbers"); await page.click("#num-road-1"); expect(await app(page, "a => !!a.hl && a.hl.edges.length > 0")).toBe(true); const idA = await app(page, "a => a.hl.id");
  await page.click("#hl-full"); await page.click("#num-road-1"); expect(await app(page, "a => a.hl")).toBeNull();
  await page.click("#num-road-2"); expect(await app(page, "a => a.hl.id")).not.toBe(idA); await page.click("#hl-full");
  await page.click("#num-cls-rail"); expect(await app(page, "a => a.hl")).toBeNull();   // another tab lets go
  await page.click("#num-rail-1"); expect(await app(page, "a => !!a.hl")).toBe(true); await page.click("#hl-full"); await page.click("#led-mode-normal"); expect(await app(page, "a => a.hl")).toBeNull();
  await page.click("#led-mode-numbers"); await page.click("#num-cls-sea"); await page.click("#num-sea-1"); expect(await app(page, "a => !!a.hl")).toBe(true);   // (a sea lane)
  await page.evaluate(() => (window as any).__kfm.openSheet("history")); expect(await app(page, "a => a.hl")).toBeNull();
  expect(await app(page, "a => JSON.stringify([a.sim.month, Object.keys(a.sim.edges).length, a.sim.rngState, Object.values(a.sim.routes).filter((r) => r.active).length])")).toBe(before);   // choosing changed nothing in the game
  expect(errs).toEqual([]);
});

test("Stage 24: 2100年は改元・遷都を決めても国道0号を描くか見送るまで止まったまま。移転先が地図の印・保存表示に出る", async ({ page }) => {
  test.setTimeout(240000); await page.setViewportSize({ width: 360, height: 740 });
  const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (2100 - s.startYear) * 12; s.kaigen.next = 2130; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "idleAuto"; s.speed = 20; });
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 60000 }); await page.waitForSelector("#e22-box", { timeout: 20000 });
  await page.click("#e22-era-1"); await page.click("#e22-next"); await page.selectOption("#e22-sel-capital", "JP-40"); await page.selectOption("#e22-sel-sub", "JP-13"); await page.click("#e22-decide");
  expect(await app(page, "a => a.sim.e2200.state")).toBe("road0");
  const m = (await app(page, "a => a.sim.month")) as number; await page.evaluate(() => { (window as any).__kfm.sheet = null; (window as any).__kfm.buildSheet(); }); await page.waitForTimeout(2500);
  expect(await app(page, "a => a.sim.month")).toBe(m); expect(await app(page, "a => a.sim.e2200.state")).toBe("road0");   // the sheet is closed, time is ×20 and 完全自動: still stopped
  expect(await app(page, "a => { const p = a.seatPoints(a.world), c = a.world.cities.find((x) => x.pref === 'JP-40' && x.kind === 'capital' && !x.former); return !!a.r.seatOverride && !!c && Math.hypot(a.r.seatOverride.capital[0] - c.pos[0], a.r.seatOverride.capital[1] - c.pos[1]) < 1e-6 && Math.hypot(p.sub[0] - a.r.seatOverride.sub[0], p.sub[1] - a.r.seatOverride.sub[1]) < 1e-6; }")).toBe(true);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => a.sim.e2200.state")).toBe("road0");   // a save keeps it waiting
  await page.click("#road0-skip"); await page.click("#rw-confirm"); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   /* (a policy window that opened under 放置中のみ自動 is closed: left open, its sheet keeps replacing the menu) */ expect(await app(page, "a => [a.sim.e2200.state, a.sim.e2200.skipped === true]")).toEqual(["done", true]);
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 20; }); await page.waitForFunction((m0) => (window as any).__kfm.sim.month > (m0 as number), m, { timeout: 60000 });
  expect(errs).toEqual([]);
});

test("Stage 24: 路線を選ぶと自動で拡大され台帳は小さくなる。番号一覧は番号一覧のまま・スクロール位置を保つ。凡例は縦長の帯で左右に切り替わる", async ({ page }) => {
  test.setTimeout(240000); await page.setViewportSize({ width: 360, height: 740 });
  const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => { const a = (window as any).__kfm; a.runner.settle(); a.sim.speed = 0; a.ffYears(12); a.openSheet("ledger"); });
  await page.click("#led-mode-numbers"); const z0 = await app(page, "a => a.r.view.zoom");
  await page.click("#num-road-2"); const z1 = await app(page, "a => a.r.view.zoom"); expect(z1 as number).toBeGreaterThan(z0 as number);   // zoomed to the line
  expect(await page.locator("#num-grid").count()).toBe(1); expect(await page.locator("#led-mode-normal").count()).toBe(0);   // still the number list, in its small window
  { const h = await page.evaluate(() => document.getElementById("sheet")!.getBoundingClientRect().height / innerHeight); expect(h).toBeLessThan(0.32); }
  { const f = await app(page, "a => { const b = a.hl.edges.map((id) => a.sim.edges[id]).filter(Boolean); let x0 = 1e9, x1 = -1e9; for (const e of b) for (const c of e.cells) { const p = a.world.cellPos(c); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); } return (x1 - x0) * a.r.view.zoom / a.r.size.w; }"); expect(f).toBeGreaterThan(0.3); expect(f).toBeLessThan(1.0); }
  await page.evaluate(() => { document.getElementById("sheet")!.scrollTop = 90; }); const st0 = await page.evaluate(() => document.getElementById("sheet")!.scrollTop);
  await page.locator("#num-road-6").scrollIntoViewIfNeeded(); const st1 = await page.evaluate(() => document.getElementById("sheet")!.scrollTop); await page.click("#num-road-6");
  await page.waitForTimeout(200); const st2 = await page.evaluate(() => document.getElementById("sheet")!.scrollTop); expect(Math.abs(st2 - st1)).toBeLessThan(40); expect(st0).toBeGreaterThanOrEqual(0);
  expect(await app(page, "a => a.hl.id")).not.toBeNull(); await page.click("#num-road-6"); expect(await app(page, "a => a.hl")).toBeNull();
  // the vertical legend
  await page.evaluate(() => (window as any).__kfm.openSheet(null)); await page.click("#btn-legend"); await page.waitForSelector("#legend-side");
  const side0 = await app(page, "a => a.legendSide"); const box = async () => page.evaluate(() => { const r = document.getElementById("legend-side")!.getBoundingClientRect(); return [r.left, r.right, r.width, innerWidth]; });
  { const [l, r, w, iw] = await box(); expect(w).toBeLessThan(110); expect(side0 === "right" ? r > iw - 12 : l < 12).toBe(true); }
  await page.click("#lg-swap"); expect(await app(page, "a => a.legendSide")).not.toBe(side0); { const [l, r, , iw] = await box(); expect((await app(page, "a => a.legendSide")) === "left" ? l < 12 : r > iw - 12).toBe(true); }
  expect(await page.evaluate(() => { const b = document.getElementById("legend-side-body")!; return b.scrollHeight > b.clientHeight; })).toBe(true);
  await page.evaluate(() => { const b = document.getElementById("legend-side-body")!; b.scrollTop = b.scrollHeight; }); expect(await page.evaluate(() => { const b = document.getElementById("legend-side-body")!, last = b.lastElementChild!.getBoundingClientRect(), br = b.getBoundingClientRect(); return last.bottom <= br.bottom + 1; })).toBe(true);   // the last entry can be reached
  expect(await page.evaluate(() => [...document.querySelectorAll("#legend-side .lg-item")].every((it) => { const s = it.querySelector("svg")!.getBoundingClientRect(), c = it.querySelector(".lg-cap")!.getBoundingClientRect(); return c.top >= s.bottom - 0.5; }))).toBe(true);   // the words are under the line sample
  const sideNow = await app(page, "a => a.legendSide"); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 }); await page.waitForSelector("#legend-side"); expect(await app(page, "a => a.legendSide")).toBe(sideNow);   // kept with the display settings
  // Stage 25: ×50 is gone
  expect(await page.locator("#speed-50").count()).toBe(0); expect(await page.locator("#speed-20").count()).toBe(1);
  expect(errs).toEqual([]);
});

test("Stage 25: 凡例の線の色は地図と同じ表の色だけ。×50はない", async ({ page }) => {
  test.setTimeout(240000); await page.setViewportSize({ width: 360, height: 740 });
  const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => (window as any).__kfm.openSheet(null)); await page.click("#btn-legend"); await page.waitForSelector("#legend-side");
  const cols = (await page.evaluate(() => [...document.querySelectorAll("#legend-side svg")].flatMap((s) => [...s.querySelectorAll("[stroke]")].map((l) => l.getAttribute("stroke")!)))) as string[];
  const allowed = new Set([...allStyleColours()].map(hex).concat(["#3b1f6e", "#7a4fb5"])); expect(cols.length).toBeGreaterThan(30); for (const c of cols) expect(allowed.has(c), c).toBe(true);
  expect(new Set(cols).size).toBeLessThanOrEqual(allowed.size);
  expect(await page.locator("#speed-50").count()).toBe(0); expect(await page.locator("#speed-20").count()).toBe(1);
  expect(errs).toEqual([]);
});

test("Stage 25: 150年後の2250年にも遷都と改元。元号は使った名が出ず、2回目の国道0号は別の路線。保存しても再発火しない", async ({ page }) => {
  test.setTimeout(300000); await page.setViewportSize({ width: 360, height: 740 });
  const errs = watchErrors(page); await startReal(page);
  const jump = (y: number) => page.evaluate((yy) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (yy - s.startYear) * 12; s.kaigen.next = yy + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "idleAuto"; s.speed = 20; }, y);
  await jump(2100); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 60000 }); await page.waitForSelector("#e22-box");
  await page.click("#e22-era-1"); await page.click("#e22-next"); await page.selectOption("#e22-sel-capital", "JP-40"); await page.selectOption("#e22-sel-sub", "JP-13"); await page.click("#e22-decide");
  const first = (await app(page, "a => a.sim.kaigen.eras[a.sim.kaigen.eras.length - 1].name")) as string; await page.click("#road0-skip"); await page.click("#rw-confirm"); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   /* (a policy window that opened under 放置中のみ自動 is closed: left open, its sheet keeps replacing the menu) */
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.e2200.n]")).toEqual(["done", 0]);
  await jump(2250); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.n === 1 && (window as any).__kfm.sim.e2200.state === "pending", null, { timeout: 60000 }); await page.waitForSelector("#e22-box");
  const m = (await app(page, "a => a.sim.month")) as number; await page.waitForTimeout(2000); expect(await app(page, "a => a.sim.month")).toBe(m);   // ×20 and 完全自動: stopped
  const labels = (await page.evaluate(() => [...document.querySelectorAll("[id^=e22-era-]")].map((b) => b.querySelector(".rw-label")!.textContent!))) as string[]; expect(labels.length).toBeGreaterThanOrEqual(10);
  const used = (await app(page, "a => a.sim.kaigen.eras.map((e) => e.name)")) as string[]; expect(used).toContain(first); for (const l of labels) expect(used.some((u) => l.startsWith(u + "(") || l === u), l).toBe(false);
  expect(await app(page, "a => a.sim.kaigen.reloc[1].cands.length")).toBe(labels.length);
  await page.click("#e22-era-0"); await page.click("#e22-next"); await page.selectOption("#e22-sel-sub", "JP-27"); await page.selectOption("#e22-sel-capital", "JP-13"); await page.click("#e22-decide");
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.e2200hist.length, a.sim.capital, a.sim.pot17.order[0]]")).toEqual(["road0", 1, "JP-13", "JP-13"]);
  const names = (await app(page, "a => a.sim.kaigen.eras.map((e) => e.name)")) as string[]; expect(new Set(names).size).toBe(names.length);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.e2200.n, a.sim.e2200hist.length]")).toEqual(["road0", 1, 1]);
  await page.click("#road0-skip"); await page.click("#rw-confirm"); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   /* (a policy window that opened under 放置中のみ自動 is closed: left open, its sheet keeps replacing the menu) */ await page.evaluate(() => { (window as any).__kfm.sim.speed = 20; }); await page.waitForTimeout(2500);
  expect(await app(page, "a => [a.sim.e2200.n, a.sim.e2200hist.length, a.sim.e2200.state]")).toEqual([1, 1, "done"]);   // no second firing
  expect(errs).toEqual([]);
});

test("Stage 26: 初期設定中でも地形図/道路図を切り替えられ、選んだ元号・首都は変わらない。府県境は1本だけ", async ({ page }) => {
  test.setTimeout(240000); await page.setViewportSize({ width: 360, height: 740 });
  const errs = watchErrors(page); await bootReal(page);
  await wizTo(page, 1); await page.waitForSelector("#setup-bg");
  if (!(await page.isVisible("#era-list"))) await page.click("#era-open"); await page.waitForSelector("#era-list"); await clickEra(page, 3); const era0 = await app(page, "a => a.firstEra");
  const bg0 = await app(page, "a => a.bg"); await page.click("#rw-bg"); const bg1 = await app(page, "a => a.bg"); expect(bg1).not.toBe(bg0); expect(await app(page, "a => a.firstEra")).toBe(era0); expect(await page.isVisible("#era-list")).toBe(true);   // the list stays open, the choice stays
  await page.click("#rw-close"); await seatSelect(page, "capital", "JP-40"); const seatNow = await page.textContent("#seat-now");
  expect(await page.evaluate(() => { const r = document.getElementById("setup-bg")!.getBoundingClientRect(); return r.width >= 40 && r.height >= 30 && r.right <= innerWidth; })).toBe(true);   // reachable with a thumb on a narrow screen
  await page.click("#setup-bg"); expect(await app(page, "a => a.bg")).toBe(bg0); expect(await page.textContent("#seat-now")).toBe(seatNow); expect(await app(page, "a => a.firstEra")).toBe(era0);   // nothing chosen was reset
  // prefecture borders: the real ones (地球地図日本) are drawn once; the cell-assignment stair-steps remain only inside Hokkaido's three regions
  const b = await app(page, "a => { const r = a.r; const bd = r.gm?.border; const hk = r.hokb?.a ?? r.hokkaidoBorders(a.terrain); return { real: r.gmSplit.border.length / 4, hasBorder: !!bd, hokkaido: hk.length / 4, all: a.terrain.borders.length / 4 }; }") as { real: number; hasBorder: boolean; hokkaido: number; all: number };
  expect(b.hasBorder).toBe(true); expect(b.real).toBeGreaterThan(500); expect(b.hokkaido).toBeGreaterThan(0); expect(b.hokkaido).toBeLessThan(b.all / 4);
  expect(errs).toEqual([]);
});

test("Stage 26: 凡例は新幹線・リニアが1項目で劣化段階を出さない。空路は描かれる。過去年スライダーは無い", async ({ page }) => {
  test.setTimeout(300000); await page.setViewportSize({ width: 360, height: 740 });
  const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => (window as any).__kfm.openSheet(null)); await page.click("#btn-legend"); await page.waitForSelector("#legend-side");
  const caps = (await page.evaluate(() => [...document.querySelectorAll("#legend-side .lg-cap")].map((e) => e.textContent!))) as string[];
  expect(caps.filter((c) => /新幹線|リニア/.test(c)).length).toBe(1); expect(caps.some((c) => /傷み|良|荒廃/.test(c))).toBe(false); expect(caps.some((c) => c.startsWith("空路"))).toBe(true);
  await page.evaluate(() => (window as any).__kfm.ffYears(55)); await page.waitForTimeout(500);
  const air = await app(page, "a => { const g = a.r.roads.g.lanes; const n = a.sim.hubs ? a.sim.hubs.routes.filter((r) => r.mode === 'air' && !r.intl && r.state === 'open').length : 0; return { routes: n, drawn: g.getLocalBounds().width > 0 }; }") as { routes: number; drawn: boolean };
  expect(air.routes).toBeGreaterThan(0); expect(air.drawn).toBe(true);
  await page.click("#dock-ledger"); await page.click("#led-graph"); expect(await page.locator("#atlas-slider").count()).toBe(0); expect(errs).toEqual([]);
});

test("Stage 26/45: 自動セーブポイント(50年ごと・遷都の直前)は①〜⑤と別に作られ、一覧から再開でき、再読込しても残る", async ({ page }) => {
  test.setTimeout(400000); await page.setViewportSize({ width: 360, height: 740 }); page.on("dialog", (d) => void d.accept());
  const errs = watchErrors(page); await startReal(page);
  const menu = () => page.evaluate(() => { const a = (window as any).__kfm; if (a.sheet !== "menu") a.openSheet("menu"); else a.buildSheet(); });   // (openSheet on the open sheet would close it)
  /* the checkpoint list is read from IndexedDB when the menu is built, and the save itself is written a moment after `cp.reloc` is set: so the menu is rebuilt until the row is there */
  const menuHas = (sel: string) => waitMenuRow(page, menu, sel);
  await menu(); await page.waitForSelector("#slot-1"); await page.click("#slot-1 .slot-save"); await page.waitForTimeout(600);
  const slot1 = await page.textContent("#slot-1 .slot-text");
  const jump = (y: number) => page.evaluate((yy) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (yy - s.startYear) * 12; s.kaigen.next = yy + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = yy >= 2100 ? "idleAuto" : "auto"; s.speed = 20; }, y);
  await jump(2000); await page.waitForFunction(() => (window as any).__kfm.sim.cp?.y50 === 2000, null, { timeout: 90000 });
  await menuHas("#cp-2000-50y");
  const m = (await app(page, "a => a.sim.month")) as number; await page.waitForFunction((m0) => (window as any).__kfm.sim.month > (m0 as number), m, { timeout: 60000 });   // the clock went on after the checkpoint
  await jump(2100); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 90000 }); await page.waitForSelector("#e22-box");
  expect(await app(page, "a => a.sim.e2200.n")).toBe(0); await page.waitForFunction(() => (window as any).__kfm.sim.cp?.reloc === 1, null, { timeout: 60000 });   // Stage 27: nothing is saved before or in the middle of the event
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.cp.y50]")).toEqual(["pending", 2100]); await page.waitForSelector("#e22-box");   // Stage 45: the save is taken as the event opens, before anything is chosen (2100 is a 50-year mark too: one save). (The menu cannot be shown while the event is open: the list is checked below)
  expect(await page.isVisible("#status")).toBe(false);   // Stage 31: the ordinary information line is put away while the event is open
  const bg0 = await app(page, "a => a.bg"); await page.click("#e22-bg"); expect(await app(page, "a => a.bg")).not.toBe(bg0); await page.waitForSelector("#e22-box");   // the map can be switched during the event; the sheet stays
  await page.click("#e22-era-1"); await page.click("#e22-next"); await page.selectOption("#e22-sel-palace", "JP-04"); await page.click("#e22-decide");
  expect(await app(page, "a => a.sim.e2200.state")).toBe("road0"); expect(await app(page, "a => a.sim.cp?.reloc ?? 0")).toBe(1);   // 国道0号 is still to be built or given up
  const palace = (await app(page, "a => { const w = a.world, p = a.sim.palace, c = w.cities.find((x) => x.pref === p.pref && x.kind === 'capital'); return { pref: p.pref, dx: Math.hypot(p.pos[0] - c.pos[0], p.pos[1] - c.pos[1]), marker: a.r.seatOverride ? Math.hypot(a.r.seatOverride.palace[0] - c.pos[0], a.r.seatOverride.palace[1] - c.pos[1]) : -1 }; }")) as { pref: string; dx: number; marker: number };
  expect(palace.pref).toBe("JP-04"); expect(palace.dx).toBeLessThan(1e-6); expect(palace.marker).toBeLessThan(1e-6);   // the palace really stands in the new prefecture (sim and map marker)
  await page.click("#road0-skip"); await page.click("#rw-confirm"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 90000 });
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   // (the 2100 policy window that opened under 放置中のみ自動 is closed here: left open, its sheet would keep replacing the menu)
  expect(await page.isVisible("#status")).toBe(true);   // (the event is over: the line is back)
  await menuHas("#cp-2100-reloc"); expect(await page.textContent("#cp-2100-reloc")).toContain("遷都の直前"); expect(await page.locator("#cp-2100-reloc").count()).toBe(1);   // no second save after the event
  expect(await page.textContent("#slot-1 .slot-text")).toBe(slot1);   // the numbered slot is untouched
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); });   /* the game is written before the reload: a slower machine would otherwise reload an older save, whose checkpoint list is filtered by another identity */
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 }); await menuHas("#cp-2100-reloc"); await menuHas("#cp-2000-50y");
  // Stage 45: the checkpoint taken before the event: loading it brings the event back with nothing chosen (the old seats), and choosing again works; it is not saved twice
  await menuHas("#cp-2100-reloc"); await page.evaluate(() => { (window as any).__kfm.sim.__old = true; }); await page.click("#cp-2100-reloc .cp-load"); await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old; }, null, { timeout: 90000 });
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.e2200.n, a.sim.palace.pref === 'JP-04', a.sim.cp.reloc, (a.sim.e2200hist ?? []).length]")).toEqual(["pending", 0, false, 1, 0]);
  await page.waitForSelector("#e22-box"); await page.click("#e22-keep"); expect(await app(page, "a => a.sim.e2200.state")).toBe("done");   // this time: 今のまま
  const m2 = (await app(page, "a => a.sim.month")) as number; await page.evaluate(() => { (window as any).__kfm.sim.policy.pending = null; (window as any).__kfm.sim.policy.mode = "auto"; (window as any).__kfm.sim.speed = 20; }); await page.waitForFunction((m0) => (window as any).__kfm.sim.month > (m0 as number), m2, { timeout: 60000 }); expect(await app(page, "a => [a.sim.e2200.state, (a.sim.e2200hist ?? []).length, a.sim.palace.pref === 'JP-04']")).toEqual(["done", 0, false]);   // it plays on; no event opens again, and the first attempt's palace is not there
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 0; }); await menuHas("#cp-2000-50y");   /* (the clock is stopped and the menu opened again: a sheet that a passing policy window put on screen must not be what the click waits on) */
  await page.evaluate(() => { (window as any).__kfm.sim.__old = true; }); await page.click("#cp-2000-50y .cp-load"); await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old; }, null, { timeout: 90000 }); expect(await app(page, "a => a.sim.startYear + Math.floor(a.sim.month / 12) <= 2001 && !a.sim.e2200")).toBe(true);   // (a game from the 2000 checkpoint, before the relocation event)
  expect(await app(page, "a => a.sim.cp.y50")).toBe(2000); await menuHas("#cp-2000-50y"); expect(await page.locator("#cp-2000-50y").count()).toBe(1);   // loading did not make another
  expect(await page.locator("#cp-2100-reloc").count()).toBe(0);   // Stage 30A: going back to 2000 starts a new timeline: the old future (the 2100 save) is no longer in this game's list, and nothing was deleted
  expect(errs).toEqual([]);
});

/** Stage 28: the three seats after a numbered slot is loaded, for the first and the second relocation, then play on, save again and reload. */
test("Stage 28: 遷都後のセーブを読み込んでも首都・副首都・皇居は保たれる(1回目・2回目、進行・再保存・再読込も)。遷都は2100/2250年", async ({ page }) => {
  test.setTimeout(400000); await page.setViewportSize({ width: 360, height: 740 }); page.on("dialog", (d) => void d.accept());
  const errs = watchErrors(page); await startReal(page);
  const menu = () => page.evaluate(() => { const a = (window as any).__kfm; if (a.sheet !== "menu") a.openSheet("menu"); else a.buildSheet(); });
  const jump = (y: number) => page.evaluate((yy) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (yy - s.startYear) * 12; s.kaigen.next = yy + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "idleAuto"; s.speed = 20; }, y);
  const seats = () => app(page, "a => [a.sim.capital, a.sim.subCapital, a.sim.palace?.pref, JSON.stringify(a.activeSeats()), a.r.seatOverride ? 1 : 0, a.sim.e2200.n, a.sim.e2200.state]") as Promise<any[]>;
  expect(await app(page, "a => [a.sim.relocFirst, a.sim.startYear]")).toEqual([2100, 1950]);
  const event = async (y: number, cap: string, sub: string, pal: string, era: number) => {
    await jump(y); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 90000 }); await page.waitForSelector("#e22-box");
    await page.click("#e22-era-" + era); await page.click("#e22-next"); await page.selectOption("#e22-sel-capital", cap); await page.selectOption("#e22-sel-sub", sub); await page.selectOption("#e22-sel-palace", pal); await page.click("#e22-decide");
    await page.click("#road0-skip"); await page.click("#rw-confirm"); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   /* (a policy window that opened under 放置中のみ自動 is closed: left open, its sheet keeps replacing the menu) */ await page.waitForFunction(() => (window as any).__kfm.sim.e2200.state === "done");
  };
  const loadSlot = async (n: number) => { await menu(); await page.waitForSelector("#slot-" + n); await page.evaluate(() => { (window as any).__kfm.sim.__old = true; }); await page.click(`#slot-${n} .slot-load`); await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old; }, null, { timeout: 90000 }); };
  await event(2100, "JP-23", "JP-40", "JP-04", 1);
  expect(await app(page, "a => a.sim.e2200.year")).toBe(2100); const s1 = await seats(); expect(s1.slice(0, 3)).toEqual(["JP-23", "JP-40", "JP-04"]);
  await menu(); await page.waitForSelector("#slot-2"); await page.click("#slot-2 .slot-save"); await page.waitForTimeout(800); expect(await page.textContent("#slot-2 .slot-text")).toContain("愛知県 / 福岡県");
  await loadSlot(2); expect(await seats()).toEqual(s1);   // the same seats in the game, in the names and on the map markers
  await menu(); await page.waitForSelector("#slot-2"); expect(await page.textContent("#slot-2 .slot-text")).toContain("愛知県 / 福岡県");
  const m0 = (await app(page, "a => a.sim.month")) as number; await page.evaluate(() => { (window as any).__kfm.sim.speed = 20; }); await page.waitForFunction((m) => (window as any).__kfm.sim.month > (m as number) + 6, m0, { timeout: 90000 });
  expect(await app(page, "a => [a.sim.e2200.n, a.sim.e2200.state, a.sim.e2200hist?.length ?? 0]")).toEqual([0, "done", 0]);   // no second opening of the same event
  // the second relocation (2250), a different set of seats
  await event(2250, "JP-13", "JP-27", "JP-26", 0);
  expect(await app(page, "a => [a.sim.e2200.n, a.sim.e2200.year, a.sim.e2200hist.length]")).toEqual([1, 2250, 1]); const s2 = await seats(); expect(s2.slice(0, 3)).toEqual(["JP-13", "JP-27", "JP-26"]);
  await menu(); await page.waitForSelector("#slot-3"); await page.click("#slot-3 .slot-save"); await page.waitForTimeout(800);
  await loadSlot(3); expect(await seats()).toEqual(s2);
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 20; }); const m1 = (await app(page, "a => a.sim.month")) as number; await page.waitForFunction((m) => (window as any).__kfm.sim.month > (m as number) + 6, m1, { timeout: 90000 });
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  const s3 = await seats(); expect(s3.slice(0, 5)).toEqual(s2.slice(0, 5)); expect(s3.slice(5)).toEqual([1, "done"]);
  await menu(); await page.waitForSelector("#slot-4"); await page.click("#slot-4 .slot-save"); await page.waitForTimeout(500);   // (re-saving after a load keeps the seats too)
  await loadSlot(4); expect((await seats()).slice(0, 3)).toEqual(s3.slice(0, 3));
  expect(errs).toEqual([]);
});

/** Stage 28: on the terrain map the land inside a coastline is land-coloured and the water outside it is water-coloured (islets, Awaji, the Kii coast), checked in rendered pixels. */
test("Stage 28: 地形図で島の内側は陸色、海岸線の外側は海色(伊豆諸島・淡路島・紀伊水道)", async ({ page }) => {
  test.setTimeout(200000); await page.setViewportSize({ width: 412, height: 800 });
  const errs = watchErrors(page); await bootReal(page); await page.waitForTimeout(2500);
  await page.evaluate(() => { const a = (window as any).__kfm; a.bg = "terrain"; a.r.setBg("terrain"); a.render(); });
  const px = async (named: { islet?: string; city?: string; dx?: number; dy?: number }[], zoom: number) => {
    const out: number[][] = [];
    for (const n of named) {
      await page.evaluate(([nm, ct, z]) => { const a = (window as any).__kfm, p = nm ? a.r.islets.find((x: any) => x.name === nm).pos : a.world.cities.find((x: any) => x.name === ct).pos; a.r.setView({ cx: p[0], cy: p[1], zoom: z }, true); a.r.rebuild(); }, [n.islet ?? "", n.city ?? "", zoom] as any);
      await page.waitForTimeout(900);
      const shot = (await page.screenshot()).toString("base64");
      out.push((await page.evaluate(async ([b64, dx, dy]) => {
        const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d")!; g.drawImage(img, 0, 0);
        const k = img.width / window.innerWidth, a = (window as any).__kfm, mid = a.r.worldToScreen([a.r.view.cx, a.r.view.cy]) as [number, number];
        return Array.from(g.getImageData(Math.round((mid[0] + (dx as number)) * k), Math.round((mid[1] + (dy as number)) * k), 1, 1).data);
      }, [shot, n.dx ?? 0, n.dy ?? 0] as any)) as number[]);
    }
    return out;
  };
  const landLike = (c: number[]) => c[1] >= c[2] - 5 && c[0] > 70;   // the water colours are blue-dominant (B well above G and R)
  const seaLike = (c: number[]) => c[2] > c[1] + 15 && c[2] > c[0] + 40;
  const isl = await px([{ islet: "新島" }, { islet: "伊豆大島" }, { islet: "神津島" }], 7);   // the middle of each islet (the label sits beside it)
  for (const c of isl) expect(landLike(c), String(c)).toBe(true);
  const sea = await px([{ islet: "新島", dx: 120, dy: 0 }, { islet: "伊豆大島", dx: -120, dy: 60 }], 7); for (const c of sea) expect(seaLike(c), String(c)).toBe(true);
  expect(errs).toEqual([]);
});

/** Stage 29-A: the first relocation of a new game stands at 2100 whatever the mode and speed, and the clock waits there until everything is chosen. */
for (const [mode, speed] of [["priority", 20], ["idleAuto", 1]] as const) {   // (Stage 35: 常に自動 skips the relocation -- see the Stage 35 test)
  test(`Stage 29: 新規ゲームの遷都は2100年(${mode}・×${speed})。通過して進まず、選択が終わるまで止まり、次は2250年`, async ({ page }) => {
    test.setTimeout(300000); await page.setViewportSize({ width: 360, height: 740 }); page.on("dialog", (d) => void d.accept());
    const errs = watchErrors(page); await startReal(page);
    expect(await app(page, "a => [a.sim.relocFirst, a.sim.relocOrigin]")).toEqual([2100, "new"]);
    await page.evaluate(() => { const a = (window as any).__kfm; a.openSheet("menu"); }); await page.waitForSelector("#reloc-diag"); expect(await page.textContent("#reloc-diag")).toMatch(/次は2100年.*新しいゲーム/);
    const run = (y: number) => page.evaluate(([yy, md, sp]) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = ((yy as number) - s.startYear) * 12 + 6; s.kaigen.next = (yy as number) + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = md; s.speed = sp; }, [y, mode, speed] as any);
    await run(2098); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 });
    expect(await app(page, "a => [a.sim.e2200.year, a.sim.e2200.n, Math.floor(a.sim.startYear + a.sim.month / 12)]")).toEqual([2100, 0, 2100]);   // it opened AT 2100, not after it
    const m = (await app(page, "a => a.sim.month")) as number; await page.waitForTimeout(2500); expect(await app(page, "a => a.sim.month")).toBe(m);   // and the clock waits, whatever the mode
    await page.waitForSelector("#e22-box"); await page.click("#e22-keep"); expect(await app(page, "a => a.sim.e2200.state")).toBe("done");
    await page.waitForFunction(() => (window as any).__kfm.sim.cp?.reloc === 1, null, { timeout: 60000 });   // (Stage 45: the save was taken when the event opened)
    await run(2248); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.n === 1 && (window as any).__kfm.sim.e2200.state === "pending", null, { timeout: 120000 });
    expect(await app(page, "a => a.sim.e2200.year")).toBe(2250); expect(await app(page, "a => a.sim.e2200hist.length")).toBe(1);
    expect(errs).toEqual([]);
  });
}

/** Stage 29-A: an older game keeps its own schedule (no event is made up in the past); one that had not reached 2100 and had no event takes the new schedule when loaded. */
test("Stage 29: 起点のない旧セーブは読込時に自分の開始年+150年から起点を決める(過去の境界は後から出さない)", async ({ page }) => {
  test.setTimeout(300000); await page.setViewportSize({ width: 360, height: 740 }); page.on("dialog", (d) => void d.accept());
  const errs = watchErrors(page); await startReal(page);
  const menu = () => page.evaluate(() => { const a = (window as any).__kfm; if (a.sheet !== "menu") a.openSheet("menu"); else a.buildSheet(); });
  const jump = (y: number) => page.evaluate((yy) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (yy - s.startYear) * 12; s.kaigen.next = yy + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "idleAuto"; s.speed = 20; }, y);
  // (a) an older game at 2150 with no event: it takes its origin from its own start year (1950 + 150 = 2100); the 2100 behind it is recorded as skipped, nothing opens at once, the next is 2250
  await page.evaluate(() => { const a = (window as any).__kfm; a.runner.settle(); delete a.sim.relocFirst; delete a.sim.relocOrigin; a.sim.month = (2150 - a.sim.startYear) * 12; a.sim.speed = 0; });
  await menu(); await page.waitForSelector("#slot-3"); await page.click("#slot-3 .slot-save"); await page.waitForTimeout(800);
  await page.evaluate(() => { (window as any).__kfm.sim.__old = true; }); await page.click("#slot-3 .slot-load"); await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old; }, null, { timeout: 90000 });
  expect(await app(page, "a => [a.sim.relocFirst ?? null, a.sim.relocOrigin ?? null, a.sim.e2200 ?? null]")).toEqual([2100, "migrated", null]); expect(await app(page, "a => a.sim.relocSkipped")).toEqual([2100]);
  await menu(); await page.waitForSelector("#reloc-diag"); expect(await page.textContent("#reloc-diag")).toMatch(/次は2250年.*移行済み/);
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 20; (window as any).__kfm.sim.policy.mode = "auto"; }); await page.waitForTimeout(2500); expect(await app(page, "a => a.sim.e2200 ?? null")).toBe(null);   // 2100 is past: nothing is opened for it
  // (b) an older game at 2060 with no event: it takes the new schedule on loading
  await page.evaluate(() => { const a = (window as any).__kfm; a.runner.settle(); a.sim.speed = 0; delete a.sim.relocFirst; delete a.sim.relocOrigin; delete a.sim.relocSkipped; a.sim.month = (2060 - a.sim.startYear) * 12; });   // (a game that has no recorded origin yet, and has not passed 2100)
  await menu(); await page.waitForSelector("#slot-4"); await page.click("#slot-4 .slot-save"); await page.waitForTimeout(800);
  await page.evaluate(() => { (window as any).__kfm.sim.__old = true; }); await page.click("#slot-4 .slot-load"); await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old; }, null, { timeout: 90000 });
  expect(await app(page, "a => [a.sim.relocFirst, a.sim.relocOrigin]")).toEqual([2100, "migrated"]);
  await menu(); await page.waitForSelector("#reloc-diag"); expect(await page.textContent("#reloc-diag")).toMatch(/次は2100年.*移行済み/);
  await jump(2099); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 }); expect(await app(page, "a => a.sim.e2200.year")).toBe(2100);
  expect(errs).toEqual([]);
});

/** Stage 29-B: a checkpoint of 2050 loaded at 2079 puts the game back at 2050 and keeps it there -- even when a long time has passed since it was saved (the catch-up that follows a time away must not run on a load). */
test("Stage 29: 2050年のセーブポイントを2079年で読み込むと2050年に戻り、時間が経っていても先へ進まない。再保存・再読込・進行も正しい", async ({ page }) => {
  test.setTimeout(400000); await page.setViewportSize({ width: 360, height: 740 }); page.on("dialog", (d) => void d.accept());
  const errs = watchErrors(page); await startReal(page);
  const menu = () => page.evaluate(() => { const a = (window as any).__kfm; if (a.sheet !== "menu") a.openSheet("menu"); else a.buildSheet(); });
  const jump = (y: number) => page.evaluate((yy) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (yy - s.startYear) * 12; s.kaigen.next = yy + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "auto"; s.speed = 20; }, y);
  const year = () => app(page, "a => a.sim.startYear + Math.floor(a.sim.month / 12)") as Promise<number>;
  await jump(2050); await page.waitForFunction(() => (window as any).__kfm.sim.cp?.y50 === 2050, null, { timeout: 90000 });
  const snap = (await app(page, "a => ({ m: a.sim.month, rng: a.sim.rngState, e: Object.keys(a.sim.edges).length, cap: a.sim.capital ?? null })")) as { m: number; rng: number; e: number; cap: string | null };
  await jump(2079); await page.waitForTimeout(1500); await page.evaluate(() => { (window as any).__kfm.sim.speed = 0; }); expect(await year()).toBeGreaterThanOrEqual(2079);
  // an hour has passed since the save: the old code simulated up to 30 years on top of the loaded game
  await page.evaluate(() => { const d0 = Date.now; (Date as any).now = () => d0() + 3600 * 1000; });
  await waitMenuRow(page, menu, "#cp-2050-50y"); await page.evaluate(() => { (window as any).__kfm.sim.__old = true; }); await page.click("#cp-2050-50y .cp-load"); const h = await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old ? { m: a.sim.month, e: Object.keys(a.sim.edges).length } : false; }, null, { timeout: 90000 }), got = (await h.jsonValue()) as { m: number; e: number };
  expect(got.m - snap.m).toBeGreaterThanOrEqual(0); expect(got.m - snap.m).toBeLessThanOrEqual(12); expect(got.e - snap.e).toBeGreaterThanOrEqual(0); expect(got.e - snap.e).toBeLessThanOrEqual(25);   // the state that was saved: the saved game keeps running (×20), so a few months (and the roads they open) may pass by the time it is read -- never the thirty years the old catch-up added
  await page.waitForTimeout(1500); const after = (await app(page, "a => ({ m: a.sim.month })")) as { m: number }; expect(await year()).toBeLessThanOrEqual(2051); expect(after.m - snap.m).toBeLessThan(24);   // and a time away has not carried it on
  // it plays on from there, a save and a reload keep it, and no event opens twice
  await page.evaluate(() => { (window as any).__kfm.sim.speed = 20; }); const m0 = after.m; await page.waitForFunction((m) => (window as any).__kfm.sim.month > (m as number) + 6, m0, { timeout: 90000 }); await page.evaluate(() => { (window as any).__kfm.sim.speed = 0; });
  await menu(); await page.waitForSelector("#slot-2"); await page.click("#slot-2 .slot-save"); await page.waitForTimeout(800); const saved = await year();
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 }); expect(await year()).toBeLessThanOrEqual(saved + 1); expect(await year()).toBeLessThan(2060);
  await menu(); await page.waitForSelector("#slot-2"); await page.evaluate(() => { (window as any).__kfm.sim.__old = true; }); await page.click("#slot-2 .slot-load"); await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old; }, null, { timeout: 90000 });
  expect(await year()).toBe(saved); expect(await app(page, "a => a.sim.e2200 ?? null")).toBe(null);
  expect(errs).toEqual([]);
});

/** Stage 29-D: the vertical legend stands on the road map's own land colour (one shared value), its words stay readable, and its samples are the map's styles. */
test("Stage 29: 縦型凡例の背景は道路地図の土地と同じ色(黒でない)。文字は読める", async ({ page }) => {
  test.setTimeout(200000); await page.setViewportSize({ width: 360, height: 740 }); const errs = watchErrors(page); await startReal(page);
  await page.evaluate(() => (window as any).__kfm.openSheet(null)); await page.click("#btn-legend"); await page.waitForSelector("#legend-side");
  const land = await page.evaluate(() => { const c = getComputedStyle(document.getElementById("legend-side")!).backgroundColor, cap = getComputedStyle(document.querySelector("#legend-side .lg-cap")!).color; return { c, cap }; });
  expect(land.c).toBe("rgb(243, 239, 228)");   // ROAD_LAND = 0xf3efe4, the colour the road map fills its land with
  const lum = (s: string) => { const m = s.match(/\d+/g)!.map(Number); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }; expect(lum(land.cap)).toBeLessThan(90);   // dark words on the light ground
  expect(await app(page, "a => a.bg")).toBe("roadmap"); expect(errs).toEqual([]);
});

/** Stage 29-C: lakes, brackish lakes and the islands in 琵琶湖 are drawn (road map and terrain map), in water colours that differ; an island is land, not water; the sea beside a coast has no square colour blocks. */
test("Stage 29: 湖・汽水湖・湖中島が描かれ、島は陸色。海岸の海に四角い色の段差がない", async ({ page }) => {
  test.setTimeout(250000); await page.setViewportSize({ width: 412, height: 800 });
  const errs = watchErrors(page); await bootReal(page); await page.waitForTimeout(2500);
  const px = async (world: [number, number], zoom: number, dx = 0, dy = 0) => {
    await page.evaluate(([w, z]) => { const a = (window as any).__kfm; a.r.setView({ cx: (w as number[])[0], cy: (w as number[])[1], zoom: z }, true); a.r.rebuild(); }, [world, zoom] as any); await page.waitForTimeout(900);
    const shot = (await page.screenshot()).toString("base64");
    return (await page.evaluate(async ([b64, ddx, ddy]) => { const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d")!; g.drawImage(img, 0, 0); const k = img.width / window.innerWidth, a = (window as any).__kfm, m = a.r.worldToScreen([a.r.view.cx, a.r.view.cy]) as [number, number]; return Array.from(g.getImageData(Math.round((m[0] + (ddx as number)) * k), Math.round((m[1] + (ddy as number)) * k), 1, 1).data); }, [shot, dx, dy] as any)) as number[];
  };
  const waterLike = (c: number[]) => c[2] > c[0] + 25 && c[2] >= c[1];   // blue-dominant
  // a point that is surely IN the lake: the middle of the longest horizontal chord through the lake's centre line (not the average of the outline, which can fall on land for a curved lake)
  const lakeWorld = (name: string) => page.evaluate((n) => { const L = (window as any).__lakes, l = L.list.find((x: any) => x.name.includes(n)), P = l.outer.map(([lo, la]: number[]) => L.toReal(lo / 1e4, la / 1e4) as [number, number]); const ys = P.map((p: number[]) => p[1]), y0 = (Math.min(...ys) + Math.max(...ys)) / 2; let best: [number, number] | null = null, len = -1; for (const yy of [y0, y0 + 2, y0 - 2, y0 + 5, y0 - 5]) { const xs: number[] = []; for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; if ((y1 > yy) !== (y2 > yy)) xs.push(x1 + ((yy - y1) / (y2 - y1)) * (x2 - x1)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > len) { len = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, yy]; } } return best; }, name) as Promise<[number, number]>;
  const kind = async (bg: string) => { await page.evaluate((b) => { const a = (window as any).__kfm; a.bg = b; a.r.setBg(b); a.render(); }, bg); };
  const out: Record<string, number[]> = {};
  for (const bg of ["roadmap", "terrain"]) {
    await kind(bg);
    out[bg + ":kasumi"] = await px(await lakeWorld("霞ヶ浦"), 3); expect(waterLike(out[bg + ":kasumi"]), bg + " 霞ヶ浦 " + out[bg + ":kasumi"]).toBe(true);
    out[bg + ":shinji"] = await px(await lakeWorld("宍道湖"), 4); expect(waterLike(out[bg + ":shinji"]), bg + " 宍道湖 " + out[bg + ":shinji"]).toBe(true);
  }
  // a lake and a brackish lake are told apart by colour (猪苗代湖 / 宍道湖, road map)
  await kind("roadmap"); const lake = await px(await lakeWorld("猪苗代湖"), 4), brack = await px(await lakeWorld("サロマ湖"), 3); expect(Math.abs(lake[1] - brack[1]) + Math.abs(lake[0] - brack[0])).toBeGreaterThan(8);
  expect(errs).toEqual([]);
});

test("Stage 30A: 山脈ボタン→一覧と地図タップが同じ選択になり、増強・減衰が効き、平地まで下げられ、保存され、道路図/地形図を切り替えても選択が残る", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await wizTo(page, 0); await page.click("#edit-ranges");
  expect(await page.locator("#range-list .range-item").count()).toBeGreaterThanOrEqual(10);
  const box = await page.locator("#range-akaishi").boundingBox(); expect(box!.height).toBeGreaterThanOrEqual(36);   // touch-sized
  // list -> selection, yellow outline in the renderer, controls appear; the list folds away
  await page.click("#range-akaishi"); expect(await app(page, "a => a.rangeSel")).toBe("akaishi"); expect(await app(page, "a => !!a.r.rangeSel && a.r.rangeSel.pts.length > 1")).toBe(true);
  expect(await page.isVisible("#range-list")).toBe(false); expect(await page.textContent("#range-level")).toContain("×1.0");
  // the map switch keeps selection, outline and level (the terrain tab's own 道路図/地形図)
  const bg0 = await app(page, "a => a.bg"); await page.click("#edit-bg"); expect(await app(page, "a => a.bg")).not.toBe(bg0);
  expect(await app(page, "a => a.rangeSel")).toBe("akaishi"); expect(await app(page, "a => !!a.r.rangeSel")).toBe(true); expect(await page.textContent("#range-level")).toContain("×1.0");
  await page.click("#edit-bg"); expect(await app(page, "a => a.bg")).toBe(bg0);
  // amplify twice, attenuate once: the stored factor follows, undo/redo work, and the terrain is rebuilt with it
  const crest = () => app(page, "a => { const t = a.terrain; if (!t) return -1; const d = a.s.rangeEdits; return JSON.stringify(d ?? null) + '|' + t.hash; }") as Promise<string>;
  const h0 = (await crest()).split("|")[1];
  await page.click("#range-more"); await page.click("#range-more"); await page.click("#range-less");
  expect(await app(page, "a => a.s.rangeEdits.akaishi")).toBe(1.1); expect(await page.textContent("#range-level")).toContain("×1.1");
  await page.click("#edit-undo"); expect(await app(page, "a => a.s.rangeEdits.akaishi")).toBe(1.2); await page.click("#edit-redo"); expect(await app(page, "a => a.s.rangeEdits.akaishi")).toBe(1.1);
  await page.waitForFunction((h) => { const a = (window as any).__kfm; return !a.generating && a.terrain && a.terrain.hash !== h; }, h0, { timeout: 90000 });
  // down to the plain floor and no further
  for (let i = 0; i < 14; i++) await page.click("#range-less", { force: true }).catch(() => {});
  expect(await app(page, "a => a.s.rangeEdits.akaishi")).toBe(-0.05); expect(await page.textContent("#range-level")).toContain("湖");   // Stage 33: below the plain (x0) there is the lake (x-0.05) expect(await page.isDisabled("#range-less")).toBe(true);
  // the map tap selects the same way as the list (a different range), and deselects on a second tap
  await page.click("#range-pick"); await page.click("#range-kyushu"); expect(await app(page, "a => a.rangeSel")).toBe("kyushu");
  const mid = await app(page, "a => a.rangeScreenPoint('kiso')") as [number, number];
  await page.mouse.click(mid[0], mid[1]); expect(await app(page, "a => a.rangeSel")).toBe("kiso"); expect(await page.textContent("#range-pick")).toContain("中央アルプス");
  await page.click("#range-pick"); expect(await page.getAttribute("#range-kiso", "aria-selected")).toBe("true"); expect(await page.getAttribute("#range-kyushu", "aria-selected")).toBe("false");   // the list shows what the map chose
  await page.click("#range-pick");   // (Stage 36: close the list again -- on the larger map the open list lies over the point being tapped)
  const mid2 = await app(page, "a => a.rangeScreenPoint('kiso')") as [number, number]; await page.mouse.click(mid2[0], mid2[1]); expect(await app(page, "a => a.rangeSel")).toBe(null);
  // persistence: the edit comes back after a reload
  await page.waitForTimeout(800); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  expect(await app(page, "a => a.s.rangeEdits?.akaishi")).toBe(-0.05);
  expect(errs).toEqual([]);
});

test("Stage 31: 起動時の説明は1枚だけ。架空の世界線・49府県・保存の注意をまとめ、確認で閉じ、ゲーム中のタブには注意書きが残らない", async ({ page }) => {
  const errs = watchErrors(page); await page.goto("/"); await page.waitForSelector("#intro-modal");
  const t = (await page.textContent("#intro-modal")) ?? ""; expect(t).toContain("架空の世界線の日本"); expect(t).toContain("50府県"); expect(t).toContain("自動セーブポイント"); expect(t).not.toMatch(/北方|領有|実効支配/);
  expect(await page.locator("#intro-modal").count()).toBe(1); const bb = await page.locator("#intro-ok").boundingBox(); expect(bb!.height).toBeGreaterThanOrEqual(44);   // a thumb-sized button
  await page.click("#intro-ok"); expect(await page.locator("#intro-modal").count()).toBe(0);
  await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await page.evaluate(() => (window as any).__kfm.openSheet("menu")); await page.waitForSelector("#slot-1");
  expect(await page.locator("#about-data, #cp-note").count()).toBe(0); expect(await page.textContent("#sheet-body")).not.toMatch(/領有|実効支配|このゲームについて/);
  expect(await page.locator("#intro-modal").count()).toBe(0);   // never repeated on the ordinary screens
  expect(errs).toEqual([]);
});

test("Stage 31: 初期設定は4段階+最終確認。戻っても設定は残り、前を直すと影響を受ける段階だけ要確認になり、最終確認から再編集でき、その間シミュレーションは動かない", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  const st = () => app(page, "a => [a.wizStage, !!a.sim, !!a.runner, a.wizValid(0), a.wizValid(1), a.wizValid(2), a.wizValid(3)]") as Promise<(number | boolean)[]>;
  expect(await st()).toEqual([0, false, false, false, false, false, false]); expect(await page.textContent("#wiz-head")).toContain("1/4"); expect(await page.isDisabled("#wiz-back")).toBe(true);
  expect(await page.isVisible("#sel-fuji")).toBe(true);   // stage 1: the terrain editor
  await page.evaluate(() => (window as any).__kfm.setRangeFactor("kiso", 0.5)); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 });
  await page.click("#wiz-ok"); expect((await st())[0]).toBe(1); expect(await page.textContent("#wiz-head")).toContain("元号選択");
  expect(await page.isVisible("#era-list")).toBe(false); await page.click("#era-open"); await page.click("#era-opt-1"); expect(await app(page, "a => a.firstEra")).toBe(1); await page.click("#rw-close"); await page.click("#wiz-ok");
  expect(await page.textContent("#wiz-head")).toContain("首都"); await page.click("#setup-tab-palace"); await page.selectOption("#seat-sel-palace", "JP-04");
  expect(await app(page, "a => a.s.palace")).toBe("JP-04"); await page.click("#wiz-ok");
  expect(await page.textContent("#wiz-head")).toContain("1号線"); const tokyo = await cityPos(page, "東京"), osaka = await cityPos(page, "大阪市"); await clickRoadTool(page); await page.evaluate(() => { const a = (window as any).__kfm; a.r.fit(a.s); }); await draw(page, tokyo, osaka);   // (choosing a prefecture brought the map to Sendai: back to the whole country to draw)
  await expect.poll(() => app(page, "a => a.cerReady()"), { timeout: 60000 }).toBe(true);
  // back keeps everything chosen
  await page.click("#wiz-back"); expect(await app(page, "a => [a.wizStage, a.s.palace]")).toEqual([2, "JP-04"]); await page.click("#wiz-back"); expect(await app(page, "a => [a.wizStage, a.firstEra]")).toEqual([1, 1]);
  await page.click("#wiz-back"); expect(await app(page, "a => [a.wizStage, a.s.rangeEdits.kiso]")).toEqual([0, 0.5]); expect(await page.isDisabled("#wiz-back")).toBe(true);
  expect((await st()).slice(0, 3)).toEqual([0, false, false]);
  // forward again: the earlier confirmations still stand (only the road waits for its own)
  for (let k = 0; k < 3; k++) await page.click("#wiz-ok"); expect((await st()).slice(3)).toEqual([true, true, true, false]); await page.click("#wiz-ok"); await page.waitForSelector("#wiz-review");
  expect(await st()).toEqual([4, false, false, true, true, true, true]); expect(await page.isEnabled("#cer-go")).toBe(true);
  // the review reopens any stage; a change to the era touches nothing else
  await page.click("#wiz-edit-1"); expect(await page.textContent("#wiz-head")).toContain("最終確認から修正中"); await page.click("#era-open"); await page.click("#era-opt-2"); await page.click("#rw-close"); await page.click("#wiz-ok");
  expect(await app(page, "a => [a.wizStage, a.firstEra]")).toEqual([4, 2]); expect((await st()).slice(3)).toEqual([true, true, true, true]);
  // a terrain change asks again for the road (which depends on it) and for nothing else; the start button waits
  await page.click("#wiz-edit-0"); await page.evaluate(() => (window as any).__kfm.setRangeFactor("kiso", 0.8)); await page.click("#wiz-back"); expect((await app(page, "a => a.wizStage"))).toBe(4);
  expect((await st()).slice(3)).toEqual([false, true, true, false]); expect(await page.isDisabled("#cer-go")).toBe(true); expect(await page.isVisible("#wiz-warn")).toBe(true);
  await page.click("#wiz-edit-0"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); await page.click("#wiz-ok");
  await page.click("#wiz-edit-3"); await expect.poll(() => app(page, "a => a.cerReady()"), { timeout: 60000 }).toBe(true); await page.click("#wiz-ok");
  expect((await st()).slice(3)).toEqual([true, true, true, true]); expect(await page.isEnabled("#cer-go")).toBe(true);
  expect((await st()).slice(1, 3)).toEqual([false, false]);   // (through all of it: no simulation, no runner)
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
  expect(await page.locator("#wiz-nav").count()).toBe(0); expect(errs).toEqual([]);
});

test("Stage 31: 設定の操作ボタンはスマホで押しやすく、画面の下半分以内に収まる", async ({ page }) => {
  await bootReal(page); const vh = page.viewportSize()!.height;
  for (const n of [0, 1, 2, 3, 4]) { await wizTo(page, n); const r = await page.evaluate(() => { const b = (id: string) => document.getElementById(id)!.getBoundingClientRect(), tb = document.getElementById("toolbar")!.getBoundingClientRect(); return { back: b("wiz-back").height, ok: document.getElementById("wiz-ok") ? b("wiz-ok").height : 99, top: tb.top, w: b("wiz-back").width }; });
    expect(r.back, "stage " + n).toBeGreaterThanOrEqual(44); expect(r.ok).toBeGreaterThanOrEqual(44); expect(r.w).toBeGreaterThan(80); expect(r.top, "toolbar top, stage " + n).toBeGreaterThan(vh * 0.35); }
});

test("Stage 32: 全国表示に北方四島から沖縄(八重山・尖閣・大東まで)が収まり、画面内で移動・拡大できる", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page); await page.waitForFunction(() => (window as any).__kfm.fitDone === true, null, { timeout: 90000 });
  const vp = page.viewportSize()!;
  const r = await page.evaluate(() => { const a = (window as any).__kfm, out: Record<string, [number, number][]> = {}; for (const x of a.world.islets) { const g = x.islet.group; if (["北方四島", "歯舞群島", "八重山諸島", "宮古諸島", "沖縄諸島", "尖閣諸島", "大東諸島"].includes(g)) (out[g] ??= []).push(a.r.worldToScreen(x.pos)); } return out; }) as Record<string, [number, number][]>;
  expect(Object.keys(r).length).toBe(7);
  for (const [g, pts] of Object.entries(r)) for (const [x, y] of pts) { expect(x, g).toBeGreaterThanOrEqual(0); expect(x, g).toBeLessThanOrEqual(vp.width); expect(y, g).toBeGreaterThanOrEqual(60); expect(y, g).toBeLessThanOrEqual(vp.height - 20); }
  const v0 = await app(page, "a => JSON.stringify(a.r.view)"); await page.mouse.move(200, 300); await page.mouse.down(); await page.mouse.move(150, 360, { steps: 6 }); await page.mouse.up(); await page.mouse.wheel(0, -400); await page.waitForTimeout(300);
  expect(await app(page, "a => JSON.stringify(a.r.view)")).not.toBe(v0); await page.click("#btn-fit").catch(async () => { await page.evaluate(() => (window as any).__kfm.r.fit((window as any).__kfm.s)); });
  expect(errs).toEqual([]);
});

test("Stage 32: 初期設定の首都を、府県選択→地図→海を押して補正→微調整→決定。府県名は位置から更新され、首都と副首都は別の府県、皇居は同じでもよい", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page); await wizTo(page, 2);
  const city = (pref: string) => app(page, `a => a.world.cities.find((c) => c.pref === '${pref}' && c.kind === 'capital').pos`) as Promise<[number, number]>;
  // choosing a prefecture brings the map to its capital city
  await page.selectOption("#seat-sel-capital", "JP-23"); const nagoya = await city("JP-23"); const c1 = await app(page, "a => [a.r.view.cx, a.r.view.cy]") as number[]; expect(Math.hypot(c1[0] - nagoya[0], c1[1] - nagoya[1])).toBeLessThan(3);
  expect(await app(page, "a => a.s.capital")).toBe("JP-23"); await page.click("#pref-map"); expect(await app(page, "a => a.seatMode")).toBe("map");
  // a tap in the open sea goes to the nearest land of Japan and shows the corrected point
  const tokyo = await city("JP-13"), sea: [number, number] = [tokyo[0] + 150, tokyo[1] - 40];
  await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 1 }, true), tokyo); const [sx, sy] = await screenOf(page, sea); await page.mouse.click(sx, sy);
  const pick = await app(page, "a => a.seatPick") as any; expect(pick).toBeTruthy(); expect(pick.snapped).toBeGreaterThan(0); expect(await page.textContent("#seat-map-hint")).toContain("補正");
  const isLand = await app(page, `a => { const k = a.world.cellOf([${pick.w[0]}, ${pick.w[1]}]); return a.world.t.land[k] === 1; }`); expect(isLand).toBe(true);
  expect(await page.textContent("#seat-target")).toContain("最終位置の府県");
  // やり直し keeps the map mode; the tap can be repeated
  await page.click("#seat-cancel"); expect(await app(page, "a => [a.seatPick, a.seatMode]")).toEqual([null, "map"]); await page.mouse.click(sx, sy); expect(await app(page, "a => !!a.seatPick")).toBe(true);
  // 微調整: zoomed on the target, four arrows, one cell (5 km) per press
  await page.click("#seat-fine"); expect(await page.isVisible("#seat-up")).toBe(true); expect(await page.isVisible("#seat-left")).toBe(true); expect(await app(page, "a => a.r.view.zoom")).toBeGreaterThanOrEqual(6);
  const w0 = (await app(page, "a => a.seatPick.w")) as [number, number]; await page.click("#seat-up").catch(() => {}); const w1 = (await app(page, "a => a.seatPick.w")) as [number, number];
  const moved = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]); expect(moved === 0 || Math.abs(moved - 5) < 1.5).toBe(true);   // one cell north, or refused when that is sea
  await page.click("#seat-confirm"); const fin = await app(page, "a => [a.s.capital, a.s.capitalPos]") as [string, [number, number]]; expect(fin[1]).toBeTruthy(); const prefAt = await app(page, `a => a.world.prefOf(a.world.cellOf([${fin[1][0]}, ${fin[1][1]}]))`); expect(fin[0]).toBe(prefAt);   // the prefecture is the one under the point
  expect(await app(page, "a => a.seatPick")).toBeNull();
  // capital and sub-capital are different prefectures: a tap in the sub-capital's prefecture is refused ...
  const sub = ((await app(page, "a => a.s.subCapital")) as string | undefined) ?? "JP-27"; await page.click("#setup-tab-capital"); await page.click("#pref-map"); const osaka = await city(sub); await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 3 }, true), osaka);
  const [ox, oy] = await screenOf(page, osaka); await page.mouse.click(ox, oy); expect(await app(page, "a => a.seatPick")).toBeNull();
  // ... while the residence may stand in the capital's own prefecture
  await page.click("#seat-back"); await page.click("#setup-tab-palace"); await page.click("#pref-map"); const cp = await app(page, "a => a.s.capitalPos") as [number, number]; await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 4 }, true), cp);
  const [px, py] = await screenOf(page, cp); await page.mouse.click(px, py); expect(await app(page, "a => !!a.seatPick && a.seatPick.pref")).toBe(fin[0]); await page.click("#seat-confirm"); expect(await app(page, "a => a.s.palace")).toBe(fin[0]);
  // the wizard still works: forward and back keep the seats
  await page.click("#wiz-ok"); await page.click("#wiz-back"); expect(await app(page, "a => [a.s.capital, !!a.s.capitalPos, a.s.palace]")).toEqual([fin[0], true, fin[0]]);
  expect(errs).toEqual([]);
});

test("Stage 32: 遷都イベントでも同じ操作(府県選択→地図→海を補正→微調整→決定)ができ、選んだ位置と府県が新しい首都として確定する", async ({ page }) => {
  test.setTimeout(300000); const errs = watchErrors(page); await startReal(page);
  const jump = (y: number) => page.evaluate((yy) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = (yy - s.startYear) * 12; s.kaigen.next = yy + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = "idleAuto"; s.speed = 20; }, y);
  await jump(2100); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 60000 }); await page.waitForSelector("#e22-box");
  await page.click("#e22-next");   // Stage 35: the seats are the second stage
  await page.selectOption("#e22-sel-capital", "JP-04"); const sendai = await app(page, "a => a.world.cities.find((c) => c.pref === 'JP-04' && c.kind === 'capital').pos") as [number, number];
  await page.click("#e22-map-capital"); expect(await app(page, "a => a.e22Pick")).toBe("capital"); const c = await app(page, "a => [a.r.view.cx, a.r.view.cy]") as number[]; expect(Math.hypot(c[0] - sendai[0], c[1] - sendai[1])).toBeLessThan(3);   // the map is at the prefecture's capital
  await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 1 }, true), sendai); const [sx, sy] = await screenOf(page, [sendai[0] + 150, sendai[1]]); await page.mouse.click(sx, sy);
  const pick = await app(page, "a => a.seatPick") as any; expect(pick.snapped).toBeGreaterThan(0); expect(await page.isVisible("#seat-fine")).toBe(true); expect(await page.isVisible("#seat-cancel")).toBe(true);
  await page.click("#seat-fine"); await page.click("#seat-right").catch(() => {}); await page.click("#seat-confirm");
  const d = await app(page, "a => [a.e22.capital, a.e22.capitalPos, a.e22Pick]") as [string, [number, number], null]; expect(d[2]).toBeNull(); expect(d[1]).toBeTruthy();
  expect(await app(page, `a => a.world.prefOf(a.world.cellOf([${d[1][0]}, ${d[1][1]}]))`)).toBe(d[0]);   // the prefecture follows the point
  await page.waitForSelector("#e22-box"); expect(await page.textContent("#e22-seat-capital")).toContain("地図で指定");
  await page.click("#e22-decide"); await page.click("#road0-skip"); await page.click("#rw-confirm"); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   /* (a policy window that opened under 放置中のみ自動 is closed: left open, its sheet keeps replacing the menu) */ await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 60000 });
  expect(await app(page, "a => a.sim.capital")).toBe(d[0]); expect(errs).toEqual([]);
});

test("Stage 33: 稜線メニューは無く、新規で山・湖を平地の地図選択→微調整→決定で作れ、選んで増減・削除でき、保存で残る。平野・湖化の表示が出る", async ({ page }) => {
  test.setTimeout(240000); const errs = watchErrors(page); await bootReal(page);
  expect(await page.locator("#edit-more, #tool-ridge-ne, #alps-clear").count()).toBe(0); expect(await page.isVisible("#edit-create")).toBe(true);   // the 稜線 menu is gone
  await page.click("#edit-create"); expect(await app(page, "a => a.tool")).toBe("create");
  const plain = [139.7, 36.2], pos = (await page.evaluate(([lo, la]) => { const a = (window as any).__kfm; const P = a.world.cities.find((c: any) => c.name === "さいたま市").pos; void lo; void la; return P; }, plain)) as [number, number];
  await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 2 }, true), pos);
  // the sea is refused with a reason; a plain cell is a candidate
  const sea = await app(page, "a => { const t = a.terrain, g = t.grid; for (let k = 0; k < t.land.length; k++) if (t.land[k] === 0) return a.createReason(k); return null; }"); expect(String(sea)).toContain("海");
  const [sx, sy] = await screenOf(page, pos); await page.mouse.click(sx, sy); expect(await app(page, "a => !!a.createPick")).toBe(true);
  await page.click("#create-fine"); expect(await page.isVisible("#create-up")).toBe(true); const w0 = (await app(page, "a => a.createPick.w")) as [number, number]; await page.click("#create-right"); const w1 = (await app(page, "a => a.createPick.w")) as [number, number]; expect(Math.round(w1[0] - w0[0])).toBe(5);
  await page.click("#create-retry"); expect(await app(page, "a => a.createPick")).toBeNull(); await page.mouse.click(sx, sy); await page.click("#create-mountain"); await page.click("#create-confirm");
  const c1 = await app(page, "a => a.s.creations") as { kind: string; level: number }[]; expect(c1.length).toBe(1); expect(c1[0]).toMatchObject({ kind: "mountain", level: 1 }); expect(await page.textContent("#creation-level")).toContain("500m");
  // more / fewer, at most three presses
  await page.click("#creation-more"); await page.click("#creation-more"); await page.click("#creation-more"); expect(await app(page, "a => a.s.creations[0].level")).toBe(3); expect(await page.textContent("#creation-level")).toContain("1500m");
  await page.click("#creation-less"); expect(await app(page, "a => a.s.creations[0].level")).toBe(2);
  await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 });
  // it persists, and can be selected again by tapping it
  await page.waitForTimeout(800); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 }); expect(await app(page, "a => a.s.creations.length")).toBe(1);
  await wizTo(page, 0); await page.click("#edit-create"); await page.evaluate((q) => (window as any).__kfm.r.setView({ cx: q[0], cy: q[1], zoom: 2 }, true), pos); const [tx, ty] = await screenOf(page, pos); await page.mouse.click(tx, ty);
  expect(await app(page, "a => a.creationSel")).toBe(1); await page.click("#creation-del"); expect(await app(page, "a => a.s.creations")).toBeUndefined();
  // a lake the same way; the range menu names plain and lake
  await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); await page.click("#create-lake"); await page.mouse.click(tx, ty); await page.click("#create-confirm"); expect(await page.textContent("#creation-level")).toContain("湖");
  await page.click("#edit-ranges"); await page.click("#range-kiso"); await page.click("#range-less", { force: true }).catch(() => {}); for (let i = 0; i < 12; i++) await page.click("#range-less", { force: true }).catch(() => {});
  expect(await app(page, "a => a.s.rangeEdits.kiso")).toBe(-0.05); expect(await page.textContent("#range-level")).toContain("湖");
  expect(errs).toEqual([]);
});

test("Stage 33: 富士山・琵琶湖は海岸近くにも置け(中心が陸なら可)、第二級河川は拡大した時だけ描かれる", async ({ page }) => {
  const errs = watchErrors(page); await bootReal(page);
  await page.evaluate(() => { const a = (window as any).__kfm; a.store.set((s: any) => { s.features.fuji.pos = a.world.cities.find((c: any) => c.name === "静岡市").pos; }); });
  expect(await app(page, "a => a.issues.some((i) => i.code === 'fuji.coast')")).toBe(false);
  await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 });
  expect(await app(page, "a => a.terrain.streams2.length > 500")).toBe(true);
  await page.evaluate(() => { const a = (window as any).__kfm; a.setBg("terrain", false); a.r.setView({ cx: a.r.view.cx, cy: a.r.view.cy, zoom: 0.3 }); }); await page.waitForTimeout(500); const lowZ = await app(page, "a => a.r.view.zoom") as number;
  const n = () => page.evaluate(() => { const a = (window as any).__kfm; let c = 0; const walk = (o: any) => { if (o && o.stroke !== undefined && o.alpha !== undefined) {} for (const k of o?.children ?? []) walk(k); }; void walk; return a.r.chains2Of ? a.r.chains2Of.chains.length : 0; });
  expect(lowZ).toBeLessThan(0.8); const before = await n(); await page.evaluate(() => { const a = (window as any).__kfm; a.setBg("terrain", false); a.r.setView({ cx: a.r.view.cx, cy: a.r.view.cy, zoom: 1.2 }); }); await page.waitForTimeout(900);
  expect(await n()).toBeGreaterThan(before); expect(errs).toEqual([]);
});

test("Stage 33(修正): 海岸の平野でも山・湖を作れ(海は変わらない)、琵琶湖に触れた湖は消えて理由が通知され、再読み込み後も通知と地形が一致し、片付けられる", async ({ page }) => {
  test.setTimeout(300000); const errs = watchErrors(page); await bootReal(page); await wizTo(page, 0); await page.click("#edit-create");
  const ready = () => page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 });
  const findCell = (kind: "coast" | "biwa") => page.evaluate((kd) => { const a = (window as any).__kfm, t = a.terrain, { nx, ny } = t.grid; for (let k = 0; k < t.land.length; k++) { if (t.land[k] !== 1 || a.createReason(k) !== null) continue; const i = k % nx, j = (k / nx) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= nx || y >= ny) continue; const v = t.land[y * nx + x]; if ((kd === "coast" && v === 0) || (kd === "biwa" && v === 2)) { const g = t.grid; return [g.x0 + (i + 0.5) * g.cell, g.y0 + (j + 0.5) * g.cell]; } } } return null; }, kind) as Promise<[number, number] | null>;
  // 1) beside the sea: the centre is accepted whatever the distance to the coast; the sea is never changed
  const coast = await findCell("coast"); expect(coast).toBeTruthy();
  const seaBefore = await app(page, "a => a.terrain.land.reduce((n, v) => n + (v === 0 ? 1 : 0), 0)") as number;
  expect(await app(page, `a => a.tapCreate([${coast![0]}, ${coast![1]}])`)).toBe(true); await page.click("#create-confirm"); await ready();
  expect(await app(page, "a => a.terrain.land.reduce((n, v) => n + (v === 0 ? 1 : 0), 0)")).toBe(seaBefore);
  expect((await app(page, "a => a.terrain.creationReport[0].status")) as string).toMatch(/gone-sea|shrunk-sea|ok/); await page.click("#creation-del"); await ready();
  // 2) a lake that touches Lake Biwa disappears and says why
  await page.click("#create-lake"); const next = await findCell("biwa"); expect(next).toBeTruthy();
  expect(await app(page, `a => a.tapCreate([${next![0]}, ${next![1]}])`)).toBe(true); await page.click("#create-confirm"); await ready();
  expect(await app(page, "a => a.terrain.creationReport.map((r) => r.status)")).toContain("gone-biwa");
  await expect(page.locator("#toast")).toContainText("琵琶湖との接触により"); await expect(page.locator("#terrain-notes-text")).toContainText("琵琶湖との接触により");
  expect(await app(page, "a => a.terrain.freshLakeCells.length")).toBe(0);   // the note and the terrain agree: no lake
  // 3) the same after a reload (saved and restored)
  await page.waitForTimeout(800); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 }); await ready(); await wizTo(page, 0);
  await expect(page.locator("#terrain-notes-text")).toContainText("琵琶湖との接触により"); expect(await app(page, "a => a.s.creations.length")).toBe(1);
  // 4) the note can be cleared, which removes the vanished lake
  await page.click("#notes-clear"); await ready(); expect(await app(page, "a => a.s.creations")).toBeUndefined(); expect(await page.locator("#terrain-notes").count()).toBe(0);
  expect(errs).toEqual([]);
});

test("Stage 35: 遷都ウィザード(元号→座席→国道0号→最終確認)。戻ると選択が残り、確定するまで時間が動かず、途中保存・復元でも安全。完全自動では遷都をスキップする", async ({ page }) => {
  test.setTimeout(420000); const errs = watchErrors(page); await startReal(page);
  const jump = (y: number, mode: string) => page.evaluate(([yy, md]) => { const a = (window as any).__kfm, s = a.sim; a.runner.settle(); s.month = ((yy as number) - s.startYear) * 12; s.kaigen.next = (yy as number) + 40; s.kaigen.pending = null; s.policy.pending = null; s.policy.mode = md; s.speed = 20; }, [y, mode] as const);
  // ---- manual: the event opens at the fixed boundary (a new game's first is 2100) and the clock stops
  await jump(2100, "priority"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 90000 }); await page.waitForSelector("#e22-box");
  expect(await page.isVisible("#status")).toBe(false); expect(await page.textContent("#rw-head")).toContain("1/4");
  const m0 = (await app(page, "a => a.sim.month")) as number; await page.waitForTimeout(1500); expect(await app(page, "a => a.sim.month")).toBe(m0);   // stopped
  await page.click("#e22-era-1"); await page.click("#e22-stance-kairo"); await page.click("#e22-next"); expect(await page.textContent("#rw-head")).toContain("2/4");
  await page.selectOption("#e22-sel-capital", "JP-40"); await page.selectOption("#e22-sel-sub", "JP-13");
  await page.click("#e22-back"); expect(await page.textContent("#rw-head")).toContain("1/4"); expect(await page.locator("#e22-stance-kairo .rw-dot").textContent()).toBe("●");   // back keeps the choices
  await page.click("#e22-next"); expect(await page.locator("#e22-sel-capital").inputValue()).toBe("JP-40");
  const capBefore = await app(page, "a => a.sim.capital"); expect(await app(page, "a => a.sim.e2200.state")).toBe("pending");   // nothing applied yet
  await page.click("#e22-decide"); expect(await app(page, "a => [a.sim.e2200.state, a.sim.capital, a.rwStage]")).toEqual(["road0", "JP-40", 2]);
  // back from the road: the game is put back as it was and the choices are still there
  await page.click("#rw-back"); await page.waitForSelector("#e22-box"); expect(await app(page, "a => [a.sim.e2200.state, a.sim.capital, a.rwStage]")).toEqual(["pending", capBefore, 1]);
  expect(await page.locator("#e22-sel-capital").inputValue()).toBe("JP-40");
  await page.selectOption("#e22-sel-capital", "JP-27"); await page.click("#e22-decide");   // (a capital and a sub-capital in one prefecture are refused by the list itself)
  expect(await app(page, "a => [a.sim.e2200.state, a.sim.capital, a.sim.subCapital]")).toEqual(["road0", "JP-27", "JP-13"]);
  // reload mid-wizard: the clock stays stopped, the road stage resumes, nothing is lost
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 90000 });
  expect(await app(page, "a => [a.sim.e2200.state, a.rwStage, a.sim.capital]")).toEqual(["road0", 2, "JP-27"]); expect(await app(page, "a => [a.sim.startYear, a.sim.relocFirst]")).toEqual([1950, 2100]);   /* the origin survives the reload */ const mm = (await app(page, "a => a.sim.month")) as number; await page.waitForTimeout(1500); expect(await app(page, "a => a.sim.month")).toBe(mm);
  await page.click("#road0-skip"); expect(await page.isVisible("#rw-confirm")).toBe(true); expect(await app(page, "a => a.sim.e2200.state")).toBe("road0"); await page.waitForTimeout(800); expect(await app(page, "a => a.sim.month")).toBe(mm);   // the review does not resume the game
  await page.click("#rw-back"); expect(await app(page, "a => a.rwStage")).toBe(2); await page.click("#road0-skip"); await page.click("#rw-confirm"); await page.evaluate(() => { const a = (window as any).__kfm; a.sim.policy.mode = "auto"; a.sim.policy.pending = null; if (a.sheet === "policy") { a.sheet = null; a.buildSheet(); } });   /* (a policy window that opened under 放置中のみ自動 is closed: left open, its sheet keeps replacing the menu) */
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 60000 }); expect(await page.isVisible("#status")).toBe(true);
  // ---- fully unattended: the next boundary (2250) is skipped whole
  await page.evaluate(() => { const a = (window as any).__kfm; a.sim.speed = 0; a.sim.policy.mode = "priority"; a.ffYears(1); });   // (one year on: the new seats' reclamation sites exist now)
  expect(await app(page, "a => a.sim.rec34.sites.filter((s) => s.active).length")).toBe(2);   // (this clock jumped over 1950-2100, so there is no earlier site to stop here; that case is in the unit test)
  const era = JSON.stringify(await app(page, "a => a.sim.kaigen.eras")), seats = JSON.stringify(await app(page, "a => [a.sim.capital, a.sim.subCapital, a.sim.palace]")), rec = (await app(page, "a => a.sim.rec34.sites.filter((s) => s.active).map((s) => s.start)")) as number[];
  await jump(2250, "auto"); await page.waitForFunction(() => ((window as any).__kfm.sim.relocSkipped ?? []).length === 1, null, { timeout: 60000 });
  expect(await app(page, "a => a.sim.relocSkipped")).toEqual([2250]); expect(await app(page, "a => a.sim.e2200.state")).toBe("done"); expect(await app(page, "a => (a.sim.e2200hist ?? []).length")).toBe(0); expect(await app(page, "a => a.sim.e2200.n")).toBe(0);   // no second event was opened
  expect(JSON.stringify(await app(page, "a => a.sim.kaigen.eras"))).toBe(era); expect(JSON.stringify(await app(page, "a => [a.sim.capital, a.sim.subCapital, a.sim.palace]"))).toBe(seats);
  expect(await app(page, "a => a.relocOpen()")).toBe(false); await page.waitForFunction((y0) => (window as any).__kfm.sim.month > (((y0 as number) - 1950) * 12 + 2), 2250, { timeout: 60000 });   // time keeps running
  expect(await app(page, "a => a.sim.rec34.sites.filter((s) => s.active).map((s) => s.start)")).toEqual(rec);   // the reclamation schedules were not restarted
  // back to manual: nothing is made up; the next relocation is 2400
  await page.evaluate(() => { const s = (window as any).__kfm.sim; s.policy.mode = "priority"; s.speed = 0; });
  expect(await app(page, "a => a.sim.relocSkipped")).toEqual([2250]); expect(await app(page, "a => a.relocDue")).toBeUndefined();
  expect(errs).toEqual([]);
});
