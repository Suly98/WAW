// Small helpers for subject.js: materials, instancing and rounded slabs
import * as THREE from 'three';

export const material = (color, options = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...options });

export const unitBox = new THREE.BoxGeometry(1, 1, 1);

// 1 x 1 x 1 block with its two front (+z) edges rounded, stretched to size by each instance
export const unitColumn = (() => {
  const r = 0.3, s = new THREE.Shape();
  s.moveTo(-0.5, 0.5); s.lineTo(-0.5, -0.5 + r);
  s.quadraticCurveTo(-0.5, -0.5, -0.5 + r, -0.5); s.lineTo(0.5 - r, -0.5);
  s.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + r); s.lineTo(0.5, 0.5); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 8 })
    .rotateX(-Math.PI / 2).translate(0, -0.5, 0);
})();

// Collects the copies of one kind, then becomes one InstancedMesh
export class Kind {
  constructor(name, geometry, mat) { Object.assign(this, { name, geometry, mat, matrices: [], colors: [] }); }
  add(matrix, color) { this.matrices.push(matrix.clone()); this.colors.push(color); return this; }
  box(x, y, z, sx, sy, sz, color) {
    return this.add(new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), color);
  }
  build() {
    const mesh = new THREE.InstancedMesh(this.geometry, this.mat, this.matrices.length);
    mesh.name = this.name;
    this.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    if (this.colors.some(Boolean)) this.colors.forEach((c, i) => mesh.setColorAt(i, new THREE.Color(c ?? '#ffffff')));
    return shadows(mesh);
  }
}

export function shadows(mesh) { mesh.castShadow = mesh.receiveShadow = true; return mesh; }

function outline(Type, { x0, x1, z0, z1 }, r) {
  const p = new Type(), a = -z1, b = -z0; // shape y becomes -z once the slab lies flat
  p.moveTo(x0 + r, a); p.lineTo(x1 - r, a); p.absarc(x1 - r, a + r, r, -Math.PI / 2, 0);
  p.lineTo(x1, b - r); p.absarc(x1 - r, b - r, r, 0, Math.PI / 2);
  p.lineTo(x0 + r, b); p.absarc(x0 + r, b - r, r, Math.PI / 2, Math.PI);
  p.lineTo(x0, a + r); p.absarc(x0 + r, a + r, r, Math.PI, Math.PI * 1.5);
  return p;
}
const grow = ({ x0, x1, z0, z1 }, d) => ({ x0: x0 - d, x1: x1 + d, z0: z0 - d, z1: z1 + d });

// Flat slab with rounded corners, from y0 to y1. With `line`, only a thin strip along its edge
export function slab(rect, r, y0, y1, mat, { inset = 0, line = 0 } = {}) {
  const shape = outline(THREE.Shape, grow(rect, -inset), Math.max(r - inset, 0.05));
  if (line) shape.holes.push(outline(THREE.Path, grow(rect, -inset - line), Math.max(r - inset - line, 0.05)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 12 });
  return shadows(new THREE.Mesh(g.rotateX(-Math.PI / 2).translate(0, y0, 0), mat));
}
