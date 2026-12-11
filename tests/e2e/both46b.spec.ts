/** Stage 46b on a Pixel 7-size screen (Chromium emulation, not the phone): the SAME free-drawing scenario on BOTH screens -- the 1800 opening line (国道1号 / 国鉄1号線) in the
 *  setup wizard and the special line at the relocation (遷都) -- with both ends beyond the seats (宇都宮 beyond the capital, 神戸 beyond the sub-capital), the pieces drawn in reverse
 *  order and direction, and a middle piece added last. While a seat is missing the drawing is kept as it is (no message, no erasing); only the confirm button names it; once
 *  complete the line opens as drawn, its ends at 宇都宮 and 神戸. Both a road-first and a rail-first start. */
import { expect, test, type Page } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page: Page, n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`) as Promise<[number, number]>, scr = (page: Page, p: [number, number]) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p) as Promise<[number, number]>;
async function drawLine(page: Page, from: string, to: string) { const a = await pos(page, from), b = await pos(page, to); await page.evaluate(([p, q]) => { const H = window.innerHeight, top = Math.min(H, document.getElementById("toolbar")?.getBoundingClientRect().top ?? H); (window as any).__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2 + (top / 2 - H / 2) / 0.9, zoom: 0.9 }); }, [a, b] as const); await page.waitForTimeout(400); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(A[0] + ((B[0] - A[0]) * i) / 24, A[1] + ((B[1] - A[1]) * i) / 24); await page.mouse.up(); await page.waitForTimeout(400); }
const nStrokes = (page: Page, k: string) => kfm(page, `a => a.cerDraft.${k}?.strokes.length ?? 0`) as Promise<number>;
const waitStrokes = (page: Page, k: string, n: number) => page.waitForFunction(([k, n]) => (((window as any).__kfm.cerDraft[k as string]?.strokes.length ?? 0) >= (n as number)), [k, n] as const, { timeout: 30000 });
const status = (page: Page, k: string) => page.locator(`#cer-status-${k}`).evaluate((e) => ({ text: e.textContent ?? "", bad: e.classList.contains("badc") }));
const routeOf = (sym: string) => `(Object.values(a.sim.routes).find((r) => r.special === '${sym}' && r.active !== false) ?? Object.values(a.sim.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === ${sym}))`;
/** the walk's two end cells, how close they are to 宇都宮 and 神戸, and whether 横浜 / 名古屋 / 京都 (the pieces added last) are on the line */
const shape = (sym: string) => `a => { const s = a.sim, w = a.world, r = ${routeOf(sym)}, P = (n) => w.cities.find((c) => c.name === n).pos, d = (k, p) => Math.hypot(w.cellPos(k)[0] - p[0], w.cellPos(k)[1] - p[1]);
  const ends = (i, j) => { const e = s.edges[r.edges[i].edgeId].cells, f = s.edges[r.edges[j].edgeId].cells, fe = [f[0], f[f.length - 1]]; return fe.includes(e[0]) && !fe.includes(e[e.length - 1]) ? e[e.length - 1] : e[0]; };
  const n = r.edges.length, A = ends(0, Math.min(1, n - 1)), B = ends(n - 1, Math.max(0, n - 2)), on = (nm) => r.edges.some((x) => s.edges[x.edgeId].cells.some((k) => d(k, P(nm)) < 30));
  const u = Math.min(d(A, P('宇都宮市')), d(B, P('宇都宮市'))), k = Math.min(d(A, P('神戸市')), d(B, P('神戸市')));
  return { grade: r.grade, open: r.edges.every((x) => s.edges[x.edgeId].built >= 1), endUtsu: Math.round(u), endKobe: Math.round(k), yokohama: on('横浜市'), kyoto: on('京都市'), nagoya: on('名古屋市'), tokyo: on('東京'), osaka: on('大阪市'), edges: n, hist: r.history.map((h) => h.text) }; }`;
type Shape = { grade: string; open: boolean; endUtsu: number; endKobe: number; yokohama: boolean; kyoto: boolean; nagoya: boolean; tokyo: boolean; osaka: boolean; edges: number; hist: string[] };
async function toSeats(page: Page, year: number) {
  await kfm(page, `a => { const s = a.sim; a.runner.settle(); s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = ${year} + 40; s.policy.mode = 'priority'; s.month = (${year} - s.startYear) * 12; s.speed = 20; return 1; }`);
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 }); await page.waitForSelector("#e22-box");
  await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.waitForSelector("#e22-decide");
}

for (const stance of ["shubun", "shoka"] as const) test(`Stage 46b: the same free drawing on the opening and the relocation screens (${stance})`, async ({ page }) => {
  test.setTimeout(1800000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  const grade = stance === "shoka" ? "jnr" : "national";
  // ===== screen 1: the opening line in the setup wizard =====
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`); await page.click("#tool-cer-kokudo1");
  // the capital's end first, drawn inward from 宇都宮 (beyond the capital): the sub-capital is missing -- progress only, nothing pops up
  await drawLine(page, "宇都宮市", "東京"); await waitStrokes(page, "kokudo1", 1);
  { const s = await status(page, "kokudo1"); console.log("B1 open/1", JSON.stringify(s)); expect(s.text).toContain("描画中"); expect(s.text).toContain("首都✓"); expect(s.text).toContain("副首都未"); expect(s.bad).toBe(false); }
  expect(await page.locator("#toast").isHidden()).toBe(true);
  // 決定: named only now; the piece stays as drawn
  await page.click("#wiz-ok"); await page.waitForSelector("#toast:not([hidden])"); { const t = await page.textContent("#toast"); console.log("B1 open/confirm", t); expect(t).toContain("まだ開通できません"); expect(t).toContain("副首都("); }
  expect(await nStrokes(page, "kokudo1")).toBe(1); await page.waitForSelector("#toast", { state: "hidden", timeout: 10000 });
  // the half-drawn line survives a reload
  const kept = await kfm(page, "a => JSON.stringify(a.cerDraft.kokudo1.strokes)") as string;
  await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 }); await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`);
  await page.waitForFunction(() => ((window as any).__kfm.cerDraft.kokudo1?.strokes.length ?? 0) >= 1, null, { timeout: 90000 }); expect(await kfm(page, "a => JSON.stringify(a.cerDraft.kokudo1.strokes)")).toBe(kept);
  await page.click("#tool-cer-kokudo1");
  // the sub-capital's end, drawn inward from 神戸 (beyond the sub-capital), then the middle pieces added last (名古屋 -> 横浜 east-bound, 京都 -> 名古屋)
  await drawLine(page, "神戸市", "大阪市"); await waitStrokes(page, "kokudo1", 2); await drawLine(page, "名古屋市", "横浜市"); await waitStrokes(page, "kokudo1", 3);
  { const s = await status(page, "kokudo1"); console.log("B1 open/3", JSON.stringify(s)); expect(s.text).toContain("描画中"); expect(s.bad).toBe(false); }   // (神戸〜大阪 not yet within 150 km of the rest: still being drawn, not an error)
  await drawLine(page, "京都市", "名古屋市"); await waitStrokes(page, "kokudo1", 4);
  { const p = await kfm(page, "a => { const p = a.cerDraft.kokudo1.prev; return { ok: p.ok, r: p.reasons, filled: p.filled?.n ?? 0 }; }") as { ok: boolean; r: string[]; filled: number }; console.log("B1 open/prev", JSON.stringify(p)); expect(p.ok, p.r.join()).toBe(true); }
  expect(await page.textContent("#cer-status-kokudo1")).toContain("✓");
  await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok");
  await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`); await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 120000 });
  { const r = await kfm(page, shape("1")) as Shape; console.log("B1 open/res", JSON.stringify({ ...r, hist: r.hist.length }));
    expect(r.grade).toBe(grade); expect(r.open).toBe(true); expect(r.endUtsu, "one end at 宇都宮 (beyond the capital)").toBeLessThan(30); expect(r.endKobe, "the other end at 神戸 (beyond the sub-capital)").toBeLessThan(30);
    expect(r.tokyo && r.osaka && r.yokohama && r.nagoya && r.kyoto, "the seats and the piece added last are on the line").toBe(true); }

  // ===== screen 2: the special line at the relocation =====
  await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); return 1; }");
  await toSeats(page, 1900); await page.click("#e22-decide"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
  { const seats = await kfm(page, "a => { const w = a.world, s = a.sim, c = (p) => w.cities.find((x) => x.pref === p && x.kind === 'capital')?.name; return [c(s.capital ?? 'JP-13'), c(s.subCapital), s.subCapital2 ? c(s.subCapital2) : null]; }"); console.log("B1 reloc/seats", JSON.stringify(seats)); expect((seats as string[])[0]).toBe("東京"); expect(seats as string[]).toContain("大阪市"); }
  await page.click("#sp-new"); await page.click("#tool-cer-kokudo0").catch(() => {});
  await drawLine(page, "宇都宮市", "東京"); await waitStrokes(page, "kokudo0", 1);
  { const s = await status(page, "kokudo0"); console.log("B1 reloc/1", JSON.stringify(s)); expect(s.text).toContain("描画中"); expect(s.text).toContain("首都✓"); expect(s.text).toContain("副首都未"); expect(s.bad).toBe(false); }
  expect(await page.locator("#toast").isHidden()).toBe(true);
  // 確定: refused with the missing seat named, the game does not move on, the piece stays
  await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); { const row = await page.textContent("div#rw-review"); console.log("B1 reloc/review", row); expect(row ?? "").toContain("要修正"); }
  await page.click("#rw-confirm"); await page.waitForSelector("#toast:not([hidden])"); { const t = await page.textContent("#toast"); console.log("B1 reloc/confirm", t); expect(t).toContain("開通できません"); expect(t).toContain("副首都("); }
  expect(await kfm(page, "a => a.sim.e2200?.state")).toBe("road0"); expect(await nStrokes(page, "kokudo0")).toBe(1); await page.waitForSelector("#toast", { state: "hidden", timeout: 10000 });
  // back to drawing: the same pieces as on the opening screen, in the same reversed order
  await page.click("#rw-back"); await page.waitForSelector("#sp-row"); await page.click("#tool-cer-kokudo0").catch(() => {});
  await drawLine(page, "神戸市", "大阪市"); await waitStrokes(page, "kokudo0", 2); await drawLine(page, "名古屋市", "横浜市"); await waitStrokes(page, "kokudo0", 3);
  { const s = await status(page, "kokudo0"); console.log("B1 reloc/3", JSON.stringify(s)); expect(s.text).toContain("描画中"); expect(s.bad).toBe(false); }   // (神戸〜大阪 not yet within 150 km of the rest: still being drawn, not an error)
  await drawLine(page, "京都市", "名古屋市"); await waitStrokes(page, "kokudo0", 4);
  { const p = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, r: p.reasons }; }") as { ok: boolean; r: string[] }; console.log("B1 reloc/prev", JSON.stringify(p)); expect(p.ok, p.r.join()).toBe(true); }
  await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 60000 });
  const r0 = await kfm(page, shape("0")) as Shape; console.log("B1 reloc/res", JSON.stringify({ ...r0, hist: r0.hist.length }));
  expect(r0.grade).toBe(grade); expect(r0.open).toBe(true); expect(r0.endUtsu, "one end at 宇都宮").toBeLessThan(30); expect(r0.endKobe, "the other end at 神戸").toBeLessThan(30);
  expect(r0.tokyo && r0.osaka && r0.yokohama && r0.nagoya && r0.kyoto).toBe(true);
  // save and reload keep both lines
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 120000 });
  const back = await kfm(page, shape("0")) as Shape; expect(back).toEqual(r0);
  expect(errs).toEqual([]);
});
