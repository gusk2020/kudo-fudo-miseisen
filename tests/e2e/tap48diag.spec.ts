import { expect, test } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: any, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
test("Stage 48: first tap on 岐阜市 (PC size, CPU 4x slower) opens the card every time", async ({ page }) => {
  test.setTimeout(1200000); await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  const pos = (n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`), scr = (p: any) => page.evaluate((q: any) => (window as any).__kfm.r.worldToScreen(q), p);
  await page.evaluate(() => { const a = (window as any).__kfm; if (a.wizGo) a.wizGo(3); }); await page.click("#tool-cer-kokudo1");
  const A: any = await scr(await pos("東京")), B: any = await scr(await pos("大阪市")); await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(B[0], B[1], { steps: 14 }); await page.mouse.up();
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
  await kfm(page, "a => { a.sim.speed = 0; a.sim.policy.mode = 'auto'; a.ffYears(200); return 1; }");
  const cdp = await page.context().newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.THROTTLE || 4) });
  let miss = 0; const lags: number[] = []; const whys: string[] = [];
  for (let i = 0; i < 10; i++) for (const zoom of [1.2, 2.5]) {
    await kfm(page, `a => { const c = a.world.cities.find((c) => c.name === '岐阜市'); a.openSheet(null); a.hideCityCard(); a.r.setView({ cx: c.pos[0], cy: c.pos[1], zoom: ${zoom} }, true); a.render(); a.renderRoads(); a.tapWhy = ''; return 1; }`);
    await page.waitForTimeout(100 + (i * 37) % 500);
    const p: any = await kfm(page, "a => a.r.worldToScreen(a.world.cities.find((c) => c.name === '岐阜市').pos)");
    const s0: any = await kfm(page, 'a => a.tapHandled'); await page.mouse.click(p[0], p[1]);
    let ok = true; try { await page.waitForFunction((n: number) => (window as any).__kfm.tapHandled.seq > n, s0.seq, { timeout: 20000, polling: 50 }); ok = await page.evaluate(() => { const e = document.getElementById("city-card"); return !!e && !e.hidden; }); } catch { ok = false; }
    lags.push((await kfm(page, 'a => a.tapHandled')).lagMs);
    if (!ok) { miss++; const w = await kfm(page, "a => ({why: a.tapWhy, miss: a.tapMiss, view: a.r.view})"); whys.push(JSON.stringify(w)); }
  }
  lags.sort((a,b)=>a-b); console.log("DIAG lag ms median/p90/max", Math.round(lags[10]), Math.round(lags[18]), Math.round(lags[19])); console.log(`DIAG misses ${miss} of 20`); for (const w of whys.slice(0, 10)) console.log("DIAG", w);
  expect(miss, "every first tap handled by the game opens the card, also with a 4x slower CPU").toBe(0);
});
