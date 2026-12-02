/**
 * Showcase: the residences a visitor can pick on the turning tower.
 * Every residential floor shows three residences: even floors the east wing
 * (types A, B, C — Flats 01-03), odd floors the west wing (types D, E, F —
 * Flats 04-06). The booking table still lists all 48. Hit-zones are projected
 * from the model for every orbit frame (src/cinema/shots.ts).
 */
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
