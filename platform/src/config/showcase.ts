/**
 * Showcase: what the visitor can pick on the building film.
 * Every residential floor shows three residences — the right-hand face holds
 * two, the left-hand face one. Even floors show types A, B, C (Flats 01-03),
 * odd floors D, E, F (Flats 04-06). Zones are drawn in the pixel space of the
 * hero image (public/media/hero.jpg, 2688 × 1520).
 */
export const IMG = { w: 2688, h: 1520 };
export const CURRENCY = 'SAR';
export const ROOF_LEVEL = 10;
export type Slot = 'L' | 'R1' | 'R2';
export interface TypeInfo { code: string; flat: string; bedrooms: number; bathrooms: number; area: number; balconies: number; maid: boolean }
export const TYPES: Record<string, TypeInfo> = {
  A: { code: 'A', flat: 'Flat 01', bedrooms: 1, bathrooms: 2, area: 67.3, balconies: 2, maid: false },
  B: { code: 'B', flat: 'Flat 02', bedrooms: 1, bathrooms: 2, area: 63.3, balconies: 2, maid: false },
  C: { code: 'C', flat: 'Flat 03', bedrooms: 2, bathrooms: 3, area: 91.5, balconies: 2, maid: true },
  D: { code: 'D', flat: 'Flat 04', bedrooms: 1, bathrooms: 2, area: 57.2, balconies: 1, maid: false },
  E: { code: 'E', flat: 'Flat 05', bedrooms: 1, bathrooms: 2, area: 63.9, balconies: 3, maid: false },
  F: { code: 'F', flat: 'Flat 06', bedrooms: 1, bathrooms: 2, area: 57.2, balconies: 1, maid: false }
};
export const LEVELS = [9, 8, 7, 6, 5, 4, 3, 2];
export const typeAt = (level: number, slot: Slot) => (level % 2 === 0 ? { R1: 'A', R2: 'B', L: 'C' } : { R1: 'D', R2: 'E', L: 'F' })[slot];
export const unitId = (level: number, type: string) => `K1-${String(level).padStart(2, '0')}${TYPES[type].flat.slice(-2)}`;

/* facade geometry measured on the hero image: left edge, near corner, right edge */
const X = { L: 862, C: 1445, M: 1617.5, R: 1790 }, TOP = 205, ROW = { L: 100, C: 117.5, M: 108.75, R: 100 };
const y = (edge: keyof typeof X, row: number) => TOP + row * ROW[edge];
export type Poly = [number, number][];
export function zone(level: number, slot: Slot): Poly {
  const i = 9 - level, [a, b] = (slot === 'L' ? ['L', 'C'] : slot === 'R1' ? ['C', 'M'] : ['M', 'R']) as (keyof typeof X)[];
  return [[X[a], y(a, i)], [X[b], y(b, i)], [X[b], y(b, i + 1)], [X[a], y(a, i + 1)]];
}
export const ROOF_ZONE: Poly = [[1040, 45], [1830, 45], [1830, 200], [845, 200], [845, 150], [1040, 150]];
export const AMENITY_ZONE: Poly = [[X.L, y('L', 8)], [X.C, y('C', 8)], [X.R, y('R', 8)], [X.R, y('R', 9)], [X.C, y('C', 9)], [X.L, y('L', 9)]];
export const centre = (p: Poly): [number, number] => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
/** where the info card is pinned: just right of the tower, at the height of the row */
export const cardAnchor = (p: Poly): [number, number] => [1860, Math.min(1180, Math.max(120, centre(p)[1]))];

export const MEDIA = {
  dive: (key: string) => `/media/dive/${key}.mp4`,     // key: type code or 'R' (roof)
  cut: (key: string) => `/media/cut/${key}.jpg`,
  roofTour: { video: '/media/tours/R.mp4', poster: '/media/cut/R.jpg' }
};
