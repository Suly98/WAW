import * as THREE from 'three';
import type { EngineContext } from '@/engine/context';
import { rng } from '@/engine/context';
import type { MaterialLibrary } from '@/engine/materials/library';
import { rbGeo } from '@/engine/geometry/batch';

const PI = Math.PI;
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** smooth value noise (deterministic) */
function noise2(seed: number) {
  const h = (x: number, y: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
}

/* Road network (plan metres). The tower plot sits in the north-west corner of the main junction. */
const ROADS: { axis: 'x' | 'z'; c: number; w: number; from: number; to: number }[] = [
  { axis: 'z', c: 33.5, w: 10, from: -640, to: 640 },    // runs north–south, east of the tower
  { axis: 'x', c: 34.5, w: 10, from: -640, to: 640 },    // runs east–west, south of the tower
  { axis: 'z', c: -92, w: 8, from: -640, to: 640 },
  { axis: 'x', c: -98, w: 8, from: -640, to: 640 },
  { axis: 'z', c: 150, w: 8, from: -640, to: 640 },
  { axis: 'x', c: 158, w: 8, from: -640, to: 640 }
];
const roadDist = (x: number, z: number) => Math.min(...ROADS.map(r => Math.abs((r.axis === 'z' ? x : z) - r.c) - r.w / 2));

/**
 * Site: sand and dunes, streets, the landscaped plot, parking, vehicles,
 * a low-rise Omani neighbourhood, a mosque and the mountains on the horizon.
 */
export function site(ctx: EngineContext, mats?: MaterialLibrary) {
  if (!mats) return;
  const F = ctx.fac, M = mats.mats as Record<string, THREE.Material>;
  const plane = (m: string, x0: number, x1: number, z0: number, z1: number, y: number, tile: number) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((uv.getX(i) * (x1 - x0)) + x0) / tile, ((uv.getY(i) * (z1 - z0)) - z0) / tile);
    const p = new THREE.Mesh(geo, M[m]); p.rotation.x = -PI / 2; p.position.set(ctx.WX((x0 + x1) / 2), y, ctx.WZ((z0 + z1) / 2)); p.receiveShadow = true; ctx.site.add(p);
  };

  /* ---------- terrain: flat town, dunes beyond, vertex-tinted so the sand never looks tiled ---------- */
  {
    const n1 = noise2(11), n2 = noise2(47), n3 = noise2(93);
    const dune = (x: number, z: number) => { const a = 1 - Math.abs(n1(x / 120, z / 170 + 3) * 2 - 1), b = n2(x / 55 + 9, z / 70); return (a * a * 9 + b * 3.2); };
    const height = (x: number, z: number) => { const d = Math.hypot(x, z); return dune(x, z) * smooth(250, 430, d) * (1 - smooth(1500, 2300, d) * 0.6) * smooth(10, 60, roadDist(x, z)); };
    const build = (size: number, seg: number, tile: number, hole = 0) => {
      const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-PI / 2);
      const pos = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const wx = pos.getX(i), wz = pos.getZ(i), x = wx + ctx.W / 2, z = wz + ctx.D / 2;
        pos.setY(i, height(x, z) - (hole && Math.max(Math.abs(wx), Math.abs(wz)) < hole ? 1.5 : 0));
        uv.setXY(i, wx / tile, -wz / tile);
        const t = 0.8 + n3(x / 38, z / 38) * 0.26 + n2(x / 9, z / 9) * 0.1, warm = n1(x / 260, z / 260);
        col[i * 3] = t * (1.0 + warm * 0.05); col[i * 3 + 1] = t * (0.97 + warm * 0.02); col[i * 3 + 2] = t * (0.93 - warm * 0.05);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, M.sand); m.receiveShadow = true; ctx.site.add(m);
    };
    build(1500, 250, 12);            // 6 m cells: town and dunes
    build(9000, 150, 12, 700);       // far field, sunk under the detailed patch
  }

  /* ---------- mountains on the horizon (Hajar range) ---------- */
  {
    const n = noise2(5), segs = 220, rows = 5, pos: number[] = [], col: number[] = [], idx: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * PI * 2, t = j / rows, r = 2100 + t * 1500;
      const ridge = Math.pow(1 - Math.abs(n(i / 7, 2) * 2 - 1), 1.6) * 0.7 + n(i / 2.3, 9) * 0.3, mask = 0.35 + 0.65 * smooth(0.25, 0.7, n(i / 23, 30));
      const h = Math.sin(Math.min(1, t * 1.15) * PI) * (130 + ridge * 420) * mask * (0.75 + n(i / 3 + j, j * 3) * 0.4);
      pos.push(Math.cos(a) * r, h - 4, Math.sin(a) * r);
      const c = 0.5 + n(i / 1.7, j * 2.1) * 0.22 + t * 0.1; col.push(c * 0.98, c * 0.86, c * 0.74);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) { const a = j * (segs + 1) + i, b = a + 1, c = a + segs + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.mountain); m.frustumCulled = false; ctx.site.add(m);
  }

  /* ---------- streets ---------- */
  for (const [k, r] of ROADS.entries()) {
    const y = 0.05 + k * 0.004, a = r.c - r.w / 2, b = r.c + r.w / 2, main = k < 2;
    const strip = (m: string, u0: number, u1: number, yy: number, tile: number) => r.axis === 'z' ? plane(m, u0, u1, r.from, r.to, yy, tile) : plane(m, r.from, r.to, u0, u1, yy, tile);
    const bar = (m: string, u0: number, u1: number, y0: number, y1: number, s0: number, s1: number) => r.axis === 'z' ? ctx.box(F, m, u0, u1, y0, y1, s0, s1, 0) : ctx.box(F, m, s0, s1, y0, y1, u0, u1, 0);
    strip('asphalt', a, b, y, 6);
    strip('pavement', a - 2.6, a, y - 0.012, 2.2); strip('pavement', b, b + 2.6, y - 0.012, 2.2);
    const len = main ? 260 : 180;
    for (const [u0, u1] of [[a - 0.18, a], [b, b + 0.18], [a - 2.78, a - 2.6], [b + 2.6, b + 2.78]]) { bar('kerb', u0, u1, 0, 0.17, -len, -8 + (r.axis === 'z' ? 0 : 0)); bar('kerb', u0, u1, 0, 0.17, 60, len); bar('kerb', u0, u1, 0, 0.17, -8, 26.5); bar('kerb', u0, u1, 0, 0.17, 42.5, 60); }
    for (let s = -len; s < len; s += 9) { if (Math.abs(s + 1.5 - 34) < 9 && main) continue; bar('roadMark', r.c - 0.07, r.c + 0.07, y + 0.004, y + 0.012, s, s + 3.2); }
    for (const u of [a + 0.35, b - 0.5]) for (const [s0, s1] of [[-len, 24], [45, len]]) bar('roadMarkY', u, u + 0.12, y + 0.004, y + 0.012, s0, s1);
  }
  // zebra crossings at the main junction + stop lines
  for (let i = 0; i < 9; i++) { ctx.box(F, 'roadMark', 28.9 + i * 1.05, 29.45 + i * 1.05, 0.07, 0.078, 24.2, 27.4, 0); ctx.box(F, 'roadMark', 24.2, 27.4, 0.07, 0.078, 29.9 + i * 1.05, 30.45 + i * 1.05, 0); }

  /* ---------- the plot: paving, planting beds, parking court, boundary wall ---------- */
  plane('pavement', -8, 25.9, -20, 26.9, 0.03, 2.2);
  plane('asphalt', -4, 24.5, -18.6, -5.2, 0.036, 6);                       // parking court north of the tower
  for (let i = 0; i <= 10; i++) { const x = -3.2 + i * 2.7; ctx.box(F, 'roadMark', x - 0.05, x + 0.05, 0.04, 0.046, -18.4, -13.6, 0); }
  for (let i = 0; i < 10; i++) ctx.box(F, 'kerb', -2.9 + i * 2.7, -0.8 + i * 2.7, 0.036, 0.13, -18.75, -18.55, 0);   // wheel stops
  const bed = (x0: number, x1: number, z0: number, z1: number, m = 'grass') => {
    plane(m, x0, x1, z0, z1, 0.11, m === 'grass' ? 1.6 : 1.2);
    ctx.box(F, 'kerb', x0 - 0.14, x1 + 0.14, 0, 0.16, z0 - 0.14, z0, 0); ctx.box(F, 'kerb', x0 - 0.14, x1 + 0.14, 0, 0.16, z1, z1 + 0.14, 0);
    ctx.box(F, 'kerb', x0 - 0.14, x0, 0, 0.16, z0, z1, 0); ctx.box(F, 'kerb', x1, x1 + 0.14, 0, 0.16, z0, z1, 0);
  };
  bed(-7.2, -2.6, -3.5, 25.8); bed(-1.2, 4.2, 23.6, 25.9); bed(10.2, 19.5, 23.6, 25.9); bed(23.2, 25.3, -3.6, 0.4); bed(23.2, 25.3, 20.8, 23.2, 'gravel');
  // boundary wall on the two inner sides, with piers and coping
  const wall = (x0: number, x1: number, z0: number, z1: number, h = 2.0, m = 'wallBoundary') => {
    ctx.box(F, m, x0, x1, 0, h, z0, z1, 0); ctx.box(F, 'villaTrim', x0 - 0.04, x1 + 0.04, h, h + 0.07, z0 - 0.04, z1 + 0.04, 0);
    const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0;
    for (let s = 0; s <= L + 0.01; s += Math.max(3, L / Math.round(L / 3.4))) { const px = alongX ? x0 + s : (x0 + x1) / 2, pz = alongX ? (z0 + z1) / 2 : z0 + s; ctx.box(F, m, px - 0.2, px + 0.2, 0, h + 0.16, pz - 0.2, pz + 0.2, 0); ctx.box(F, 'villaTrim', px - 0.25, px + 0.25, h + 0.16, h + 0.24, pz - 0.25, pz + 0.25, 0); }
  };
  wall(-8.3, -8.05, -20.2, 26.9); wall(-8.3, 25.9, -20.45, -20.2);

  /* ---------- planting ---------- */
  const palm = (x: number, z: number, h: number, seed: number) => {
    const r = rng(seed), lean = (r() - 0.5) * 0.08, la = r() * PI * 2;
    for (let k = 0; k < 9; k++) { const t = k / 9, yy = h * (t + 0.055), w = 0.42 - t * 0.12; ctx.prim(F, 'cyl', k % 2 ? 'bark' : 'bark2', x + Math.cos(la) * lean * yy, yy, z + Math.sin(la) * lean * yy, w, h / 9 + 0.03, w, lean * Math.sin(la), 0, -lean * Math.cos(la)); }
    const tx = x + Math.cos(la) * lean * h, tz = z + Math.sin(la) * lean * h;
    ctx.prim(F, 'sph', 'bark2', tx, h + 0.05, tz, 0.62, 0.7, 0.62);
    for (let i = 0; i < 26; i++) {   // fronds: three bending segments each
      const a = i * 2.39996 + r(), up = i < 9, t1 = up ? 0.35 + r() * 0.3 : 0.95 + r() * 0.45, L = 1.25 + r() * 0.35;
      let px = tx, py = h + 0.2, pz = tz, tilt = t1;
      for (let sgm = 0; sgm < 3; sgm++) { ctx.prim(F, 'leaf', i % 2 ? 'palm' : 'palm2', px, py, pz, 0.95 - sgm * 0.16, L, 1, tilt, a, 0, 0, 'YXZ'); px += Math.sin(tilt) * Math.sin(a) * L * 0.96; py += Math.cos(tilt) * L * 0.96; pz += Math.sin(tilt) * Math.cos(a) * L * 0.96; tilt += up ? 0.42 : 0.5; }
    }
    for (let i = 0; i < 4; i++) ctx.prim(F, 'sph', 'dates', tx + Math.cos(i * 1.7) * 0.34, h - 0.25, tz + Math.sin(i * 1.7) * 0.34, 0.3, 0.5, 0.3);
  };
  const tree = (x: number, z: number, s: number, seed: number) => {      // broad shade tree (ghaf / neem)
    const r = rng(seed);
    ctx.prim(F, 'cyl', 'bark', x, 1.25 * s, z, 0.3 * s, 2.5 * s, 0.3 * s, 0.04, 0, 0.03);
    for (let b = 0; b < 5; b++) { const a = b * 1.256 + r(), tl = 0.5 + r() * 0.35; ctx.prim(F, 'cyl', 'bark', x + Math.sin(a) * 0.45 * s, 2.9 * s, z + Math.cos(a) * 0.45 * s, 0.13 * s, 1.5 * s, 0.13 * s, tl * Math.cos(a), 0, -tl * Math.sin(a)); }
    for (let i = 0; i < 150; i++) {
      const a = r() * PI * 2, el = Math.acos(1 - r() * 1.25), rad = (1.9 + r() * 0.7) * s * (0.55 + 0.45 * Math.cbrt(r()));
      const px = x + Math.cos(a) * Math.sin(el) * rad * 1.15, py = (3.5 + Math.cos(el) * 1.15) * s + (r() - 0.5) * 0.3, pz = z + Math.sin(a) * Math.sin(el) * rad * 1.15;
      ctx.prim(F, 'leaf', i % 4 === 0 ? 'treeLeaf2' : 'treeLeaf', px, py, pz, (0.75 + r() * 0.5) * s, (0.9 + r() * 0.5) * s, 1, 0.5 + r() * 1.4, r() * PI * 2, (r() - 0.5), 0, 'YXZ');
    }
  };
  const bush = (x: number, z: number, s: number, seed: number, m = 'treeLeaf') => { const r = rng(seed); for (let i = 0; i < 16; i++) { const a = r() * PI * 2; ctx.prim(F, 'leaf', i % 3 ? m : 'treeLeaf2', x + Math.cos(a) * 0.22 * s, 0.1 + r() * 0.25 * s, z + Math.sin(a) * 0.22 * s, 0.5 * s, (0.5 + r() * 0.35) * s, 1, 0.3 + r() * 0.9, a, 0, 0, 'YXZ'); } };
  const scrub = (x: number, z: number, s: number, seed: number) => { const r = rng(seed); for (let i = 0; i < 7; i++) { const a = r() * PI * 2; ctx.prim(F, 'leaf', 'scrub', x + Math.cos(a) * 0.3 * s, 0, z + Math.sin(a) * 0.3 * s, 0.7 * s, (0.5 + r() * 0.5) * s, 1, 0.25 + r() * 0.7, a, 0, 0, 'YXZ'); } };
  let seed = 100;
  for (let z = -1.5; z <= 24; z += 5.2) { palm(-4.9, z, 6.4 + ((seed * 7) % 5) * 0.45, seed++); bush(-4.9, z + 2.6, 1.3, seed++); bush(-6.1, z + 1.2, 1.0, seed++); bush(-3.6, z + 3.9, 1.0, seed++); }
  palm(1.6, 24.8, 5.8, seed++); palm(12.4, 24.8, 6.6, seed++); palm(17.2, 24.8, 6.0, seed++); palm(24.2, -1.6, 7.2, seed++);
  for (let x = -0.4; x < 4; x += 1.1) bush(x, 24.7, 0.9, seed++); for (let x = 10.8; x < 19.2; x += 1.2) bush(x, 24.75 + Math.sin(x) * 0.3, 0.95, seed++);
  tree(-5.6, -8.5, 1.15, seed++); tree(-5.4, -15.5, 1.0, seed++);
  // street palms along both main roads
  for (let s = -150; s <= 200; s += 13) { if (s > 18 && s < 52) continue; palm(27.3, s, 6.8 + ((s * 13) % 7 + 7) % 7 * 0.25, seed++); palm(39.8 + 0.9, s + 6, 6.2 + ((s * 5) % 7 + 7) % 7 * 0.3, seed++); if (s < 22) palm(s, 28.4, 6.6 + ((s * 11) % 5 + 5) % 5 * 0.3, seed++); palm(s + 5, 41.6, 6.4, seed++); }
  // desert scrub on the open sand
  { const r = rng(909); for (let i = 0; i < 520; i++) { const x = (r() - 0.5) * 760, z = (r() - 0.5) * 760; if (roadDist(x, z) < 5 || (x > -12 && x < 28 && z > -24 && z < 29)) continue; scrub(x, z, 0.5 + r() * 0.9, 2000 + i); } }

  /* ---------- street lights ---------- */
  const lamp = (x: number, z: number, dx: number, dz: number) => {
    ctx.prim(F, 'cyl', 'bollard', x, 4.2, z, 0.16, 8.4, 0.16); ctx.prim(F, 'cyl', 'bollard', x, 0.3, z, 0.3, 0.6, 0.3);
    ctx.box(F, 'bollard', Math.min(x, x + dx * 2.2) - 0.05, Math.max(x, x + dx * 2.2) + 0.05, 8.3, 8.42, Math.min(z, z + dz * 2.2) - 0.05, Math.max(z, z + dz * 2.2) + 0.05, 0);
    ctx.box(F, 'bollard', x + dx * 1.9 - 0.28, x + dx * 1.9 + 0.28, 8.2, 8.34, z + dz * 1.9 - 0.28, z + dz * 1.9 + 0.28, 0); ctx.box(F, 'led', x + dx * 1.9 - 0.22, x + dx * 1.9 + 0.22, 8.17, 8.2, z + dz * 1.9 - 0.22, z + dz * 1.9 + 0.22, 0);
  };
  for (let s = -180; s <= 220; s += 30) { if (Math.abs(s - 34) > 12) { lamp(27.6, s + 4, 1, 0); lamp(s + 4, 28.5, 0, 1); } }

  /* ---------- vehicles ---------- */
  const car = (x: number, z: number, ry: number, col: string, suv = false) => {
    const L = suv ? 4.75 : 4.5, Wd = suv ? 1.92 : 1.8, bh = suv ? 0.78 : 0.62, gy = suv ? 0.44 : 0.38, ch = suv ? 0.62 : 0.52;
    const P = (g: string, m: string, dx: number, y: number, dz: number, sx: number, sy: number, sz: number, rx = 0, rz = 0) => { const c = Math.cos(ry), s = Math.sin(ry); ctx.prim(F, g, m, x + dx * c + dz * s, y, z - dx * s + dz * c, sx, sy, sz, rx, ry, rz); };
    P(rbGeo(Wd, bh, L, 0.16), col, 0, gy + bh / 2, 0, 1, 1, 1);
    P(rbGeo(Wd - 0.14, 0.26, L * 0.985, 0.1), 'carTrim', 0, gy + 0.06, 0, 1, 1, 1);
    P(rbGeo(Wd - 0.2, ch, L * (suv ? 0.62 : 0.5), 0.2), 'carGlass', 0, gy + bh + ch / 2 - 0.1, suv ? -0.35 : -0.28, 1, 1, 1);
    P(rbGeo(Wd - 0.28, 0.08, L * (suv ? 0.56 : 0.4), 0.035), col, 0, gy + bh + ch - 0.1, suv ? -0.35 : -0.3, 1, 1, 1);
    for (const [dx, dz] of [[-Wd / 2 + 0.06, L * 0.3], [Wd / 2 - 0.06, L * 0.3], [-Wd / 2 + 0.06, -L * 0.3], [Wd / 2 - 0.06, -L * 0.3]]) { P('cyl', 'tyre', dx, 0.345, dz, 0.69, 0.24, 0.69, 0, PI / 2); P('cyl', 'rim', dx + Math.sign(dx) * 0.035, 0.345, dz, 0.42, 0.2, 0.42, 0, PI / 2); }
    for (const dx of [-Wd / 2 + 0.3, Wd / 2 - 0.3]) { P('box', 'headlight', dx, gy + bh * 0.62, L / 2 - 0.01, 0.36, 0.13, 0.05); P('box', 'tailLight', dx, gy + bh * 0.66, -L / 2 + 0.01, 0.34, 0.12, 0.05); }
    P('blob', 'blob', 0, 0.075, 0, Wd * 1.25, 1, L * 1.12);
  };
  car(-0.5, -16.2, 0, 'carWhite', true); car(4.9, -16.1, 0, 'carSilver'); car(7.6, -16.3, 0, 'carDark', true); car(15.7, -16.1, 0, 'carWhite'); car(21.1, -16.2, 0, 'carRed');
  car(31.2, 8, 0, 'carWhite', true); car(35.8, 62, PI, 'carSilver'); car(-22, 36.8, -PI / 2, 'carWhite'); car(58, 32.2, PI / 2, 'carDark', true); car(31.2, -46, 0, 'carSilver', true);

  /* ---------- the neighbourhood ---------- */
  const TINT = ['villaA', 'villaB', 'villaC'];
  const house = (x0: number, x1: number, z0: number, z1: number, floors: number, sd: number, detail: boolean, full = true) => {
    const r = rng(sd), m = TINT[Math.floor(r() * 3)], fh = 3.3, H = floors * fh + 0.4, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    ctx.box(F, m, x0, x1, 0, H, z0, z1, 0);
    // parapet + roof finish
    for (const [a, b, c, d] of [[x0, x1, z0, z0 + 0.22], [x0, x1, z1 - 0.22, z1], [x0, x0 + 0.22, z0, z1], [x1 - 0.22, x1, z0, z1]]) ctx.box(F, m, a, b, H, H + 0.95, c, d, 0);
    ctx.box(F, 'villaTrim', x0 - 0.06, x1 + 0.06, H + 0.95, H + 1.03, z0 - 0.06, z1 + 0.06, 0); ctx.box(F, 'villaRoof', x0 + 0.22, x1 - 0.22, H + 0.93, H + 0.96, z0 + 0.22, z1 - 0.22, 0);
    ctx.box(F, 'villaTrim', x0 - 0.05, x1 + 0.05, 0, 0.45, z0 - 0.05, z1 + 0.05, 0);
    for (let f = 1; f < floors; f++) ctx.box(F, 'villaTrim', x0 - 0.04, x1 + 0.04, f * fh + 0.2, f * fh + 0.36, z0 - 0.04, z1 + 0.04, 0);
    // stair head-house, water tank, AC units
    const hx = x0 + 1 + r() * (x1 - x0 - 5), hz = z0 + 1 + r() * (z1 - z0 - 5);
    ctx.box(F, m, hx, hx + 3.2, H, H + 3.5, hz, hz + 3.4, 0); ctx.box(F, 'villaTrim', hx - 0.08, hx + 3.28, H + 3.5, H + 3.62, hz - 0.08, hz + 3.48, 0);
    ctx.prim(F, 'cyl', 'tank', hx + 1.6, H + 4.35, hz + 1.7, 1.5, 1.45, 1.5);
    for (let i = 0; i < floors + 1; i++) { const ax = x0 + 1 + r() * (x1 - x0 - 2), az = z0 + 1 + r() * (z1 - z0 - 2); if (ax > hx - 1 && ax < hx + 4.2 && az > hz - 1 && az < hz + 4.4) continue; ctx.box(F, 'tank', ax - 0.45, ax + 0.45, H + 0.96, H + 1.7, az - 0.3, az + 0.3, 0); }
    if (!detail) return;
    // windows: recessed dark glass with frame, sill and shading hood
    const win = (side: number, u: number, y: number, w: number, h: number, door = false) => {
      const d = 0.05, put = (mm: string, a: number, b: number, y0: number, y1: number, out: number) => {
        if (side === 0) ctx.box(F, mm, a, b, y0, y1, z1, z1 + out, 0); else if (side === 1) ctx.box(F, mm, a, b, y0, y1, z0 - out, z0, 0);
        else if (side === 2) ctx.box(F, mm, x1, x1 + out, y0, y1, a, b, 0); else ctx.box(F, mm, x0 - out, x0, y0, y1, a, b, 0);
      };
      put('winFrame', u - w / 2 - 0.07, u + w / 2 + 0.07, y - 0.07, y + h + 0.07, d); put(door ? 'gate' : 'winDark', u - w / 2, u + w / 2, y, y + h, d + 0.012);
      if (!door && full) { put('winFrame', u - 0.025, u + 0.025, y, y + h, d + 0.02); put('villaTrim', u - w / 2 - 0.16, u + w / 2 + 0.16, y - 0.16, y - 0.07, 0.14); put('villaTrim', u - w / 2 - 0.16, u + w / 2 + 0.16, y + h + 0.1, y + h + 0.2, 0.32); }
    };
    for (let side = 0; side < 4; side++) {
      const a = side < 2 ? x0 : z0, b = side < 2 ? x1 : z1, L = b - a, n = Math.max(2, Math.round(L / 3.6)), wide = r() < 0.4;
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const u = a + (L * (i + 0.5)) / n;
        if (f === 0 && side === 0 && i === Math.floor(n / 2)) { win(side, u, 0.45, 1.5, 2.5, true); continue; }
        if (r() < 0.12) continue;
        win(side, u, f * fh + 1.25, wide ? 1.9 : 1.25, 1.55);
      }
    }
    // entrance canopy on the street side and a first-floor balcony
    ctx.box(F, 'villaTrim', cx - 2, cx + 2, 3.1, 3.3, z1, z1 + 1.7, 0); ctx.prim(F, 'cyl', m, cx - 1.8, 1.55, z1 + 1.5, 0.3, 3.1, 0.3); ctx.prim(F, 'cyl', m, cx + 1.8, 1.55, z1 + 1.5, 0.3, 3.1, 0.3);
    if (floors > 1) { ctx.box(F, m, cx - 2, cx + 2, 3.3, 4.3, z1 + 1.56, z1 + 1.7, 0); ctx.box(F, m, cx - 2, cx - 1.86, 3.3, 4.3, z1, z1 + 1.7, 0); ctx.box(F, m, cx + 1.86, cx + 2, 3.3, 4.3, z1, z1 + 1.7, 0); }
    void cz;
  };
  const compound = (x0: number, x1: number, z0: number, z1: number, sd: number, detail: boolean, near = false, full = true) => {
    // the blocks around the tower are mid-rise apartment and office buildings; villas further out
    const r = rng(sd), floors = near ? 4 + Math.floor(r() * 3) : r() < 0.2 ? 4 : r() < 0.25 ? 3 : 2, inset = near ? 2 : floors > 2 ? 3 : 3.5 + r() * 2;
    const w = Math.min(x1 - x0 - inset * 2, near ? 30 : 13 + r() * 6 + (floors > 2 ? 4 : 0)), d = Math.min(z1 - z0 - inset * 2, near ? 30 : 12 + r() * 5 + (floors > 2 ? 3 : 0));
    const hx = x0 + inset + r() * Math.max(0, x1 - x0 - inset * 2 - w), hz = z0 + inset + r() * Math.max(0, z1 - z0 - inset * 2 - d);
    house(hx, hx + w, hz, hz + d, floors, sd * 7 + 1, detail, full);
    ctx.prim(F, 'blob', 'blob', hx + w / 2, 0.02, hz + d / 2, w + 2.6, 1, d + 2.6);
    if (detail) {
      // plot wall with a gate facing the nearest street
      wall(x0, x1, z0, z0 + 0.22, 1.9); wall(x0, x0 + 0.22, z0, z1, 1.9); wall(x1 - 0.22, x1, z0, z1, 1.9);
      const g = (x0 + x1) / 2; wall(x0, g - 2.1, z1 - 0.22, z1, 1.9); wall(g + 2.1, x1, z1 - 0.22, z1, 1.9); ctx.box(F, 'gate', g - 2.1, g + 2.1, 0.05, 1.85, z1 - 0.16, z1 - 0.08, 0);
      if (r() < 0.7) palm(x0 + 2.2, z1 - 2.6, 5 + r() * 2.5, sd * 3 + 5);
      if (r() < 0.45) tree(x1 - 3, z0 + 3, 0.8 + r() * 0.3, sd * 3 + 9);
      if (r() < 0.6) car(g + (r() - 0.5), z1 - 4.2, PI / 2 + (r() < 0.5 ? 0 : PI), ['carWhite', 'carSilver', 'carDark'][Math.floor(r() * 3)], r() < 0.5);
    } else wall(x0, x1, z0, z1, 0.02, 'villaRoof');
  };
  // blocks between the streets, subdivided into plots
  const xs = [-640, -96, -88, 26, 41, 146, 154, 640], zs = [-640, -102, -94, 27, 42, 154, 162, 640];
  const rr = rng(4242);
  for (let i = 0; i < xs.length - 1; i += 2) for (let j = 0; j < zs.length - 1; j += 2) {
    const bx0 = Math.max(xs[i], -330) + 5, bx1 = Math.min(xs[i + 1], 330) - 5, bz0 = Math.max(zs[j], -330) + 5, bz1 = Math.min(zs[j + 1], 330) - 5;
    const nx = Math.max(1, Math.floor((bx1 - bx0) / 27)), nz = Math.max(1, Math.floor((bz1 - bz0) / 30)), pw = (bx1 - bx0) / nx, pd = (bz1 - bz0) / nz;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const x0 = bx0 + a * pw + 1.5, x1 = x0 + pw - 3, z0 = bz0 + b * pd + 1.5, z1 = z0 + pd - 3;
      if (x1 > -12 && x0 < 27 && z1 > -24 && z0 < 28) continue;                 // the tower's own plot
      if (Math.hypot((x0 + x1) / 2 - 118, (z0 + z1) / 2 + 128) < 34) continue;     // the mosque
      const d = Math.hypot((x0 + x1) / 2 - 10, (z0 + z1) / 2 - 11);
      if (rr() < (d < 150 ? 0 : 0.2 + smooth(120, 330, d) * 0.45)) continue;                     // empty sandy plots, more towards the edge
      compound(x0, x1, z0, z1, 7000 + i * 131 + j * 17 + a * 5 + b, d < 250, d < 150, d < 160);   // window detail fades out with distance
    }
  }

  /* ---------- neighbourhood mosque ---------- */
  {
    const mx = 118, mz = -128, m = 'villaA';
    ctx.box(F, m, mx - 13, mx + 13, 0, 8.5, mz - 11, mz + 11, 0); ctx.box(F, 'villaTrim', mx - 13.2, mx + 13.2, 8.5, 9.1, mz - 11.2, mz + 11.2, 0);
    ctx.prim(F, 'cyl', m, mx, 10.6, mz, 12, 3.2, 12); ctx.prim(F, 'sph', 'dome', mx, 12.2, mz, 12.6, 11, 12.6); ctx.prim(F, 'tip', 'domeGold', mx, 18.7, mz, 0.9, 2.2, 0.9);
    for (const [dx, dz] of [[-10, -8], [10, -8]]) ctx.prim(F, 'sph', 'dome', mx + dx, 9, mz + dz, 4.4, 3.8, 4.4);
    const tx = mx + 15.5, tz = mz + 9;
    ctx.box(F, m, tx - 1.9, tx + 1.9, 0, 9, tz - 1.9, tz + 1.9, 0); ctx.prim(F, 'cyl', m, tx, 18, tz, 3.0, 18, 3.0); ctx.prim(F, 'cyl', 'villaTrim', tx, 27.3, tz, 4.3, 0.5, 4.3);
    ctx.prim(F, 'cyl', m, tx, 30.6, tz, 2.3, 6.2, 2.3); ctx.prim(F, 'cyl', 'villaTrim', tx, 33.9, tz, 3.2, 0.4, 3.2); ctx.prim(F, 'tip', 'dome', tx, 36.6, tz, 2.6, 5, 2.6); ctx.prim(F, 'tip', 'domeGold', tx, 39.9, tz, 0.5, 1.8, 0.5);
    for (let i = 0; i < 7; i++) { const u = mx - 10.5 + i * 3.5; ctx.box(F, 'winFrame', u - 0.75, u + 0.75, 1.4, 6.2, mz + 11, mz + 11.05, 0); ctx.box(F, 'winDark', u - 0.6, u + 0.6, 1.55, 6.05, mz + 11.05, mz + 11.07, 0); }
    ctx.prim(F, 'blob', 'blob', mx, 0.02, mz, 34, 1, 30);
  }
}
