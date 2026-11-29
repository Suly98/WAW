import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Shared unit primitives. Rounded boxes are generated at their true size so
 * the corner radius stays round, and cached per size. Models loaded from GLB
 * files register their mesh geometries here under "glb:<model>:<part>".
 */
export const GEO: Record<string, THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  sph: new THREE.SphereGeometry(0.5, 12, 8),
  shade: new THREE.CylinderGeometry(0.32, 0.5, 1, 18, 1, false),
  tip: new THREE.CylinderGeometry(0.02, 0.5, 1, 10),
  leaf: new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
  blob: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
};

export function rbGeo(sx: number, sy: number, sz: number, rad: number): string {
  const q = (v: number) => Math.round(v * 1000), k = `rb${q(sx)}_${q(sy)}_${q(sz)}_${q(rad)}`;
  if (!GEO[k]) GEO[k] = new RoundedBoxGeometry(sx, sy, sz, rad >= 0.06 ? 3 : 2, Math.max(0.003, Math.min(rad, sx / 2 - 0.002, sy / 2 - 0.002, sz / 2 - 0.002)));
  return k;
}

export interface BatchMeshInfo { cum: number[]; total: number }

/**
 * Collects every primitive of the building as instances, one draw call per
 * (shape, material). Each instance carries its level index in the `aLevel`
 * attribute; the material patch uses it for floor separation, apartment
 * isolation and dollhouse culling. Instances are sorted by level so that
 * `setCut(k)` can stop drawing above level k.
 */
export class Batch {
  buckets = new Map<string, { g: string; m: string; list: { lv: number; e: number[] }[] }>();
  meshes: THREE.InstancedMesh[] = [];
  group = new THREE.Group();
  constructor(public name: string, private levels: number, private noShadow: (m: string) => boolean = () => false, public lod = false) {}

  add(g: string, m: string, matrix: THREE.Matrix4, lv: number) {
    if (g === 'cyl') { const e = matrix.elements; if (Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[8], e[9], e[10])) < 0.07) g = 'cyl6'; }
    const k = g + '|' + m;
    let b = this.buckets.get(k);
    if (!b) this.buckets.set(k, (b = { g, m, list: [] }));
    b.list.push({ lv, e: matrix.elements.slice() });
  }

  build(materials: Record<string, THREE.Material>, parent: THREE.Object3D) {
    const m4 = new THREE.Matrix4();
    for (const b of this.buckets.values()) {
      if (!GEO[b.g] || !materials[b.m]) continue;
      b.list.sort((a, c) => a.lv - c.lv);
      const geo = GEO[b.g].clone();     // own copy: the per-instance level attribute lives on it
      const lvAttr = new Float32Array(b.list.length);
      const mesh = new THREE.InstancedMesh(geo, materials[b.m], b.list.length);
      const cum = new Array(this.levels).fill(0);
      b.list.forEach((it, i) => { m4.fromArray(it.e); mesh.setMatrixAt(i, m4); lvAttr[i] = it.lv; cum[it.lv]++; });
      for (let i = 1; i < cum.length; i++) cum[i] += cum[i - 1];
      geo.setAttribute('aLevel', new THREE.InstancedBufferAttribute(lvAttr, 1));
      if (this.lod) geo.setAttribute('aLod', new THREE.InstancedBufferAttribute(new Float32Array(b.list.length).fill(1), 1));
      mesh.userData = { cum, total: b.list.length, key: b.m } as BatchMeshInfo & { key: string };
      const mat = materials[b.m] as THREE.MeshStandardMaterial;
      const transparent = !!mat.transparent;
      mesh.castShadow = !transparent && !this.noShadow(b.m);
      mesh.receiveShadow = !transparent;
      if (transparent) mesh.renderOrder = 2;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.frustumCulled = false;
      this.meshes.push(mesh); this.group.add(mesh);
    }
    parent.add(this.group);
  }

  /** Draw levels 0..k only (k < 0 draws everything). */
  setCut(k: number) {
    for (const m of this.meshes) {
      const u = m.userData as BatchMeshInfo;
      m.count = k < 0 ? u.total : u.cum[Math.min(k, u.cum.length - 1)];
    }
  }

  dispose() {
    this.group.parent?.remove(this.group);
    for (const m of this.meshes) { m.geometry.dispose(); m.dispose(); }
    this.meshes = []; this.buckets.clear(); this.group = new THREE.Group();
  }

  get instanceCount() { let n = 0; for (const m of this.meshes) n += (m.userData as BatchMeshInfo).total; return n; }
  get triangleCount() {
    let n = 0;
    for (const m of this.meshes) { const g = m.geometry; n += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (m.userData as BatchMeshInfo).total; }
    return n;
  }
}
