import { it } from "vitest";
import { boxOnLand, placeIntlLabel } from "../../src/render/intlLabel45";
import { FOREIGN, portSite } from "../../src/sim/hubs";
import { INTL44 } from "../../src/sim/intl44";
import type { Vec } from "../../src/core/types";
import { realWorld } from "./simhelp";
it.skipIf(!process.env.KFM_PROBE)("old vs new intl label placement", () => {
  const { w } = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3);
  const unit = (d: Vec): Vec => { const n = Math.hypot(d[0], d[1]); return [d[0] / n, d[1] / n]; };
  const anchorOf = (ns: string[]) => { for (const n of ns) { const c = w.cities.find((x) => x.name === n); if (c) { const p = portSite(w, c.id); if (p) return p; } } return null; };
  const routes: { name: string; from: Vec; dir: Vec }[] = [];
  for (const d of INTL44) { const p = anchorOf([d.anchor, ...(d.alt ?? [])]); if (p) routes.push({ name: d.destName, from: p, dir: unit(d.dir) }); }
  for (const f of FOREIGN) { const p = anchorOf(["横浜市", "神戸市"]); if (p) routes.push({ name: f.name, from: p, dir: unit(f.dir) }); }
  const c0 = w.cellPos(0), c1 = w.cellPos(w.N - 1), x0 = Math.min(c0[0], c1[0]), x1 = Math.max(c0[0], c1[0]), y0 = Math.min(c0[1], c1[1]), y1 = Math.max(c0[1], c1[1]);
  const toEdge = (p: Vec, d: Vec): Vec => { let t = Infinity; if (d[0] > 1e-9) t = Math.min(t, (x1 - p[0]) / d[0]); if (d[0] < -1e-9) t = Math.min(t, (x0 - p[0]) / d[0]); if (d[1] > 1e-9) t = Math.min(t, (y1 - p[1]) / d[1]); if (d[1] < -1e-9) t = Math.min(t, (y0 - p[1]) / d[1]); return [p[0] + d[0] * t, p[1] + d[1] * t]; };
  const out: string[] = [];
  for (const z of [0.15, 0.3, 0.6]) { let oldHit = 0, newHit = 0; const hits: string[] = [];
    for (const r of routes) { const bw = (r.name.length * 11 + 6) / z, bh = 17 / z, to = toEdge(r.from, r.dir), cx = Math.max(x0 + bw / 2, Math.min(x1 - bw / 2, to[0])), cy = Math.max(y0 + bh / 2, Math.min(y1 - bh / 2, to[1]));
      if (boxOnLand(w, [cx, cy], bw / 2, bh / 2, 10 / z)) { oldHit++; hits.push(r.name); } const s = placeIntlLabel(w, r.from, r.dir, bw, bh, null, 10 / z); if (boxOnLand(w, s.at, bw / 2, bh / 2, 10 / z)) newHit++; }
    out.push(`zoom ${z}: routes ${routes.length}, old on/near an island ${oldHit} (${[...new Set(hits)].join("・")}), new ${newHit}`); }
  console.log(out.join("\n"));
});
