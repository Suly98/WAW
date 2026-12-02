import * as THREE from 'three';
import { EngineContext } from './context';
import { buildStair, buildWall, type DoorRecord } from './geometry/walls';
import { placeItem } from './furniture/place';
import { ITEMS } from './furniture/library';
import type { MaterialLibrary } from './materials/library';
import type { FurnitureItem, PlanPart, ProjectDefinition, Room } from './types';

/** Project-specific geometry the generic engine cannot infer from plan data. */
export interface ProjectHooks {
  ground?: (ctx: EngineContext, doors: DoorRecord[]) => void;
  roof?: (ctx: EngineContext, doors: DoorRecord[]) => void;
  facade?: (ctx: EngineContext, mats?: MaterialLibrary) => void;
  site?: (ctx: EngineContext, mats?: MaterialLibrary) => void;
}

export function furnRects(list: FurnitureItem[]): [number, number, number, number][] {
  return list.filter(it => ITEMS[it.t]?.solid).map(it => {
    const [w, d] = ITEMS[it.t].size(it.o || {}), sw = it.r % 180 ? d : w, sd = it.r % 180 ? w : d;
    return [it.x - sw / 2, it.x + sw / 2, it.z - sd / 2, it.z + sd / 2];
  });
}

/** Plan parts of a typical-range level (amenity floors may differ). */
export const planOf = (P: ProjectDefinition, lv: number): PlanPart[] => P.levelPlan?.(lv) ?? P.typical;

/** Recessed ceiling lights in every habitable room. */
function downlights(ctx: EngineContext, rooms: Room[], lv: number, ceilY: number) {
  for (const r of rooms) {
    if (!r.fl || r.fl === 'deck' || /Balcony|stair/.test(r.name)) continue;
    const w = r.x1 - r.x0, d = r.z1 - r.z0, area = w * d; if (area < 2.2) continue;
    const n = area > 13 ? 2 : 1, along = w >= d;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = along ? r.x0 + w * t : (r.x0 + r.x1) / 2, z = along ? (r.z0 + r.z1) / 2 : r.z0 + d * t;
      ctx.prim(ctx.arch, 'cyl', 'downlight', x, ceilY - 0.006, z, 0.11, 0.012, 0.11, 0, 0, 0, lv);
      ctx.archLamps.push({ lv, p: ctx.world(x, ceilY - 0.25, z) });
    }
  }
}

function buildLevel(ctx: EngineContext, lv: number, parts: PlanPart[], doors: DoorRecord[]) {
  const P = ctx.project, L = ctx.levels[lv], y = L.y, rooms: Room[] = [];
  ctx.curRects = furnRects(parts.flatMap(p => p.furn)); ctx.leafRects.length = 0;
  for (const part of parts) for (const r of part.rooms) { rooms.push(r); ctx.rooms.push({ ...r, lv }); if (r.fl) ctx.addFloor(r.fl, r.x0, r.x1, r.z0, r.z1, y + 0.012, lv); }
  for (const part of parts) for (const w of part.walls) buildWall(ctx, w, lv, rooms, doors);
  downlights(ctx, rooms, lv, y + L.h);
  return rooms;
}

/** Builds structure, ground floor, typical floors and roof into ctx batches. */
export function buildArchitecture(project: ProjectDefinition, hooks: ProjectHooks, mats?: MaterialLibrary) {
  const ctx = new EngineContext(project), doors: DoorRecord[] = [], H = project.heights;
  // ground floor
  buildLevel(ctx, 0, [project.ground], doors);
  for (const st of project.groundStairs) buildStair(ctx, st, 0, H.gfHeight, 2);
  for (const [x0, x1, z0, z1] of project.slabRects(1)) ctx.addFloor('ceiling', x0, x1, z0, z1, ctx.levels[0].y + H.gfWall - 0.004, 0, true);
  hooks.ground?.(ctx, doors);
  // typical floors
  for (let lv = 1; lv < ctx.ROOF; lv++) {
    const y = ctx.levels[lv].y;
    buildLevel(ctx, lv, planOf(project, lv), doors);
    for (const [x0, x1, z0, z1] of project.slabRects(lv)) { ctx.box(ctx.arch, 'slab', x0, x1, y - H.slab, y, z0, z1, lv); ctx.addFloor('ceiling', x0, x1, z0, z1, y + H.wallH - 0.004, lv, true); }
    for (const st of project.stairs) buildStair(ctx, st, lv, H.floorToFloor, 1);
  }
  // roof
  ctx.curRects = furnRects(project.roof.furn); ctx.leafRects.length = 0;
  for (const [x0, x1, z0, z1] of project.slabRects(ctx.ROOF)) ctx.box(ctx.arch, 'slab', x0, x1, ctx.levels[ctx.ROOF].y - H.slab, ctx.levels[ctx.ROOF].y, z0, z1, ctx.ROOF);
  hooks.roof?.(ctx, doors);
  hooks.facade?.(ctx, mats);
  hooks.site?.(ctx, mats);
  return { ctx, doors };
}

/** Light furniture on every floor (marks collision on first build). */
export function buildFurnitureLight(ctx: EngineContext, style: string, mark: boolean) {
  ctx.lamps.length = 0; ctx.lamps.push(...ctx.archLamps);
  const P = ctx.project;
  for (let lv = 1; lv < ctx.ROOF; lv++) for (const part of planOf(P, lv)) for (const it of part.furn) placeItem(ctx, it, lv, style, ctx.furn, ctx.pend, { mark });
  for (const it of P.ground.furn) placeItem(ctx, it, 0, style, ctx.furn, ctx.pend, { mark });
  for (const it of P.roof.furn) placeItem(ctx, it, ctx.ROOF, style, ctx.furn, ctx.pend, { mark });
}

/** Detailed GLB furniture for one floor (rebuilt when the focus floor changes). */
export function furnitureItemsFor(ctx: EngineContext, lv: number): FurnitureItem[] {
  const P = ctx.project;
  return lv === 0 ? P.ground.furn : lv === ctx.ROOF ? P.roof.furn : planOf(P, lv).flatMap(p => p.furn);
}

/** Merged floor/ceiling meshes (one per finish), carrying the level attribute. */
export function buildFloorMeshes(ctx: EngineContext, mats: Record<string, THREE.Material>, parent: THREE.Object3D) {
  const out: THREE.Mesh[] = [];
  for (const [mat, b] of Object.entries(ctx.floors)) {
    if (!mats[mat]) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    geo.setAttribute('aLevel', new THREE.Float32BufferAttribute(b.lvl, 1));
    geo.setIndex(b.idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mats[mat]); mesh.receiveShadow = true; mesh.castShadow = mat === 'ceiling'; mesh.frustumCulled = false;
    parent.add(mesh); out.push(mesh);
  }
  return out;
}
