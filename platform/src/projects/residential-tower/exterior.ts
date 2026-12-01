import * as THREE from 'three';
import type { EngineContext } from '@/engine/context';
import { rng } from '@/engine/context';
import { buildWall, type DoorRecord } from '@/engine/geometry/walls';
import { W } from '@/engine/plan';
import type { MaterialLibrary } from '@/engine/materials/library';
import type { ProjectHooks } from '@/engine/builder';
import { GF } from './plan';
import { site } from './site';

const PI = Math.PI;

/* ---------- ground floor extras: plinth, steps, shops, timber band, signage ---------- */
function shop(ctx: EngineContext, [x0, x1, z0, z1, side]: [number, number, number, number, string], idx: number) {
  const y = ctx.levels[0].y, lv = 0, A = ctx.arch;
  const Wd = side === 'e' ? z1 - z0 : x1 - x0, Dp = side === 'e' ? x1 - x0 : z1 - z0;
  const toP = (u: number, v: number) => side === 'e' ? [x1 - v, z0 + u] : side === 'n' ? [x0 + u, z0 + v] : [x0 + u, z1 - v];
  const garments = ['toyA', 'toyB', 'toyC', 'mannequin', 'accent', 'carBody'];
  const put = (g: string, m: string, u: number, yy: number, v: number, su: number, sy: number, sv: number, solid = false) => {
    const [px, pz] = toP(u, v), alongU = side !== 'e', sx = alongU ? su : sv, sz = alongU ? sv : su;
    ctx.prim(A, g, m, px, y + yy, pz, sx, sy, sz, 0, 0, 0, lv);
    if (solid) ctx.grid.mark(lv, px - sx / 2, px + sx / 2, pz - sz / 2, pz + sz / 2);
  };
  for (let i = 0; i < 3; i++) put('box', 'shopLight', (Wd * (i + 0.5)) / 3, 5.4, Dp * 0.5, 0.9, 0.03, Math.min(2.2, Dp * 0.5));
  for (const s of [-1, 1]) {
    const u = Wd / 2 + s * Wd * 0.25;
    put('cyl', 'frame', u, 0.02, 0.9, 0.36, 0.04, 0.36, true); put('cyl', 'mannequin', u, 0.55, 0.9, 0.06, 1.0, 0.06);
    put('box', garments[(idx + s + 6) % 6], u, 1.25, 0.9, 0.42, 0.62, 0.24); put('sph', 'mannequin', u, 1.72, 0.9, 0.2, 0.24, 0.2);
  }
  for (const s of [-1, 1]) {
    const u = Wd / 2 + s * Wd * 0.24, v = Dp * 0.48, len = Math.min(1.4, Wd * 0.32);
    put('box', 'steel', u, 1.5, v, len, 0.03, 0.03); put('box', 'steel', u - len / 2, 0.75, v, 0.03, 1.5, 0.03); put('box', 'steel', u + len / 2, 0.75, v, 0.03, 1.5, 0.03);
    for (let k = 0; k < 7; k++) put('box', garments[(k + idx) % 6], u - len / 2 + 0.12 + (k * (len - 0.24)) / 6, 1.12, v, 0.05, 0.72, 0.44);
    const [ax, az] = toP(u - len / 2 - 0.05, v - 0.25), [bx, bz] = toP(u + len / 2 + 0.05, v + 0.25);
    ctx.grid.mark(lv, Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz));
  }
  const cu = idx === 0 ? 1.0 : Wd - 1.0;   // Shop 08: counter away from its toilet door
  put('box', 'woodBand', cu, 0.5, Dp - 1.3, 1.4, 1.0, 0.6, true); put('box', 'white', cu, 1.02, Dp - 1.3, 1.46, 0.04, 0.66);
  put('box', 'white', Wd / 2, 1.2, Dp - 0.25, Wd * 0.6, 2.4, 0.4, true);
  for (let k = 0; k < 4; k++) put('box', 'woodBand', Wd / 2, 0.3 + k * 0.55, Dp - 0.29, Wd * 0.6 - 0.04, 0.03, 0.42);
}

function ground(ctx: EngineContext) {
  const lv = 0, y = ctx.levels[0].y, A = ctx.arch;
  ctx.box(A, 'slab', -0.2, 20.35, 0, y, 0.8, 21.35, lv);
  for (let i = 0; i < 3; i++) ctx.box(A, 'stair', 5.35, 8.37, 0, y - i * 0.15, 21.35 + i * 0.32, 21.35 + (i + 1) * 0.32, lv);
  GF.shops.forEach((s, i) => shop(ctx, s, i));
  const yb0 = 4.95, yb1 = 5.9;
  ctx.box(A, 'woodBand', -0.27, 20.42, yb0, yb1, 0.73, 0.8, lv); ctx.box(A, 'woodBand', -0.27, 20.42, yb0, yb1, 21.35, 21.42, lv);
  ctx.box(A, 'woodBand', -0.27, -0.2, yb0, yb1, 0.8, 21.35, lv); ctx.box(A, 'woodBand', 20.35, 20.42, yb0, yb1, 0.8, 21.35, lv);
  for (const [, , z0, z1] of GF.shops.filter(s => s[4] === 'e')) {
    const c = (z0 + z1) / 2;
    ctx.box(A, 'sign', 20.36, 20.48, 4.15, 4.7, c - 1.05, c + 1.05, lv); ctx.box(A, 'led', 20.485, 20.5, 4.33, 4.5, c - 0.65, c + 0.65, lv);
  }
  for (const z of [6, 9, 12, 15]) { ctx.prim(A, 'cyl', 'downlight', 9.9, 5.89, z, 0.32, 0.015, 0.32, 0, 0, 0, lv); ctx.archLamps.push({ lv, p: ctx.world(9.9, 3.2, z) }); }
  for (const [x, z] of [[6.9, 14.2], [6.9, 16.3], [6.9, 19.3]]) { ctx.prim(A, 'cyl', 'downlight', x, 5.89, z, 0.45, 0.015, 0.45, 0, 0, 0, lv); ctx.archLamps.push({ lv, p: ctx.world(x, 3.2, z) }); }
}

/* ---------- roof terrace ---------- */
function roof(ctx: EngineContext, doors: DoorRecord[]) {
  const lv = ctx.ROOF, y = ctx.levels[lv].y, A = ctx.arch;
  for (const [x0, x1, z0, z1] of [[0.25, 8.57, 0.25, 21.85], [11.09, 20.87, 0.25, 21.85], [8.57, 11.09, 4.85, 17.15]]) { ctx.addFloor('deck', x0, x1, z0, z1, y + 0.012, lv); ctx.rooms.push({ lv, flat: 'Roof', name: 'Shared roof terrace', x0, x1, z0, z1, fl: 'deck' }); }
  const houseRooms = [{ flat: 'Core', name: 'Corridor', x0: 8.57, x1: 11.09, z0: 0.25, z1: 4.85, fl: null }, { flat: 'Core', name: 'Corridor', x0: 8.57, x1: 11.09, z0: 17.15, z1: 21.85, fl: null }] as any;
  for (const w of [W(8.57, 8.77, 0.25, 4.85, 'w'), W(10.89, 11.09, 0.25, 4.85, 'e'), W(8.57, 11.09, 0.25, 0.45, 'n'), W(8.57, 11.09, 4.65, 4.85, 's', [[9.3, 10.2, 'd']]),
    W(8.57, 8.77, 17.15, 21.85, 'w'), W(10.89, 11.09, 17.15, 21.85, 'e'), W(8.57, 11.09, 21.65, 21.85, 's'), W(8.57, 11.09, 17.15, 17.35, 'n', [[9.3, 10.2, 'd']])]) buildWall(ctx, w, lv, houseRooms, doors);
  ctx.rooms.push({ lv, flat: 'Core', name: 'North stair', x0: 8.57, x1: 11.09, z0: 0.25, z1: 4.85, fl: null }, { lv, flat: 'Core', name: 'South stair', x0: 8.57, x1: 11.09, z0: 17.15, z1: 21.85, fl: null });
  ctx.box(A, 'slab', 8.47, 11.19, y + 3.2, y + 3.45, 0.15, 4.95, lv); ctx.box(A, 'slab', 8.47, 11.19, y + 3.2, y + 3.45, 17.05, 21.95, lv);
  ctx.box(A, 'wallExt', 6.41, 8.57, y, y + 3.6, 8.45, 12.8, lv); ctx.grid.mark(lv, 6.41, 8.57, 8.45, 12.8);
  ctx.grid.mark(lv, -1, 21.5, -1, 0.3); ctx.grid.mark(lv, -1, 21.5, 21.8, 23); ctx.grid.mark(lv, -1, 0.3, -1, 23); ctx.grid.mark(lv, 20.82, 23, -1, 23);
  for (const [x, z] of [[1.0, 5.6], [1.0, 13.2], [20.2, 7.4], [20.2, 13.0], [6.0, 21.2], [13.0, 21.2]]) {
    ctx.prim(A, 'cyl', 'bollard', x, y + 0.42, z, 0.13, 0.84, 0.13, 0, 0, 0, lv); ctx.prim(A, 'cyl', 'downlight', x, y + 0.8, z, 0.12, 0.06, 0.12, 0, 0, 0, lv); ctx.prim(A, 'cyl', 'bollard', x, y + 0.86, z, 0.15, 0.03, 0.15, 0, 0, 0, lv);
    ctx.archLamps.push({ lv, p: ctx.world(x, y + 0.8, z) });
  }
}

/* ---------- facade ---------- */
function roundedShape(ctx: EngineContext, x0: number, x1: number, z0: number, z1: number, r: number, hole = false) {
  const X0 = ctx.WX(x0), X1 = ctx.WX(x1), Z0 = ctx.WZ(z0), Z1 = ctx.WZ(z1), s: any = hole ? new THREE.Path() : new THREE.Shape();
  s.moveTo(X0 + r, Z0); s.lineTo(X1 - r, Z0); s.absarc(X1 - r, Z0 + r, r, -PI / 2, 0, false); s.lineTo(X1, Z1 - r);
  s.absarc(X1 - r, Z1 - r, r, 0, PI / 2, false); s.lineTo(X0 + r, Z1); s.absarc(X0 + r, Z1 - r, r, PI / 2, PI, false);
  s.lineTo(X0, Z0 + r); s.absarc(X0 + r, Z0 + r, r, PI, PI * 1.5, false);
  return s;
}
function roundedSlab(ctx: EngineContext, mats: MaterialLibrary, o: number[], mat: string, yTop: number, h: number, inner?: number[]) {
  const sh = roundedShape(ctx, o[0], o[1], o[2], o[3], o[4]);
  if (inner) sh.holes.push(roundedShape(ctx, inner[0], inner[1], inner[2], inner[3], inner[4], true));
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 16 });
  g.rotateX(PI / 2);
  const m = new THREE.Mesh(g, mats.mats[mat]); m.position.y = yTop; m.castShadow = true; m.receiveShadow = true;
  ctx.facade.add(m); return m;
}
function ledRing(ctx: EngineContext, mats: MaterialLibrary, o: number[], y: number) {
  const m = roundedSlab(ctx, mats, [o[0] + 0.04, o[1] - 0.04, o[2] + 0.04, o[3] - 0.04, Math.max(0.1, o[4] - 0.04)], 'led', y, 0.03, [o[0] + 0.1, o[1] - 0.1, o[2] + 0.1, o[3] - 0.1, Math.max(0.1, o[4] - 0.1)]);
  m.castShadow = false;
}
function shrub(ctx: EngineContext, x: number, y: number, z: number, seed: number, size = 1) {
  const r = rng(seed);
  for (let i = 0; i < 12; i++) { const yaw = i * 2.39996 + r(), tilt = 0.35 + r() * 0.75, L = (0.2 + r() * 0.12) * size; ctx.prim(ctx.fac, 'leaf', i % 3 ? 'treeLeaf' : 'treeLeaf2', x + Math.sin(yaw) * 0.05 * size, y + r() * 0.12 * size, z + Math.cos(yaw) * 0.05 * size, L * 0.55, L, 1, tilt, yaw, (r() - 0.5) * 0.6, 0, 'YXZ'); }
}
function facade(ctx: EngineContext, mats?: MaterialLibrary) {
  if (!mats) return;
  const Wd = ctx.W, D = ctx.D, H = ctx.project.heights, top = ctx.levels[ctx.ROOF].y, crown = top + 3.35, F = ctx.fac, l1 = ctx.levels[1].y;
  const pod = [-0.6, Wd + 0.6, -0.6, D + 0.6, 1.4];
  roundedSlab(ctx, mats, pod, 'accent', l1, 0.72); ledRing(ctx, mats, pod, l1 - 0.72);
  const roofO = [-0.6, Wd + 0.6, -0.6, D + 0.6, 1.6];
  roundedSlab(ctx, mats, roofO, 'accent', top + 1.05, 1.6, [0.25, Wd - 0.25, 0.25, D - 0.25, 0.4]); ledRing(ctx, mats, roofO, top - 0.55);
  const crO = [-0.6, Wd + 0.6, -0.6, 11.6, 1.6];
  roundedSlab(ctx, mats, crO, 'accent', crown + 0.7, 0.7, [0.9, Wd - 0.9, 0.9, 10.6, 0.6]); ledRing(ctx, mats, crO, crown);
  for (let x = 1.4; x < Wd - 1.2; x += 1.25) ctx.box(F, 'woodBand', x - 0.06, x + 0.06, crown + 0.3, crown + 0.62, 0.9, 10.6, 0);
  for (const [lv, z0, z1] of [[4, 12.2, D + 0.6], [6, -0.6, 9.8]]) {
    const yy = ctx.levels[lv].y, o = [Wd - 0.4, Wd + 1.55, z0, z1, 0.9];
    roundedSlab(ctx, mats, o, 'accent', yy, 0.5); ledRing(ctx, mats, o, yy - 0.5);
    ctx.box(F, 'wallExt', Wd + 1.3, Wd + 1.45, yy, yy + 0.42, z0 + 0.5, z1 - 0.5, 0);
    ctx.box(F, 'soil', Wd - 0.1, Wd + 1.3, yy, yy + 0.02, z0 + 0.5, z1 - 0.5, 0);
    for (let z = z0 + 0.7; z < z1 - 0.6; z += 0.42) shrub(ctx, Wd + 0.75 + Math.sin(z * 3) * 0.2, yy + 0.02, z, Math.round(z * 31), 1.35);
  }
  const pil: [string, number][] = [['e', 1.9], ['e', 5.95], ['e', 9.25], ['e', 12.45], ['e', 15.75], ['e', 20.2], ['s', 4.9], ['s', 8.47], ['s', 11.19], ['s', 14.75], ['s', 17.17], ['s', 19.82], ['n', 4.9], ['n', 8.47], ['n', 11.19], ['n', 14.75], ['n', 17.17], ['n', 19.85], ['w', 6.85], ['w', 10.65], ['w', 15.25]];
  for (const [side, p] of pil) {
    const north = side === 'n' || ((side === 'e' || side === 'w') && p < 11), y0 = l1, y1 = north ? crown : top + 1.05, h = y1 - y0, yc = (y0 + y1) / 2;
    if (side === 'e') { ctx.box(F, 'wallExt', Wd, Wd + 0.28, y0, y1, p - 0.26, p + 0.26, 0); ctx.prim(F, 'cyl', 'wallExt', Wd + 0.28, yc, p, 0.52, h, 0.52); }
    if (side === 'w') { ctx.box(F, 'wallExt', -0.28, 0, y0, y1, p - 0.26, p + 0.26, 0); ctx.prim(F, 'cyl', 'wallExt', -0.28, yc, p, 0.52, h, 0.52); }
    if (side === 's') { ctx.box(F, 'wallExt', p - 0.26, p + 0.26, y0, y1, D, D + 0.28, 0); ctx.prim(F, 'cyl', 'wallExt', p, yc, D + 0.28, 0.52, h, 0.52); }
    if (side === 'n') { ctx.box(F, 'wallExt', p - 0.26, p + 0.26, y0, y1, -0.28, 0, 0); ctx.prim(F, 'cyl', 'wallExt', p, yc, -0.28, 0.52, h, 0.52); }
    // warm uplight at the foot of each pilaster (as in the renders)
    const [ux, uz] = side === 'e' ? [Wd + 0.62, p] : side === 'w' ? [-0.62, p] : side === 's' ? [p, D + 0.62] : [p, -0.62];
    ctx.prim(F, 'cyl', 'led', ux, l1 + 0.04, uz, 0.12, 0.04, 0.12);
  }
  for (const [zA, zB, y1] of [[-0.42, -0.06, crown], [D + 0.06, D + 0.42, top + 1.05]]) for (let i = 0; i < 5; i++) { const x = 9.2 + i * 0.32; ctx.box(F, 'accent', x - 0.03, x + 0.03, l1, y1, zA, zB, 0); }
  void H;
}

export const towerHooks: ProjectHooks = { ground, roof, facade, site };
