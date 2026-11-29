import type { EngineContext } from './context';
import { rectsOverlap } from './context';
import { ITEMS } from './furniture/library';
import { OPEN } from './geometry/walls';
import type { PlanPart, ProjectDefinition, Rail, TourStop, Wall } from './types';
import { CatmullRomCurve3, Vector3 } from 'three';

export interface Issue { level: 'error' | 'warn'; area: string; msg: string }

/** Rooms against the dimensions written on the drawings (tolerance 2 cm). */
export function checkMeasurements(spec: { label: string; x: [number, number]; z: [number, number]; w: number; d: number }[]): Issue[] {
  const out: Issue[] = [];
  for (const s of spec) {
    const w = +(s.x[1] - s.x[0]).toFixed(3), d = +(s.z[1] - s.z[0]).toFixed(3);
    const ok = (Math.abs(w - s.w) < 0.021 && Math.abs(d - s.d) < 0.021) || (Math.abs(w - s.d) < 0.021 && Math.abs(d - s.w) < 0.021);
    if (!ok) out.push({ level: 'error', area: 'measure', msg: `${s.label}: drawn ${s.w} × ${s.d} m, model ${w} × ${d} m` });
  }
  return out;
}

const rectOf = (it: any): [number, number, number, number] => { const [w, d] = ITEMS[it.t].size(it.o || {}), sw = it.r % 180 ? d : w, sd = it.r % 180 ? w : d; return [it.x - sw / 2, it.x + sw / 2, it.z - sd / 2, it.z + sd / 2]; };
const TALL: Record<string, number> = { sofa: 0.8, coffee: 0.45, tv: 1.25, dining: 0.9, bed: 1.05, bedS: 0.85, wardrobe: 2.2, kitchen: 2.2, plant: 1.3, lamp: 1.6, wc: 0.85, basin: 1.85, shower: 2.1, tub: 0.6, chair: 0.9, bench: 0.5, shoe: 1.1, desk: 1.15, mail: 1.8, bins: 1.05, lounger: 0.6, planter: 1.0 };

/** Furniture against walls, doors (0.8 m approach), windows, railings and each other. */
export function checkFurniture(name: string, parts: PlanPart[]): Issue[] {
  const out: Issue[] = [], walls = parts.flatMap(p => p.walls), furn = parts.flatMap(p => p.furn);
  const items = furn.filter(i => ITEMS[i.t]?.solid).map(i => ({ i, r: rectOf(i) }));
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) if (rectsOverlap(items[a].r, items[b].r, 0.01)) out.push({ level: 'error', area: name, msg: `${items[a].i.t} at (${items[a].i.x}, ${items[a].i.z}) overlaps ${items[b].i.t} at (${items[b].i.x}, ${items[b].i.z})` });
  for (const w of walls) {
    if ((w as Rail).rail) { for (const it of items) if (rectsOverlap(it.r, [w.x0, w.x1, w.z0, w.z1], 0.01)) out.push({ level: 'error', area: name, msg: `${it.i.t} at (${it.i.x}, ${it.i.z}) hits a railing` }); continue; }
    const wall = w as Wall, alongX = wall.x1 - wall.x0 >= wall.z1 - wall.z0;
    let cur = alongX ? wall.x0 : wall.z0; const solid: number[][] = [];
    for (const [a, b] of [...wall.o].sort((p, q) => p[0] - q[0])) { solid.push([cur, a]); cur = b; }
    solid.push([cur, alongX ? wall.x1 : wall.z1]);
    for (const it of items) for (const [a, b] of solid) { const wr = alongX ? [a, b, wall.z0, wall.z1] : [wall.x0, wall.x1, a, b]; if (rectsOverlap(it.r, wr, 0.02)) out.push({ level: 'error', area: name, msg: `${it.i.t} at (${it.i.x}, ${it.i.z}) intersects a wall` }); }
    for (const [a, b, t] of wall.o) {
      const O = OPEN[t], depth = O.win ? 0.45 : 0.8;
      const zones = alongX ? [[a, b, wall.z0 - depth, wall.z0], [a, b, wall.z1, wall.z1 + depth]] : [[wall.x0 - depth, wall.x0, a, b], [wall.x1, wall.x1 + depth, a, b]];
      for (const it of items) for (const z of zones) {
        if (!rectsOverlap(it.r, z, 0.02)) continue;
        if (O.win) { if ((TALL[it.i.t] ?? 1) > O.s + 0.05 && it.i.t !== 'bed' && !(it.i.t === 'kitchen' && it.i.o?.win)) out.push({ level: 'warn', area: name, msg: `${it.i.t} at (${it.i.x}, ${it.i.z}) stands in front of a window` }); }
        else out.push({ level: 'error', area: name, msg: `${it.i.t} at (${it.i.x}, ${it.i.z}) blocks a door (${t} ${a}–${b})` });
      }
    }
  }
  return out;
}

/** Flood-fills each floor from every front door: every room must be reachable on foot. */
export function checkReachability(ctx: EngineContext, starts: Record<number, [number, number][]>): Issue[] {
  const out: Issue[] = [], G = ctx.grid;
  for (const [lvS, pts] of Object.entries(starts)) {
    const lv = +lvS, seen = new Uint8Array(G.nx * G.nz), q: number[] = [];
    const ok = (i: number, j: number) => { const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell; return G.free(lv, x, z, 0.18); };
    for (const [x, z] of pts) { const i = Math.floor((x - G.x0) / G.cell), j = Math.floor((z - G.z0) / G.cell); if (ok(i, j)) { seen[j * G.nx + i] = 1; q.push(i, j); } else out.push({ level: 'error', area: `L${lv}`, msg: `start point (${x}, ${z}) is blocked` }); }
    while (q.length) { const j = q.pop()!, i = q.pop()!; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= G.nx || b >= G.nz || seen[b * G.nx + a]) continue; if (ok(a, b)) { seen[b * G.nx + a] = 1; q.push(a, b); } } }
    for (const r of ctx.rooms.filter(r => r.lv === lv && (r.fl || r.name === 'Balcony') && Math.min(r.x1 - r.x0, r.z1 - r.z0) >= 0.6 && !/stair/i.test(r.name))) {   // strips under 0.6 m are not rooms
      let reach = false;
      for (let x = r.x0 + 0.05; x < r.x1 && !reach; x += 0.1) for (let z = r.z0 + 0.05; z < r.z1 && !reach; z += 0.1) { const i = Math.floor((x - G.x0) / G.cell), j = Math.floor((z - G.z0) / G.cell); if (seen[j * G.nx + i]) reach = true; }
      if (!reach) out.push({ level: 'error', area: `L${lv}`, msg: `${r.flat} · ${r.name} cannot be reached on foot` });
    }
  }
  return out;
}

/** Samples a tour; reports where the camera passes closer than `r` to walls, doors or furniture. */
export function checkTour(ctx: EngineContext, name: string, stops: TourStop[], r = 0.12): Issue[] {
  const out: Issue[] = [];
  stops.forEach((s, k) => {
    if (s.lv < 0) return;
    const pc = new CatmullRomCurve3(s.pts.map(p => new Vector3(p[0], 0, p[2])), false, 'centripetal');
    let prev = false;
    for (let i = 0; i <= 600; i++) {
      const p = pc.getPointAt(i / 600); let b = false;
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (ctx.grid.blocked(s.lv, p.x + dx, p.z + dz)) b = true;
      if (b && !prev) out.push({ level: 'warn', area: name, msg: `segment ${k} passes within ${r} m of an obstacle at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})` });
      prev = b;
    }
  });
  return out;
}

export function areaReport(P: ProjectDefinition) {
  return P.unitTypes.map(t => {
    const rooms = P.typical.flatMap(p => p.rooms).filter(r => r.flat === t.flat);
    const net = rooms.reduce((a, r) => a + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
    return { flat: t.flat, stated: t.area, net: +net.toFixed(2), ratio: +(net / t.area).toFixed(2) };
  });
}
