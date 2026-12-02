/**
 * Furniture library. Every item is data-driven: `size()` is its footprint for
 * collision and clearance validation; `parts()` emits primitives (the light
 * version drawn on every floor); `hi()` (optional) emits the detailed GLB
 * version, built only for the floor the visitor is looking at.
 *   P(shape, mat, x, y, z, sx, sy, sz, rx, ry, rz)  ·  P.r(rounded box)
 *   P.leaf(leaf)  ·  P.pend(pendant: hidden in the dollhouse)  ·  P.lamp(light)
 *   P.model(name, matMap?, x, y, z, ry, scale)  — GLB model parts
 */
import { rng } from '../context';

export interface ItemDef { size: (o: any) => [number, number]; solid: boolean; parts: (o: any, S: string, P: any) => void; hi?: (o: any, S: string, P: any) => void }
const PI = Math.PI;

export function legs4(P: any, m: any, w: any, d: any, h: any, r = 0.04, inset = 0.06) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P('cyl', m, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), r, h, r);
}
export function books(P: any, x: any, y: any, z: any, n = 3, ry = 0) {
  const ks = ['book1', 'book2', 'book3'];
  for (let i = 0; i < n; i++) P.r(ks[i % 3], x, y + 0.016 + i * 0.032, z, 0.24 - i * 0.02, 0.03, 0.17 - i * 0.01, 0.004, 0, ry + i * 0.12, 0);
}
export function fruitBowl(P: any, x: any, y: any, z: any) {
  P('cyl', 'ceramic', x, y + 0.03, z, 0.3, 0.06, 0.3); P('cyl', 'ceramic', x, y + 0.005, z, 0.16, 0.01, 0.16);
  [['fruitA', -0.06, 0.02], ['fruitB', 0.06, 0.03], ['fruitC', 0, -0.06], ['fruitA', 0.02, 0.06]].forEach(([m, dx, dz], i) => P('sph', m, x + dx, y + 0.09 + (i === 3 ? 0.045 : 0), z + dz, 0.085, 0.08, 0.085));
}
export function vase(P: any, x: any, y: any, z: any, S: any) {
  P(S === 'luxury' ? 'cyl' : 'shade', 'vase', x, y + 0.12, z, 0.11, 0.24, 0.11, S === 'luxury' ? 0 : PI, 0, 0);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; P('cyl6', 'leaf2', x + Math.sin(a) * 0.02, y + 0.33, z + Math.cos(a) * 0.02, 0.006, 0.2, 0.006, Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25); }
  for (let i = 0; i < 3; i++) P('sph', i === 1 ? 'fabric3' : 'shade', x + (i - 1) * 0.045, y + 0.44 + (i % 2) * 0.03, z + (i % 2 ? 0.03 : -0.02), 0.065, 0.06, 0.065);
}
/* Leaves arranged in a spiral around a stem: reads as a real plant from any angle */
export function foliage(P: any, cx: any, baseY: any, cz: any, n: any, height: any, spread: any, leafW: any, leafL: any, seed: any, upright = 0) {
  const rnd = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1), yaw = i * 2.39996 + rnd() * 0.5, y = baseY + height * (0.1 + 0.9 * t);
    const tilt = Math.max(0.15, 0.55 + (1 - t) * 0.65 + (rnd() - 0.5) * 0.3 - upright);
    const L = leafL * (1.08 - 0.4 * t) * (0.85 + rnd() * 0.3), Wd = leafW * (0.85 + rnd() * 0.3);
    P.leaf(i % 3 === 0 ? 'leaf2' : 'leaf', cx + Math.sin(yaw) * spread * 0.12, y, cz + Math.cos(yaw) * spread * 0.12, Wd, L, yaw, tilt, (rnd() - 0.5) * 0.7);
  }
}
export function herb(P: any, x: any, y: any, z: any, seed: any) {
  P('cyl', 'pot', x, y + 0.05, z, 0.11, 0.1, 0.11); P('cyl', 'soil', x, y + 0.1, z, 0.1, 0.01, 0.1);
  foliage(P, x, y + 0.1, z, 8, 0.1, 0.3, 0.045, 0.11, seed, 0.1);
}

export const ITEMS: Record<string, ItemDef> = {
  sofa: { size: (o: any) => [o.L || 2.1, 0.9], solid: true, parts(o: any, S: string, P: any) {
    const L = o.L || 2.1;
    if (S === 'luxury') {
      P('box', 'metal', 0, 0.03, 0, L - 0.3, 0.06, 0.72);
      P.r('fabric', 0, 0.22, 0.02, L, 0.3, 0.88, 0.05);
      P.r('fabric', 0, 0.44, 0.1, L - 0.46, 0.15, 0.64, 0.06);
      const n = Math.max(4, Math.round((L - 0.46) / 0.22)), wB = (L - 0.46) / n;
      for (let i = 0; i < n; i++) P('cyl', 'fabric', -(L - 0.46) / 2 + (i + 0.5) * wB, 0.66, -0.32, wB * 0.98, 0.46, 0.22);
      for (const s of [-1, 1]) P.r('fabric', s * (L / 2 - 0.12), 0.5, 0.02, 0.24, 0.3, 0.88, 0.07);
      P.r('fabric2', -L / 2 + 0.5, 0.62, -0.12, 0.42, 0.4, 0.13, 0.07, -0.2, 0.2, 0); P.r('fabric3', L / 2 - 0.5, 0.62, -0.12, 0.4, 0.38, 0.13, 0.07, -0.2, -0.2, 0);
    } else if (S === 'family') {
      P.r('fabric', 0, 0.2, 0.02, L - 0.3, 0.32, 0.88, 0.08);
      for (const s of [-1, 1]) P('cyl', 'fabric', s * (L / 2 - 0.17), 0.42, 0.02, 0.34, 0.88, 0.5, PI / 2, 0, 0);
      P('cyl', 'fabric', 0, 0.62, -0.3, 0.4, L - 0.32, 0.36, 0, 0, PI / 2);
      const n = 2, w = (L - 0.4) / n;
      for (let i = 0; i < n; i++) P.r('fabric', -(L - 0.4) / 2 + (i + 0.5) * w, 0.42, 0.1, w - 0.03, 0.15, 0.6, 0.07);
      P('sph', 'fabric2', -L / 2 + 0.55, 0.62, -0.08, 0.36, 0.36, 0.22); P('sph', 'fabric3', L / 2 - 0.55, 0.62, -0.08, 0.36, 0.36, 0.22); P('sph', 'toyC', 0, 0.6, -0.05, 0.3, 0.3, 0.2);
    } else {
      legs4(P, 'wood', L - 0.1, 0.8, 0.16, 0.035, 0.08);
      P.r('fabric', 0, 0.26, 0, L - 0.04, 0.2, 0.86, 0.04);
      const n = 3, w = (L - 0.36) / n;
      for (let i = 0; i < n; i++) {
        P.r('fabric', -(L - 0.36) / 2 + (i + 0.5) * w, 0.43, 0.08, w - 0.02, 0.15, 0.62, 0.055);
        P.r('fabric', -(L - 0.36) / 2 + (i + 0.5) * w, 0.64, -0.28, w - 0.03, 0.44, 0.17, 0.07, -0.12, 0, 0);
      }
      for (const s of [-1, 1]) P.r('fabric', s * (L / 2 - 0.08), 0.46, 0, 0.16, 0.24, 0.86, 0.06);
      P.r('fabric2', -L / 2 + 0.42, 0.6, -0.12, 0.42, 0.42, 0.13, 0.07, -0.25, 0.25, 0); P.r('fabric3', L / 2 - 0.42, 0.6, -0.12, 0.38, 0.38, 0.13, 0.07, -0.25, -0.25, 0);
      P.r('throw', L / 2 - 0.32, 0.53, 0.12, 0.42, 0.03, 0.66, 0.012);
    }
  } },
  coffee: { size: (_o: any) => [0.9, 0.5], solid: true, parts(o: any, S: string, P: any) {
    if (S === 'luxury') {
      P.r('top', 0, 0.37, 0, 1.04, 0.05, 0.58, 0.012);
      for (const s of [-1, 1]) { P('box', 'metal', s * 0.48, 0.17, 0, 0.025, 0.34, 0.5); P('box', 'metal', s * 0.48, 0.015, 0, 0.06, 0.03, 0.54); }
      books(P, -0.2, 0.395, 0.02, 3, 0.2); P('cyl', 'metal', 0.25, 0.43, 0, 0.22, 0.07, 0.22);
    } else if (S === 'family') {
      P('cyl', 'fabric2', 0, 0.18, 0, 0.9, 0.36, 0.55); P('cyl', 'wood', 0, 0.38, 0, 0.86, 0.04, 0.52);
      books(P, -0.15, 0.4, 0, 2, 0.3); P('sph', 'toyA', 0.22, 0.46, 0.05, 0.12, 0.12, 0.12);
    } else {
      P('cyl', 'wood', 0, 0.41, 0, 1.0, 0.035, 0.55);
      for (const [x, z] of [[-0.34, -0.15], [0.34, -0.15], [-0.34, 0.15], [0.34, 0.15]]) P('cyl', 'metal', x, 0.2, z, 0.028, 0.4, 0.028);
      P('cyl', 'wood', 0, 0.16, 0, 0.8, 0.02, 0.4);
      books(P, -0.18, 0.43, 0.03, 3, 0.4); vase(P, 0.22, 0.43, -0.03, S);
    }
  } },
  tv: { size: (o: any) => [o.w || 1.6, 0.42], solid: true, parts(o: any, S: string, P: any) {
    const w = o.w || 1.6, body = S === 'family' ? 'top' : S === 'luxury' ? 'woodDark' : 'wood';
    if (S === 'luxury') { P.r(body, 0, 0.3, 0, w, 0.42, 0.4, 0.012); P.r('top', 0, 0.525, 0, w + 0.02, 0.03, 0.42, 0.008); legs4(P, 'metal', w - 0.1, 0.34, 0.09, 0.03); }
    else if (S === 'family') { P.r(body, 0, 0.27, 0, w, 0.5, 0.4, 0.03); for (let i = 0; i < 3; i++) P.r(['toyA', 'toyB', 'toyC'][i], -w / 2 + (i + 0.5) * w / 3, 0.25, 0.205, w / 3 - 0.06, 0.32, 0.012, 0.004); }
    else { P.r(body, 0, 0.29, 0, w, 0.36, 0.4, 0.012); legs4(P, 'metal', w - 0.1, 0.34, 0.11, 0.03); for (let i = 1; i < 3; i++) P('box', 'woodDark', -w / 2 + i * w / 3, 0.29, 0.202, 0.006, 0.32, 0.01); }
    const sw = Math.min(1.25, w - 0.2), top = S === 'family' ? 0.52 : 0.47;
    P.r('screen', 0, top + 0.06 + 0.37, -0.1, sw, 0.72, 0.035, 0.008); P('box', 'screen', 0, top + 0.03, -0.1, 0.3, 0.06, 0.18);
    books(P, -w / 2 + 0.2, top, 0.05, 2); herb(P, w / 2 - 0.18, top, 0.04, Math.round(w * 97));
  } },
  dining: { size: (_o: any) => [1.3, 1.75], solid: true, parts(o: any, S: string, P: any) {
    const ceil = o.ceil || 2.75;
    if (S === 'luxury') {
      P.r('top', 0, 0.74, 0, 1.3, 0.05, 0.86, 0.012);
      for (const s of [-1, 1]) { P.r('woodDark', s * 0.38, 0.37, 0, 0.2, 0.66, 0.46, 0.015); P('box', 'metal', s * 0.38, 0.02, 0, 0.28, 0.04, 0.56); }
    } else if (S === 'family') {
      P('box', 'wood', 0, 0.74, 0, 0.72, 0.04, 0.9); for (const s of [-1, 1]) P('cyl', 'wood', s * 0.35, 0.74, 0, 0.9, 0.04, 0.9);
      P('cyl', 'metal', 0, 0.37, 0, 0.14, 0.7, 0.14); P('cyl', 'metal', 0, 0.02, 0, 0.7, 0.04, 0.5);
    } else {
      P.r('wood', 0, 0.74, 0, 1.6, 0.04, 0.9, 0.012); legs4(P, 'wood', 1.6, 0.9, 0.72, 0.05, 0.1);
    }
    const seat = ['fabric', 'fabric2', 'fabric3'];
    for (const sz of [-1, 1]) for (const i of [-0.5, 0.5]) {
      const x = i * 0.62, z = sz * 0.62, back = z + sz * 0.21;
      if (S === 'luxury') {
        P.r('fabric', x, 0.47, z, 0.46, 0.1, 0.44, 0.035); P.r('fabric', x, 0.78, back, 0.46, 0.55, 0.07, 0.03);
        legs4((g, m, lx, ly, lz, a, b, c) => P(g, m, x + lx, ly, z + lz, a, b, c), 'metal', 0.42, 0.4, 0.42, 0.025, 0.04);
      } else if (S === 'family') {
        const m = seat[(Math.round(i + 1.5) + (sz > 0 ? 1 : 0)) % 3];
        P('cyl', m, x, 0.46, z, 0.46, 0.08, 0.44); P.r(m, x, 0.72, back, 0.44, 0.38, 0.06, 0.03); P('cyl', 'wood', x, 0.21, z, 0.08, 0.42, 0.08);
      } else {
        P.r('wood', x, 0.45, z, 0.44, 0.035, 0.42, 0.012); P.r('wood', x, 0.72, back, 0.42, 0.2, 0.025, 0.01);
        for (const [dx, dz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) P('cyl', 'wood', x + dx, 0.22, z + dz, 0.03, 0.44, 0.03);
        P.r('fabric', x, 0.478, z, 0.38, 0.025, 0.36, 0.01);
      }
    }
    vase(P, -0.35, 0.765, 0, S); fruitBowl(P, 0.3, 0.765, 0.05);
    if (o.nopendant) { // open-air table: lantern instead of a hanging lamp
      P('cyl', 'lampBody', 0.05, 0.8, -0.2, 0.12, 0.02, 0.12); P('cyl', 'shade', 0.05, 0.89, -0.2, 0.09, 0.16, 0.09); P('cyl', 'lampBody', 0.05, 0.98, -0.2, 0.12, 0.02, 0.12);
      P.lamp(0.05, 0.9, -0.2);
    } else { // pendant lamp
      P.pend('cyl', 'lampBody', 0, (ceil + 1.98) / 2, 0, 0.012, ceil - 1.98, 0.012);   // hung ~1 m above the table: clear of a standing eye line
      P.pend('cyl', 'lampBody', 0, ceil - 0.01, 0, 0.12, 0.02, 0.12);
      if (S === 'family') P.pend('sph', 'shade', 0, 1.86, 0, 0.42, 0.36, 0.42); else P.pend('shade', 'shade', 0, 1.86, 0, S === 'luxury' ? 0.5 : 0.44, 0.26, S === 'luxury' ? 0.5 : 0.44);
      P.lamp(0, 1.76, 0);
    }
  } },
  bed: { size: (_o: any) => [2.5, 2.1], solid: true, parts(o: any, S: string, P: any) {
    const duvet = S === 'family' ? 'fabric3' : 'bedding';
    if (S === 'luxury') {
      P.r('fabric', 0, 0.2, 0.02, 1.76, 0.3, 2.1, 0.05);
      for (let i = 0; i < 7; i++) P('cyl', 'fabric', -0.84 + i * 0.28, 0.8, -1.02, 0.27, 1.2, 0.12);
    } else if (S === 'family') {
      P.r('wood', 0, 0.2, 0.02, 1.7, 0.26, 2.08, 0.06); legs4(P, 'wood', 1.7, 2.08, 0.1, 0.07);
      P('cyl', 'fabric2', 0, 0.72, -1.02, 1.7, 0.1, 1.1, PI / 2, 0, 0);
    } else {
      P.r('wood', 0, 0.22, 0.02, 1.7, 0.2, 2.08, 0.02); legs4(P, 'wood', 1.7, 2.08, 0.14, 0.05);
      P.r('wood', 0, 0.68, -1.02, 1.7, 0.72, 0.05, 0.02);
    }
    P.r('bedding', 0, 0.42, 0.05, 1.6, 0.2, 1.98, 0.06);                    // mattress
    P.r(duvet, 0, 0.555, 0.34, 1.68, 0.09, 1.42, 0.045);                    // duvet
    P('box', duvet, 0, 0.47, 1.045, 1.66, 0.2, 0.03);                       // duvet hanging over the foot
    P.r('throw', 0, 0.61, 0.78, 1.72, 0.035, 0.42, 0.015);                  // folded throw
    for (const s of [-1, 1]) P.r('bedding', s * 0.38, 0.62, -0.72, 0.64, 0.16, 0.38, 0.07, -0.22, 0, 0);
    if (S === 'family') P('sph', 'toyC', 0.15, 0.68, -0.4, 0.26, 0.2, 0.18);
    for (const s of [-1, 1]) { // nightstands with table lamps
      const x = s * 1.03, body = S === 'luxury' ? 'woodDark' : S === 'family' ? 'top' : 'wood';
      if (S === 'family') P('cyl', body, x, 0.24, -0.82, 0.42, 0.48, 0.38); else P.r(body, x, 0.26, -0.82, 0.42, 0.44, 0.38, 0.012);
      if (S === 'luxury') P('box', 'metal', x, 0.49, -0.82, 0.44, 0.02, 0.4);
      P('cyl', 'lampBody', x, 0.62, -0.88, 0.05, 0.24, 0.05);
      if (S === 'family') P('sph', 'shade', x, 0.82, -0.88, 0.24, 0.22, 0.24); else P('shade', 'shade', x, 0.82, -0.88, 0.26, 0.2, 0.26);
      P.lamp(x, 0.8, -0.85);
      if (s < 0) books(P, x + 0.08, 0.48, -0.74, 2);
    }
  } },
  bedS: { size: (_o: any) => [1.3, 2.0], solid: true, parts(o: any, S: string, P: any) {
    const w = S === 'luxury' ? 'woodDark' : 'wood';
    P.r(w, -0.2, 0.2, 0, 0.94, 0.24, 2.0, 0.02); P.r('bedding', -0.2, 0.38, 0.02, 0.88, 0.16, 1.94, 0.05);
    P.r(S === 'family' ? 'fabric2' : 'bedding', -0.2, 0.49, 0.25, 0.92, 0.08, 1.4, 0.04); P.r('bedding', -0.2, 0.53, -0.75, 0.56, 0.14, 0.33, 0.06);
    P.r(w, -0.2, 0.55, -0.98, 0.94, 0.62, 0.04, 0.015);
    P.r(w, 0.47, 0.25, -0.8, 0.36, 0.5, 0.36, 0.012); P('shade', 'shade', 0.47, 0.72, -0.82, 0.24, 0.2, 0.24); P('cyl', 'lampBody', 0.47, 0.56, -0.82, 0.04, 0.14, 0.04); P.lamp(0.47, 0.7, -0.8);
  } },
  wardrobe: { size: (o: any) => [o.w || 1.6, 0.6], solid: true, parts(o: any, S: string, P: any) {
    const w = o.w || 1.6, body = S === 'family' ? 'top' : 'wood', n = Math.max(2, Math.round(w / 0.5));
    P.r(body, 0, 1.12, 0, w, 2.16, 0.58, 0.012); P('box', S === 'luxury' ? 'metal' : 'woodDark', 0, 0.04, 0.01, w - 0.04, 0.08, 0.54);
    for (let i = 1; i < n; i++) P('box', 'woodDark', -w / 2 + i * w / n, 1.14, 0.292, 0.006, 2.0, 0.01);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * w / n + (i % 2 ? -1 : 1) * (w / n / 2 - 0.06);
      if (S === 'family') P('sph', ['toyA', 'toyB', 'toyC'][i % 3], x, 1.1, 0.31, 0.06, 0.06, 0.04);
      else P.r('handle', x, 1.1, 0.305, 0.018, S === 'luxury' ? 0.6 : 0.3, 0.02, 0.006);
    }
  } },
  kitchen: { size: (o: any) => [o.L || 2.4, 0.62], solid: true, parts(o: any, S: string, P: any) {
    const L = o.L || 2.4, fridge = !o.nofridge, fw = 0.64, bL = fridge ? L - fw : L, bx = fridge ? -fw / 2 : 0;
    P('box', 'black', bx, 0.05, 0.02, bL, 0.1, 0.54);
    P('box', 'cabinet', bx, 0.48, 0, bL, 0.76, 0.58);
    P.r('worktop', bx, 0.885, 0.01, bL + 0.01, 0.04, 0.62, 0.006);
    const nD = Math.max(1, Math.round(bL / 0.6));
    for (let i = 0; i < nD; i++) {
      const x = bx - bL / 2 + (i + 0.5) * bL / nD;
      if (i > 0) P('box', 'black', bx - bL / 2 + i * bL / nD, 0.48, 0.292, 0.005, 0.72, 0.01);
      P.r('handle', x, 0.8, 0.3, S === 'luxury' ? 0.36 : 0.22, 0.016, 0.02, 0.006);
      P('box', 'black', x, 0.62, 0.292, bL / nD - 0.02, 0.004, 0.01);           // drawer line
    }
    const sinkX = bx - bL / 2 + Math.min(0.55, bL * 0.25), hobX = bx + bL / 2 - Math.min(0.5, bL * 0.25);
    P.r('appliance', sinkX, 0.885, 0.04, 0.52, 0.03, 0.4, 0.01); P('box', 'black', sinkX, 0.896, 0.04, 0.44, 0.012, 0.32);
    P('cyl', 'appliance', sinkX, 1.0, -0.2, 0.03, 0.22, 0.03); P('cyl', 'appliance', sinkX, 1.1, -0.13, 0.025, 0.16, 0.025, PI / 2, 0, 0);
    P.r('screen', hobX, 0.908, 0.04, 0.58, 0.012, 0.5, 0.004);
    for (const [dx, dz] of [[-0.14, -0.11], [0.14, -0.11], [-0.14, 0.13], [0.14, 0.13]]) P('cyl', 'appliance', hobX + dx, 0.916, 0.04 + dz, 0.15, 0.004, 0.15);
    P.r(S === 'scandi' ? 'appliance' : 'black', hobX, 0.47, 0.292, 0.58, 0.52, 0.012, 0.006); P('box', 'screen', hobX, 0.45, 0.3, 0.46, 0.26, 0.004);   // oven + glass
    P('box', S === 'luxury' ? 'worktop' : 'ceramic', bx, 1.2, -0.302, bL, 0.6, 0.012);   // splashback
    if (!o.win) {
      P.r('cabinet', bx, 1.88, -0.13, bL, 0.72, 0.34, 0.008);
      for (let i = 1; i < nD; i++) P('box', 'black', bx - bL / 2 + i * bL / nD, 1.88, 0.042, 0.005, 0.68, 0.01);
      P.r('appliance', hobX, 1.47, -0.08, 0.6, 0.06, 0.46, 0.01);
    }
    if (fridge) { P.r('cabinet', L / 2 - fw / 2, 1.08, 0, fw - 0.01, 2.16, 0.6, 0.01); P.r('handle', L / 2 - fw + 0.06, 1.1, 0.305, 0.018, S === 'luxury' ? 1.0 : 0.5, 0.02, 0.006); P('box', 'black', L / 2 - fw / 2, 1.18, 0.302, fw - 0.03, 0.005, 0.01); }
    P('cyl', S === 'luxury' ? 'metal' : 'appliance', bx - bL / 2 + 0.22 + (bL > 1.6 ? 0.55 : 0), 0.99, -0.12, 0.15, 0.18, 0.15);
    if (bL > 1.5) { P.r('wood', (sinkX + hobX) / 2, 0.915, -0.1, 0.38, 0.02, 0.26, 0.008); fruitBowl(P, (sinkX + hobX) / 2 + 0.12, 0.905, 0.12); }
    herb(P, hobX + 0.4 < bx + bL / 2 ? hobX + 0.36 : sinkX - 0.24, 0.905, -0.16, Math.round(L * 131));
  } },
  plant: { size: (_o: any) => [0.45, 0.45], solid: true, parts(o: any, S: string, P: any) {
    const h = S === 'luxury' ? 1.0 : 0.85, seed = o.seed || 7;
    if (S === 'family') P('cyl', 'pot', 0, 0.17, 0, 0.36, 0.34, 0.36); else P(S === 'luxury' ? 'cyl' : 'shade', 'pot', 0, 0.18, 0, 0.36, 0.36, 0.36, S === 'luxury' ? 0 : PI, 0, 0);
    P('cyl', 'soil', 0, 0.355, 0, 0.3, 0.02, 0.3);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + seed; P('cyl6', 'woodDark', Math.sin(a) * 0.03, 0.36 + h * 0.35, Math.cos(a) * 0.03, 0.018, h * 0.7, 0.018, Math.cos(a) * 0.08, 0, -Math.sin(a) * 0.08); }
    foliage(P, 0, 0.42, 0, 18, h, 0.9, 0.17, 0.3, seed);
  } },
  lamp: { size: (_o: any) => [0.4, 0.4], solid: true, parts(o: any, S: string, P: any) {
    if (S === 'luxury') { P('cyl', 'metal', 0, 0.015, 0, 0.32, 0.03, 0.32); P('cyl', 'metal', 0, 0.78, 0, 0.025, 1.5, 0.025); P('shade', 'shade', 0, 1.5, 0, 0.42, 0.32, 0.42); }
    else if (S === 'family') { P('cyl', 'toyB', 0, 0.03, 0, 0.34, 0.06, 0.34); P('cyl', 'lampBody', 0, 0.75, 0, 0.03, 1.4, 0.03); P('sph', 'shade', 0, 1.5, 0, 0.4, 0.4, 0.4); }
    else { for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3; P('cyl', 'wood', Math.sin(a) * 0.12, 0.7, Math.cos(a) * 0.12, 0.025, 1.42, 0.025, Math.cos(a) * 0.17, 0, -Math.sin(a) * 0.17); } P('shade', 'shade', 0, 1.48, 0, 0.44, 0.34, 0.44); }
    P.lamp(0, 1.42, 0);
  } },
  rug: { size: (o: any) => [o.w || 2, o.d || 1.4], solid: false, parts(o: any, S: string, P: any) {
    const w = o.w || 2, d = o.d || 1.4;
    if (S === 'family') { P('cyl', 'rug', 0, 0.018, 0, Math.min(w, d) + 0.2, 0.012, Math.min(w, d) + 0.2); P('cyl', 'rug2', 0, 0.02, 0, Math.min(w, d) * 0.55, 0.012, Math.min(w, d) * 0.55); }
    else { P.r('rug2', 0, 0.018, 0, w, 0.012, d, 0.005); P('box', 'rug', 0, 0.02, 0, w - 0.16, 0.012, d - 0.16); if (S === 'scandi') for (let i = -2; i <= 2; i++) P('box', 'rug2', i * (w - 0.4) / 5, 0.0205, 0, 0.03, 0.012, d - 0.4); }
  } },
  wc: { size: (_o: any) => [0.4, 0.65], solid: true, parts(o: any, S: string, P: any) {
    P.r('ceramic', 0, 0.2, 0.0, 0.34, 0.4, 0.44, 0.06); P.r('ceramic', 0, 0.39, 0.08, 0.38, 0.04, 0.48, 0.05);
    P.r('ceramic', 0, 0.6, -0.24, 0.38, 0.4, 0.16, 0.03); P('cyl', S === 'luxury' ? 'metal' : 'appliance', 0, 0.81, -0.24, 0.07, 0.015, 0.07);
  } },
  basin: { size: (_o: any) => [0.6, 0.45], solid: true, parts(o: any, S: string, P: any) {
    P.r(S === 'luxury' ? 'woodDark' : S === 'family' ? 'cabinet' : 'wood', 0, 0.55, 0, 0.6, 0.42, 0.44, 0.012);
    P.r(S === 'luxury' ? 'top' : 'ceramic', 0, 0.79, 0, 0.62, 0.08, 0.46, 0.03); P('cyl', 'appliance', 0, 0.832, 0.02, 0.36, 0.006, 0.28);
    P('cyl', S === 'luxury' ? 'metal' : 'appliance', 0, 0.92, -0.17, 0.03, 0.2, 0.03); P('cyl', S === 'luxury' ? 'metal' : 'appliance', 0, 1.0, -0.12, 0.022, 0.1, 0.022, PI / 2, 0, 0);
    P.r('glassware', 0, 1.45, -0.215, 0.56, 0.72, 0.015, 0.006); P('box', S === 'luxury' ? 'metal' : 'frame', 0, 1.45, -0.224, 0.6, 0.76, 0.008);
  } },
  shower: { size: (o: any) => [o.w || 0.9, 0.9], solid: true, parts(o: any, S: string, P: any) {
    const w = o.w || 0.9;
    P.r('ceramic', 0, 0.03, 0, w, 0.06, 0.9, 0.02); P('box', 'railGlass', 0, 1.05, 0.44, w, 1.95, 0.012); P('box', 'appliance', 0, 0.035, 0.43, w, 0.02, 0.03);
    P('cyl', 'appliance', 0, 2.05, -0.3, 0.22, 0.02, 0.22); P('cyl', 'appliance', 0, 1.5, -0.43, 0.025, 1.1, 0.025); P('cyl', 'appliance', 0, 2.06, -0.38, 0.02, 0.18, 0.02, PI / 2, 0, 0);
  } },
  tub: { size: (_o: any) => [1.7, 0.72], solid: true, parts(o: any, S: string, P: any) {
    P.r('ceramic', 0, 0.28, 0, 1.7, 0.56, 0.72, 0.07); P.r('glassware', 0, 0.5, 0, 1.5, 0.08, 0.52, 0.04); P('cyl', 'appliance', -0.7, 0.68, -0.28, 0.04, 0.2, 0.04);
  } },
  chair: { size: (_o: any) => [0.5, 0.5], solid: true, parts(o: any, S: string, P: any) {
    const m = S === 'family' ? 'fabric3' : 'wood';
    P.r(m, 0, 0.44, 0, 0.46, 0.04, 0.44, 0.015); P.r(m, 0, 0.68, -0.21, 0.46, 0.4, 0.03, 0.012);
    legs4(P, 'metal', 0.46, 0.44, 0.44, 0.025, 0.04);
  } },
  bench: { size: (_o: any) => [1.4, 0.42], solid: true, parts(o: any, S: string, P: any) {
    P.r('wood', 0, 0.44, 0, 1.4, 0.06, 0.42, 0.015); P.r('woodDark', -0.55, 0.21, 0, 0.08, 0.42, 0.38, 0.01); P.r('woodDark', 0.55, 0.21, 0, 0.08, 0.42, 0.38, 0.01);
  } },
  shoe: { size: (_o: any) => [0.9, 0.35], solid: true, parts(o: any, S: string, P: any) {
    P.r(S === 'luxury' ? 'woodDark' : S === 'family' ? 'top' : 'wood', 0, 0.48, 0, 0.9, 0.86, 0.34, 0.012); legs4(P, 'metal', 0.9, 0.34, 0.06, 0.025);
    herb(P, 0.28, 0.91, 0, 41); P('cyl', 'ceramic', -0.2, 0.93, 0, 0.18, 0.04, 0.18);
  } },
  desk: { size: (o: any) => [o.w || 1.6, 0.62], solid: true, parts(o: any, S: string, P: any) {
    const w = o.w || 1.6;
    P.r(S === 'luxury' ? 'woodDark' : 'wood', 0, 0.55, 0.02, w, 1.1, 0.58, 0.015); P.r(S === 'luxury' ? 'top' : 'worktop', 0, 1.12, 0.05, w + 0.04, 0.04, 0.66, 0.01);
    P('box', 'fabric2', 0, 0.55, 0.315, w - 0.1, 0.9, 0.01); P.r('screen', 0.3, 0.95, -0.12, 0.5, 0.3, 0.03, 0.006); herb(P, -0.5, 1.14, 0, 53);
  } },
  mail: { size: (_o: any) => [1.6, 0.3], solid: true, parts(o: any, S: string, P: any) {
    P.r('steel', 0, 1.15, 0, 1.6, 1.3, 0.3, 0.01);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) P('box', 'frame', -0.67 + i * 0.268, 0.6 + j * 0.3 + 0.15, 0.152, 0.24, 0.26, 0.006);
  } },
  bins: { size: (_o: any) => [1.9, 0.7], solid: true, parts(o: any, S: string, P: any) {
    for (let i = -1; i <= 1; i++) { P.r('accent', i * 0.64, 0.5, 0, 0.6, 1.0, 0.68, 0.03); P.r('black', i * 0.64, 1.02, 0, 0.62, 0.05, 0.7, 0.015); for (const s of [-1, 1]) P('cyl', 'tyre', i * 0.64 + s * 0.22, 0.08, -0.3, 0.16, 0.05, 0.16, 0, 0, PI / 2); }
  } },
  lounger: { size: (_o: any) => [0.7, 1.9], solid: true, parts(o: any, S: string, P: any) {
    P.r('wood', 0, 0.2, 0.15, 0.68, 0.12, 1.4, 0.02); P.r('fabric', 0, 0.3, 0.15, 0.62, 0.08, 1.36, 0.035); P.r('fabric', 0, 0.5, -0.7, 0.62, 0.08, 0.62, 0.035, 0.8, 0, 0); legs4(P, 'wood', 0.66, 1.8, 0.16, 0.05);
  } },
  planter: { size: (o: any) => [o.w || 3, 0.6], solid: true, parts(o: any, S: string, P: any) {
    const w = o.w || 3; P.r('accent', 0, 0.3, 0, w, 0.6, 0.6, 0.02); P('box', 'soil', 0, 0.595, 0, w - 0.08, 0.02, 0.52);
    const n = Math.round(w / 0.42); for (let i = 0; i < n; i++) foliage(P, -w / 2 + (i + 0.5) * w / n, 0.6, (i % 2 - 0.5) * 0.12, 9, 0.28, 1.2, 0.13, 0.26, 100 + i * 7, -0.1);
  } },
  play: { size: (o: any) => [o.s || 1.2, o.s || 1.2], solid: false, parts(o: any, S: string, P: any) {
    if (S !== 'family') return;
    const s = o.s || 1.2;
    P.r('playmat', 0, 0.024, 0, s, 0.024, s, 0.01);
    for (let i = 0; i < 4; i++) P('box', ['toyA', 'toyB', 'toyC', 'toyA'][i], (i % 2 - 0.5) * s * 0.5, 0.037, (Math.floor(i / 2) - 0.5) * s * 0.5, s * 0.46, 0.004, s * 0.46);
    for (let i = 0; i < 3; i++) P.r(['toyB', 'toyC', 'toyA'][i], -s * 0.2 + i * 0.12, 0.09 + (i === 1 ? 0.1 : 0), s * 0.15, 0.1, 0.1, 0.1, 0.015);
    P('sph', 'toyA', s * 0.25, 0.12, -s * 0.2, 0.18, 0.18, 0.18); P('sph', 'toyC', s * 0.05, 0.09, -s * 0.3, 0.12, 0.12, 0.12);
    if (!o.small) {
      for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; P('cyl', 'wood', -s * 0.22 + Math.cos(a) * 0.18, 0.62, -s * 0.18 + Math.sin(a) * 0.18, 0.02, 1.3, 0.02, Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28); }
      P('tip', 'fabric3', -s * 0.22, 0.57, -s * 0.18, 0.78, 1.1, 0.78);
      P.r('toyB', s * 0.3, 0.19, s * 0.3, 0.46, 0.32, 0.32, 0.02); P.r('toyC', s * 0.3, 0.365, s * 0.3, 0.48, 0.03, 0.34, 0.01);
    }
  } }
};


/* ---------- amenity floor: gym and prayer rooms ---------- */
Object.assign(ITEMS, {
  treadmill: { size: () => [0.85, 1.9], solid: true, parts(_o: any, _S: string, P: any) {
    P.r('black', 0, 0.14, 0.1, 0.8, 0.16, 1.65, 0.04); P('box', 'tyre', 0, 0.225, 0.1, 0.56, 0.012, 1.45);
    for (const s of [-1, 1]) { P('box', 'steel', s * 0.36, 0.72, -0.62, 0.05, 1.05, 0.06, 0.18, 0, 0); P.r('black', s * 0.36, 1.05, -0.28, 0.05, 0.05, 0.7, 0.02); }
    P.r('black', 0, 1.28, -0.72, 0.62, 0.36, 0.06, 0.02, 0.35, 0, 0); P.r('screen', 0, 1.3, -0.705, 0.42, 0.24, 0.05, 0.01, 0.35, 0, 0);
  } },
  bike: { size: () => [0.6, 1.2], solid: true, parts(_o: any, _S: string, P: any) {
    P.r('black', 0, 0.05, 0, 0.52, 0.06, 1.1, 0.02); P('cyl', 'black', 0, 0.42, -0.25, 0.52, 0.09, 0.52, 0, 0, PI / 2); P('cyl', 'steel', 0, 0.42, -0.25, 0.3, 0.1, 0.3, 0, 0, PI / 2);
    P('box', 'steel', 0, 0.62, 0.22, 0.06, 0.75, 0.07, -0.25, 0, 0); P.r('black', 0, 1.0, 0.33, 0.24, 0.07, 0.3, 0.03);
    P('box', 'steel', 0, 0.78, -0.42, 0.06, 0.9, 0.07, 0.2, 0, 0); P.r('black', 0, 1.22, -0.5, 0.48, 0.05, 0.06, 0.02); P.r('screen', 0, 1.3, -0.52, 0.2, 0.14, 0.03, 0.008, 0.3, 0, 0);
  } },
  weightbench: { size: () => [1.3, 1.9], solid: true, parts(_o: any, _S: string, P: any) {
    P.r('black', 0, 0.44, 0.25, 0.32, 0.08, 1.25, 0.03); for (const z of [-0.25, 0.75]) P('box', 'steel', 0, 0.2, z, 0.34, 0.4, 0.05);
    for (const s of [-1, 1]) { P('box', 'steel', s * 0.5, 0.6, -0.55, 0.06, 1.2, 0.06); P('cyl', 'tyre', s * 0.6, 1.08, -0.55, 0.42, 0.05, 0.42, 0, 0, PI / 2); P('cyl', 'tyre', s * 0.52, 1.08, -0.55, 0.34, 0.04, 0.34, 0, 0, PI / 2); }
    P('cyl', 'steel', 0, 1.08, -0.55, 0.03, 1.28, 0.03, 0, 0, PI / 2);
  } },
  rack: { size: () => [2.0, 0.55], solid: true, parts(_o: any, _S: string, P: any) {
    for (const s of [-1, 1]) P('box', 'black', s * 0.95, 0.5, 0, 0.06, 1.0, 0.5);
    for (const [y, tilt] of [[0.34, 0.25], [0.78, 0.25]] as number[][]) { P('box', 'steel', 0, y, 0, 1.9, 0.03, 0.4, tilt, 0, 0); for (let i = 0; i < 6; i++) { const x = -0.78 + i * 0.31, r = 0.13 + i * 0.012; P('cyl', 'steel', x, y + 0.1, 0, 0.03, 0.2, 0.03, 0, 0, PI / 2); for (const dx of [-0.1, 0.1]) P('cyl', 'tyre', x + dx, y + 0.1, 0, r, 0.07, r, 0, 0, PI / 2); } }
  } },
  mat: { size: () => [0.7, 1.8], solid: false, parts(o: any, _S: string, P: any) { P.r(['fabric2', 'fabric3', 'throw'][(o.seed || 0) % 3], 0, 0.018, 0, 0.66, 0.014, 1.75, 0.006); } },
  prayrow: { size: (o: any) => [0.75, o.len || 3], solid: false, parts(o: any, _S: string, P: any) {   // a woven row line on the carpet marks each prayer row
    const len = o.len || 3;
    P('box', 'carpetLine', -0.6, 0.017, 0, 0.05, 0.006, len); P('box', 'carpetLine', -0.5, 0.017, 0, 0.015, 0.006, len);
  } },
  bookcase: { size: () => [1.4, 0.34], solid: true, parts(_o: any, _S: string, P: any) {
    P.r('woodDark', 0, 0.9, 0, 1.4, 1.8, 0.32, 0.01);
    for (let k = 0; k < 4; k++) { P('box', 'wood', 0, 0.25 + k * 0.42, 0.01, 1.32, 0.34, 0.3); for (let i = 0; i < 9; i++) P('box', ['book1', 'book2', 'book3'][(i + k) % 3], -0.56 + i * 0.14, 0.24 + k * 0.42, 0.05, 0.05, 0.26, 0.2); }
  } },
  basinrow: { size: (o: any) => [o.w || 2.4, 0.5], solid: true, parts(o: any, _S: string, P: any) {
    const w = o.w || 2.4, n = Math.max(2, Math.round(w / 0.8));
    P.r('top', 0, 0.82, 0, w, 0.05, 0.48, 0.01); P.r('woodDark', 0, 0.4, -0.02, w - 0.06, 0.78, 0.42, 0.01);
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); P('cyl', 'ceramic', x, 0.86, 0.02, 0.38, 0.06, 0.3); P('cyl', 'metal', x, 0.98, -0.16, 0.025, 0.22, 0.025); }
    P.r('glassware', 0, 1.5, -0.225, w - 0.1, 0.8, 0.015, 0.006);
  } }
} as Record<string, ItemDef>);

/* ---------- detailed (GLB) versions for the focused floor ---------- */
/** Contemporary low sofa: crisp upholstered blocks on a recessed plinth, loose back cushions, scanned throw pillows. */
const sofaHi = (o: any, S: string, P: any) => {
  const L = o.L || 2.1, arm = 0.16, n = L > 2.3 ? 3 : 2, inner = L - arm * 2, w = inner / n, leg = S === 'luxury' ? 'metal' : 'woodDark';
  P.r(leg, 0, 0.05, 0.01, L - 0.16, 0.1, 0.74, 0.01);                                   // recessed plinth
  P.r('fabric', 0, 0.21, 0.01, L, 0.22, 0.88, 0.03);                                      // base
  P.r('fabric', 0, 0.5, -0.36, L, 0.44, 0.16, 0.035);                                     // back
  for (const s of [-1, 1]) P.r('fabric', s * (L / 2 - arm / 2), 0.44, 0.01, arm, 0.3, 0.88, 0.035);   // arms
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + (i + 0.5) * w;
    P.r('fabric', x, 0.385, 0.07, w - 0.012, 0.15, 0.66, 0.035);                          // seat cushion
    P.r('fabric', x, 0.63, -0.2, w - 0.03, 0.36, 0.15, 0.05, -0.16, 0, 0);                // loose back cushion
  }
  if (!P.model('throw_pillows_01', null, -inner / 2 + 0.32, 0.455, -0.04, 0.25, 0.82)) { P.r('fabric2', -L / 2 + 0.42, 0.6, -0.1, 0.42, 0.42, 0.13, 0.07, -0.25, 0.25, 0); }
  P.r('fabric3', inner / 2 - 0.3, 0.6, -0.08, 0.4, 0.38, 0.12, 0.06, -0.3, -0.3, 0);
  if (S !== 'family') P.r('throw', L / 2 - arm - 0.26, 0.47, 0.13, 0.4, 0.025, 0.62, 0.01);
};
ITEMS.sofa.hi = sofaHi;
ITEMS.coffee.hi = (o: any, S: string, P: any) => {
  if (S !== 'luxury' || !P.model('modern_coffee_table_01', null, 0, 0, 0, PI / 2, [0.9, 1, 0.85])) {
    if (S === 'family') return ITEMS.coffee.parts(o, S, P);
    // slim oak top on a blackened-steel frame with a lower shelf
    P.r('wood', 0, 0.4, 0, 1.0, 0.03, 0.55, 0.012); P.r('woodDark', 0, 0.15, 0, 0.9, 0.018, 0.45, 0.008);
    for (const [x, z] of [[-0.46, -0.24], [0.46, -0.24], [-0.46, 0.24], [0.46, 0.24]]) P('box', 'metal', x, 0.2, z, 0.022, 0.4, 0.022);
    for (const z of [-0.24, 0.24]) P('box', 'metal', 0, 0.375, z, 0.92, 0.02, 0.022);
  }
  const top = S === 'luxury' ? 0.39 : 0.415;
  books(P, -0.2, top, 0.02, 3, 0.3);
  P.model(S === 'luxury' ? 'brass_vase_01' : 'ceramic_vase_02', null, 0.24, top, -0.03, 0.4, S === 'luxury' ? 0.42 : 0.7);
  P.model('wicker_basket_01', null, 0.05, 0.16, 0, 0.2, 0.9);
};
ITEMS.tv.hi = (o: any, S: string, P: any) => {
  const w = o.w || 1.6;
  if (!P.model('modern_wooden_cabinet', null, 0, 0, 0.01, 0, [w / 2.44, 0.8, 0.78])) return ITEMS.tv.parts(o, S, P);
  const sw = Math.min(1.3, w - 0.2), top = 0.545;
  P.r('screen', 0, top + 0.06 + 0.38, -0.12, sw, 0.74, 0.03, 0.008); P('box', 'screen', 0, top + 0.03, -0.12, 0.32, 0.06, 0.18); P('box', 'black', 0, top + 0.06 + 0.38, -0.104, sw - 0.02, 0.72, 0.002);
  books(P, -w / 2 + 0.22, top, 0.05, 2); P.model('ceramic_vase_01', null, w / 2 - 0.2, top, 0.02, 0, 0.6);
};
ITEMS.chair.hi = (o: any, S: string, P: any) => { if (!P.model('modern_arm_chair_01', null, 0, 0, 0.04, 0, 0.6)) ITEMS.chair.parts(o, S, P); };
ITEMS.dining.hi = (o: any, S: string, P: any) => {
  const ceil = o.ceil || 2.75;
  if (S === 'luxury') { P.r('top', 0, 0.74, 0, 1.3, 0.05, 0.86, 0.012); for (const s of [-1, 1]) { P.r('woodDark', s * 0.38, 0.37, 0, 0.2, 0.66, 0.46, 0.015); P('box', 'metal', s * 0.38, 0.02, 0, 0.28, 0.04, 0.56); } }
  else if (S === 'family') { P('box', 'wood', 0, 0.74, 0, 0.72, 0.04, 0.9); for (const s of [-1, 1]) P('cyl', 'wood', s * 0.35, 0.74, 0, 0.9, 0.04, 0.9); P('cyl', 'metal', 0, 0.37, 0, 0.14, 0.7, 0.14); P('cyl', 'metal', 0, 0.02, 0, 0.7, 0.04, 0.5); }
  else { P.r('wood', 0, 0.74, 0, 1.6, 0.04, 0.9, 0.012); legs4(P, 'wood', 1.6, 0.9, 0.72, 0.05, 0.1); }
  const seatMats = ['fabric', 'fabric2', 'fabric3'];
  for (const sz of [-1, 1]) for (const i of [-0.5, 0.5]) P.model('chair_' + S, S === 'family' ? { fabric: seatMats[(Math.round(i + 1.5) + (sz > 0 ? 1 : 0)) % 3] } : null, i * 0.62, 0, sz * 0.62, sz > 0 ? PI : 0);
  P.model('vase', null, -0.35, 0.765, 0, 0); for (let i = 0; i < 3; i++) P('sph', i === 1 ? 'fabric3' : 'shade', -0.35 + (i - 1) * 0.045, 1.05 + (i % 2) * 0.03, (i % 2 ? 0.03 : -0.02), 0.065, 0.06, 0.065);
  P.model('bowl', null, 0.3, 0.765, 0.05, 0); [['fruitA', -0.05, 0.02], ['fruitB', 0.06, 0.03], ['fruitC', 0, -0.05], ['fruitA', 0.02, 0.05]].forEach(([m, dx, dz]: any, i) => P('sph', m, 0.3 + dx, 0.85 + (i === 3 ? 0.04 : 0), 0.05 + dz, 0.085, 0.08, 0.085));
  if (o.nopendant) { P('cyl', 'lampBody', 0.05, 0.8, -0.2, 0.12, 0.02, 0.12); P('cyl', 'shade', 0.05, 0.89, -0.2, 0.09, 0.16, 0.09); P.lamp(0.05, 0.9, -0.2); }
  else { P.pend('cyl', 'lampBody', 0, (ceil + 2.02) / 2, 0, 0.01, ceil - 2.02, 0.01); P.pend('cyl', 'lampBody', 0, ceil - 0.01, 0, 0.12, 0.02, 0.12); P.pendModel('lamp_pendant', 0, 1.88, 0, S === 'luxury' ? 1.15 : 1); P.lamp(0, 1.76, 0); }
};
ITEMS.bed.hi = (o: any, S: string, P: any) => {
  if (S === 'luxury') { P.r('fabric', 0, 0.2, 0.02, 1.76, 0.3, 2.1, 0.05); for (let i = 0; i < 7; i++) P('cyl', 'fabric', -0.84 + i * 0.28, 0.8, -1.02, 0.27, 1.2, 0.12); }
  else if (S === 'family') { P.r('wood', 0, 0.2, 0.02, 1.7, 0.26, 2.08, 0.06); legs4(P, 'wood', 1.7, 2.08, 0.1, 0.07); P('cyl', 'fabric2', 0, 0.72, -1.02, 1.7, 0.1, 1.1, PI / 2, 0, 0); }
  else { P.r('wood', 0, 0.22, 0.02, 1.7, 0.2, 2.08, 0.02); legs4(P, 'wood', 1.7, 2.08, 0.14, 0.05); P.r('wood', 0, 0.68, -1.02, 1.7, 0.72, 0.05, 0.02); }
  P.model('bedding', { duvet: S === 'family' ? 'fabric3' : 'bedding' }, 0, 0, 0, 0);
  for (const s of [-1, 1]) {
    const x = s * 1.03, body = S === 'luxury' ? 'woodDark' : S === 'family' ? 'top' : 'wood';
    P.r(body, x, 0.26, -0.82, 0.42, 0.44, 0.38, 0.012);
    if (S === 'luxury') P('box', 'metal', x, 0.49, -0.82, 0.44, 0.02, 0.4);
    P.model('lamp_table', null, x, 0.48, -0.88, 0); P.lamp(x, 0.8, -0.85);
    if (s < 0) books(P, x + 0.1, 0.48, -0.72, 2);
  }
};
ITEMS.plant.hi = (o: any, S: string, P: any) => {
  const seed = o.seed || 7, tall = seed % 2 === 0;
  if (P.model(tall ? 'potted_plant_01' : 'potted_plant_02', null, tall ? 0.03 : 0.04, 0, tall ? 0.03 : 0.06, seed * 1.3, tall ? 0.95 : 1.05)) return;
  ITEMS.plant.parts(o, S, P);
};
ITEMS.wc.hi = (o: any, S: string, P: any) => P.model('wc', null, 0, 0, 0, 0);
ITEMS.basin.hi = (o: any, S: string, P: any) => {
  P.r(S === 'luxury' ? 'woodDark' : S === 'family' ? 'cabinet' : 'wood', 0, 0.5, 0, 0.6, 0.6, 0.44, 0.012);
  P.r(S === 'luxury' ? 'top' : 'worktop', 0, 0.815, 0, 0.62, 0.03, 0.46, 0.006);
  P.model('basin_bowl', null, 0, 0.71, 0.02, 0, [0.95, 1, 0.95]);
  P.r('glassware', 0, 1.45, -0.215, 0.56, 0.72, 0.015, 0.006); P('box', S === 'luxury' ? 'metal' : 'frame', 0, 1.45, -0.224, 0.6, 0.76, 0.008);
};
