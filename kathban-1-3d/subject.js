// Kuthban 1 in real metres, from subject.md. The street front with six shops faces +z, its width is on x.
import * as THREE from 'three';
import { material, unitBox, unitColumn, Kind, shadows, slab } from './kit.js';

export const info = { name: 'Kuthban 1' };

const W = 22.1, D = 21.1;             // tower, wall to wall
const POD = 20.0, BASE = 6.7;         // podium side and height
const FLOOR = 3.5, FLOORS = 9;
const TOP = BASE + FLOOR * FLOORS;    // 38.2, underside of the main roof
const HIGH = 41.5;                    // underside of the high roof
const SKIN = 1.0, BACK = 2.2;         // depth of the facade layer: 1 m, and 2.2 m at the back for its deep balconies
const CORNER = 1.8;                   // length of the corner balconies, partly behind the first column
const XE = 12.2, ZE = 11.75;          // outer edge of the projecting bands

const WHITE = '#ece6e1', MAUVE = '#8a7b7d', DARK = '#232226', GLASS = '#2b3a52', WOOD = '#8a5a3a';

// Projecting bands: outline, underside, top
const BANDS = {
  lowPlanter: { x0: -XE, x1: -1.3, z0: -9, z1: ZE, y0: 16.85, y1: 17.9, plants: true },
  highPlanter: { x0: -4.7, x1: XE, z0: 0, z1: ZE, y0: 23.9, y1: 24.9, plants: true },
  mainRoof: { x0: -XE, x1: 3.8, z0: 0, z1: ZE, y0: TOP, y1: 39.3 },
  highRoof: { x0: 1.8, x1: XE, z0: 0, z1: ZE, y0: HIGH, y1: 42.6 },
  rearRoof: { x0: -XE, x1: 2, z0: -ZE, z1: -3.5, y0: TOP, y1: 39.3 },
};

// Facades as strips from left to right, seen from the street.
// C white column, G glass, M mauve fins, K dark fins, B balcony (option: its depth), S solid white wall;
// [type, width, option, top]
const SIDE = [ // from the front corner to the back
  ['S', 2.1], ['M', 0.8, 2], ['B', 2.2], ['C', 0.7], ['G', 2.0], ['M', 1.2, 3], ['C', 0.6], ['G', 1.9],
  ['C', 0.6], ['G', 2.0], ['M', 1.2, 3], ['G', 2.0], ['C', 1.8]];
const FACADES = {
  front: { turn: 0, half: W / 2, off: D / 2, strips: [
    ['B', 1.35, 'corner'], ['C', 0.75, 'open'], ['G', 2.4, 'low'], ['C', 1.2, 'low'], ['K', 0.7], ['M', 2.0, 4], ['C', 0.65],
    ['K', 0.95, 'screen'], ['B', 1.8], ['C', 1.65], ['G', 1.65], ['M', 1.05, 3, HIGH], ['G', 1.3], ['C', 1.2, 0, HIGH],
    ['G', 1.5], ['C', 1.0, 'open', HIGH], ['B', 0.95, 'corner']] },
  back: { turn: Math.PI, half: W / 2, off: D / 2, skin: BACK, strips: [
    ['C', 1.0], ['G', 2.2], ['M', 1.0, 2], ['G', 1.0], ['C', 0.6], ['B', 0.9, 1.8], ['C', 0.3], ['B', 2.3], ['K', 0.2],
    ['B', 1.0], ['G', 2.6], ['C', 0.7], ['B', 1.2, 2.2], ['C', 0.3], ['B', 0.9, 1.8], ['C', 0.6], ['G', 1.0], ['M', 1.0, 2],
    ['G', 2.3], ['C', 1.0]] },
  right: { turn: Math.PI / 2, half: D / 2 - SKIN, off: W / 2, strips: SIDE },
  left: { turn: -Math.PI / 2, half: D / 2 - SKIN, off: W / 2, strips: [...SIDE].reverse() },
};

// Ground floor openings: [centre along the facade, width, kind of display]
const LIT = '#efe9dd', YELLOW = '#e3b23c', OLIVE = '#a8a57e';
const OPENINGS = {
  front: [LIT, YELLOW, OLIVE, LIT, YELLOW, YELLOW].map((c, i) => [(i - 2.5) * 3.12, 2.4, c]),
  left: [[-8.0, 2.0, LIT], [-5.8, 2.0, LIT], [-3.1, 2.6, 'entrance'], [2.3, 2.4, LIT], [5.2, 2.4, YELLOW], [8.0, 2.0, LIT]],
  right: [[0.3, 1.0, 'entrance'], [3.2, 2.6, YELLOW], [7.5, 3.0, LIT]],
  back: [],
};

const matrix = new THREE.Matrix4(), turn = new THREE.Matrix4();
// Adds a box to a facade: u along it, y up, d inwards from its outer face (all centres)
function put(kind, facade, u, y, d, su, sy, sd, color) {
  turn.makeRotationY(facade.turn);
  matrix.makeScale(su, sy, sd).setPosition(u, y, facade.off - d);
  kind.add(matrix.premultiply(turn), color);
}

let seed = 7; // same plants on every load
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function buildSubject() {
  const root = new THREE.Group();
  root.name = info.name;
  const parts = {};
  const part = (name, ...things) => {
    const group = parts[name] ??= Object.assign(new THREE.Group(), { name });
    for (const t of things) group.add(t instanceof Kind ? t.build() : t);
    root.add(group);
  };
  const box = (sx, sy, sz, x, y, z, mat) => {
    const mesh = shadows(new THREE.Mesh(unitBox, mat));
    mesh.scale.set(sx, sy, sz); mesh.position.set(x, y, z);
    return mesh;
  };

  // ---- Podium
  const mauve = material(MAUVE), wood = material(WOOD, { roughness: 0.65 });
  const led = () => material('#ffe9c4', { emissive: '#ffd9a0', emissiveIntensity: 1.3 });
  const podiumRect = { x0: -11.65, x1: 11.65, z0: -11.15, z1: 11.15 };
  const plate = (side, y0, y1, mat) => box(side, y1 - y0, side, 0, (y0 + y1) / 2, 0, mat);
  const pier = new Kind('piers', unitBox, material(MAUVE));
  const mullion = new Kind('strip window bars', unitBox, material(DARK, { roughness: 0.5 }));
  part('podium',
    plate(19.0, 0, 2.95, mauve), plate(POD - 0.3, 2.45, 3.05, mauve), plate(POD, 3.05, 3.9, mauve),
    plate(POD - 0.1, 3.9, 4.25, wood), plate(POD - 0.6, 4.25, 5.05, material(GLASS, { roughness: 0.15, metalness: 0 })),
    plate(POD - 0.2, 5.05, 5.85, wood),
    slab(podiumRect, 1, 5.85, BASE, mauve), slab(podiumRect, 1, 5.81, 5.86, led(), { inset: 0.15, line: 0.08 }));

  const display = new Kind('shop displays', unitBox, material('#ffffff', { roughness: 0.9, emissive: '#fff0d8', emissiveIntensity: 0.4 }));
  const pane = new Kind('shop glass', unitBox, material('#cfdbe6', { transparent: true, opacity: 0.22, roughness: 0.08 }));
  const trim = new Kind('shop frames', unitBox, material(DARK, { roughness: 0.5 }));
  const sign = new Kind('shop signs', unitBox, material('#17161a', { roughness: 0.4 }));
  for (const [name, list] of Object.entries(OPENINGS)) {
    const f = { turn: FACADES[name].turn, off: POD / 2 };
    let from = -POD / 2;
    for (const [u, w, look] of [...list, [POD / 2, 0]]) {
      if (u - w / 2 > from) put(pier, f, (from + u - w / 2) / 2, 1.225, 0.3, u - w / 2 - from, 2.45, 0.6);
      from = u + w / 2;
      if (!w) continue;
      const entrance = look === 'entrance';
      put(display, f, u, 1.2, 0.47, w, 2.4, 0.06, entrance ? '#54606e' : look);
      put(pane, f, u, 1.2, 0.2, w, 2.4, 0.03);
      put(trim, f, u, 2.41, 0.2, w, 0.08, 0.08);
      for (const s of entrance ? [-1, 0, 1] : [-1, 1]) put(trim, f, u + s * (w / 2 - 0.03), 1.2, 0.2, 0.06, 2.4, 0.08);
      if (!entrance) put(sign, f, u, 2.72, 0.11, 1.8, 0.4, 0.1);
    }
    for (let i = 0; i <= 8; i++) put(mullion, f, -9.6 + i * 2.4, 4.65, 0.28, 0.07, 0.8, 0.08);
  }
  part('podium', pier, mullion);
  part('shopfronts', display, pane, trim, sign);

  // ---- Tower walls: the core behind the facade layer, the roof deck and the lift room
  const white = material(WHITE);
  const solid = new Kind('solid walls', unitBox, material(WHITE));
  part('walls',
    box(W - 2 * SKIN, TOP - BASE, D - SKIN - BACK, 0, (TOP + BASE) / 2, (BACK - SKIN) / 2, white),
    box(W, 0.3, D, 0, TOP + 0.15, 0, white),
    box(0.2, 0.7, D, W / 2 - 0.1, TOP + 0.65, 0, white),
    box(9, 0.7, 0.2, 6.5, TOP + 0.65, -D / 2 + 0.1, white),
    box(6, HIGH - TOP, 6, 6.5, (HIGH + TOP) / 2, 3.5, white));

  // ---- Facades
  const column = new Kind('columns', unitColumn, material(WHITE, { roughness: 0.75 }));
  const glass = new Kind('glass', unitBox, material('#ffffff', { roughness: 0.12, metalness: 0 }));
  const frame = new Kind('window frames', unitBox, material(DARK, { roughness: 0.5 }));
  const wideFin = new Kind('mauve fins', unitBox, material(MAUVE));
  const darkFin = new Kind('dark fins', unitBox, material(DARK, { roughness: 0.55 }));
  const groove = new Kind('fin backing', unitBox, material('#1b1a1d'));
  const floorSlab = new Kind('balcony slabs', unitBox, material(WHITE));
  const edge = new Kind('balcony edges', unitBox, material(DARK, { roughness: 0.5 }));
  const rail = new Kind('balcony glass', unitBox, material('#6f86a3', { transparent: true, opacity: 0.45, roughness: 0.08 }));
  const door = new Kind('balcony doors', unitBox, material(GLASS, { roughness: 0.15, metalness: 0 }));
  const tints = [GLASS, '#26344a', '#31425c', '#2b3a52', '#3d4c60'];

  const point = new THREE.Vector3();
  // True where a planter takes the place of the balcony of this floor
  const covered = (f, u, y) => {
    point.set(u, y, f.off).applyMatrix4(turn.makeRotationY(f.turn));
    return Object.values(BANDS).some(b => b.plants && y > b.y0 && y < b.y1
      && point.x > b.x0 && point.x < b.x1 && point.z > b.z0 && point.z < b.z1);
  };
  // From depth d to a little inside the core, so that no light passes through the joint
  const tall = (kind, f, u, w, d, y0, y1, end = (f.skin ?? SKIN) + 0.1) =>
    put(kind, f, u, (y0 + y1) / 2, (d + end) / 2, w, y1 - y0, end - d);
  const fins = (f, u, w, n, y1, y0 = BASE) => {
    tall(groove, f, u, w, 0.3, y0, y1);
    for (let i = 0; i < n; i++) put(wideFin, f, u + ((i + 0.5) / n - 0.5) * w, (y0 + y1) / 2, 0.25, w / n - 0.08, y1 - y0, 0.3);
  };
  const windows = (f, u, w, y0, y1) => {
    for (let y = y0; y < y1 - 0.1; y += FLOOR) {
      const h = Math.min(FLOOR, y1 - y);
      put(glass, f, u, y + h / 2, ((f.skin ?? SKIN) + 0.4) / 2, w, h, (f.skin ?? SKIN) - 0.2, tints[Math.floor(random() * tints.length)]);
      put(frame, f, u, y + 0.16, 0.25, w, 0.32, 0.12);
      put(frame, f, u, y + 0.55, 0.26, w, 0.07, 0.1);
      put(frame, f, u, y + h - 0.3, 0.26, w, 0.07, 0.1);
    }
    for (const s of [-1, 1]) put(frame, f, u + s * (w / 2 - 0.035), (y0 + y1) / 2, 0.26, 0.07, y1 - y0, 0.1);
  };

  const SPLIT = BASE + 3 * FLOOR; // below the low planter one window is narrower, beside a mauve panel
  for (const f of Object.values(FACADES)) {
    const scale = 2 * f.half / f.strips.reduce((sum, s) => sum + s[1], 0);
    let u0 = -f.half;
    for (const [type, width, option, top = TOP] of f.strips) {
      const w = width * scale, u = u0 + w / 2;
      const low = option === 'low';
      if (type === 'C' && option === 'open') { // the corner balcony continues behind this column
        const hidden = CORNER - f.strips.at(u > 0 ? -1 : 0)[1] * scale;
        tall(column, f, u, w, 0, BASE, top, 0.4);
        tall(solid, f, u - Math.sign(u) * hidden / 2, w - hidden, 0.3, BASE, TOP);
      } else if (type === 'C') tall(column, f, u, w, 0, low ? SPLIT : BASE, top);
      if (type === 'S') tall(solid, f, u, w, 0.1, BASE, top);
      if (type === 'M') fins(f, u, w, option, top);
      if (type === 'G' && !low) windows(f, u, w, BASE, top);
      if (type === 'G' && low) {
        const narrow = 1.8, panel = w + 1.2 * scale - narrow;
        windows(f, u, w, SPLIT, top);
        windows(f, u0 + narrow / 2, narrow, BASE, SPLIT);
        fins(f, u0 + narrow + panel / 2, panel, 3, SPLIT);
      }
      if (type === 'K') {
        if (option !== 'screen') tall(groove, f, u, w, 0.6, BASE, top);
        const n = Math.max(1, Math.round(w / 0.28));
        for (let i = 0; i < n; i++) put(darkFin, f, u + ((i + 0.5) / n - 0.5) * w, (BASE + top) / 2, option === 'screen' ? 0.1 : 0.42, 0.12, top - BASE, option === 'screen' ? 0.2 : 0.36);
      }
      if (type === 'B' || option === 'screen') {
        const corner = option === 'corner', deep = typeof option === 'number' ? option : SKIN;
        const long = corner ? CORNER : w, at = corner ? Math.sign(u) * (f.half - CORNER / 2) : u;
        const front = option === 'screen' ? 0.26 : 0.06; // the railing stands behind the dark fins
        if (deep < (f.skin ?? SKIN)) tall(solid, f, u, w, deep, BASE, TOP);
        for (let k = 0; k < FLOORS; k++) {
          const y = BASE + k * FLOOR;
          if (!corner) put(door, f, u, y + 1.15, deep - 0.02, Math.min(1, w * 0.7), 2.3, 0.08);
          if (covered(f, u, y)) continue;
          const start = option === 'screen' ? 0.1 : 0;
          if (k) put(floorSlab, f, at, y - 0.125, (start + deep) / 2, long, 0.25, deep - start);
          put(edge, f, u, y + 0.1, front, w, 0.2, 0.1);
          put(rail, f, u, y + 0.65, front, w - 0.04, 0.9, 0.03);
          if (corner) { // open on two sides
            const side = Math.sign(u) * (f.half - 0.06);
            put(edge, f, side, y + 0.1, SKIN / 2, 0.1, 0.2, SKIN);
            put(rail, f, side, y + 0.65, SKIN / 2, 0.03, 0.9, SKIN - 0.04);
          }
        }
      }
      u0 += w;
    }
  }
  part('walls', solid);
  part('columns', column);
  part('windows', glass, frame);
  part('fins', wideFin, darkFin, groove);
  part('balconies', floorSlab, edge, rail, door);

  // ---- Planters, roofs and their light lines
  const leaf = new Kind('leaves', new THREE.OctahedronGeometry(0.5), material('#ffffff', { roughness: 0.9 }));
  const greens = ['#4c6b2f', '#5c7d38', '#3d5a2a', '#6b8a42'];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), size = new THREE.Vector3();
  const plant = (x, z, y) => { // one shrub, kept inside the edge of the planter
    const h = 0.6 + random() * 0.4;
    for (let i = 0; i < 60; i++) {
      const t = random(), a = random() * Math.PI * 2, r = 0.36 * Math.sqrt(random()) * (1.1 - 0.6 * t);
      q.setFromEuler(e.set(random() * 1.6, random() * 6, random() * 1.6));
      size.set(0.13, 0.28, 0.06);
      point.set(x + Math.cos(a) * r, y + 0.02 + t * (h - 0.1), z + Math.sin(a) * r);
      leaf.add(matrix.compose(point, q, size), greens[Math.floor(random() * greens.length)]);
    }
  };
  for (const [name, b] of Object.entries(BANDS)) {
    part(name, slab(b, 1, b.y0, b.y1, material(MAUVE)), slab(b, 1, b.y0 - 0.04, b.y0 + 0.01, led(), { inset: 0.15, line: 0.08 }));
    if (!b.plants) continue;
    part(name, slab(b, 1, b.y1 - 0.02, b.y1 + 0.02, material('#4a3b30'), { inset: 0.15 }));
    const side = b.x0 === -XE ? -1 : 1, step = 0.5, in1 = 0.6;
    for (let x = b.x0 + 0.9; x <= b.x1 - 0.9; x += step) if (random() > 0.05) plant(x, b.z1 - in1, b.y1);
    for (let z = b.z1 - 1.4; z >= b.z0 + 0.9; z -= step) if (random() > 0.05) plant(side * (XE - in1), z, b.y1);
  }
  part('greenery', leaf);

  return { root, parts };
}
