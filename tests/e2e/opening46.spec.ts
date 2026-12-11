/** Stage 46b on a Pixel 7-size screen (Chromium emulation, not the phone): the OPENING line (国道1号 / 国鉄1号線) of a new 1800 game is drawn freely -- begun at 神戸, the
 *  sub-capital and the capital passed in the middle, ended at 宇都宮, in pieces with a gap -- the screen shows progress (not an error, no interrupting message) while a seat is still
 *  missing, names the missing seat only when 決定 is pressed, and the ceremony opens the line as drawn. Save and reload keep it. Both a road-first and a rail-first start. */
import { expect, test, type Page } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page: Page, n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`) as Promise<[number, number]>, scr = (page: Page, p: [number, number]) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p) as Promise<[number, number]>;
async function drawLine(page: Page, from: string, to: string) { const a = await pos(page, from), b = await pos(page, to); await page.evaluate(([p, q]) => { const H = window.innerHeight, top = Math.min(H, document.getElementById("toolbar")?.getBoundingClientRect().top ?? H); (window as any).__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2 + (top / 2 - H / 2) / 0.9, zoom: 0.9 }); }, [a, b] as const); await page.waitForTimeout(400); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(A[0] + ((B[0] - A[0]) * i) / 24, A[1] + ((B[1] - A[1]) * i) / 24); await page.mouse.up(); await page.waitForTimeout(400); }
const strokes = (page: Page) => kfm(page, "a => a.cerDraft.kokudo1?.strokes.length ?? 0") as Promise<number>;
const route1 = "(Object.values(a.sim.routes).find((r) => r.special === '1') ?? Object.values(a.sim.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 1))";

for (const stance of ["shubun", "shoka"] as const) test(`Stage 46b: the opening line drawn freely, judged at the end (${stance})`, async ({ page }) => {
  test.setTimeout(900000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`);
  const label = await page.textContent("#mode-label"); expect(label).toContain(stance === "shoka" ? "国鉄1号線を描く" : "国道1号を描く"); expect(label).toContain("起点・終点は自由"); expect(label).not.toContain("起点=首都");
  expect(await page.textContent("#tool-cer-kokudo1")).toContain("首都と副首都を結ぶ");
  await page.click("#tool-cer-kokudo1");
  // begun at 神戸 (not a seat), on to the sub-capital: the capital is still missing -- shown as progress, no message pops up
  await drawLine(page, "神戸市", "大阪市"); await page.waitForFunction(() => ((window as any).__kfm.cerDraft.kokudo1?.strokes.length ?? 0) >= 1, null, { timeout: 30000 });
  const st1 = await page.locator("#cer-status-kokudo1").evaluate((e) => ({ text: e.textContent ?? "", bad: e.classList.contains("badc") }));
  console.log("S46b drawing", JSON.stringify(st1)); expect(st1.text).toContain("描画中"); expect(st1.text).toContain("首都未"); expect(st1.bad).toBe(false);
  expect(await page.locator("#toast").isHidden()).toBe(true);
  // 決定 now: the missing seat is named (the drawing itself is kept)
  await page.click("#wiz-ok"); await page.waitForSelector("#toast:not([hidden])"); const t = await page.textContent("#toast"); console.log("S46b confirm", t);
  expect(t).toContain("まだ開通できません"); expect(t).toContain("首都("); expect(await strokes(page)).toBe(1);
  await page.waitForSelector("#toast", { state: "hidden", timeout: 10000 });   // (the message sits over the map for a few seconds)
  // the rest, out of order and with a gap (京都〜大阪 joined automatically), ended at 宇都宮
  await drawLine(page, "名古屋市", "東京"); await drawLine(page, "京都市", "名古屋市"); await drawLine(page, "東京", "宇都宮市");
  await page.waitForFunction(() => ((window as any).__kfm.cerDraft.kokudo1?.strokes.length ?? 0) >= 4, null, { timeout: 30000 });
  const prev = await kfm(page, "a => { const p = a.cerDraft.kokudo1.prev; return { ok: p.ok, p46: !!p.p46, opening: !!p.opening, filled: p.filled?.n ?? 0, cap: p.seats?.capital, sub: p.seats?.sub, r: p.reasons }; }") as { ok: boolean; p46: boolean; opening: boolean; filled: number; cap: boolean; sub: boolean; r: string[] };
  console.log("S46b prev", JSON.stringify(prev)); expect(prev.ok, prev.r.join()).toBe(true); expect(prev.p46 && prev.opening).toBe(true); expect(prev.cap && prev.sub).toBe(true);
  expect(await page.textContent("#cer-status-kokudo1")).toContain("✓");
  // through the setup wizard to the ceremony
  await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok");
  await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`);
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 120000 });
  const res = await kfm(page, `a => { const s = a.sim, r = ${route1}, w = a.world, near = (n) => { const p = w.cities.find((c) => c.name === n).pos; return r.edges.some((x) => s.edges[x.edgeId].cells.some((k) => Math.hypot(w.cellPos(k)[0] - p[0], w.cellPos(k)[1] - p[1]) < 30)); }; return { done: s.ceremonyDone, grade: r.grade, open: r.edges.every((x) => s.edges[x.edgeId].built >= 1), kobe: near('神戸市'), utsu: near('宇都宮市'), nagoya: near('名古屋市'), hist: r.history.map((h) => h.text), debt: s.cer46Debt ?? 0, edges: r.edges.length }; }`) as { done: boolean; grade: string; open: boolean; kobe: boolean; utsu: boolean; nagoya: boolean; hist: string[]; debt: number; edges: number };
  console.log("S46b res", JSON.stringify(res)); expect(res.done).toBe(true); expect(res.grade).toBe(stance === "shoka" ? "jnr" : "national"); expect(res.open).toBe(true);
  expect(res.kobe && res.utsu && res.nagoya, "every drawn part, beyond the capital and the sub-capital, is on the line").toBe(true); expect(res.hist.join()).toContain("開通の儀で開通"); expect(res.debt).toBe(0);
  // save and reload: the same line, the same history
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 120000 });
  const back = await kfm(page, `a => { const r = ${route1}; return { edges: r.edges.length, hist: r.history.map((h) => h.text), grade: r.grade }; }`) as { edges: number; hist: string[]; grade: string };
  expect(back).toEqual({ edges: res.edges, hist: res.hist, grade: res.grade });
  expect(errs).toEqual([]);
});
