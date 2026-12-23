/** What the journey shows for each residence: its photographed rooms, and where they sit on its model. */
import STAGE from '@/config/stage.json';
import SPOTS from '@/config/spots.json';
import { LEVELS, typeAt, type Slot } from '@/config/showcase';

export type Pick = { kind: 'unit'; level: number; slot: Slot; type: string } | { kind: 'roof' } | { kind: 'amenity' };
export const keyOf = (p: Pick) => (p.kind === 'unit' ? `${p.level}-${p.slot}` : p.kind);
/** the residence type whose pictures stand for this pick: A to F, R (roof) or L1 (gym and prayer rooms) */
export const planOf = (p: Pick) => (p.kind === 'unit' ? p.type : p.kind === 'roof' ? 'R' : 'L1');
export const pickOf = (key: string): Pick | null => { if (key === 'roof' || key === 'amenity') return { kind: key }; const m = /^(\d+)-(L|R1|R2)$/.exec(key); return m ? { kind: 'unit', level: +m[1], slot: m[2] as Slot, type: typeAt(+m[1], m[2] as Slot) } : null; };
export const PICKS: Pick[] = [{ kind: 'roof' }, ...LEVELS.flatMap(level => (['L', 'R1', 'R2'] as Slot[]).map(slot => ({ kind: 'unit' as const, level, slot, type: typeAt(level, slot) }))), { kind: 'amenity' }];
/** the floors on which a residence type is shown, highest first */
export const placesOf = (type: string) => PICKS.filter((p): p is Extract<Pick, { kind: 'unit' }> => p.kind === 'unit' && p.type === type);

const NAMES: Record<string, string> = { living: 'Living & dining', kitchen: 'Kitchen', bedroom: 'Bedroom', bedroom2: 'Bedroom 2', bathroom: 'Bathroom', lounge: 'Roof lounge', dining: 'Roof dining', garden: 'Roof garden', cardio: 'Cardio hall', strength: 'Strength hall', prayer: 'Prayer room' };
export interface Room { id: string; name: string; spot: [number, number] }
export const roomsOf = (plan: string): Room[] => (STAGE.rooms as Record<string, string[]>)[plan].map(id => ({ id, name: plan === 'C' && id === 'bedroom' ? 'Bedroom 1' : NAMES[id], spot: (SPOTS as unknown as Record<string, Record<string, [number, number]>>)[plan][id] }));
/** the share of the picture's width the model takes up */
export const SPAN: Record<string, [number, number]> = { A: [0.2, 0.78], B: [0.11, 0.9], C: [0.215, 0.795], D: [0.2, 0.8], E: [0.2, 0.795], F: [0.2, 0.8], R: [0.17, 0.83], L1: [0.19, 0.8] };

const v = `?v=${STAGE.version}`;
export const MEDIA = {
  opening: `/media/opening.mp4${v}`, openingPoster: `/media/opening.webp${v}`, zones: `/media/turn/zones.json${v}`,
  enter: (p: Pick) => `/media/enter/${keyOf(p)}.mp4${v}`,
  plan: (k: string) => `/media/plan/${k}.webp${v}`, planDepth: (k: string) => `/media/plan/${k}-d.webp${v}`, planSmall: (k: string) => `/media/plan/${k}-s.webp${v}`,
  room: (k: string, r: string) => `/media/room/${k}-${r}.webp${v}`, roomDepth: (k: string, r: string) => `/media/room/${k}-${r}-d.webp${v}`, roomSmall: (k: string, r: string) => `/media/room/${k}-${r}-s.webp${v}`
};
export const START = STAGE.start, LAND = STAGE.land, BEST = STAGE.best as Record<string, number>;
