import type { EngineContext } from '../context';
import { rectsOverlap } from '../context';
import type { OpeningType, Rail, Room, StairDef, Wall, WallLike } from '../types';

/** Opening catalogue: sill height, head height, and what fills the hole. */
export const OPEN: Record<OpeningType, { s: number; h: number; leaf?: string; glass?: boolean; lift?: boolean; win?: boolean; curtain?: boolean; shop?: boolean }> = {
  d: { s: 0, h: 2.1, leaf: 'door' }, E: { s: 0, h: 2.2, leaf: 'entryDoor' },
  g: { s: 0, h: 2.3, glass: true }, o: { s: 0, h: 2.35 }, L: { s: 0, h: 2.15, lift: true }, G: { s: 0, h: 3.0, glass: true },
  wL: { s: 0.85, h: 2.45, win: true, curtain: true }, wB: { s: 0.8, h: 2.4, win: true, curtain: true },
  wK: { s: 1.05, h: 2.3, win: true }, wS: { s: 1.6, h: 2.25, win: true }, wC: { s: 1.0, h: 2.45, win: true },
  wG: { s: 0.1, h: 3.9, win: true, shop: true }, wH: { s: 4.5, h: 5.3, win: true }
};

/** Doors swing into the more private room: WC > bedroom/kitchen > living > corridor. */
export const doorScore = (n: string) => /WC|Bath|Toilet/.test(n) ? 3 : /Bedroom|Kitchen|Maid|Shop|Garbage|passage/.test(n) ? 2 : /Corridor|lobby|Lobby|stair|Service/.test(n) ? 0 : 1;

export interface DoorRecord { lv: number; rect: [number, number, number, number]; opening: [number, number, number, number]; type: OpeningType }

export function buildWall(ctx: EngineContext, w: WallLike, lv: number, rooms: Room[], doors: DoorRecord[]) {
  if ((w as Rail).rail) return buildRail(ctx, w as Rail, lv);
  const wall = w as Wall, L = ctx.levels[lv], y0 = L.y, H = L.h, A = ctx.arch;
  const alongX = (wall.x1 - wall.x0) >= (wall.z1 - wall.z0);
  const a0 = alongX ? wall.x0 : wall.z0, a1 = alongX ? wall.x1 : wall.z1;
  const t0 = alongX ? wall.z0 : wall.x0, t1 = alongX ? wall.z1 : wall.x1, tm = (t0 + t1) / 2;
  const ext = 'nsew'.includes(wall.k), outerLow = wall.k === 'n' || wall.k === 'w';
  const wb = (m: string, a: number, b: number, ya: number, yb: number, ta: number, tb: number) => alongX ? ctx.box(A, m, a, b, ya, yb, ta, tb, lv) : ctx.box(A, m, ta, tb, ya, yb, a, b, lv);
  const piece = (a: number, b: number, ya: number, yb: number) => {
    if (b - a < 0.005 || yb - ya < 0.005) return;
    if (ext) {
      const f = 0.06, inA = outerLow ? t0 + f : t0, inB = outerLow ? t1 : t1 - f, oA = outerLow ? t0 : t1 - f, oB = outerLow ? t0 + f : t1;
      wb('wallInt', a, b, ya, yb, inA, inB); wb('wallExt', a, b, ya, yb, oA, oB);
    } else wb('wallInt', a, b, ya, yb, t0, t1);
    if (ya - y0 < 1.6 && yb - y0 > 0.3) { if (alongX) ctx.grid.mark(lv, a, b, t0, t1); else ctx.grid.mark(lv, t0, t1, a, b); }
    if (Math.abs(ya - y0) < 1e-6 && lv !== ctx.ROOF) { // skirting board
      const sh = 0.09, e = 0.012;
      if (ext) { const fa = outerLow ? t1 : t0 - e, fb = outerLow ? t1 + e : t0; wb('doorFrame', a, b, ya, ya + sh, fa, fb); }
      else wb('doorFrame', a, b, ya, ya + sh, t0 - e, t1 + e);
    }
  };
  const ops = [...wall.o].sort((p, q) => p[0] - q[0]);
  let cur = a0;
  ops.forEach(([oa, ob, type, hint], i) => {
    const O = OPEN[type];
    piece(cur, oa, y0, y0 + H);
    if (O.s > 0) piece(oa, ob, y0, y0 + O.s);
    piece(oa, ob, y0 + Math.min(O.h, H), y0 + H);
    const nextA = i + 1 < ops.length ? ops[i + 1][0] : a1;
    fixtures(ctx, { O, type, alongX, oa, ob, t0, t1, tm, y0, ext, outerLow, lv, rooms, before: oa - cur, after: nextA - ob, hint, wb, doors });
    cur = ob;
  });
  piece(cur, a1, y0, y0 + H);
}

function fixtures(ctx: EngineContext, f: any) {
  const { O, type, alongX, oa, ob, t0, t1, tm, y0, ext, outerLow, lv, rooms, before, after, hint, wb, doors } = f;
  const w = ob - oa, fr = 0.05, A = ctx.arch;
  if (O.win || O.glass) {
    const ys = y0 + O.s, yh = y0 + O.h, fa = tm - 0.035, fb = tm + 0.035;
    wb('frame', oa, ob, ys, ys + fr, fa, fb); wb('frame', oa, ob, yh - fr, yh, fa, fb);
    wb('frame', oa, oa + fr, ys, yh, fa, fb); wb('frame', ob - fr, ob, ys, yh, fa, fb);
    const nM = O.shop ? Math.max(1, Math.round(w / 1.3)) - 1 : (w > 1.5 ? 1 : 0);
    for (let i = 1; i <= nM; i++) { const a = oa + (w * i) / (nM + 1); wb('frame', a - 0.025, a + 0.025, ys, yh, fa, fb); }
    if (O.shop) wb('frame', oa, ob, y0 + 3.0, y0 + 3.06, fa, fb);
    wb('glass', oa + fr, ob - fr, ys + fr, yh - fr, tm - 0.012, tm + 0.012);
    if (O.win && !O.shop && O.s > 0.5 && ext) { const ia = outerLow ? t1 - 0.02 : t0 - 0.06, ib = outerLow ? t1 + 0.06 : t0 + 0.02; wb('doorFrame', oa - 0.04, ob + 0.04, ys - 0.03, ys, ia, ib); }
    if (O.glass && !O.shop) { const hy = y0 + 1.05; wb('handle', (oa + ob) / 2 - 0.01, (oa + ob) / 2 + 0.01, hy - 0.15, hy + 0.15, tm - 0.06, tm + 0.06); }
    if (O.curtain && ext) curtains(ctx, alongX, oa, ob, outerLow ? t1 : t0, outerLow ? 1 : -1, y0, O.h, lv, wb);
    return;
  }
  if (O.lift) {
    wb('steel', oa, ob, y0, y0 + O.h, tm - 0.03, tm + 0.03);
    wb('frame', (oa + ob) / 2 - 0.006, (oa + ob) / 2 + 0.006, y0, y0 + O.h, tm - 0.04, tm + 0.04);
    wb('frame', oa - 0.05, ob + 0.05, y0 + O.h, y0 + O.h + 0.08, t0 - 0.01, t1 + 0.01);
    wb('downlight', ob + 0.12, ob + 0.2, y0 + 1.0, y0 + 1.12, t1, t1 + 0.012); // call button
    return;
  }
  if (!O.leaf) return;
  wb('doorFrame', oa - 0.06, oa, y0, y0 + O.h + 0.06, t0 - 0.015, t1 + 0.015);
  wb('doorFrame', ob, ob + 0.06, y0, y0 + O.h + 0.06, t0 - 0.015, t1 + 0.015);
  wb('doorFrame', oa - 0.06, ob + 0.06, y0 + O.h, y0 + O.h + 0.06, t0 - 0.015, t1 + 0.015);
  const mid = (oa + ob) / 2;
  const side = (s: number) => { const px = alongX ? mid : s > 0 ? t1 + 0.4 : t0 - 0.4, pz = alongX ? (s > 0 ? t1 + 0.4 : t0 - 0.4) : mid; const r = rooms.find(r => px >= r.x0 && px <= r.x1 && pz >= r.z0 && pz <= r.z1); return r ? doorScore(r.name) : -1; };
  const s0 = side(1) >= side(-1) ? 1 : -1, h0: 'a' | 'b' = hint || (before <= after ? 'a' : 'b');
  const lw = w - 0.03, th = 0.04;
  const leafRect = (s: number, h: string): [number, number, number, number] => { const ha = h === 'a' ? oa + 0.01 : ob - 0.01 - th, face = s > 0 ? t1 : t0, ta = s > 0 ? face : face - lw, tb = s > 0 ? face + lw : face; return alongX ? [ha, ha + th, ta, tb] : [ta, tb, ha, ha + th]; };
  const opts: [number, 'a' | 'b'][] = [[s0, h0], [s0, h0 === 'a' ? 'b' : 'a'], [-s0, h0], [-s0, h0 === 'a' ? 'b' : 'a']];
  let pick = opts[0];
  for (const o of opts) { const R = leafRect(o[0], o[1]); if (!ctx.curRects.some(fr2 => rectsOverlap(R, fr2, 0.01)) && !ctx.leafRects.some(fr2 => rectsOverlap(R, fr2, -0.02))) { pick = o; break; } }
  const [s, h] = pick, R = leafRect(s, h);
  ctx.leafRects.push(R);
  ctx.box(A, O.leaf, R[0], R[1], y0 + 0.01, y0 + O.h - 0.01, R[2], R[3], lv);
  ctx.grid.mark(lv, R[0], R[1], R[2], R[3]);
  const freeEdge = s > 0 ? (alongX ? R[3] : R[1]) - 0.07 : (alongX ? R[2] : R[0]) + 0.07, hy = y0 + 1.02;
  if (alongX) ctx.box(A, 'handle', R[0] - 0.05, R[1] + 0.05, hy, hy + 0.02, freeEdge - 0.06, freeEdge + 0.06, lv);
  else ctx.box(A, 'handle', freeEdge - 0.06, freeEdge + 0.06, hy, hy + 0.02, R[2] - 0.05, R[3] + 0.05, lv);
  doors.push({ lv, rect: R, opening: alongX ? [oa, ob, t0, t1] : [t0, t1, oa, ob], type });
}

function curtains(ctx: EngineContext, alongX: boolean, oa: number, ob: number, face: number, dir: number, y0: number, head: number, lv: number, wb: any) {
  const off = face + dir * 0.09, yTop = y0 + head + 0.14, yBot = y0 + 0.03;
  const panel = (a: number, b: number) => {   // gathered linen: alternating folds
    const n = 5, pw = (b - a) / n;
    for (let i = 0; i < n; i++) { const d = (i % 2 ? 0.03 : -0.004) * dir; wb('curtain', a + i * pw, a + (i + 1) * pw + 0.008, yBot, yTop, Math.min(off + d - 0.02, off + d + 0.02), Math.max(off + d - 0.02, off + d + 0.02)); }
  };
  panel(oa - 0.38, oa - 0.02); panel(ob + 0.02, ob + 0.38);
  const rod = ob + 0.44 - (oa - 0.44);
  if (alongX) ctx.prim(ctx.arch, 'cyl', 'lampBody', (oa + ob) / 2, yTop + 0.03, off, 0.025, rod, 0.025, 0, 0, Math.PI / 2, lv);
  else ctx.prim(ctx.arch, 'cyl', 'lampBody', off, yTop + 0.03, (oa + ob) / 2, 0.025, rod, 0.025, Math.PI / 2, 0, 0, lv);
}

function buildRail(ctx: EngineContext, w: Rail, lv: number) {
  const y0 = ctx.levels[lv].y, alongX = (w.x1 - w.x0) >= (w.z1 - w.z0), A = ctx.arch;
  const a0 = alongX ? w.x0 : w.z0, a1 = alongX ? w.x1 : w.z1, tm = alongX ? (w.z0 + w.z1) / 2 : (w.x0 + w.x1) / 2;
  const wb = (m: string, a: number, b: number, ya: number, yb: number, ta: number, tb: number) => alongX ? ctx.box(A, m, a, b, ya, yb, ta, tb, lv) : ctx.box(A, m, ta, tb, ya, yb, a, b, lv);
  wb('wallExt', a0, a1, y0, y0 + 0.12, tm - 0.06, tm + 0.06);
  wb('railGlass', a0 + 0.02, a1 - 0.02, y0 + 0.12, y0 + 1.02, tm - 0.01, tm + 0.01);
  wb('rail', a0, a1, y0 + 1.02, y0 + 1.07, tm - 0.03, tm + 0.03);
  const n = Math.max(1, Math.round((a1 - a0) / 1.2));
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; wb('rail', a - 0.02, a + 0.02, y0 + 0.12, y0 + 1.02, tm - 0.02, tm + 0.02); }
  if (alongX) ctx.grid.mark(lv, a0, a1, tm - 0.08, tm + 0.08); else ctx.grid.mark(lv, tm - 0.08, tm + 0.08, a0, a1);
}

/** Switchback stair rising H from level lv (multi-cycle for tall storeys). */
export function buildStair(ctx: EngineContext, st: StairDef, lv: number, H: number, cycles: number) {
  const A = ctx.arch, y0 = ctx.levels[lv].y, xm = (st.x0 + st.x1) / 2, run = Math.abs(st.zCorr - st.zWall);
  const cycleH = H / cycles, nR = Math.round(cycleH / 2 / 0.167), rise = cycleH / 2 / nR, tread = 0.27;
  const flightLen = (nR - 1) * tread, landD = run - flightLen, d = st.dir;
  for (let c = 0; c < cycles; c++) {
    const yb = y0 + c * cycleH;
    for (const [fi, xa, xb] of [[0, st.x0 + 0.05, xm - 0.06], [1, xm + 0.06, st.x1 - 0.05]] as [number, number, number][]) {
      const ys = yb + (fi * cycleH) / 2;
      for (let i = 0; i < nR - 1; i++) {
        const zs = fi === 0 ? st.zCorr + d * i * tread : st.zCorr + d * (flightLen - (i + 1) * tread), ytop = ys + (i + 1) * rise;
        ctx.box(A, 'stair', xa, xb, ytop - rise - 0.05, ytop, Math.min(zs, zs + d * tread), Math.max(zs, zs + d * tread), lv);
        const nose = fi === 0 ? zs : zs + d * tread;   // dark anti-slip nosing strip
        ctx.box(A, 'frame', xa, xb, ytop - 0.004, ytop + 0.002, Math.min(nose, nose + d * 0.04 * (fi === 0 ? 1 : -1)), Math.max(nose, nose + d * 0.04 * (fi === 0 ? 1 : -1)), lv);
      }
      const len = Math.hypot(flightLen, cycleH / 2 - rise), ang = Math.atan2(cycleH / 2 - rise, flightLen);
      const zc = st.zCorr + (d * flightLen) / 2, yc = ys + cycleH / 4 - 0.12, th = (fi === 0 ? -1 : 1) * d * ang;
      ctx.prim(A, 'box', 'stair', (xa + xb) / 2, yc, zc, xb - xa, 0.14, len, th, 0, 0, lv);
      const hx = fi === 0 ? st.x0 + 0.08 : st.x1 - 0.08;
      ctx.prim(A, 'cyl', 'rail', hx, yc + 1.0, zc, 0.045, len, 0.045, Math.PI / 2 + th, 0, 0, lv);
    }
    const zl0 = st.zWall, zl1 = st.zWall - d * landD;
    ctx.box(A, 'stair', st.x0 + 0.02, st.x1 - 0.02, yb + cycleH / 2 - 0.2, yb + cycleH / 2, Math.min(zl0, zl1), Math.max(zl0, zl1), lv);
    if (c < cycles - 1) ctx.box(A, 'stair', st.x0 + 0.02, st.x1 - 0.02, yb + cycleH - 0.2, yb + cycleH, Math.min(st.zCorr, st.zCorr - d * 0.6), Math.max(st.zCorr, st.zCorr - d * 0.6), lv);
  }
  const za = st.zWall - d * landD, zb = st.zCorr;
  ctx.box(A, 'wallInt', xm - 0.05, xm + 0.05, y0, y0 + H + 1.0, Math.min(za, zb), Math.max(za, zb), lv);
  ctx.grid.mark(lv, st.x0, st.x1, Math.min(st.zWall, st.zCorr), Math.max(st.zWall, st.zCorr));
}
