/**
 * Render director: every camera move of the public journey, computed from the
 * real model so that the film, the facade hit-zones and the hand-offs line up.
 *
 *   orbit           one full turn around the tower (frames are scrubbed by the visitor)
 *   dive-<key>      from that residence's best orbit frame, push in on its floor,
 *                   section-cut down to it while everything else melts into the
 *                   studio backdrop; ends on the residence model (cutaway pose)
 *   walk-<type>     from the same cutaway pose, swoop down through the front door
 *                   and walk the plan: hallway → living/dining → kitchen → bedroom(s)
 *
 * Plan coordinates (x east, z south, metres) are converted with ctx.world().
 */
import * as THREE from 'three';
import type { EngineContext } from '@/engine/context';
import { tower, UNIT_TYPES } from '@/projects/residential-tower';
import { LEVELS, ROOF_LEVEL, typeAt, type Slot } from '@/config/showcase';

export const FPS = 24;
export const SIZE = { w: 1280, h: 720 };
export const ORBIT = { frames: 240, R: 95, y: 36, ty: 18, fov: 32, a0: Math.PI * 0.25 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (t: number) => { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface Iso { level: number; rect: [number, number, number, number]; band?: [number, number] }   // rect in world x0,z0,x1,z1
export interface Pose {
  pos: THREE.Vector3; target: THREE.Vector3; fov: number;
  cut: number;          // world height of the section cut (1e6: none)
  dissolve: number;     // 0..1 everything outside iso melts into the backdrop
  backdrop: number;     // 0..1 studio backdrop over the sky
  iso: Iso | null;
  focus: number;        // level that carries the detailed furniture
  shadow: number;       // half-size of the sun's shadow frustum
}
export interface Shot { id: string; frames: number; focus: number; pose: (i: number) => Pose; stops?: { room: string; frame: number }[] }

export type Pick = { kind: 'unit'; level: number; slot: Slot; type: string } | { kind: 'roof' } | { kind: 'amenity' };
export const keyOf = (p: Pick) => (p.kind === 'unit' ? `${p.level}-${p.slot}` : p.kind);
export const walkKey = (p: Pick) => (p.kind === 'unit' ? p.type : p.kind === 'roof' ? 'R' : 'L1');
export function picks(): Pick[] {
  const list: Pick[] = [{ kind: 'roof' }];
  for (const level of LEVELS) for (const slot of ['L', 'R1', 'R2'] as Slot[]) list.push({ kind: 'unit', level, slot, type: typeAt(level, slot) });
  list.push({ kind: 'amenity' });
  return list;
}

/* ---------------- orbit ---------------- */
export const orbitAngle = (f: number) => ORBIT.a0 + (f / ORBIT.frames) * Math.PI * 2;
export function orbitPose(f: number): Pose {
  const a = orbitAngle(f);
  return { pos: V(Math.sin(a) * ORBIT.R, ORBIT.y, Math.cos(a) * ORBIT.R), target: V(0, ORBIT.ty, 0), fov: ORBIT.fov, cut: 1e6, dissolve: 0, backdrop: 0, iso: null, focus: -1, shadow: 120 };
}
export const frameOfAngle = (a: number) => { const n = ORBIT.frames, f = Math.round((wrap(a - ORBIT.a0) / (Math.PI * 2)) * n); return ((f % n) + n) % n; };

/* ---------------- residence geometry ---------------- */
interface Target {
  level: number; y: number;                         // floor level and its world height
  rect: [number, number, number, number];           // plan x0, x1, z0, z1
  faces: { side: 'n' | 's' | 'e' | 'w'; a: number; b: number }[];   // exterior facade intervals
  approach: number;                                 // best orbit angle (towards the camera)
  door: [number, number];                           // plan point just outside the front door
}
const typeOf = (code: string) => UNIT_TYPES.find(t => t.code === code)!;
export function targetOf(ctx: EngineContext, p: Pick): Target {
  const W = ctx.W, D = ctx.D, E = 0.35;
  if (p.kind !== 'unit') {
    const level = p.kind === 'roof' ? ROOF_LEVEL : 1;
    return { level, y: ctx.levels[level].y, rect: [0, W, 0, D], faces: [{ side: 'e', a: 0, b: D }, { side: 's', a: 0, b: W }], approach: ORBIT.a0, door: p.kind === 'roof' ? [9.85, 3.6] : [9.6, 11.6] };
  }
  const T = typeOf(p.type), rooms = ctx.rooms.filter(r => r.lv === p.level && r.flat === T.flat);
  const rect: [number, number, number, number] = [Math.min(...rooms.map(r => r.x0)), Math.max(...rooms.map(r => r.x1)), Math.min(...rooms.map(r => r.z0)), Math.max(...rooms.map(r => r.z1))];
  const faces: Target['faces'] = [];
  const add = (side: Target['faces'][number]['side'], a: number, b: number) => {
    const last = faces.find(f => f.side === side);   // one band per facade: the residence's whole frontage on that side
    if (last) { last.a = Math.min(last.a, a); last.b = Math.max(last.b, b); } else faces.push({ side, a, b });
  };
  for (const r of rooms) {
    if (r.x0 < E) add('w', r.z0, r.z1);
    if (r.x1 > W - E) add('e', r.z0, r.z1);
    if (r.z0 < E) add('n', r.x0, r.x1);
    if (r.z1 > D - E) add('s', r.x0, r.x1);
  }
  const n = V();
  for (const f of faces) { const L = f.b - f.a; n.add(f.side === 'e' ? V(L, 0, 0) : f.side === 'w' ? V(-L, 0, 0) : f.side === 's' ? V(0, 0, L) : V(0, 0, -L)); }
  return { level: p.level, y: ctx.levels[p.level].y, rect, faces, approach: Math.atan2(n.x, n.z), door: T.entrance };
}
export const bestFrame = (ctx: EngineContext, p: Pick) => frameOfAngle(targetOf(ctx, p).approach);

/** Facade hit-zones of a residence for a camera: one screen polygon per visible exterior face. */
export function zonePolys(ctx: EngineContext, p: Pick, cam: THREE.PerspectiveCamera, size = SIZE): number[][][] {
  const t = targetOf(ctx, p), out: number[][][] = [], W = ctx.W, D = ctx.D, o = 0.55;
  const proj = (x: number, y: number, z: number) => { const v = ctx.world(x, y, z).project(cam); return [Math.round(((v.x + 1) / 2) * size.w), Math.round(((1 - v.y) / 2) * size.h)]; };
  if (p.kind === 'roof') {   // the roof terrace and crown as one block
    const y0 = t.y - 0.6, y1 = t.y + 4.2, pts: number[][] = [];
    for (const x of [-o, W + o]) for (const z of [-o, D + o]) for (const y of [y0, y1]) pts.push(proj(x, y, z));
    return [hull(pts)];
  }
  const y0 = t.y - 0.5, y1 = t.y + 2.8;
  for (const f of t.faces) {
    const [nx, nz, px, pz] = f.side === 'e' ? [1, 0, W + o, 0] : f.side === 'w' ? [-1, 0, -o, 0] : f.side === 's' ? [0, 1, 0, D + o] : [0, -1, 0, -o];
    const mid = ctx.world(nx ? px : (f.a + f.b) / 2, (y0 + y1) / 2, nz ? pz : (f.a + f.b) / 2), n = V(nx, 0, nz);
    if (n.dot(cam.position.clone().sub(mid)) <= 0) continue;   // face turned away
    const q = nx ? [[px, f.a], [px, f.b]] : [[f.a, pz], [f.b, pz]];
    out.push([proj(q[0][0], y1, q[0][1]), proj(q[1][0], y1, q[1][1]), proj(q[1][0], y0, q[1][1]), proj(q[0][0], y0, q[0][1])]);
  }
  return out;
}
function hull(pts: number[][]) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: number[][] = [], up: number[][] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/* ---------------- cutaway (model) pose: shared by every floor of a type ---------------- */
function isoOf(ctx: EngineContext, t: Target, roof: boolean): Iso {
  const m = 0.45, [x0, x1, z0, z1] = t.rect;
  return { level: t.level, rect: [ctx.WX(x0 - m), ctx.WZ(z0 - m), ctx.WX(x1 + m), ctx.WZ(z1 + m)], band: roof ? [t.y - 0.8, t.y + 8] : undefined };
}
export function cutPose(ctx: EngineContext, p: Pick): Pose {
  const t = targetOf(ctx, p), [x0, x1, z0, z1] = t.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const doorAz = Math.atan2(t.door[0] - cx, t.door[1] - cz), d = wrap(doorAz - t.approach);
  const az = p.kind === 'unit' ? t.approach + Math.sign(d || 1) * Math.min(Math.abs(d) * 0.5, 1.65) : t.approach;
  const diag = Math.hypot(x1 - x0, z1 - z0), fov = 30, hfov = 2 * Math.atan(Math.tan((fov / 2) * (Math.PI / 180)) * (SIZE.w / SIZE.h));
  const el = (p.kind === 'roof' ? 44 : 48) * (Math.PI / 180), dir = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  // frame the residence: back off until its walls fit with a margin, then centre it in the picture
  const cam = new THREE.PerspectiveCamera(fov, SIZE.w / SIZE.h, 0.1, 2000), m = 0.3, top = t.y + (p.kind === 'roof' ? 1.4 : 2.1);
  const corners = [x0 - m, x1 + m].flatMap(x => [z0 - m, z1 + m].flatMap(z => [ctx.world(x, t.y - 0.3, z), ctx.world(x, top, z)]));
  let target = ctx.world(cx, t.y + 0.4, cz), dist = (0.9 * (diag / 2)) / Math.tan(hfov / 2);
  const box = () => { cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld(); const ps = corners.map(c => c.clone().project(cam)); return { x0: Math.min(...ps.map(q => q.x)), x1: Math.max(...ps.map(q => q.x)), y0: Math.min(...ps.map(q => q.y)), y1: Math.max(...ps.map(q => q.y)) }; };
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 60; j++) { const b = box(); if (b.x1 - b.x0 <= 1.78 && b.y1 - b.y0 <= 1.84) break; dist *= 1.04; }
    const b = box(), right = V().setFromMatrixColumn(cam.matrixWorld, 0), up = V().setFromMatrixColumn(cam.matrixWorld, 1);
    const halfW = dist * Math.tan(hfov / 2), halfH = dist * Math.tan((fov / 2) * (Math.PI / 180));
    target = target.clone().addScaledVector(right, ((b.x0 + b.x1) / 2) * halfW * 0.9).addScaledVector(up, ((b.y0 + b.y1) / 2) * halfH * 0.9);
  }
  const pos = target.clone().addScaledVector(dir, dist);
  return { pos, target, fov, cut: p.kind === 'roof' ? 1e6 : t.y + (t.level === 0 ? 2.6 : 2.05), dissolve: 1, backdrop: 1, iso: isoOf(ctx, t, p.kind === 'roof'), focus: t.level, shadow: 34 };
}

/* ---------------- dive: orbit frame → cutaway ---------------- */
export const DIVE_FRAMES = 84;   // 3.5 s
export function diveShot(ctx: EngineContext, p: Pick): Shot {
  const t = targetOf(ctx, p), f0 = frameOfAngle(t.approach), S = orbitPose(f0), C = cutPose(ctx, p);   // starts exactly on an orbit frame
  const [x0, x1, z0, z1] = t.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, U = ctx.world(cx, t.y + 1.3, cz);
  const n = V(Math.sin(t.approach), 0, Math.cos(t.approach));
  const F = U.clone().add(n.clone().multiplyScalar(30)).add(V(0, 2.5, 0));
  if (p.kind === 'unit' && p.slot === 'R2' && p.level <= 3) F.y = Math.max(F.y, 27);   // clear the neighbours' roofs and water tanks across the street
  const aC = Math.atan2(C.pos.x - C.target.x, C.pos.z - C.target.z), aM = t.approach + wrap(aC - t.approach) / 2;
  const M = U.clone().add(V(Math.sin(aM), 0, Math.cos(aM)).multiplyScalar(22)).add(V(0, 11, 0));
  const curve = new THREE.CatmullRomCurve3([S.pos, F, M, C.pos], false, 'centripetal');
  const topY = ctx.levels[ctx.ROOF].y + 5.5, roof = p.kind === 'roof';
  return {
    id: 'dive-' + keyOf(p), frames: DIVE_FRAMES, focus: t.level,
    pose: i => {
      const u = i / (DIVE_FRAMES - 1), s = smoother(u * 1.04);
      const pos = curve.getPointAt(Math.min(1, s));
      const target = S.target.clone().lerp(C.target, smoother(u / 0.55));
      const k = smoother((u - 0.2) / 0.5);
      const cut = roof ? 1e6 : u < 0.2 ? 1e6 : topY + (C.cut - topY) * k;
      return { pos, target, fov: ORBIT.fov + (30 - ORBIT.fov) * smoother(u), cut, dissolve: smooth(0.42, 0.86, u), backdrop: smooth(0.38, 0.84, u), iso: C.iso, focus: t.level, shadow: 120 - 86 * smooth(0.3, 0.8, u) };
    }
  };
}

/* ---------------- walk: cutaway → front door → rooms ---------------- */
type Stop = { at: [number, number]; look: [number, number]; dwell?: number; room?: string };
const mz = (s: Stop[]): Stop[] => s.map(q => ({ ...q, at: [q.at[0], 22.1 - q.at[1]], look: [q.look[0], 22.1 - q.look[1]] }));
const D_STOPS: Stop[] = [
  { at: [7.85, 5.75], look: [7.6, 2.6], room: 'Entrance' },                 // just inside the front door, facing the hallway
  { at: [6.5, 4.75], look: [6.0, 0.6], dwell: 1.2, room: 'Living & dining' },      // living & dining
  { at: [5.5, 4.95], look: [2.2, 5.7], dwell: 0.9, room: 'Kitchen' },      // kitchen, through its door
  { at: [4.3, 2.9], look: [1.2, 1.5], dwell: 1.4, room: 'Bedroom' }        // bedroom
];
export const STOPS: Record<string, { level: number; stops: Stop[] }> = {
  D: { level: 7, stops: D_STOPS },
  F: { level: 7, stops: mz(D_STOPS) },
  E: { level: 7, stops: [
    { at: [7.85, 13.4], look: [4.5, 13.2], room: 'Entrance' },
    { at: [5.3, 13.7], look: [2.4, 12.2], dwell: 1.2, room: 'Living & dining' },
    { at: [4.3, 13.3], look: [0.7, 12.4], dwell: 0.9, room: 'Kitchen' },      // the open kitchen beyond the dining table
    { at: [5.2, 9.7], look: [2.0, 8.4], dwell: 1.4, room: 'Bedroom' }
  ] },
  A: { level: 6, stops: [
    { at: [11.25, 16.45], look: [15, 16.5], room: 'Entrance' },
    { at: [13.1, 17.6], look: [12.6, 21.2], dwell: 1.2, room: 'Living & dining' },      // living & dining
    { at: [15.55, 16.75], look: [16.0, 20.2], dwell: 0.9, room: 'Kitchen' },    // kitchen, seen from its opening on the hall
    { at: [17.95, 18.75], look: [19.9, 16.5], dwell: 1.4, room: 'Bedroom' }     // bedroom: the bed against the north wall, window to the right
  ] },
  B: { level: 6, stops: [
    { at: [11.3, 13.2], look: [15, 13.6], room: 'Entrance' },
    { at: [14.0, 13.8], look: [19.8, 14.2], dwell: 1.4, room: 'Living & dining' },      // living & dining, panning on to the open kitchen
    { at: [15.8, 11.8], look: [18.6, 10.2], dwell: 1.3, room: 'Bedroom' }       // bedroom (by the hall and its passage)
  ] },
  C: { level: 6, stops: [
    { at: [11.25, 5.45], look: [14, 5.2], room: 'Entrance' },
    { at: [13.3, 4.6], look: [12.4, 0.9], dwell: 1.1, room: 'Living & dining' },        // living & dining
    { at: [15.55, 5.35], look: [16.0, 1.8], dwell: 0.8, room: 'Kitchen' },      // kitchen from the hall
    { at: [16.5, 6.0], look: [19.6, 7.9], dwell: 0.8, room: 'Bedroom 2' },        // second bedroom from its door
    { at: [17.85, 3.0], look: [19.7, 5.5], dwell: 1.2, room: 'Bedroom 1' }        // main bedroom: the bed against the south wall
  ] },
  R: { level: ROOF_LEVEL, stops: [
    { at: [9.85, 5.3], look: [10.5, 9], room: 'Entrance' },
    { at: [12.6, 6.6], look: [14.6, 3.6], dwell: 1.2, room: 'Roof lounge' },        // lounge
    { at: [12.8, 10.0], look: [18.2, 9.6], dwell: 1.0, room: 'Roof dining' },       // dining
    { at: [12.4, 14.6], look: [15.2, 18.6], dwell: 1.2, room: 'Roof garden' }       // garden
  ] },
  L1: { level: 1, stops: [
    { at: [11.25, 5.45], look: [14.0, 4.0], room: 'Entrance' },                     // inside the gym door
    { at: [12.9, 5.3], look: [13.0, 0.6], dwell: 1.3, room: 'Cardio hall' },        // down the row of treadmills and bikes
    { at: [16.3, 5.4], look: [20.4, 3.4], dwell: 1.5, room: 'Gym' }                 // on through the open gym to the windows
  ] }
};
export const WALK_ENTRY = 58;    // frames of the swoop from the model down to the front door
const EYE = 1.6, SPEED = 1.22, WALK_FOV = 52;

/** A* on the collision grid: hard clearance r, and a cost for passing close to walls so the walk keeps to the middle of rooms. */
function astar(ctx: EngineContext, lv: number, a: [number, number], b: [number, number], r: number): [number, number][] {
  const g = ctx.grid, c = g.cell, nx = g.nx, nz = g.nz, N = nx * nz;
  const memo = [r, 0.5, 0.7].map(() => new Uint8Array(N).fill(2));
  const freeAt = (m: number, rad: number, i: number, j: number) => { const k = j * nx + i, M = memo[m]; if (M[k] === 2) M[k] = g.free(lv, g.x0 + (i + 0.5) * c, g.z0 + (j + 0.5) * c, rad) ? 1 : 0; return M[k] === 1; };
  const free = (i: number, j: number) => freeAt(0, r, i, j);
  const penalty = (i: number, j: number) => (freeAt(1, 0.5, i, j) ? 0 : 1.2) + (freeAt(2, 0.7, i, j) ? 0 : 0.5);
  const idx = (x: number, z: number) => [Math.floor((x - g.x0) / c), Math.floor((z - g.z0) / c)];
  const snap = (p: [number, number]) => { const [i0, j0] = idx(p[0], p[1]); for (let rad = 0; rad < 30; rad++) { let best: number[] | null = null, bd = 1e9; for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue; const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= nz || !free(i, j)) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = [i, j]; } } if (best) return best; } return [i0, j0]; };
  const [si, sj] = snap(a), [ti, tj] = snap(b);
  const gs = new Float32Array(N).fill(Infinity), fs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const h = (k: number) => Math.hypot((k % nx) - ti, Math.floor(k / nx) - tj);
  const s0 = sj * nx + si, goal = tj * nx + ti, open: number[] = [s0]; gs[s0] = 0; fs[s0] = h(s0);
  while (open.length) {
    let bi = 0; for (let q = 1; q < open.length; q++) if (fs[open[q]] < fs[open[bi]]) bi = q;
    const k = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (k === goal) break; if (done[k]) continue; done[k] = 1;
    const i = k % nx, j = Math.floor(k / nx);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz || !free(ii, jj)) continue;
      const kk = jj * nx + ii, ng = gs[k] + Math.hypot(di, dj) * (1 + penalty(ii, jj));
      if (ng < gs[kk]) { gs[kk] = ng; from[kk] = k; fs[kk] = ng + h(kk); open.push(kk); }
    }
  }
  const path: [number, number][] = [];
  for (let k = goal; k !== -1; k = from[k]) { path.push([g.x0 + ((k % nx) + 0.5) * c, g.z0 + (Math.floor(k / nx) + 0.5) * c]); if (k === s0) break; }
  return path.reverse();
}

interface WalkPlan { frames: number; pos: THREE.Vector3[]; look: THREE.Vector3[]; level: number; y: number; stops: { room: string; frame: number }[]; info?: { S: number; sStop: number[]; route: [number, number][] } }
const walkCache = new Map<string, WalkPlan>();
const gauss = (arr: number[], sig: number) => arr.map((_, i) => { let s = 0, w = 0; const R = Math.ceil(3 * sig); for (let k = -R; k <= R; k++) { const j = Math.min(arr.length - 1, Math.max(0, i + k)), g = Math.exp(-(k * k) / (2 * sig * sig)); s += arr[j] * g; w += g; } return s / w; });
/**
 * One continuous glide through the residence: the route joins the stops,
 * the pace eases off at each room while the view turns to that room's best
 * angle, and the walk settles on the last view. Sampled at FPS.
 */
export function walkPlan(ctx: EngineContext, key: string): WalkPlan {
  if (walkCache.has(key)) return walkCache.get(key)!;
  const { level, stops } = STOPS[key], y = ctx.levels[level].y, lv = level, r = 0.34;
  // route through every stop, resampled every 5 cm and smoothed
  let pts: [number, number][] = [stops[0].at];
  const stopIdx = [0];
  for (let k = 1; k < stops.length; k++) { const leg = astar(ctx, lv, pts[pts.length - 1], stops[k].at, r); pts = pts.concat(leg.slice(1)); stopIdx.push(pts.length - 1); }
  const last = stops[stops.length - 1], ly = Math.atan2(last.look[0] - last.at[0], last.look[1] - last.at[1]);
  const end = pts[pts.length - 1]; pts.push([end[0] + Math.sin(ly) * 0.25, end[1] + Math.cos(ly) * 0.25]);   // settle forward into the last room
  const cum = [0]; for (let q = 1; q < pts.length; q++) cum.push(cum[q - 1] + Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]));
  const S = cum[cum.length - 1], sStop = stopIdx.map(q => cum[q]);
  const at = (s: number): [number, number] => { s = Math.min(S, Math.max(0, s)); let q = 1; while (q < cum.length - 1 && cum[q] < s) q++; const t = (s - cum[q - 1]) / Math.max(1e-6, cum[q] - cum[q - 1]); return [pts[q - 1][0] + (pts[q][0] - pts[q - 1][0]) * t, pts[q - 1][1] + (pts[q][1] - pts[q - 1][1]) * t]; };
  const M = Math.ceil(S / 0.05) + 1, rx: number[] = [], rz: number[] = [];
  for (let q = 0; q < M; q++) { const p = at((q / (M - 1)) * S); rx.push(p[0]); rz.push(p[1]); }
  const sx = gauss(rx, 4.5), sz = gauss(rz, 4.5);
  const P = (s: number): [number, number] => { const f = Math.min(M - 1, Math.max(0, (s / S) * (M - 1))), q = Math.floor(f), t = f - q, q2 = Math.min(M - 1, q + 1); return [sx[q] + (sx[q2] - sx[q]) * t, sz[q] + (sz[q2] - sz[q]) * t]; };
  // pace: eases off at each stop (longer dwell → slower), starts from rest and comes to rest at the end
  const slowAt = (s: number) => { let g = 1; stops.forEach((st, k) => { if (k === 0) return; const f = Math.min(0.75, Math.max(0.38, 0.5 / (st.dwell ?? 1))); g *= 1 - (1 - f) * Math.exp(-(((s - sStop[k]) / 0.6) ** 2)); }); return g; };
  const X: number[] = [], Z: number[] = [], YAW: number[] = [];
  const viewYaw = (k: number) => Math.atan2(stops[k].look[0] - stops[k].at[0], stops[k].look[1] - stops[k].at[1]);
  // walking pace is raised (to a brisk glide) when the route would not fit one 15 s film with its entry
  const budget = (15 * FPS - WALK_ENTRY - FPS * 0.4 - 4) / FPS;
  const timeAt = (sp: number) => { let s = 0, t = 0; while (s < S && t < 60) { s += Math.max(0.004, (sp * slowAt(s) * Math.max(0.08, smoother(t / 0.9)) * Math.max(0.35, smoother((S - s) / 0.7))) / FPS); t += 1 / FPS; } return t; };
  let speed = SPEED; for (let k = 0; k < 12 && timeAt(speed) > budget && speed < 1.75; k++) speed *= 1.06;
  let s = 0, t = 0;
  const stopFrames = stops.map(() => -1);
  for (let guard = 0; guard < FPS * 40; guard++) {
    const [x, z] = P(s);
    sStop.forEach((v, k) => { if (stopFrames[k] < 0 && s >= v - 0.6) stopFrames[k] = X.length; });
    const ahead = P(Math.min(S, s + 1.8)), pathYaw = s < S - 0.05 ? Math.atan2(ahead[0] - x, ahead[1] - z) : (YAW.length ? YAW[YAW.length - 1] : viewYaw(0));
    let wBest = 0, kBest = 0;
    stops.forEach((_, k) => { const d = s - sStop[k], w = k === stops.length - 1 && d > 0 ? 1 : k === 0 ? Math.exp(-((s / 0.7) ** 2)) : Math.exp(-((d / (d < 0 ? 1.05 : 0.45)) ** 2)); if (w > wBest) { wBest = w; kBest = k; } });   // leaving a room the view swings back to the way ahead quickly
    const yaw = pathYaw + wrap(viewYaw(kBest) - pathYaw) * smoother(wBest * 1.15);
    X.push(x); Z.push(z); YAW.push(yaw);
    if (s >= S) break;
    const v = speed * slowAt(s) * Math.max(0.08, smoother(t / 0.9)) * Math.max(0.35, smoother((S - s) / 0.7));
    s = Math.min(S, s + Math.max(0.004, v / FPS)); t += 1 / FPS;
  }
  for (let k = 0; k < FPS * 0.4; k++) { X.push(X[X.length - 1]); Z.push(Z[Z.length - 1]); YAW.push(YAW[YAW.length - 1]); }   // let the last view breathe
  for (let i = 1; i < YAW.length; i++) YAW[i] = YAW[i - 1] + wrap(YAW[i] - YAW[i - 1]);
  const ys = gauss(YAW, 10), xs = gauss(X, 3), zs = gauss(Z, 3);
  const pos = xs.map((x, i) => ctx.world(x, y + EYE, zs[i]));
  const look = xs.map((x, i) => ctx.world(x + Math.sin(ys[i]) * 3, y + EYE - 0.3, zs[i] + Math.cos(ys[i]) * 3));
  const plan: WalkPlan = { frames: pos.length, pos, look, level, y, stops: stops.map((st, k) => ({ room: st.room ?? '', frame: Math.max(0, stopFrames[k]) })), info: { S, sStop, route: pts.filter((_, q) => q % 5 === 0).map(p => [+p[0].toFixed(2), +p[1].toFixed(2)] as [number, number]) } };
  walkCache.set(key, plan);
  return plan;
}
export const walkPick = (key: string): Pick => (key === 'R' ? { kind: 'roof' } : key === 'L1' ? { kind: 'amenity' } : { kind: 'unit', level: STOPS[key].level, slot: (['A', 'D'].includes(key) ? 'R1' : ['B', 'E'].includes(key) ? 'R2' : 'L') as Slot, type: key });

export function walkShot(ctx: EngineContext, key: string): Shot {
  const p = walkPick(key), C = cutPose(ctx, p), W = walkPlan(ctx, key), lv = W.level, y = W.y, roof = key === 'R';
  const P0 = W.pos[0], L0 = W.look[0], dir = L0.clone().sub(P0).setY(0).normalize();
  const entry = new THREE.CubicBezierCurve3(C.pos, C.pos.clone().lerp(P0, 0.35).add(V(0, 2.5, 0)), P0.clone().sub(dir.clone().multiplyScalar(1.2)).add(V(0, 3.2, 0)), P0);
  const wallTop = y + (roof ? 3.4 : 2.72);
  const total = WALK_ENTRY + W.frames;
  return {
    id: 'walk-' + key, frames: total, focus: lv, stops: W.stops.map(q => ({ room: q.room, frame: q.frame + WALK_ENTRY })),
    pose: i => {
      if (i < WALK_ENTRY) {
        const u = i / (WALK_ENTRY - 1), s = smoother(u);
        const pos = entry.getPoint(s), target = C.target.clone().lerp(L0, smoother((u - 0.1) / 0.85));
        const h = pos.y - y;   // height above the floor: walls grow back up as the camera comes down, the ceiling closes once inside
        const cut = roof ? 1e6 : h > 2.8 ? Math.min(wallTop, C.cut + (wallTop - C.cut) * smooth(7, 2.9, h)) : 1e6;
        const back = smooth(0.62, 0.98, u);
        return { pos, target, fov: 30 + (WALK_FOV - 30) * smoother((u - 0.15) / 0.8), cut, dissolve: 1 - back, backdrop: 1 - back, iso: C.iso, focus: lv, shadow: 26 };
      }
      const k = Math.min(W.frames - 1, i - WALK_ENTRY);
      return { pos: W.pos[k].clone(), target: W.look[k].clone(), fov: WALK_FOV, cut: 1e6, dissolve: 0, backdrop: 0, iso: null, focus: lv, shadow: 26 };
    }
  };
}

export function shotById(ctx: EngineContext, id: string): Shot {
  if (id === 'orbit') return { id, frames: ORBIT.frames, focus: -1, pose: orbitPose };
  if (id.startsWith('walk-')) return walkShot(ctx, id.slice(5));
  const key = id.slice(5), p = picks().find(q => keyOf(q) === key);
  if (!p) throw new Error('unknown shot ' + id);
  return diveShot(ctx, p);
}
export { tower };
