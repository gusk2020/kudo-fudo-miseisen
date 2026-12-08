/** Stage 44 on a Pixel 7-size screen (Chromium emulation, not the phone): the intro as short cards, the intervention window that opens at once (Issue #92 A),
 *  the island-name and international layers, the ledger's special-route list, and the special-route step as one compact panel without speed buttons. */
import { expect, test, type Page } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page: Page, n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`) as Promise<[number, number]>, scr = (page: Page, p: [number, number]) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p) as Promise<[number, number]>;
async function drawLine(page: Page, from: string, to: string) { const a = await pos(page, from), b = await pos(page, to); await page.evaluate(([p, q]) => (window as any).__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, zoom: 0.9 }), [a, b] as const); await page.waitForTimeout(400); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(B[0], B[1], { steps: 16 }); await page.mouse.up(); }
async function newGame(page: Page) {
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await page.evaluate(() => { const a = (window as any).__kfm; if (a.wizGo) a.wizGo(3); }); await page.click("#tool-cer-kokudo1"); await drawLine(page, "東京", "大阪市");
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
}
/** the relocation wizard up to the road stage, keeping the seats */
async function toRoadStage(page: Page, year: number) {
  await kfm(page, `a => { const s = a.sim; a.runner.settle(); s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = ${year} + 40; s.policy.mode = 'priority'; s.month = (${year} - s.startYear) * 12; s.speed = 20; return 1; }`);
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 }); await page.waitForSelector("#e22-box");
  await page.click("[id^=e22-era-]:not(.blocked)");   /* (Issue #86: the first name that can be chosen) */ await page.click("#e22-next"); await page.click("#e22-decide"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
}

test("Stage 44: intro cards, the intervention window at once, layers (島名・国際線), ledger 特殊号線", async ({ page }) => {
  test.setTimeout(900000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  // (1) the intro: short cards, skip / next on the first, back / next in between, back / start on the last
  await page.goto("/"); await page.waitForSelector("#intro-modal"); expect(await page.textContent("#intro-count")).toBe("1 / 5"); expect(await page.textContent("#intro-ok")).toBe("スキップしてスタート"); expect(await page.isVisible("#intro-next")).toBe(true);
  await page.click("#intro-next"); expect(await page.isVisible("#intro-back")).toBe(true); expect(await page.isVisible("#intro-ok")).toBe(false); await page.click("#intro-back"); expect(await page.textContent("#intro-count")).toBe("1 / 5");
  for (let i = 0; i < 4; i++) await page.click("#intro-next"); expect(await page.textContent("#intro-count")).toBe("5 / 5"); expect(await page.isVisible("#intro-start")).toBe(true);
  { const b = (await page.locator("#intro-modal .intro-box").boundingBox())!; expect(b.y + b.height, "the card does not run off the screen").toBeLessThanOrEqual(915); }
  await page.click("#intro-start"); await page.waitForSelector("#intro-modal", { state: "detached" });
  await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await page.evaluate(() => { const a = (window as any).__kfm; if (a.wizGo) a.wizGo(3); }); await page.click("#tool-cer-kokudo1"); await drawLine(page, "東京", "大阪市");
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 }); expect(await kfm(page, "a => a.sim.s44")).toBe(true);
  // (15) Issue #92 A: 介入優先 chosen on the 介入 sheet while the game runs automatically -- at the 10-year point the choice is on screen at once, no extra tap
  await kfm(page, "a => { a.sim.policy.mode = 'auto'; a.sim.speed = 0; a.openSheet(null); a.openSheet('policy'); return 1; }"); await page.click("#polmode-priority"); expect(await kfm(page, "a => a.sim.policy.mode")).toBe("priority");
  await kfm(page, "a => { const s = a.sim; a.runner.settle(); s.month = 10 * 12 - 1; s.speed = 20; a.acc = 0; return 1; }"); await page.waitForFunction(() => (window as any).__kfm.sim.policy.pending, null, { timeout: 90000 });
  await page.waitForSelector("#pol-window", { timeout: 1500 }); expect(await kfm(page, "a => a.sheet")).toBe("policy");
  await kfm(page, "a => { a.sim.policy.pending = null; a.sim.policy.mode = 'auto'; a.sim.speed = 0; a.openSheet(null); return 1; }"); await page.waitForTimeout(300); await kfm(page, "a => { a.openSheet(null); return 1; }");
  // (2, 14) layers: 島名 apart from the cities; 国際線 with a row per mode
  await kfm(page, "a => { a.layerOpen.add('terrain'); a.layerOpen.add('traffic'); a.openSheet('layers'); return 1; }"); await page.waitForSelector("#layer-islandNames");
  await page.uncheck("#layer-islandNames"); expect(await kfm(page, "a => [a.s.layers.islandNames, a.s.layers.cities]")).toEqual([false, true]); await page.check("#layer-islandNames");
  for (const id of ["layer-intl", "lr-intl-road", "lr-intl-rail", "lr-intl-air", "lr-intl-sea"]) expect(await page.locator("#" + id).count(), id).toBe(1);
  await page.uncheck("#lr-intl-air"); expect(await kfm(page, "a => a.hide.has('intl:air') && !a.hide.has('intl:sea')")).toBe(true); await page.check("#lr-intl-air");
  await page.uncheck("#layer-intl"); expect(await kfm(page, "a => a.s.layers.intl")).toBe(false); expect(await kfm(page, "a => { a.renderRoads(); return a.r.roads.intlDrawn.labels.length; }")).toBe(0); await page.check("#layer-intl");
  // (8) the ledger: 特殊号線 lists 国道1号; 国際 explains what is there
  await kfm(page, "a => { a.openSheet(null); a.openSheet('ledger'); return 1; }"); await page.click("#led-mode-numbers"); await page.click("#num-cls-special"); expect(await page.textContent("#sp-list")).toContain("国道1号");
  await page.click("#num-cls-intl"); expect(await page.textContent("#intl-list")).toContain("国際連絡路");
  expect(errs).toEqual([]);
});

test("Stage 44: the special-route step is one compact panel (no speed buttons), 新規 / 延長 / 分岐 with the target shown, 特殊号線 wording", async ({ page }) => {
  test.setTimeout(1500000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await newGame(page); await kfm(page, "a => { a.sim.speed = 0; a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); return 1; }");
  await toRoadStage(page, 1900);
  expect(await page.textContent("#sp44-head")).toContain("特殊号線を作りますか"); expect(await page.isVisible("#speed-20"), "no speed buttons while time is stopped for it").toBe(false); expect(await page.isVisible("#btn-legend")).toBe(false);
  expect(await page.textContent("#road0-skip")).toBe("見送る"); expect(await page.textContent("#sp-new")).toContain("国道0号");
  { const b = (await page.locator("#tools-wrap").boundingBox())!; console.log("S44 panel", JSON.stringify(b)); expect(b.height, "about the size of the 国道1号 panel").toBeLessThanOrEqual(260); }
  await page.click("#sp-ext-0"); expect(await page.textContent("#sp-help")).toContain("延長"); expect(await page.textContent("#tool-cer-kokudo0")).toContain("延長"); expect(await kfm(page, "a => a.spMode")).toBe("extend");
  await page.click("#sp-mode-branch"); expect(await kfm(page, "a => [a.spMode, a.spSym]")).toEqual(["branch", "1"]); expect(await page.textContent("#sp-help")).toContain("分岐"); expect(await page.textContent("#sp-ext-0")).toContain("分岐元");
  await page.click("#sp-new"); expect(await kfm(page, "a => a.spMode")).toBe("new");
  await page.click("#road0-skip"); expect(errs).toEqual([]);
});
