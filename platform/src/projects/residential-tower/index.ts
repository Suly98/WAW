import type { LevelDef, ProjectDefinition, Unit, UnitStatus, UnitType } from '@/engine/types';
import { TYPICAL, GF, ROOFPLAN, STAIRS, SLAB_RECTS, D, WIDTH } from './plan';
import { BUILDING_TOUR, apartmentTour } from './tours';
import { AMENITY } from './amenity';
import { rng } from '@/engine/context';

/** Approved heights: 9 ft (2.75 m) ceilings, 3.30 m floor-to-floor, 6.0 m shop podium. */
const H = { gfFloor: 0.45, gfHeight: 6.0, gfWall: 5.45, floorToFloor: 3.3, wallH: 2.75, slab: 0.55, residentialLevels: 9, eye: 1.62, cutAbove: 2.05 };
const l1 = H.gfFloor + H.gfHeight;
const AR_DIGITS = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

const levels: LevelDef[] = [{ id: 'G', name: 'Ground floor', nameAr: 'الطابق الأرضي', y: H.gfFloor, h: H.gfWall, kind: 'ground' }];
for (let i = 1; i <= H.residentialLevels; i++) levels.push({ id: String(i), name: i === 1 ? 'Gym & prayer rooms' : 'Level ' + i, nameAr: i === 1 ? 'النادي والمصلى' : 'الطابق ' + AR_DIGITS(i), y: l1 + (i - 1) * H.floorToFloor, h: H.wallH, kind: 'typical' });
levels.push({ id: 'R', name: 'Roof terrace', nameAr: 'السطح', y: l1 + H.residentialLevels * H.floorToFloor, h: 3.2, kind: 'roof' });

/** Apartment types read from the drawings (areas as stated on the plans). */
export const UNIT_TYPES: UnitType[] = [
  { code: 'A', flat: 'Flat 01', bedrooms: 1, bathrooms: 2, area: 67.3, balconies: 2, maid: false, rect: [10.57, 21.12, 13.85, 22.1], entrance: [10.2, 16.4] },
  { code: 'B', flat: 'Flat 02', bedrooms: 1, bathrooms: 2, area: 63.3, balconies: 2, maid: false, rect: [10.57, 21.12, 8.25, 15.85], entrance: [10.2, 13.2] },
  { code: 'C', flat: 'Flat 03', bedrooms: 2, bathrooms: 3, area: 91.5, balconies: 2, maid: true, rect: [10.57, 21.12, 0, 9.35], entrance: [10.2, 5.45] },
  { code: 'D', flat: 'Flat 04', bedrooms: 1, bathrooms: 2, area: 57.2, balconies: 1, maid: false, rect: [0, 8.57, 0, 6.95], entrance: [9.0, 5.7] },
  { code: 'E', flat: 'Flat 05', bedrooms: 1, bathrooms: 2, area: 63.9, balconies: 3, maid: false, rect: [0, 8.57, 6.75, 15.35], entrance: [9.0, 13.4] },
  { code: 'F', flat: 'Flat 06', bedrooms: 1, bathrooms: 2, area: 57.2, balconies: 1, maid: false, rect: [0, 8.57, 15.15, 22.1], entrance: [9.0, 16.4] }
];
const VIEWS: Record<string, string> = { 'Flat 01': 'south-east', 'Flat 02': 'east', 'Flat 03': 'north-east', 'Flat 04': 'north-west', 'Flat 05': 'west', 'Flat 06': 'south-west' };

/**
 * SAMPLE commercial data — prices and statuses are placeholders generated
 * deterministically for the demo. Replace with the CRM feed via /api/units.
 */
function sampleUnits(): Unit[] {
  const r = rng(2026), out: Unit[] = [];
  for (let lv = 2; lv <= H.residentialLevels; lv++) for (const t of UNIT_TYPES) {
    const n = +t.flat.slice(-2), id = `K1-${String(lv).padStart(2, '0')}${String(n).padStart(2, '0')}`;
    const viewPremium = /east|north/.test(VIEWS[t.flat]) ? 1.04 : 1;
    const price = Math.round((t.area * 7800 * (1 + 0.018 * (lv - 1)) * viewPremium) / 1000) * 1000;
    const x = r(), status: UnitStatus = x < 0.18 ? 'sold' : x < 0.32 ? 'reserved' : 'available';
    out.push({ id, level: lv, flat: t.flat, type: t.code, bedrooms: t.bedrooms, bathrooms: t.bathrooms, area: t.area, price, status, view: VIEWS[t.flat], rect: t.rect, entrance: t.entrance });
  }
  return out;
}

export const tower: ProjectDefinition = {
  id: 'residential-tower',
  name: 'Kuthban 1', nameAr: 'كثبان ١',
  currency: 'SAR',
  footprint: { W: WIDTH, D },
  heights: H,
  levels,
  typical: TYPICAL,
  levelPlan: lv => (lv === 1 ? AMENITY : undefined),   // level 1: residents' gym and prayer rooms
  ground: GF,
  roof: ROOFPLAN,
  slabRects: lv => lv === 1 ? [[0, 8.57, 0, 22.1], [11.09, 21.12, 0, 22.1], [8.57, 11.09, 0, 1.05], [8.57, 11.09, 4.3, 22.1]] : SLAB_RECTS,
  stairs: STAIRS,
  groundStairs: [
    { name: 'North stair', x0: 8.57, x1: 11.09, zCorr: 4.3, zWall: 1.05, dir: -1 }
  ],
  unitTypes: UNIT_TYPES,
  units: sampleUnits(),
  tours: { building: BUILDING_TOUR, apartment: apartmentTour }
};
export { towerHooks } from './exterior';
