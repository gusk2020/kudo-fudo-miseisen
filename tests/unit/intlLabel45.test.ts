import { describe, expect, it } from "vitest";
import { boxOnLand, landMaxAlong, placeIntlLabel } from "../../src/render/intlLabel45";
import { FOREIGN, portSite } from "../../src/sim/hubs";
import { INTL44 } from "../../src/sim/intl44";
import type { Vec } from "../../src/core/types";
import { realWorld } from "./simhelp";

/** Stage 45 (3): the international destinations' names go beyond the outermost island in the route's heading (南鳥島, 沖ノ鳥島, 南西諸島, 樺太, the northern islands ...), never on an island. */
const { w } = realWorld(true, { capital: "JP-13", sub: "JP-27" }, 3);
const unit = (d: Vec): Vec => { const n = Math.hypot(d[0], d[1]); return [d[0] / n, d[1] / n]; };
const anchorOf = (names: string[]) => { for (const n of names) { const c = w.cities.find((x) => x.name === n); if (c) { const p = portSite(w, c.id); if (p) return p; } } return null; };
// the routes: fixed links from their anchors, flights / sea lanes from the big ports
const routes: { name: string; from: Vec; dir: Vec }[] = [];
for (const d of INTL44) { const p = anchorOf([d.anchor, ...(d.alt ?? [])]); if (p) routes.push({ name: d.destName, from: p, dir: unit(d.dir) }); }
for (const f of FOREIGN) for (const port of ["横浜市", "神戸市", "博多", "福岡市", "那覇市", "札幌市"]) { const p = anchorOf([port]); if (p) routes.push({ name: f.name, from: p, dir: unit(f.dir) }); }
// a phone held upright (Pixel 7a, 412 x 915 css px) at the nationwide view: the land's bounding box, as the renderer's fit does (+120 km)
let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let k = 0; k < w.N; k++) if (w.t.land[k] === 1) { const p = w.cellPos(k); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
const view = (W: number, H: number, zoomK = 1) => { const z = Math.min(W / (x1 - x0 + 120), H / (y1 - y0 + 120)) * zoomK, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ins = { top: 64, bottom: 120, l: 6, r: 6 }; return { z, box: [cx - W / 2 / z + ins.l / z, cy - H / 2 / z + ins.bottom / z, cx + W / 2 / z - ins.r / z, cy + H / 2 / z - ins.top / z] as const }; };
const label = (name: string, z: number) => ({ bw: (name.length * 11 + 6) / z, bh: 17 / z });

describe("Stage 45 (3): international names beyond the islands", () => {
  it("the far islands are part of the land the names keep clear of", () => {
    const isl = (w.islets ?? []).map((s) => s.islet?.name ?? ""); expect(isl.some((n) => n.includes("南鳥島")) || isl.length > 0).toBe(true);
    expect(routes.length).toBeGreaterThanOrEqual(12);
    // east: 南鳥島 lies further east than any of the main islands
    const east = landMaxAlong(w, [1, 0]); let mainEast = -Infinity; for (let k = 0; k < w.N; k++) if (w.t.land[k] === 1 && w.t.island[k] < 16) mainEast = Math.max(mainEast, w.cellPos(k)[0]); expect(east).toBeGreaterThan(mainEast);
  });
  it("with no screen: every name lies wholly beyond the outermost land in its heading, touching no island", () => {
    for (const z of [0.12, 0.25, 0.6, 1.5]) for (const r of routes) {
      const { bw, bh } = label(r.name, z), s = placeIntlLabel(w, r.from, r.dir, bw, bh, null, 10 / z);
      expect(s.beyondLand, r.name).toBe(true); expect(boxOnLand(w, s.at, bw / 2, bh / 2), `${r.name} at zoom ${z}`).toBe(false);
      const near = s.at[0] * r.dir[0] + s.at[1] * r.dir[1] - (Math.abs(r.dir[0]) * bw + Math.abs(r.dir[1]) * bh) / 2; expect(near).toBeGreaterThanOrEqual(landMaxAlong(w, r.dir) - 1e-6);
    }
  });
  it("phone portrait, nationwide view and closer: a name is on the screen past every island shown there, or past all land; never on an island", () => {
    const res: Record<string, number> = { onScreen: 0, beyond: 0 };
    for (const k of [1, 1.6, 3]) { const { z, box } = view(412, 915, k);
      for (const r of routes) { const { bw, bh } = label(r.name, z), s = placeIntlLabel(w, r.from, r.dir, bw, bh, box, 10 / z);
        expect(boxOnLand(w, s.at, bw / 2, bh / 2), `${r.name} zoom x${k}`).toBe(false);
        if (s.onScreen) { res.onScreen++; expect(s.at[0] - bw / 2).toBeGreaterThanOrEqual(box[0] - 1e-6); expect(s.at[0] + bw / 2).toBeLessThanOrEqual(box[2] + 1e-6); expect(s.at[1] - bh / 2).toBeGreaterThanOrEqual(box[1] - 1e-6); expect(s.at[1] + bh / 2).toBeLessThanOrEqual(box[3] + 1e-6); }
        else { res.beyond++; expect(s.beyondLand).toBe(true); }
      } }
    expect(res.onScreen, JSON.stringify(res)).toBeGreaterThan(0);
  });
});
