import { chromium } from "playwright";
const B = "https://gusk2020.github.io/kudo-fudo-miseisen/", paths = ["", "stage42/", "stage43/", "stage44/", "stage45/", "stage46/", "stage46b/", "stage46c/", "stage46d/", "stage47/"];
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }); let bad = 0;
for (const p of paths) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true }); const page = await ctx.newPage(); const cons = [], errs = [];
  page.on("console", (m) => { if (m.type() === "error") cons.push(m.text()); }); page.on("pageerror", (e) => errs.push(String(e)));
  const r = await page.goto(B + p, { waitUntil: "load", timeout: 120000 }); await page.waitForFunction(() => window.__kfm?.world, null, { timeout: 120000 }).catch(() => {}); await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({ title: document.title, text: (document.body.innerText || "").length, canvas: document.querySelectorAll("canvas").length, world: !!window.__kfm?.world }));
  const ok = r.status() === 200 && info.text > 20 && info.canvas > 0 && info.world && !cons.length && !errs.length; if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"} /${p}  HTTP ${r.status()}  ${JSON.stringify(info)}  console errors ${cons.length}  page errors ${errs.length} ${cons.concat(errs).join(" | ").slice(0, 300)}`); await ctx.close();
}
await b.close(); console.log(`${paths.length - bad}/${paths.length} URLs ok`); process.exit(bad ? 1 : 0);
