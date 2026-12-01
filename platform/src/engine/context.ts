import * as THREE from 'three';
import { Batch } from './geometry/batch';
import type { LevelDef, ProjectDefinition, Room } from './types';

/** 10 cm occupancy grid per level, used for walking, validation and tour checks. */
export class CollisionGrid {
  readonly x0 = -6; readonly z0 = -6; readonly cell = 0.1; readonly nx: number; readonly nz: number;
  readonly lv: Uint8Array[];
  constructor(levels: number, W: number, D: number) {
    this.nx = Math.ceil((W + 12) / this.cell); this.nz = Math.ceil((D + 12) / this.cell);
    this.lv = Array.from({ length: levels }, () => new Uint8Array(this.nx * this.nz));
  }
  mark(lv: number, x0: number, x1: number, z0: number, z1: number, value = 1) {
    const g = this.lv[lv]; if (!g) return;
    const i0 = Math.max(0, Math.floor((x0 - this.x0) / this.cell + 1e-6)), i1 = Math.min(this.nx - 1, Math.floor((x1 - this.x0) / this.cell - 1e-6));
    const j0 = Math.max(0, Math.floor((z0 - this.z0) / this.cell + 1e-6)), j1 = Math.min(this.nz - 1, Math.floor((z1 - this.z0) / this.cell - 1e-6));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * this.nx + i] = value;
  }
  blocked(lv: number, x: number, z: number) {
    const g = this.lv[lv]; if (!g) return true;
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return true;
    return g[j * this.nx + i] === 1;
  }
  /** True if a body of radius r fits at (x, z). */
  free(lv: number, x: number, z: number, r = 0.2) {
    for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) if (this.blocked(lv, x + dx, z + dz)) return false;
    return true;
  }
}

export interface LampPoint { lv: number; p: THREE.Vector3 }
export interface PlacedRoom extends Room { lv: number }
export interface FloorBuffer { pos: number[]; uv: number[]; lvl: number[]; idx: number[] }

/** Everything the builders share while assembling one project. */
export class EngineContext {
  readonly W: number; readonly D: number;
  readonly levels: LevelDef[];
  readonly ROOF: number;
  readonly arch: Batch; readonly furn: Batch; readonly pend: Batch; readonly fac: Batch;
  readonly grid: CollisionGrid;
  readonly rooms: PlacedRoom[] = [];
  readonly floors: Record<string, FloorBuffer> = {};
  readonly archLamps: LampPoint[] = [];
  readonly lamps: LampPoint[] = [];
  readonly leafRects: [number, number, number, number][] = [];
  curRects: [number, number, number, number][] = [];
  facade = new THREE.Group();
  site = new THREE.Group();

  constructor(public project: ProjectDefinition) {
    this.W = project.footprint.W; this.D = project.footprint.D;
    this.levels = project.levels; this.ROOF = project.levels.length - 1;
    const n = this.levels.length, noShadow = (m: string) => ['led', 'downlight', 'shopLight', 'blob', 'curtain', 'roadMark', 'roadMarkY', 'scrub', 'headlight', 'tailLight'].includes(m);
    this.arch = new Batch('architecture', n, noShadow);
    this.furn = new Batch('furniture', n, noShadow, true);
    this.pend = new Batch('pendants', n, noShadow);
    this.fac = new Batch('facade', n, noShadow);
    this.grid = new CollisionGrid(n, this.W, this.D);
  }
  WX = (x: number) => x - this.W / 2;
  WZ = (z: number) => z - this.D / 2;
  /** plan → world for a point at height y */
  world(x: number, y: number, z: number) { return new THREE.Vector3(this.WX(x), y, this.WZ(z)); }

  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _e = new THREE.Euler(); private _v = new THREE.Vector3(); private _s = new THREE.Vector3();
  /** axis-aligned box in plan coordinates */
  box(batch: Batch, m: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, lv: number) {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
    this._m.compose(this._v.set(this.WX((x0 + x1) / 2), (y0 + y1) / 2, this.WZ((z0 + z1) / 2)), this._q.identity(), this._s.set(x1 - x0, y1 - y0, z1 - z0));
    batch.add('box', m, this._m, lv);
  }
  /** primitive at plan (x, z), world y, with rotation */
  prim(batch: Batch, g: string, m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, lv = 0, order: THREE.EulerOrder = 'XYZ') {
    this._e.set(rx, ry, rz, order); this._q.setFromEuler(this._e);
    this._m.compose(this._v.set(this.WX(x), y, this.WZ(z)), this._q, this._s.set(sx, sy, sz));
    batch.add(g, m, this._m, lv);
  }
  addFloor(mat: string, x0: number, x1: number, z0: number, z1: number, y: number, lv: number, down = false, tile = 2.4) {
    const b = this.floors[mat] || (this.floors[mat] = { pos: [], uv: [], lvl: [], idx: [] });
    const n = b.pos.length / 3;
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { b.pos.push(this.WX(x), y, this.WZ(z)); b.uv.push(this.WX(x) / tile, -this.WZ(z) / tile); b.lvl.push(lv); }
    if (down) b.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); else b.idx.push(n, n + 3, n + 2, n, n + 2, n + 1);
  }
  roomAt(lv: number, x: number, z: number): PlacedRoom | null {
    let best: PlacedRoom | null = null;
    for (const r of this.rooms) if (r.lv === lv && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { if (!best || (r.x1 - r.x0) * (r.z1 - r.z0) < (best.x1 - best.x0) * (best.z1 - best.z0)) best = r; }
    return best;
  }
}

export const rectsOverlap = (a: number[], b: number[], m = 0) => a[0] < b[1] - m && b[0] < a[1] - m && a[2] < b[3] - m && b[2] < a[3] - m;
export function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
