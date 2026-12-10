/** Stage 46 on a Pixel 7-size screen (Chromium emulation, not the phone): a special line drawn freely at the relocation -- in pieces, out of order, with a gap, while the previous
 *  special line is still unfinished -- opens at once; the previous one is cut back to its open sections; save and reload keep it; a road bridge with a railway, an expressway and a
 *  新幹線 beside it draws without errors. Both a road-first and a rail-first start. */
import { expect, test, type Page } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page: Page, n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`) as Promise<[number, number]>, scr = (page: Page, p: [number, number]) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p) as Promise<[number, number]>;
async function drawLine(page: Page, from: string, to: string) { const a = await pos(page, from), b = await pos(page, to); await page.evaluate(([p, q]) => (window as any).__kfm.r.setView({ cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, zoom: 0.9 }), [a, b] as const); await page.waitForTimeout(400); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(A[0] + ((B[0] - A[0]) * i) / 24, A[1] + ((B[1] - A[1]) * i) / 24); await page.mouse.up(); await page.waitForTimeout(400); }
async function newGame(page: Page, stance: string) {
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`);
  expect(await page.textContent("#mode-label")).toContain(stance === "shoka" ? "国鉄1号線を描く" : "国道1号を描く");
  await page.click("#tool-cer-kokudo1"); await drawLine(page, "東京", "大阪市");
  if (await page.locator("#wiz-ok").count()) { await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok"); }
  await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`);
  await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 90000 });
}
/** the relocation wizard up to the seats' 決定 button (not pressed) */
async function toSeats(page: Page, year: number) {
  await kfm(page, `a => { const s = a.sim; a.runner.settle(); s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = ${year} + 40; s.policy.mode = 'priority'; s.month = (${year} - s.startYear) * 12; s.speed = 20; return 1; }`);
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 120000 }); await page.waitForSelector("#e22-box");
  await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.waitForSelector("#e22-decide");
}


for (const stance of ["shubun", "shoka"] as const) test(`Stage 46: free drawing, immediate opening, the previous line cut back (${stance})`, async ({ page }) => {
  test.setTimeout(1500000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await newGame(page, stance); expect(await kfm(page, "a => a.sim.s46")).toBe(true);
  // the first special line is left unfinished (three sections not yet built): Stage 45 refused the next one; Stage 46 does not
  await kfm(page, "a => { const r = (Object.values(a.sim.routes).find((r) => r.special === '1') ?? Object.values(a.sim.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 1)); for (const x of r.edges.slice(1, 4)) { const e = a.sim.edges[x.edgeId]; if (e.facility !== 'ferry') { e.built = 0.4; e.state = 'closed'; e.open = false; } } return 1; }");
  await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); return 1; }");
  await toSeats(page, 1900); await page.click("#e22-decide"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
  expect(await page.textContent("#sp-help")).toContain("首都と副首都(2か所あるときはどちらか1か所以上)");
  await page.click("#sp-new"); await page.click("#tool-cer-kokudo0").catch(() => {});
  // drawn backwards and in two pieces with a gap: 名古屋 -> 大阪 first, then 東京 -> 静岡
  // a line through the sub-capital alone is refused: it must join the capital and a sub-capital
  await drawLine(page, "京都市", "大阪市"); await page.waitForFunction(() => ((window as any).__kfm.cerDraft.kokudo0?.strokes.length ?? 0) >= 1, null, { timeout: 30000 });
  const lone = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, r: p.reasons }; }") as { ok: boolean; r: string[] }; console.log("S46 lone", JSON.stringify(lone));
  expect(lone.ok).toBe(false); expect(lone.r.join()).toContain("首都(");
  await drawLine(page, "名古屋市", "大阪市"); await drawLine(page, "東京", "静岡市");
  await page.waitForFunction(() => ((window as any).__kfm.cerDraft.kokudo0?.strokes.length ?? 0) >= 3, null, { timeout: 30000 });
  const prev = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, p46: !!p.p46, filled: p.filled?.n ?? 0, note: p.note ?? '', r: p.reasons }; }") as { ok: boolean; p46: boolean; filled: number; note: string; r: string[] };
  console.log("S46 prev", JSON.stringify(prev)); expect(prev.ok, prev.r.join()).toBe(true); expect(prev.p46).toBe(true); expect(prev.note).toContain("即日全線開通");
  await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 60000 });
  const res = await kfm(page, "a => { const s = a.sim, r0 = (Object.values(s.routes).find((r) => r.special === '0') ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 0)), r1 = (Object.values(s.routes).find((r) => r.special === '1') ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 1)); const es = r0.edges.map((x) => s.edges[x.edgeId]); return { grade: r0.grade, open: es.every((e) => e.built >= 1 && e.state === 'open'), rail: es.filter((e) => e.facility !== 'ferry').every((e) => e.mode === 'rail'), cut: !!r1.cut46, r1open: r1.active ? r1.edges.every((x) => s.edges[x.edgeId].built >= 1) : true, debt: s.cer46Debt ?? 0 }; }") as Record<string, unknown>;
  console.log("S46 res", JSON.stringify(res)); expect(res.open, "opened at once, every section").toBe(true); expect(res.cut, "the previous line cut back").toBe(true); expect(res.r1open).toBe(true);
  expect(res.grade).toBe(stance === "shoka" ? "jnr" : "national"); expect(res.rail).toBe(stance === "shoka");
  // the ledger shows the cut-back line
  await kfm(page, "a => { a.sim.speed = 0; a.runner.settle(); return 1; }"); await page.waitForTimeout(500);
  // the sheet can re-render between finding a button and clicking it, and the 1900 policy window can take the screen, so open the ledger page in one retried step
  await page.waitForFunction(() => { const a = (window as any).__kfm, $ = (id: string) => document.getElementById(id) as HTMLButtonElement | null; if ($("sp-list")) return true; if ($("pol-none")) { $("pol-none")!.click(); return false; } if ($("num-cls-special")) { $("num-cls-special")!.click(); return !!$("sp-list"); } if ($("led-mode-numbers")) { $("led-mode-numbers")!.click(); return false; } a.openSheet(null); a.openSheet("ledger"); return false; }, null, { timeout: 60000, polling: 500 });
  await page.waitForFunction(() => /打切り/.test(document.getElementById("sp-list")?.textContent ?? ""), null, { timeout: 30000 }); await kfm(page, "a => { a.openSheet(null); return 1; }");
  // a bridge with three companions beside it (a railway, an expressway, a 新幹線) draws without errors at a close zoom
  await kfm(page, "a => { const s = a.sim, f = Object.values(s.edges).find((e) => e.state === 'open' && e.built >= 1 && e.cells.length > 3 && !e.mode && !e.facility); let n = 0; for (const [mode, std] of [[null, 'standard'], [null, 'highgrade'], ['rail', 'standard'], ['rail', 'highgrade']]) { const id = 'e.t46.' + n++; s.edges[id] = { ...f, id, facility: 'bridge', facilityName: 'link:試験大橋' + (n > 1 ? '(併設)' : ''), standard: std, built: 1, state: 'open', open: true, hist: [], ...(mode ? { mode, op: 'jnr' } : {}) }; if (!mode) delete s.edges[id].mode; } const p = a.world.cellPos(f.cells[1]); a.r.setView({ cx: p[0], cy: p[1], zoom: 2 }); a.renderRoads(); a.r.roads.redraw(2); return 1; }");
  await page.waitForTimeout(500);
  await kfm(page, "a => { for (const k of Object.keys(a.sim.edges)) if (k.startsWith('e.t46.')) delete a.sim.edges[k]; a.renderRoads(); return 1; }");
  // save and reload
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 120000 });
  expect(await kfm(page, "a => { const r = (Object.values(a.sim.routes).find((r) => r.special === '0') ?? Object.values(a.sim.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 0)); return [a.sim.s46, r.edges.every((x) => a.sim.edges[x.edgeId].built >= 1)]; }")).toEqual([true, true]);
  expect(errs).toEqual([]);
});
