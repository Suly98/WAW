/**
 * Where each photographed room sits on the photograph of its residence model, as shares of the
 * picture (the photographs keep the exact camera of the model render they were made from).
 *   npx tsx scripts/plan-spots.ts > src/config/spots.json
 */
import * as THREE from 'three';
import { buildArchitecture } from '../src/engine/builder';
import { tower, towerHooks } from '../src/projects/residential-tower';
import { cutPose, SIZE, STOPS, walkPick } from '../src/cinema/shots';

const { ctx } = buildArchitecture(tower, { ground: towerHooks.ground, roof: towerHooks.roof });
const PHOTO: Record<string, string[]> = { living: ['Living & dining'], kitchen: ['Kitchen'], bedroom: ['Bedroom', 'Bedroom 1'], bedroom2: ['Bedroom 2'], bathroom: ['Bathroom', 'Bathroom 1'] };
const FLAT: Record<string, string> = { A: 'Flat 01', B: 'Flat 02', C: 'Flat 03', D: 'Flat 04', E: 'Flat 05' };
const out: Record<string, Record<string, [number, number]>> = {};
for (const key of ['A', 'B', 'C', 'D', 'E', 'R', 'L1']) {
  const c = cutPose(ctx, walkPick(key)), cam = new THREE.PerspectiveCamera(c.fov, SIZE.w / SIZE.h, 0.1, 2000), lv = STOPS[key].level, y = ctx.levels[lv].y;
  cam.position.copy(c.pos); cam.lookAt(c.target); cam.updateMatrixWorld();
  const at = (x: number, z: number, h = 1): [number, number] => { const v = ctx.world(x, y + h, z).project(cam); return [+((v.x + 1) / 2).toFixed(4), +((1 - v.y) / 2).toFixed(4)]; };
  out[key] = {};
  if (FLAT[key]) for (const [photo, names] of Object.entries(PHOTO)) {
    const rs = ctx.rooms.filter(r => r.lv === lv && r.flat === FLAT[key] && names.includes(r.name)).sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0));
    if (rs[0]) out[key][photo] = at((rs[0].x0 + rs[0].x1) / 2, (rs[0].z0 + rs[0].z1) / 2);
  }
  if (key === 'R') { const s = Object.fromEntries(STOPS.R.stops.map(q => [q.room, q.look])); out.R = { lounge: at(...(s['Roof lounge'] as [number, number])), dining: at(...(s['Roof dining'] as [number, number])), garden: at(...(s['Roof garden'] as [number, number])) }; }
  if (key === 'L1') { const big = (re: RegExp) => { const r = ctx.rooms.filter(q => q.lv === 1 && re.test(q.name)).sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0))[0]; return at((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); }; out.L1 = { cardio: big(/cardio/i), strength: big(/strength/i), prayer: big(/prayer/i) }; }
}
out.F = Object.fromEntries(Object.entries(out.D).map(([k, [x, v]]) => [k, [+(1 - x).toFixed(4), v]]));   // the mirrored residence
console.log(JSON.stringify(out, null, 1));
