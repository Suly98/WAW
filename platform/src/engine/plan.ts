import type { FurnitureItem, Opening, Rail, Room, Wall, WallKind, FloorFinish, WallLike } from './types';

/** Plan authoring helpers shared by every project. */
export const W = (x0: number, x1: number, z0: number, z1: number, k: WallKind = 'i', o: Opening[] = []): Wall => ({ x0, x1, z0, z1, k, o });
export const R = (x0: number, x1: number, z0: number, z1: number): Rail => ({ x0, x1, z0, z1, rail: true });
export const ROOM = (flat: string, name: string, x0: number, x1: number, z0: number, z1: number, fl: FloorFinish = 'floorWood'): Room => ({ flat, name, x0, x1, z0, z1, fl });
export const F = (t: string, x: number, z: number, r = 0, o: Record<string, any> = {}): FurnitureItem => ({ t, x, z, r, o });

/** Mirror a plan list north–south (used for mirror-image apartments). */
export function mirrorZ<T extends WallLike | Room | FurnitureItem>(list: T[], D: number, rename?: [string, string]): T[] {
  const sw: Record<string, WallKind> = { n: 's', s: 'n' };
  return list.map((e: any) => {
    const c: any = { ...e };
    if ('z0' in e) { c.z0 = D - e.z1; c.z1 = D - e.z0; }
    if (e.k && sw[e.k]) c.k = sw[e.k];
    if (Array.isArray(e.o)) {
      const vertical = (e.x1 - e.x0) < (e.z1 - e.z0);
      c.o = vertical ? e.o.map(([a, b, t, h]: Opening) => [D - b, D - a, t, h === 'a' ? 'b' : h === 'b' ? 'a' : undefined]) : e.o.map((x: Opening) => [...x]);
    }
    if ('t' in e && 'r' in e) { c.z = D - e.z; c.r = (540 - e.r) % 360; }
    if (e.name && rename && e.flat === rename[0]) c.flat = rename[1];
    return c as T;
  });
}
