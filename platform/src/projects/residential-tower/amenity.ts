import type { FurnitureItem, PlanPart, Room, Wall, WallLike } from '@/engine/types';
import { F } from '@/engine/plan';
import { FLATS, CORE_PART } from './plan';

/**
 * Level 1 — residents' amenities. The floor keeps the tower's envelope
 * (facade, party walls, balconies) but the apartment partitions are removed:
 * the east wing is the gym, the west wing the prayer rooms.
 */
const SPACE: Record<string, [string, string]> = {
  'Flat 01': ['Gym', 'Studio'], 'Flat 02': ['Gym', 'Strength hall'], 'Flat 03': ['Gym', 'Cardio hall'],
  'Flat 04': ['Prayer rooms', 'Women’s prayer room'], 'Flat 05': ['Prayer rooms', 'Men’s prayer room'], 'Flat 06': ['Prayer rooms', 'Ablution'] 
};
const envelope = (w: WallLike): w is WallLike => (w as any).rail || (w as Wall).k !== 'i' || (w as Wall).o.some(o => o[2] === 'g' || String(o[2]).startsWith('w'));
const overlap = (a: number[], b: number[], m = 0) => a[0] < b[1] + m && b[0] < a[1] + m && a[2] < b[3] + m && b[2] < a[3] + m;

function fitOut(part: PlanPart): PlanPart {
  const flat = part.rooms[0].flat, [group, name] = SPACE[flat];
  const walls = part.walls.filter(envelope).map(w => (w as any).rail ? w : { ...(w as Wall), o: (w as Wall).o.map(o => (o[2] === 'd' ? [o[0], o[1], 'o'] : o)) as Wall['o'] });
  const rooms: Room[] = part.rooms.map(r => ({ ...r, flat: group, name: r.name === 'Balcony' ? 'Balcony' : name, fl: r.name === 'Balcony' ? 'deck' : group === 'Gym' ? 'gymFloor' : name === 'Ablution' ? 'floorTile' : 'prayCarpet' }));
  // furnish the larger clear rectangles, keeping 0.9 m in front of every opening and 0.25 m off the walls
  const furn: FurnitureItem[] = [];
  const blocked: number[][] = [];
  for (const w of walls) {
    blocked.push([w.x0, w.x1, w.z0, w.z1]);
    if ((w as any).rail) continue;
    const alongX = w.x1 - w.x0 >= w.z1 - w.z0;
    for (const [a, b, t] of (w as Wall).o) { if (String(t).startsWith('w')) continue; blocked.push(alongX ? [a, b, w.z0 - 1.0, w.z1 + 1.0] : [w.x0 - 1.0, w.x1 + 1.0, a, b]); }
  }
  const dropped = part.walls.filter(w => !envelope(w));   // removed partitions do not block
  void dropped;
  const tryPut = (t: string, x: number, z: number, r: number, w: number, d: number, o: Record<string, any> = {}) => {
    const sw = r % 180 ? d : w, sd = r % 180 ? w : d, rect = [x - sw / 2, x + sw / 2, z - sd / 2, z + sd / 2];
    if (blocked.some(b => overlap(rect, b, 0.22))) return false;
    furn.push(F(t, +x.toFixed(2), +z.toFixed(2), r, o)); blocked.push(rect); return true;
  };
  const halls = part.rooms.filter(r => r.name !== 'Balcony' && Math.min(r.x1 - r.x0, r.z1 - r.z0) >= 2.6 && (r.x1 - r.x0) * (r.z1 - r.z0) >= 9);
  halls.forEach((r, hi) => {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, alongX = w >= d;
    if (group === 'Gym') {
      const kit = name === 'Cardio hall' ? ['treadmill', 'treadmill', 'bike', 'bike', 'treadmill', 'bike'] : name === 'Strength hall' ? ['weightbench', 'rack', 'weightbench', 'rack'] : ['mat', 'mat', 'mat', 'mat', 'mat', 'mat'];
      const size: Record<string, [number, number]> = { treadmill: [0.85, 1.9], bike: [0.6, 1.2], weightbench: [1.3, 1.9], rack: [2.0, 0.55], mat: [0.7, 1.8] };
      let k = 0;
      const step = name === 'Studio' ? 1.3 : 1.55;
      for (let u = 1.0; u < (alongX ? w : d) - 0.9 && k < kit.length + 2; u += step) {
        const t = kit[(k + hi) % kit.length], [iw, id] = size[t];
        const x = alongX ? r.x0 + u : r.x0 + w * 0.5, z = alongX ? r.z0 + d * 0.5 : r.z0 + u;
        if (tryPut(t, x, z, alongX ? 0 : 90, iw, id)) k++;
      }
    } else if (name !== 'Ablution') {
      // rows of prayer carpet facing the qibla wall (west), a bookcase for mushafs
      for (let x = r.x0 + 1.0; x < r.x1 - 0.6; x += 1.3) tryPut('prayrow', x, r.z0 + d / 2, 0, 0.75, Math.max(1.2, d - 1.2), { len: Math.max(1.2, d - 1.2) });
      tryPut('bookcase', r.x1 - 0.35, r.z0 + d / 2, 270, 1.4, 0.34);
    } else {
      tryPut('bench', r.x0 + w / 2, r.z0 + d / 2, alongX ? 0 : 90, 1.4, 0.42); tryPut('basinrow', r.x0 + w / 2, r.z1 - 0.4, 180, Math.min(2.4, w - 1), 0.5, { w: Math.min(2.4, w - 1) });
    }
  });
  return { walls, rooms, furn };
}
export const AMENITY: PlanPart[] = [...FLATS.map(fitOut), CORE_PART];
