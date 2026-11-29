import * as THREE from 'three';
import { buildArchitecture, buildFurnitureLight, buildFloorMeshes, furnitureItemsFor } from '@/engine/builder';
import type { EngineContext } from '@/engine/context';
import { Batch } from '@/engine/geometry/batch';
import { placeItem } from '@/engine/furniture/place';
import { loadModels } from '@/engine/furniture/models';
import { MaterialLibrary, SHARED, cutPlane, STYLES, type StyleKey } from '@/engine/materials/library';
import type { ProjectDefinition, Unit } from '@/engine/types';
import type { ProjectHooks } from '@/engine/builder';

export type TimeOfDay = 'day' | 'sunset' | 'night';
export type ViewMode = 'intro' | 'explore' | 'walk' | 'tour';

/**
 * Owns the three.js side of the platform: builds the project once, then
 * applies style, floor focus, cutaway, floor lift-off, apartment isolation
 * and day/sunset/night environments. React components only call methods.
 */
export class Runtime {
  readonly root = new THREE.Group();
  readonly mats: MaterialLibrary;
  readonly ctx: EngineContext;
  private hi: Batch; private hiPend: Batch;
  private hiLevel = -2; private hiStyle = '';
  private offsetTarget: number[]; private isoTarget = 0;
  style: StyleKey = 'scandi';
  focus = 9;                 // -1 = whole building
  mode: ViewMode = 'intro';
  detail = true;
  envWarm: THREE.Texture | null = null; envNight: THREE.Texture | null = null; envDay: THREE.Texture | null = null;
  time: TimeOfDay = 'day';
  onChange?: () => void;
  stats = { instances: 0, triangles: 0, drawBatches: 0 };

  constructor(public project: ProjectDefinition, hooks: ProjectHooks, opts: { physical: boolean }) {
    this.mats = new MaterialLibrary({ physical: opts.physical });
    const { ctx } = buildArchitecture(project, hooks, this.mats);
    this.ctx = ctx;
    buildFurnitureLight(ctx, this.style, true);
    const M = this.mats.mats as Record<string, THREE.Material>;
    ctx.arch.build(M, this.root); ctx.fac.build(M, this.root); ctx.furn.build(M, this.root); ctx.pend.build(M, this.root);
    buildFloorMeshes(ctx, M, this.root);
    this.root.add(ctx.facade, ctx.site);
    const n = project.levels.length;
    this.hi = new Batch('detail', n, m => ['blob', 'downlight'].includes(m));
    this.hiPend = new Batch('detail-pendants', n);
    this.offsetTarget = new Array(n).fill(0);
    this.computeStats();
  }

  computeStats() {
    const bs = [this.ctx.arch, this.ctx.fac, this.ctx.furn, this.ctx.pend, this.hi, this.hiPend];
    this.stats = { instances: bs.reduce((a, b) => a + b.instanceCount, 0), triangles: bs.reduce((a, b) => a + b.triangleCount, 0), drawBatches: bs.reduce((a, b) => a + b.meshes.length, 0) };
  }

  /** PMREM environments: day IBL from the scene sky, warm interior and dark exterior for night. */
  makeEnvironments(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const grad = (top: string, mid: string, bottom: string) => {
      const sc = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 32, 16), pos = geo.attributes.position, col: number[] = [], c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 10; c.set(mid).lerp(new THREE.Color(y > 0 ? top : bottom), Math.abs(y)); col.push(c.r, c.g, c.b); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
      // soft "window" light panels so reflections read like a real room / sky
      const panel = (x: number, y: number, z: number, w: number, h: number, col2: string) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col2, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
      return { sc, panel };
    };
    const day = grad('#9cc3ec', '#e6eef5', '#8f8a80'); day.panel(6, 7, 3, 6, 4, '#ffffff'); day.panel(-7, 4, -5, 5, 3, '#fff3df');
    const warm = grad('#fff0dc', '#eec39a', '#7f6450'); warm.panel(0, 9, 0, 6, 6, '#fff4e3');
    const night = grad('#3a4d76', '#1f293d', '#0d0e12');
    this.envDay = pmrem.fromScene(day.sc, 0.02).texture; this.envWarm = pmrem.fromScene(warm.sc, 0.02).texture; this.envNight = pmrem.fromScene(night.sc, 0).texture;
    pmrem.dispose();
  }

  setTime(t: TimeOfDay) {
    this.time = t;
    for (const [key, m] of Object.entries(this.mats.mats)) {
      if (!(m as any).isMeshStandardMaterial) continue;
      const out = this.mats.envSide[key] === 'out', sm = m as THREE.MeshStandardMaterial;
      const env = t === 'night' ? (out ? this.envNight : this.envWarm) : this.envDay;
      if (sm.envMap !== env) { sm.envMap = env; sm.needsUpdate = true; }
      sm.envMapIntensity = t === 'night' ? (out ? 0.7 : 1.0) : t === 'sunset' ? 0.7 : 0.85;
    }
    const night = t === 'night', M = this.mats.mats as any;
    M.shade.emissiveIntensity = night ? 1.7 : t === 'sunset' ? 0.5 : 0;
    M.downlight.emissiveIntensity = night ? 2.4 : t === 'sunset' ? 0.8 : 0.12;
    M.led.emissiveIntensity = night ? 2.6 : t === 'sunset' ? 1.8 : 1.0;
    M.glass.emissive?.set('#ffcf8a'); M.glass.emissiveIntensity = night ? 0.45 : t === 'sunset' ? 0.12 : 0;
    M.shopLight.emissiveIntensity = night ? 1.5 : 0.9;
    M.sign.emissiveIntensity = night ? 0.35 : 0;
  }

  setStyle(style: StyleKey) {
    if (style === this.style) return;
    this.style = style;
    this.mats.applyStyle(style);
    const c = this.ctx;
    c.furn.dispose(); c.pend.dispose();
    buildFurnitureLight(c, style, false);
    c.furn.build(this.mats.mats as any, this.root); c.pend.build(this.mats.mats as any, this.root);
    this.hiLevel = -2;
    this.refreshDetail();
    this.applyVisibility();
    this.setTime(this.time);
  }

  /** Detailed GLB furniture for the focused floor only (Phase 6: interiors on demand). */
  async refreshDetail() {
    const lv = this.focus;
    if (!this.detail || lv < 0) { this.hi.dispose(); this.hiPend.dispose(); SHARED.uHideLod.value = -1; this.hiLevel = -2; return; }
    if (lv === this.hiLevel && this.style === this.hiStyle) return;
    await loadModels();
    if (lv !== this.focus) return;
    this.hi.dispose(); this.hiPend.dispose();
    const style = this.style, lampsBefore = this.ctx.lamps.length;
    for (const it of furnitureItemsFor(this.ctx, lv)) placeItem(this.ctx, it, lv, style, this.hi, this.hiPend, { detail: true, lamps: false });
    this.ctx.lamps.length = lampsBefore;
    this.hi.build(this.mats.mats as any, this.root); this.hiPend.build(this.mats.mats as any, this.root);
    SHARED.uHideLod.value = lv; this.hiLevel = lv; this.hiStyle = style;
    this.applyVisibility(); this.computeStats(); this.onChange?.();
  }

  setFocus(lv: number, animate = true) {
    const prev = this.focus; this.focus = lv;
    if (animate && this.mode === 'explore' && prev !== lv && lv >= 0 && !this.exploded) {
      // lift-off: the floors above the chosen one rise away, then the cutaway settles
      this.liftLevel = lv; this.liftT = 1;
      cutPlane.constant = 1e6;
      [this.ctx.arch, this.ctx.furn].forEach(b => b.setCut(-1));
      this.ctx.fac.group.visible = false; this.ctx.facade.visible = false;
    } else this.applyVisibility();
    this.refreshDetail();
  }
  liftT = 0; liftLevel = 0;

  setIsolation(unit: Unit | null) {
    if (!unit) { this.isoTarget = 0; return; }
    const [x0, x1, z0, z1] = unit.rect, c = this.ctx;
    SHARED.uIsoRect.value.set(c.WX(x0), c.WZ(z0), c.WX(x1), c.WZ(z1)); SHARED.uIsoLevel.value = unit.level; this.isoTarget = 0.85;
  }

  /** Cutaway + level culling for the current mode. */
  applyVisibility() {
    const c = this.ctx, H = this.project.heights, lv = this.focus;
    const batches = [c.arch, c.furn, c.pend, this.hi, this.hiPend];
    const interior = this.mode === 'walk' || this.mode === 'tour';
    if (interior) {
      cutPlane.constant = 1e6;
      const k = lv < 0 ? -1 : Math.min(c.ROOF, lv + 1);
      batches.forEach(b => b.setCut(k)); c.pend.group.visible = this.hiPend.group.visible = true;
      c.fac.group.visible = true; c.facade.visible = true;
    } else {
      cutPlane.constant = lv < 0 ? 1e6 : this.project.levels[lv].y + (lv === 0 ? 2.6 : lv === c.ROOF ? 4.6 : H.cutAbove);
      batches.forEach(b => b.setCut(lv)); c.pend.group.visible = this.hiPend.group.visible = false;
      c.fac.group.visible = true; c.facade.visible = true;
    }
  }

  /** Per-frame animation: floor lift-off and isolation fade. */
  update(dt: number) {
    if (this.liftT > 0) {
      this.liftT = Math.max(0, this.liftT - dt / 1.2);
      const e = 1 - this.liftT, k = e * e * (3 - 2 * e);
      for (let i = 0; i < this.offsetTarget.length; i++) SHARED.uLevelOffset.value[i].y = i > this.liftLevel ? k * 46 : 0;
      if (this.liftT === 0) { for (const v of SHARED.uLevelOffset.value) v.y = 0; this.applyVisibility(); }
    }
    SHARED.uIsoAmount.value += (this.isoTarget - SHARED.uIsoAmount.value) * Math.min(1, dt * 5);
  }

  /** Visual separation of the whole stack (exploded view) — offsets eased per frame. */
  setExploded(on: boolean) { for (let i = 0; i < this.offsetTarget.length; i++) this.offsetTarget[i] = on ? i * 2.4 : 0; this.exploded = on; }
  exploded = false;
  stepOffsets(dt: number) {
    if (this.liftT > 0) return true;
    let moving = false;
    for (let i = 0; i < this.offsetTarget.length; i++) {
      const v = SHARED.uLevelOffset.value[i], d = this.offsetTarget[i] - v.y;
      if (Math.abs(d) > 0.001) { v.y += d * Math.min(1, dt * 3.2); moving = true; } else v.y = this.offsetTarget[i];
    }
    const sep = this.offsetTarget.some(t => t > 0) || moving;
    if (this.liftT === 0) { this.ctx.fac.group.visible = !sep; this.ctx.facade.visible = !sep; }
    return moving;
  }

  styleName(lang: 'en' | 'ar') { return lang === 'ar' ? STYLES[this.style].nameAr : STYLES[this.style].name; }
}

let instance: Runtime | null = null;
export const getRuntime = () => instance;
export const setRuntime = (r: Runtime | null) => { instance = r; };
