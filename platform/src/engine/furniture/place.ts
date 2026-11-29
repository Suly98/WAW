import * as THREE from 'three';
import type { EngineContext } from '../context';
import type { Batch } from '../geometry/batch';
import { rbGeo } from '../geometry/batch';
import type { FurnitureItem } from '../types';
import { ITEMS } from './library';
import { MODELS } from './models';

const PI = Math.PI;
/**
 * Places one plan item. `detail` selects the GLB version where an item has one.
 * Adds a soft contact shadow under solid pieces and (optionally) marks the
 * footprint in the collision grid.
 */
export function placeItem(ctx: EngineContext, it: FurnitureItem, lv: number, style: string, batch: Batch, pend: Batch, opts: { detail?: boolean; mark?: boolean; lamps?: boolean } = {}) {
  const def = ITEMS[it.t]; if (!def) return;
  const y0 = ctx.levels[lv].y, rot = (it.r * PI) / 180;
  const base = new THREE.Matrix4().compose(new THREE.Vector3(ctx.WX(it.x), y0, ctx.WZ(it.z)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(1, 1, 1));
  const local = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const o: any = { ...it.o, ceil: ctx.levels[lv].h, seed: Math.round(it.x * 13 + it.z * 7) };
  if (lv === ctx.ROOF) o.nopendant = true;
  const add = (b: Batch, g: string, m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, order: THREE.EulerOrder = 'XYZ') => {
    e.set(rx, ry, rz, order); q.setFromEuler(e); local.compose(p.set(x, y, z), q, sc.set(sx, sy, sz));
    b.add(g, m, local.premultiply(base), lv);
  };
  const P: any = (g: string, m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx?: number, ry?: number, rz?: number) => add(batch, g, m, x, y, z, sx, sy, sz, rx, ry, rz);
  P.r = (m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rad = 0.02, rx?: number, ry?: number, rz?: number) =>
    rad < 0.025 || Math.max(sx, sy, sz) < 0.3 ? add(batch, 'box', m, x, y, z, sx, sy, sz, rx, ry, rz) : add(batch, rbGeo(sx, sy, sz, rad), m, x, y, z, 1, 1, 1, rx, ry, rz);
  P.leaf = (m: string, x: number, y: number, z: number, w: number, len: number, yaw: number, tilt: number, roll: number) => add(batch, 'leaf', m, x, y, z, w, len, 1, tilt, yaw, roll, 'YXZ');
  P.pend = (g: string, m: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx?: number, ry?: number, rz?: number) => add(pend, g, m, x, y, z, sx, sy, sz, rx, ry, rz);
  const model = (b: Batch, name: string, map: Record<string, string> | null, x: number, y: number, z: number, ry = 0, s: number | number[] = 1) => {
    const parts = MODELS[name]; if (!parts) return false;
    const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s];
    for (const part of parts) add(b, part.geo, (map && map[part.mat]) || part.mat, x, y, z, sx, sy, sz, 0, ry, 0);
    return true;
  };
  P.model = (name: string, map: Record<string, string> | null, x: number, y: number, z: number, ry = 0, s: number | number[] = 1) => model(batch, name, map, x, y, z, ry, s);
  P.pendModel = (name: string, x: number, y: number, z: number, s = 1) => model(pend, name, null, x, y, z, 0, s);
  P.lamp = (x: number, y: number, z: number) => { if (opts.lamps !== false) ctx.lamps.push({ lv, p: new THREE.Vector3(x, y, z).applyMatrix4(base) }); };
  if (opts.detail && def.hi && Object.keys(MODELS).length) def.hi(o, style, P); else def.parts(o, style, P);
  if (def.solid) {
    const [w, d] = def.size(it.o);
    P('blob', 'blob', 0, 0.028, 0, w * 1.18 + 0.12, 1, d * 1.18 + 0.12);
    if (opts.mark) { const sw = it.r % 180 ? d : w, sd = it.r % 180 ? w : d; ctx.grid.mark(lv, it.x - sw / 2 + 0.03, it.x + sw / 2 - 0.03, it.z - sd / 2 + 0.03, it.z + sd / 2 - 0.03); }
  }
}
