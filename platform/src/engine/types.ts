/**
 * Building engine schema. A real-estate project is pure data that satisfies
 * `ProjectDefinition`; the engine turns it into geometry, collision and
 * navigation. Plan coordinates are metres: x runs east, z runs south,
 * origin at the north-west corner of the typical floor. Heights are world y.
 */

export type WallKind = 'i' | 'p' | 'n' | 's' | 'e' | 'w';
export type OpeningType = 'd' | 'E' | 'g' | 'o' | 'L' | 'G' | 'wL' | 'wB' | 'wK' | 'wS' | 'wC' | 'wG' | 'wH';
/** [from, to, type, hingeHint] measured along the wall's long axis */
export type Opening = [number, number, OpeningType, ('a' | 'b')?];

export interface Wall { x0: number; x1: number; z0: number; z1: number; k: WallKind; o: Opening[]; rail?: false }
export interface Rail { x0: number; x1: number; z0: number; z1: number; rail: true }
export type WallLike = Wall | Rail;

export type FloorFinish = 'gymFloor' | 'prayCarpet' | 'floorWood' | 'floorTile' | 'deck' | 'corridor' | 'shopFloor' | 'lobbyFloor' | null;
export interface Room { flat: string; name: string; x0: number; x1: number; z0: number; z1: number; fl: FloorFinish }

export interface FurnitureItem { t: string; x: number; z: number; r: number; o: Record<string, any> }

export interface PlanPart { walls: WallLike[]; rooms: Room[]; furn: FurnitureItem[] }

export interface StairDef { name: string; x0: number; x1: number; zCorr: number; zWall: number; dir: 1 | -1 }

export interface LevelDef { id: string; name: string; nameAr: string; y: number; h: number; kind: 'ground' | 'typical' | 'roof' }

export type UnitStatus = 'available' | 'reserved' | 'sold';
export interface UnitType { code: string; flat: string; bedrooms: number; bathrooms: number; area: number; balconies: number; maid: boolean; rect: [number, number, number, number]; entrance: [number, number] }
export interface Unit {
  id: string; level: number; flat: string; type: string; bedrooms: number; bathrooms: number;
  area: number; price: number; status: UnitStatus; view: string; rect: [number, number, number, number]; entrance: [number, number]
}

export interface TourStop { lv: number; label?: string; labelAr?: string; speed: number; pts: number[][] }

export interface ProjectDefinition {
  id: string;
  name: string; nameAr: string;
  currency: string;
  footprint: { W: number; D: number };
  heights: { gfFloor: number; gfHeight: number; gfWall: number; floorToFloor: number; wallH: number; slab: number; residentialLevels: number; eye: number; cutAbove: number };
  levels: LevelDef[];
  typical: PlanPart[];
  /** optional different plan for one level (amenity floors); defaults to `typical` */
  levelPlan?: (level: number) => PlanPart[] | undefined;
  ground: PlanPart & { shops: [number, number, number, number, 'n' | 's' | 'e'][] };
  roof: { houses: [number, number, number, number, number, string | null][]; rooms: Room[]; furn: FurnitureItem[] };
  slabRects: (level: number) => [number, number, number, number][];
  stairs: StairDef[];
  groundStairs: StairDef[];
  unitTypes: UnitType[];
  units: Unit[];
  tours: { building: TourStop[]; apartment: (unit: Unit) => TourStop[] };
}
