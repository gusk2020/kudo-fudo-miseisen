/** Stage 45 on a Pixel 7-size screen (Chromium emulation, not the phone): 国鉄特殊線 in a game started rail-first (the setup, the ceremony, the relocation step, the ledger, save and reload),
 *  the 国道特殊線 wording in any other game, and the international names beyond the islands at the nationwide view, zoomed in and panned. */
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

test("Stage 45: a rail-first start -- 国鉄1号線 (horse-drawn stone guideway), 国鉄特殊線 at the relocation, ledger, save and reload", async ({ page }) => {
  test.setTimeout(1500000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await newGame(page, "shoka");
  expect(await kfm(page, "a => [a.sim.jnr45, a.sim.initPolicy.stance]")).toEqual([true, "shoka"]);
  const r1 = await kfm(page, "a => { const r = Object.values(a.sim.routes).find((r) => r.special === '1'); return r && { g: r.grade, n: r.name, rail: r.edges.map((x) => a.sim.edges[x.edgeId]).filter((e) => e.facility !== 'ferry').every((e) => e.mode === 'rail' && e.horse45 === 0) }; }") as { g: string; n: string; rail: boolean };
  expect(r1.g).toBe("jnr"); expect(r1.n).toContain("国鉄1号線"); expect(r1.rail, "every section a stone guideway railway").toBe(true);
  // the ledger: 国鉄1号線, a railway, with its track (架空の先行技術)
  await kfm(page, "a => { a.sim.speed = 0; a.openSheet(null); a.openSheet('ledger'); return 1; }"); await page.click("#led-mode-numbers"); await page.click("#num-cls-special");
  { const t = await page.textContent("#sp-list"); expect(t).toContain("国鉄1号線"); expect(t).toContain("石の案内路"); expect(t).toContain("架空の先行技術"); }
  await kfm(page, "a => { a.openSheet(null); return 1; }");
  // 1900: the relocation's line is a 国鉄特殊線
  await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); return 1; }");
  await toSeats(page, 1900); expect(await page.textContent("#e22-decide")).toContain("次: 国鉄特殊線"); expect(await page.textContent("#rw-head")).toContain("2/4");
  await page.click("#e22-decide"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
  expect(await page.textContent("#sp-new")).toContain("国鉄0号線");
  { const b = (await page.locator("#tools-wrap").boundingBox())!; expect(b.height, "the compact panel").toBeLessThanOrEqual(260); }
  const caps = await kfm(page, "a => [a.sim.capital, a.sim.subCapital]") as [string, string]; void caps;
  await page.click("#sp-new"); await page.click("#tool-cer-kokudo0").catch(() => {}); await drawLine(page, "東京", "大阪市");
  await page.waitForFunction(() => !!(window as any).__kfm.cerDraft.kokudo0, null, { timeout: 30000 });
  const ok = await kfm(page, "a => a.cerDraft.kokudo0.prev.ok");
  if (ok) { await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); expect(await page.textContent("#rw-review.wiz-review")).toContain("国鉄特殊線"); await page.click("#rw-confirm"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 60000 });
    const r0 = await kfm(page, "a => { const r = Object.values(a.sim.routes).find((r) => r.special === '0'); return r && [r.grade, r.name, r.edges.map((x) => a.sim.edges[x.edgeId]).filter((e) => e.facility !== 'ferry').every((e) => e.mode === 'rail')]; }");
    expect(r0).toEqual(["jnr", expect.stringContaining("国鉄0号線"), true]);
  } else { await page.click("#road0-skip"); }
  // save and reload: still a rail-first game with its 国鉄 lines
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 120000 });
  expect(await kfm(page, "a => [a.sim.jnr45, Object.values(a.sim.routes).find((r) => r.special === '1').grade]")).toEqual([true, "jnr"]);
  expect(errs).toEqual([]);
});

test("Stage 45: any other start keeps 国道特殊線; the international names sit beyond the islands at every view (portrait phone)", async ({ page }) => {
  test.setTimeout(1500000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  await newGame(page, "heisei"); expect(await kfm(page, "a => a.sim.jnr45 ?? null")).toBe(null);
  expect(await kfm(page, "a => Object.values(a.sim.routes).find((r) => r.grade === 'national' && r.number === 1)?.name ?? ''")).toContain("国道1号");
  // international links (all opened, for the drawing) and the nationwide view; then closer and panned
  await kfm(page, "a => { a.sim.speed = 0; const L = a.sim.intl44 ?? (a.sim.intl44 = { links: [], merit: 0, lastYear: 1800 }); const A = { tsushima: ['唐津市', '福岡市', '北九州市'], mamiya: ['恵須取', '敷香', '豊原', '大泊'], taiwan: ['那覇市', '鹿児島市'], ecs: ['長崎市', '佐世保市', '福岡市'], kuril: ['紗那(択捉島)', '根室市', '釧路市'] }; for (const [id, ns] of Object.entries(A)) { const c = ns.map((n) => a.world.cities.find((x) => x.name === n)).find(Boolean); if (c && !L.links.some((x) => x.id === id)) L.links.push({ id, name: id, dest: id, destName: id + '方面', mode: 'road+rail', method: '', anchor: c.id, state: 'open', progress: 1, hist: [] }); } return L.links.length; }");
  // (the anchors are the definitions' own; a link whose anchor town this world lacks is simply not drawn)
  const landHit = `a => { const w = a.world, sp = a.r.roads.intlDrawn.spots, bad = []; for (const s of sp) { const x0 = s.at[0] - s.w / 2, x1 = s.at[0] + s.w / 2, y0 = s.at[1] - s.h / 2, y1 = s.at[1] + s.h / 2; for (let k = 0; k < w.N; k++) { if (w.t.land[k] !== 1) continue; const p = w.cellPos(k); if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) { bad.push(s.name); break; } } for (const i of w.islets ?? []) if (i.pos[0] >= x0 && i.pos[0] <= x1 && i.pos[1] >= y0 && i.pos[1] <= y1) bad.push(s.name + '(' + i.islet.name + ')'); } return { n: sp.length, on: sp.filter((s) => s.onScreen).length, bad }; }`;
  const views: string[] = ["a => { a.r.fit(a.s); return 1; }", "a => { a.r.fit(a.s); a.r.setView({ zoom: a.r.view.zoom * 1.8 }); return 1; }", "a => { a.r.fit(a.s); a.r.setView({ zoom: a.r.view.zoom * 1.8, cx: a.r.view.cx - 300, cy: a.r.view.cy - 300 }); return 1; }", "a => { a.r.fit(a.s); a.r.setView({ zoom: a.r.view.zoom * 3, cx: a.r.view.cx + 500, cy: a.r.view.cy + 400 }); return 1; }"];
  for (const v of views) {
    await kfm(page, v); await page.waitForTimeout(400); await kfm(page, "a => { a.renderRoads(); a.r.roads.redraw(a.r.view.zoom); return 1; }");
    const res = await kfm(page, landHit) as { n: number; on: number; bad: string[] }; console.log("S45 intl", v.slice(0, 60), JSON.stringify(res));
    expect(res.n, "names drawn").toBeGreaterThan(0); expect(res.bad, "no name on an island").toEqual([]);
  }
  // the 国際線 layer still switches them all off
  await kfm(page, "a => { a.s.layers.intl = false; a.renderRoads(); a.r.roads.redraw(a.r.view.zoom); return 1; }"); expect(await kfm(page, "a => a.r.roads.intlDrawn.labels.length")).toBe(0);
  await kfm(page, "a => { a.s.layers.intl = true; return 1; }");
  // the relocation step wording in a road game
  await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); return 1; }");
  await toSeats(page, 1900); expect(await page.textContent("#e22-decide")).toContain("次: 国道特殊線"); await page.click("#e22-decide"); await page.waitForSelector("#sp-row"); expect(await page.textContent("#sp-new")).toContain("国道0号");
  await page.click("#road0-skip"); expect(errs).toEqual([]);
});
