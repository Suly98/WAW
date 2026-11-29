// Authors the furniture GLB library with proper curved geometry and exports
// optimized binary glTF files to public/models/. Mesh names are material slot
// keys (fabric, wood, metal, …) so the engine can restyle every model and
// still draw all copies in the building as GPU instances.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mkdirSync, writeFileSync } from 'node:fs';

// minimal browser shims for GLTFExporter in Node
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); this.onload?.({ target: this }); }); } readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend?.(); this.onload?.({ target: this }); }); } };

const OUT = new URL('../public/models/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const PI = Math.PI;

/** Box with soft, inflated faces: cushions, mattresses, pillows. */
function puff(w, h, d, bulge = 0.25, seg = 10, round = 0.35) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg, Math.max(2, Math.round(seg * 0.5)), seg), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // round the box toward a superellipsoid, then inflate the faces
    const ax = Math.abs(v.x * 2), ay = Math.abs(v.y * 2), az = Math.abs(v.z * 2);
    const k = 1 - round * (ax * ay + ay * az + az * ax) / 3;
    const inflate = 1 + bulge * (1 - ax * ax) * (1 - az * az) * Math.sign(v.y) * 0.5;
    v.set(v.x * w * k, v.y * h * k * (Math.abs(v.y) > 0.01 ? inflate : 1), v.z * d * k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;
}
const rbox = (w, h, d, r, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
const cyl = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);
const leg = (x, z, h, r = 0.02, splay = 0) => at(cyl(r * 0.7, r, h, 10), x, h / 2, z, splay * Math.sign(z), 0, -splay * Math.sign(x));

/** parts: { materialKey: [geometries] } → one mesh per material */
function model(name, parts) {
  const scene = new THREE.Scene();
  for (const [mat, geos] of Object.entries(parts)) {
    const list = geos.map(g => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k); if (!c.attributes.uv) c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; });
    const merged = mergeVertices(mergeGeometries(list), 1e-5);
    const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ name: mat }));
    mesh.name = mat; scene.add(mesh);
  }
  return new Promise(res => new GLTFExporter().parse(scene, buf => { writeFileSync(OUT + name + '.glb', Buffer.from(buf)); let tris = 0; scene.traverse(o => { if (o.isMesh) tris += o.geometry.index.count / 3; }); console.log(`model ${name}: ${(buf.byteLength / 1024).toFixed(0)} KB, ${tris} tris`); res(); }, e => { throw e; }, { binary: true }));
}

// ---------------- sofas (2.1 m × 0.9 m) ----------------
async function sofas() {
  const L = 2.1, w = (L - 0.36) / 3;
  const seat = [], back = [];
  for (let i = 0; i < 3; i++) { const x = -(L - 0.36) / 2 + (i + 0.5) * w; seat.push(at(puff(w - 0.015, 0.16, 0.62, 0.35), x, 0.44, 0.08)); back.push(at(puff(w - 0.02, 0.46, 0.18, 0.5), x, 0.66, -0.28, -0.14)); }
  await model('sofa_scandi', {
    fabric: [at(rbox(L - 0.04, 0.2, 0.86, 0.05), 0, 0.27, 0), ...seat, ...back, at(rbox(0.16, 0.26, 0.86, 0.07), -L / 2 + 0.08, 0.47, 0), at(rbox(0.16, 0.26, 0.86, 0.07), L / 2 - 0.08, 0.47, 0)],
    fabric2: [at(puff(0.42, 0.42, 0.13, 0.6), -L / 2 + 0.42, 0.62, -0.1, -0.28, 0.25)], fabric3: [at(puff(0.38, 0.38, 0.13, 0.6), L / 2 - 0.42, 0.61, -0.1, -0.28, -0.25)],
    throw: [at(puff(0.44, 0.035, 0.66, 0.2, 6, 0.15), L / 2 - 0.34, 0.535, 0.12)],
    wood: [leg(-L / 2 + 0.1, -0.33, 0.17, 0.02, 0.12), leg(L / 2 - 0.1, -0.33, 0.17, 0.02, 0.12), leg(-L / 2 + 0.1, 0.33, 0.17, 0.02, 0.12), leg(L / 2 - 0.1, 0.33, 0.17, 0.02, 0.12)]
  });
  const ch = []; const n = 8, cw = (L - 0.46) / n;
  for (let i = 0; i < n; i++) ch.push(at(new THREE.CapsuleGeometry(cw * 0.5, 0.36, 6, 12), -(L - 0.46) / 2 + (i + 0.5) * cw, 0.68, -0.33));
  await model('sofa_luxury', {
    fabric: [at(rbox(L, 0.3, 0.88, 0.06), 0, 0.22, 0.02), at(puff(L - 0.46, 0.16, 0.64, 0.3), 0, 0.45, 0.1), ...ch, at(rbox(0.24, 0.32, 0.88, 0.09), -L / 2 + 0.12, 0.5, 0.02), at(rbox(0.24, 0.32, 0.88, 0.09), L / 2 - 0.12, 0.5, 0.02)],
    fabric2: [at(puff(0.42, 0.4, 0.13, 0.6), -L / 2 + 0.5, 0.63, -0.12, -0.2, 0.2)], fabric3: [at(puff(0.4, 0.38, 0.13, 0.6), L / 2 - 0.5, 0.62, -0.12, -0.2, -0.2)],
    metal: [at(rbox(L - 0.3, 0.06, 0.72, 0.02), 0, 0.03, 0)]
  });
  const fs = [0, 1].map(i => at(puff((L - 0.4) / 2 - 0.03, 0.16, 0.6, 0.45), -(L - 0.4) / 4 + i * (L - 0.4) / 2, 0.43, 0.1));
  await model('sofa_family', {
    fabric: [at(rbox(L - 0.3, 0.32, 0.88, 0.1), 0, 0.2, 0.02), at(new THREE.CapsuleGeometry(0.17, 0.56, 8, 16), -L / 2 + 0.17, 0.42, 0.02, PI / 2), at(new THREE.CapsuleGeometry(0.17, 0.56, 8, 16), L / 2 - 0.17, 0.42, 0.02, PI / 2), at(new THREE.CapsuleGeometry(0.19, L - 0.7, 8, 16), 0, 0.62, -0.3, 0, 0, PI / 2), ...fs],
    fabric2: [at(new THREE.SphereGeometry(0.18, 16, 12).scale(1, 1, 0.6), -L / 2 + 0.55, 0.62, -0.08)], fabric3: [at(new THREE.SphereGeometry(0.18, 16, 12).scale(1, 1, 0.6), L / 2 - 0.55, 0.62, -0.08)]
  });
}

// ---------------- dining chairs ----------------
async function chairs() {
  const curvedBack = (r, h, thick, arc) => { const g = new THREE.CylinderGeometry(r, r, h, 20, 1, true, -arc / 2, arc); const g2 = new THREE.CylinderGeometry(r - thick, r - thick, h, 20, 1, true, -arc / 2, arc); return [g, g2]; };
  const [b1] = curvedBack(0.32, 0.12, 0.02, 1.4);
  await model('chair_scandi', {
    wood: [at(rbox(0.44, 0.03, 0.42, 0.012), 0, 0.45, 0), at(b1.clone(), 0, 0.74, 0.1, 0, PI), at(cyl(0.012, 0.012, 0.3, 8), -0.17, 0.6, -0.19), at(cyl(0.012, 0.012, 0.3, 8), 0.17, 0.6, -0.19),
      leg(-0.18, -0.17, 0.44, 0.017, 0.05), leg(0.18, -0.17, 0.44, 0.017, 0.05), leg(-0.18, 0.17, 0.44, 0.017, 0.05), leg(0.18, 0.17, 0.44, 0.017, 0.05)],
    fabric: [at(puff(0.39, 0.03, 0.37, 0.4, 8), 0, 0.48, 0.005)]
  });
  await model('chair_luxury', {
    fabric: [at(puff(0.46, 0.1, 0.44, 0.35), 0, 0.47, 0), at(puff(0.46, 0.55, 0.07, 0.25, 10), 0, 0.78, -0.21, -0.08)],
    metal: [leg(-0.19, -0.18, 0.42, 0.012), leg(0.19, -0.18, 0.42, 0.012), leg(-0.19, 0.18, 0.42, 0.012), leg(0.19, 0.18, 0.42, 0.012)]
  });
  await model('chair_family', {
    fabric: [at(cyl(0.23, 0.23, 0.08, 28), 0, 0.46, 0), at(new THREE.CapsuleGeometry(0.12, 0.24, 8, 16), 0, 0.74, -0.2, 0, 0, PI / 2)],
    wood: [at(cyl(0.04, 0.045, 0.42, 14), 0, 0.21, 0), at(cyl(0.2, 0.22, 0.02, 24), 0, 0.01, 0)]
  });
}

// ---------------- bedding (shared by every bed frame) ----------------
async function bedding() {
  const mattress = puff(1.6, 0.2, 1.98, 0.12, 14, 0.12);
  // duvet: a subdivided sheet lying on the mattress and draping over the sides and foot
  const dv = new THREE.PlaneGeometry(2.1, 1.75, 42, 35); dv.rotateX(-PI / 2); const p = dv.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i) + 0.34, y = 0.6;
    const ox = Math.max(0, Math.abs(x) - 0.82), oz = Math.max(0, z - 1.0);
    if (ox > 0) { y -= Math.min(0.3, ox * 1.5); x = Math.sign(x) * (0.82 + Math.max(0, ox * 0.25)); }
    if (oz > 0) { y -= Math.min(0.3, oz * 1.5); z = 1.0 + oz * 0.25; }
    y += Math.sin(x * 9) * 0.006 + Math.sin(z * 7 + x * 3) * 0.008;
    p.setXYZ(i, x, y, z);
  }
  dv.computeVertexNormals();
  const dvBack = dv.clone(); dvBack.scale(1, 1, 1); dvBack.translate(0, -0.012, 0); { const ix = dvBack.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } dvBack.computeVertexNormals(); }
  await model('bedding', {
    bedding: [at(mattress, 0, 0.42, 0.05), at(puff(0.64, 0.17, 0.4, 0.9, 12, 0.3), -0.38, 0.62, -0.72, -0.25), at(puff(0.64, 0.17, 0.4, 0.9, 12, 0.3), 0.38, 0.62, -0.72, -0.25)],
    duvet: [dv, dvBack],
    throw: [at(puff(1.74, 0.035, 0.42, 0.15, 10, 0.1), 0, 0.625, 0.78)]
  });
}

// ---------------- turned pieces: lamps, vase, bowl, pot, sanitary ----------------
async function turned() {
  const shadeProfile = [[0.16, 0], [0.165, 0.004], [0.24, 0.26], [0.236, 0.264], [0.157, 0.006]];
  await model('lamp_pendant', { shade: [at(lathe(shadeProfile.map(([x, y]) => [x, y - 0.13]), 40), 0, 0, 0)], lampBody: [at(cyl(0.02, 0.02, 0.05, 12), 0, 0.15, 0)] });
  await model('lamp_table', {
    lampBody: [lathe([[0, 0], [0.07, 0], [0.075, 0.015], [0.03, 0.04], [0.022, 0.1], [0.03, 0.22], [0.012, 0.25], [0, 0.25]], 28)],
    shade: [at(lathe([[0.08, 0], [0.083, 0.003], [0.13, 0.19], [0.127, 0.193], [0.077, 0.004]], 32), 0, 0.22, 0)]
  });
  await model('vase', { vase: [lathe([[0, 0], [0.05, 0], [0.065, 0.06], [0.06, 0.16], [0.035, 0.24], [0.04, 0.26], [0.033, 0.262], [0.028, 0.24], [0.052, 0.16], [0.056, 0.06], [0, 0.01]], 28)] });
  await model('bowl', { ceramic: [lathe([[0, 0], [0.06, 0], [0.07, 0.008], [0.14, 0.05], [0.15, 0.07], [0.142, 0.072], [0.13, 0.05], [0.06, 0.015], [0, 0.015]], 32)] });
  await model('pot', { pot: [lathe([[0, 0], [0.13, 0], [0.135, 0.01], [0.175, 0.34], [0.185, 0.36], [0.17, 0.362], [0.16, 0.34], [0, 0.34]], 32)], soil: [at(cyl(0.158, 0.158, 0.012, 24), 0, 0.345, 0)] });
  // toilet: turned bowl + soft cistern
  const bowl = lathe([[0, 0], [0.12, 0], [0.13, 0.02], [0.15, 0.2], [0.19, 0.36], [0.2, 0.39], [0.17, 0.39], [0.15, 0.36], [0, 0.3]], 32); bowl.scale(0.95, 1, 1.25);
  await model('wc', { ceramic: [at(bowl, 0, 0, 0.06), at(puff(0.38, 0.38, 0.17, 0.15, 8, 0.25), 0, 0.6, -0.24), at(new THREE.TorusGeometry(0.155, 0.018, 8, 32).scale(0.95, 1.25, 1), 0, 0.405, 0.06, PI / 2)], appliance: [at(cyl(0.035, 0.035, 0.015, 16), 0, 0.81, -0.24)] });
  const sink = lathe([[0, 0.02], [0.18, 0.02], [0.2, 0.09], [0.22, 0.12], [0.2, 0.125], [0.18, 0.1], [0, 0.04]], 36); sink.scale(1.2, 1, 0.85);
  await model('basin_bowl', { ceramic: [sink], appliance: [at(cyl(0.014, 0.016, 0.22, 12), 0, 0.12, -0.16), at(cyl(0.011, 0.011, 0.12, 10), 0, 0.22, -0.11, PI / 2)] });
}

await sofas(); await chairs(); await bedding(); await turned();
console.log('done');
