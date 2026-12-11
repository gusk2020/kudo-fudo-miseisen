/** Issue #106 (Stage 46b, Pixel 7a report): the special line 0 at the relocation could not be drawn on after its first stroke and had no way to select a section or move a point.
 *  Pixel 7-size Chromium emulation (not the phone). The whole edit cycle of line 0 -- and of line 1 before it -- on a portrait screen, both a road-first and a rail-first start. */
import { expect, test, type Page } from "@playwright/test";
test.use({ actionTimeout: 20000 });
const kfm = (page: Page, f: string) => page.evaluate(`(() => { const a = window.__kfm; return (${f})(a); })()`);
const pos = (page: Page, n: string) => kfm(page, `a => a.world.cities.find((c) => c.name === '${n}').pos`) as Promise<[number, number]>, scr = (page: Page, p: [number, number]) => page.evaluate((q) => (window as any).__kfm.r.worldToScreen(q), p) as Promise<[number, number]>;
/** centre the given places in the map above the bottom panel */
async function frame(page: Page, ps: [number, number][]) { const cx = ps.reduce((t, p) => t + p[0], 0) / ps.length, cy = ps.reduce((t, p) => t + p[1], 0) / ps.length; await page.evaluate(([cx, cy]) => { const H = window.innerHeight, top = Math.min(H, document.getElementById("toolbar")?.getBoundingClientRect().top ?? H); (window as any).__kfm.r.setView({ cx, cy: cy + (top / 2 - H / 2) / 0.9, zoom: 0.9 }); }, [cx, cy] as const); await page.waitForTimeout(400); }
async function drawLine(page: Page, from: string, to: string) { const a = await pos(page, from), b = await pos(page, to); await frame(page, [a, b]); const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(A[0] + ((B[0] - A[0]) * i) / 24, A[1] + ((B[1] - A[1]) * i) / 24); await page.mouse.up(); await page.waitForTimeout(400); }
async function tapAt(page: Page, w: [number, number]) { const S = await scr(page, w); await page.mouse.click(S[0], S[1]); await page.waitForTimeout(300); }
async function dragFromTo(page: Page, a: [number, number], b: [number, number]) { const A = await scr(page, a), B = await scr(page, b); await page.mouse.move(A[0], A[1]); await page.mouse.down(); for (let i = 1; i <= 12; i++) await page.mouse.move(A[0] + ((B[0] - A[0]) * i) / 12, A[1] + ((B[1] - A[1]) * i) / 12); await page.mouse.up(); await page.waitForTimeout(400); }
const strokes = (page: Page, k: string) => kfm(page, `a => JSON.parse(JSON.stringify(a.cerDraft.${k}?.strokes ?? []))`) as Promise<[number, number][][]>;
const waitN = (page: Page, k: string, n: number) => page.waitForFunction(([k, n]) => (((window as any).__kfm.cerDraft[k as string]?.strokes.length ?? 0) === (n as number)), [k, n] as const, { timeout: 30000 });
const midOf = (s: [number, number][]) => { const i = Math.floor((s.length - 1) / 2); return [(s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2] as [number, number]; };
async function toRelocation(page: Page) {
  await kfm(page, "a => { a.sim.policy.mode = 'autoReloc'; a.ffYears(88); a.runner.settle(); const s = a.sim; s.policy.pending = null; s.kaigen.pending = null; s.kaigen.next = 1940; s.policy.mode = 'priority'; s.month = (1900 - s.startYear) * 12; s.speed = 20; return 1; }");
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "pending", null, { timeout: 180000 }); await page.waitForSelector("#e22-box");
  await page.click("[id^=e22-era-]:not(.blocked)"); await page.click("#e22-next"); await page.waitForSelector("#e22-decide"); await page.click("#e22-decide");
  await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "road0", null, { timeout: 60000 }); await page.waitForSelector("#sp-row");
}

for (const stance of ["shubun", "shoka"] as const) test(`Issue #106: line 0 is edited like line 1 -- draw, add, select, move, final check, back, add, open, reload (${stance})`, async ({ page }) => {
  test.setTimeout(1800000); await page.setViewportSize({ width: 412, height: 915 }); const errs: string[] = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("dialog", (d) => void d.accept());
  // ===== the opening line 1, edited with every mode (and LEFT in 点を動かす, as a player may) =====
  await page.goto("/?nointro"); await page.waitForFunction(() => (window as any).__kfm?.world, null, { timeout: 90000 });
  await kfm(page, `a => { a.era86.stance = '${stance}'; if (a.wizGo) a.wizGo(3); return 1; }`); await page.click("#tool-cer-kokudo1");
  await drawLine(page, "東京", "名古屋市"); await waitN(page, "kokudo1", 1); await drawLine(page, "名古屋市", "大阪市"); await waitN(page, "kokudo1", 2);
  await page.click("#cer-mode-pick"); { const s = await strokes(page, "kokudo1"); await frame(page, [midOf(s[1])]); await tapAt(page, midOf(s[1])); } expect(await kfm(page, "a => a.cerSel")).toBe(1);
  await page.click("#cer-mode-move"); { const s = await strokes(page, "kokudo1"), p = s[0][Math.floor(s[0].length / 2)]; await frame(page, [p]); await dragFromTo(page, p, [p[0], p[1] - 15]); const t = await strokes(page, "kokudo1"); expect(JSON.stringify(t[0]), "line 1: a point moved").not.toBe(JSON.stringify(s[0])); expect(t.length).toBe(2); }
  expect(await kfm(page, "a => a.cerDraft.kokudo1.prev.ok")).toBe(true);
  await kfm(page, "a => a.wizGo(0)"); await page.waitForFunction(() => { const a = (window as any).__kfm; return !a.generating && !!a.terrain; }, null, { timeout: 90000 }); for (let k = 0; k < 4; k++) await page.click("#wiz-ok");
  await kfm(page, `a => { a.era86.stance = '${stance}'; return 1; }`); await page.click("#cer-go"); await page.waitForFunction(() => (window as any).__kfm.sim, null, { timeout: 120000 });

  // ===== the relocation: a new line 0 =====
  await toRelocation(page); await page.click("#sp-new"); await page.click("#tool-cer-kokudo0");
  const mode0 = await kfm(page, "a => a.cerMode"); console.log("L0 mode on entry", mode0); expect(mode0, "line 0 starts in 描く, whatever line 1 was left in").toBe("draw");
  // 1st stroke beyond the capital, 2nd stroke elsewhere: both are added (no switch to selecting)
  await drawLine(page, "宇都宮市", "東京"); await waitN(page, "kokudo0", 1);
  await drawLine(page, "神戸市", "大阪市"); await waitN(page, "kokudo0", 2);
  expect(await kfm(page, "a => a.cerMode")).toBe("draw");
  { const s = await page.locator("#cer-status-kokudo0").evaluate((e) => ({ text: e.textContent ?? "", bad: e.classList.contains("badc") })); console.log("L0 two strokes", JSON.stringify(s)); expect(s.text).toContain("描画中"); expect(s.bad).toBe(false); }
  // the same edit buttons as line 1
  for (const id of ["#cer-mode-draw", "#cer-mode-move", "#cer-mode-pick", "#cer-undo", "#cer-redo", "#cer-restart"]) expect(await page.locator(id).count(), id).toBe(1);
  // select section 2, delete it, undo the delete
  await page.click("#cer-mode-pick"); { const s = await strokes(page, "kokudo0"); await frame(page, [midOf(s[1])]); await tapAt(page, midOf(s[1])); }
  expect(await kfm(page, "a => a.cerSel")).toBe(1); await page.click("#cer-del"); await waitN(page, "kokudo0", 1); await page.click("#cer-undo"); await waitN(page, "kokudo0", 2);
  // move a point of section 1
  await page.click("#cer-mode-move"); { const s = await strokes(page, "kokudo0"), p = s[0][Math.floor(s[0].length / 2)]; await frame(page, [p]); await dragFromTo(page, p, [p[0] + 12, p[1]]); const t = await strokes(page, "kokudo0"); expect(JSON.stringify(t[0]), "line 0: a point moved").not.toBe(JSON.stringify(s[0])); expect(t.length).toBe(2); }
  // final check now: refused, the missing seat named, the drawing kept
  await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForSelector("#toast:not([hidden])");
  { const t = await page.textContent("#toast"); console.log("L0 confirm", t); expect(t).toContain("開通できません"); } expect(await kfm(page, "a => a.sim.e2200?.state")).toBe("road0"); expect((await strokes(page, "kokudo0")).length).toBe(2);
  await page.waitForSelector("#toast", { state: "hidden", timeout: 10000 });
  // back: still 2 strokes, and drawing continues (the mode is 描く again)
  await page.click("#rw-back"); await page.waitForSelector("#sp-row"); expect(await kfm(page, "a => a.cerDraft.kokudo0.strokes.length"), "back keeps the drawing").toBe(2); await page.click("#tool-cer-kokudo0");
  await page.click("#cer-mode-draw"); await drawLine(page, "名古屋市", "横浜市"); await waitN(page, "kokudo0", 3); await drawLine(page, "京都市", "名古屋市"); await waitN(page, "kokudo0", 4);
  { const p = await kfm(page, "a => { const p = a.cerDraft.kokudo0.prev; return { ok: p.ok, r: p.reasons, filled: p.filled?.n ?? 0 }; }") as { ok: boolean; r: string[] }; console.log("L0 prev", JSON.stringify(p)); expect(p.ok, p.r.join()).toBe(true); }
  await page.click("#rw-review"); await page.waitForSelector("#rw-confirm"); await page.click("#rw-confirm"); await page.waitForFunction(() => (window as any).__kfm.sim.e2200?.state === "done", null, { timeout: 60000 });
  const r0 = await kfm(page, "a => { const s = a.sim, r = Object.values(s.routes).find((r) => r.special === '0' && r.active !== false) ?? Object.values(s.routes).find((r) => (r.grade === 'national' || r.grade === 'jnr') && r.number === 0); return { id: r.id, grade: r.grade, open: r.edges.every((x) => s.edges[x.edgeId].built >= 1), edges: JSON.stringify(r.edges) }; }") as { id: string; grade: string; open: boolean; edges: string };
  expect(r0.grade).toBe(stance === "shoka" ? "jnr" : "national"); expect(r0.open).toBe(true);
  await page.evaluate(async () => { await (window as any).__kfm.persist(true); }); await page.reload(); await page.waitForFunction(() => (window as any).__kfm?.sim, null, { timeout: 120000 });
  expect(await kfm(page, `a => JSON.stringify(a.sim.routes['${r0.id}'].edges)`)).toBe(r0.edges);
  expect(errs).toEqual([]);
});
