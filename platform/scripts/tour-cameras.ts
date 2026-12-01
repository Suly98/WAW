/**
 * Picks an interior camera position for the main rooms of every residence
 * type (used to render the reference frames for the walkthrough films).
 *   npx tsx scripts/tour-cameras.ts  →  JSON on stdout
 */
import { buildArchitecture, buildFurnitureLight } from '../src/engine/builder';
import { tower, towerHooks } from '../src/projects/residential-tower';

const { ctx } = buildArchitecture(tower, { ground: towerHooks.ground, roof: towerHooks.roof });
buildFurnitureLight(ctx, 'luxury', true);
const LV = 5, out: Record<string, any[]> = {};
const WANT = ['Living & dining', 'Kitchen', 'Bedroom', 'Bedroom 1', 'Bedroom 2', 'Bathroom', 'Bathroom 1'];
for (const t of tower.unitTypes) {
  const rooms = ctx.rooms.filter(r => r.lv === LV && r.flat === t.flat && WANT.includes(r.name));
  const byName = new Map<string, typeof rooms[0]>();
  for (const r of rooms) { const cur = byName.get(r.name); if (!cur || (r.x1 - r.x0) * (r.z1 - r.z0) > (cur.x1 - cur.x0) * (cur.z1 - cur.z0)) byName.set(r.name, r); }
  out[t.code] = [];
  for (const [name, r] of byName) {
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    // look towards the facade side of the room (daylight and view in frame)
    const ox = cx - 9.83, oz = cz - 11.05, ol = Math.hypot(ox, oz) || 1;
    const tx = cx + (ox / ol) * (r.x1 - r.x0) * 0.22, tz = cz + (oz / ol) * (r.z1 - r.z0) * 0.22;
    let best: any = null;
    for (let x = r.x0 + 0.4; x <= r.x1 - 0.4; x += 0.15) for (let z = r.z0 + 0.4; z <= r.z1 - 0.4; z += 0.15) {
      if (!ctx.grid.free(LV, x, z, 0.3)) continue;
      const d = Math.hypot(x - tx, z - tz);
      // clear line of sight for the first 1.2 m so no furniture fills the lens
      let clear = true; for (let s = 0.2; s <= 1.2; s += 0.2) if (ctx.grid.blocked(LV, x + ((tx - x) / d) * s, z + ((tz - z) / d) * s)) clear = false;
      const score = d + (clear ? 1.5 : 0);
      if (!best || score > best.score) best = { score, x: +x.toFixed(2), z: +z.toFixed(2) };
    }
    if (!best) continue;
    const yaw = Math.atan2(-(tx - best.x), -(tz - best.z));
    out[t.code].push({ room: name, x: best.x, z: best.z, yaw: +yaw.toFixed(3), size: [+(r.x1 - r.x0).toFixed(2), +(r.z1 - r.z0).toFixed(2)] });
  }
}
console.log(JSON.stringify(out));
