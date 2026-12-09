/**
 * Stage 45 (1): the automatic save points of an era change and of a relocation are taken just BEFORE the decision (Chromium emulation of a Pixel 7-size screen, NOT a Pixel 7a).
 * Loading one brings the decision back with nothing chosen; choosing differently works; no event opens twice and nothing of the first choice is left. Also: the decade mode (10年⏩), an era
 * change in the same year as a relocation (an 1800 game), the numbered slot left untouched, and the rolling count of era-change saves.
 */
import { expect, test, type Page } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
async function newGame(page: Page) {
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  const pos = (n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`), scr = (p: any) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p);
  await page.evaluate(() => { const a = (window as any).__kfm; if (a.wizGo) a.wizGo(3); }); await page.click("#tool-cer-kokudo1");
  const A: any = await scr(await pos("東京")), B: any = await scr(await pos("大阪市")); await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(B[0], B[1], { steps: 14 }); await page.mouse.up();
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
}
const menuRows = async (page: Page) => { await kfm(page, "a => { a.sheet = null; a.openSheet('menu'); return 1; }"); await page.waitForSelector("#cp-title"); await page.waitForTimeout(500); return page.$$eval(".cp-row", (els) => els.map((e) => ({ id: e.id, text: e.querySelector(".slot-text")?.textContent ?? "" }))); };
const load = async (page: Page, id: string) => { await kfm(page, "a => { a.sim.__old = true; return 1; }"); await page.click(`#${id} .cp-load`); await page.waitForFunction(() => { const a = (window as any).__kfm; return a.sim && !a.sim.__old; }, null, { timeout: 90000 }); };

test("Stage 45: 改元・遷都の自動セーブは決定の直前。読み込むと選び直せ、二重発生せず、前の選択も残らない(10年モード・同年の改元と遷都・手動保存も)", async ({ page }) => {
  test.setTimeout(900000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await newGame(page);
  // a numbered save, which must stay as it is
  await kfm(page, "a => { a.sim.speed = 0; a.sheet = null; a.openSheet('menu'); return 1; }"); await page.waitForSelector("#slot-1"); await page.click("#slot-1 .slot-save"); await page.waitForTimeout(600); const slot1 = await page.textContent("#slot-1 .slot-text");
  // (a) an era change the player decides, reached in the decade mode
  const y0 = (await kfm(page, "a => a.sim.startYear + Math.floor(a.sim.month / 12)")) as number, ky = y0 + 2;
  await kfm(page, `a => { const s = a.sim; a.sheet = null; a.buildSheet(); a.runner.settle(); s.policy.pending = null; s.policy.mode = 'priority'; s.kaigen.pending = null; s.kaigen.next = ${ky}; a.setTurbo(true); return 1; }`);
  await page.waitForFunction(() => (window as any).__kfm.sim.kaigen?.pending, null, { timeout: 120000 });
  await page.waitForFunction((y) => (window as any).__kfm.sim.cp?.kg === y, ky, { timeout: 60000 });
  const before = (await kfm(page, "a => ({ n: a.sim.kaigen.eras.length, last: a.sim.kaigen.eras[a.sim.kaigen.eras.length - 1].name, cands: a.sim.kaigen.pending.cands.map((c) => c.name), m: a.sim.month })")) as any;
  await page.waitForSelector("#kaigen-box, .kaigen, [id^=kai]", { timeout: 20000 }).catch(() => null);
  await kfm(page, "a => { a.chooseKaigen(0); a.setTurbo(false); a.sim.speed = 0; return 1; }"); const first = (await kfm(page, "a => a.sim.kaigen.eras[a.sim.kaigen.eras.length - 1].name")) as string;
  expect((await kfm(page, "a => a.sim.kaigen.eras.length")) as number).toBe(before.n + 1);
  let rows = await menuRows(page); const kRow = rows.find((r) => r.text.includes(`${ky}年 改元の直前`)); expect(kRow, JSON.stringify(rows)).toBeTruthy();
  await load(page, kRow!.id);
  const after = (await kfm(page, "a => ({ n: a.sim.kaigen.eras.length, last: a.sim.kaigen.eras[a.sim.kaigen.eras.length - 1].name, pend: !!a.sim.kaigen.pending, cands: a.sim.kaigen.pending && a.sim.kaigen.pending.cands.map((c) => c.name), m: a.sim.month, kg: a.sim.cp.kg })")) as any;
  expect(after).toEqual({ n: before.n, last: before.last, pend: true, cands: before.cands, m: before.m, kg: ky });   // the era change is open again, nothing of the first choice
  await page.waitForTimeout(1500); expect((await kfm(page, "a => a.sim.month")) as number).toBe(before.m);   // the clock waits for the choice
  const idx = before.cands.length > 1 ? 1 : 0; await kfm(page, `a => { a.chooseKaigen(${idx}); a.sim.speed = 0; return 1; }`);
  const redo = (await kfm(page, "a => ({ n: a.sim.kaigen.eras.length, last: a.sim.kaigen.eras[a.sim.kaigen.eras.length - 1].name })")) as any;
  expect(redo.n).toBe(before.n + 1); if (idx) expect(redo.last).not.toBe(first);   // chosen again, once
  rows = await menuRows(page); expect(rows.filter((r) => r.text.includes(`${ky}年 改元の直前`)).length, "loading did not save it again").toBe(1);
  expect(await page.textContent("#slot-1 .slot-text")).toBe(slot1);
  // (b) the next relocation of this 1800 game, with an era change due in the same year
  const ry = (await kfm(page, "a => { const s = a.sim; return s.relocFirst + (s.rules1800 ? 100 : 150) * ((s.e2200hist ? s.e2200hist.length : 0) + (s.e2200 ? 1 : 0) + (s.relocSkipped ? s.relocSkipped.length : 0)); }")) as number;
  await kfm(page, `a => { const s = a.sim; a.sheet = null; a.buildSheet(); a.runner.settle(); s.policy.pending = null; s.policy.mode = 'priority'; s.kaigen.pending = null; s.kaigen.next = ${ry}; s.month = (${ry} - s.startYear) * 12 - 2; s.speed = 20; return 1; }`);
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 }); await page.waitForFunction(() => (window as any).__kfm.sim.cp?.reloc >= 1, null, { timeout: 60000 });
  const r0 = (await kfm(page, "a => ({ cap: a.sim.capital, pal: a.sim.palace && a.sim.palace.pref, eras: a.sim.kaigen.eras.length, hist: (a.sim.e2200hist || []).length, n: a.sim.e2200.n })")) as any;
  await page.waitForSelector("#e22-box"); await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.selectOption("#e22-sel-palace", "JP-04"); await page.click("#e22-decide");
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.click("#road0-skip"); await kfm(page, `a => { a.sim.kaigen.next = ${ry}; return 1; }`);   /* an era change due in the same year as the relocation (forced: the relocation itself had moved it on) */ await page.click("#rw-confirm");
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 60000 }); expect(await kfm(page, "a => a.sim.palace.pref")).toBe("JP-04");
  // the era change of the same year (if the relocation left it due) waits for the player too, and is saved before it is decided
  await kfm(page, "a => { a.sim.speed = 20; return 1; }"); await page.waitForTimeout(2500);
  const sameYear = (await kfm(page, `a => !!(a.sim.kaigen.pending && a.sim.kaigen.pending.year === ${ry})`)) as boolean;
  expect(sameYear, "the era change of the relocation year opened after it").toBe(true);
  if (sameYear) { await page.waitForFunction((y) => (window as any).__kfm.sim.cp?.kg === y, ry, { timeout: 60000 }); await kfm(page, "a => { a.chooseKaigen(0); return 1; }"); }
  await kfm(page, "a => { a.sim.speed = 0; a.sim.policy.pending = null; return 1; }");
  rows = await menuRows(page); const rRow = rows.find((r) => r.text.includes(`${ry}年 遷都の直前`)); expect(rRow, JSON.stringify(rows)).toBeTruthy(); expect(rows.filter((r) => r.text.includes(`${ry}年 遷都の`)).length, "one relocation save (before), none after").toBe(1);
  if (sameYear) expect(rows.some((r) => r.text.includes(`${ry}年 改元の直前`))).toBe(true);
  console.log("S45 save points:\n" + rows.map((r) => r.text).join("\n") + `\nsame-year era change: ${sameYear}`);
  await load(page, rRow!.id);
  const r1 = (await kfm(page, "a => ({ st: a.sim.e2200.state, cap: a.sim.capital, pal: a.sim.palace && a.sim.palace.pref, eras: a.sim.kaigen.eras.length, hist: (a.sim.e2200hist || []).length, n: a.sim.e2200.n, wiz: a.rwStage, draftPal: a.e22 ? a.e22.palace : null })")) as any;
  expect(r1).toEqual({ st: "pending", cap: r0.cap, pal: r0.pal, eras: r0.eras, hist: r0.hist, n: r0.n, wiz: 0, draftPal: r1.draftPal }); expect(r1.draftPal).not.toBe("JP-04");   // the relocation is open again with nothing chosen (the sheet's fresh draft starts from the seats as they stand, not from the first attempt)
  await page.waitForSelector("#e22-box"); await page.click("#e22-keep"); expect(await kfm(page, "a => a.sim.e2200.state")).toBe("done");
  expect(await kfm(page, "a => [(a.sim.e2200hist || []).length, a.sim.palace.pref === 'JP-04']")).toEqual([r0.hist, false]);   // no second event; the first attempt's palace is gone
  // history count: era-change saves keep only the newest few
  rows = await menuRows(page); expect(rows.filter((r) => /改元の直前|判断直前\(改元\)/.test(r.text)).length).toBeLessThanOrEqual(3);
  expect(await page.textContent("#slot-1 .slot-text")).toBe(slot1); expect(errs).toEqual([]);
});
