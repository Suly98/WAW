// Generates PBR texture sets (albedo / normal / roughness) as compressed WebP.
// Run: node scripts/build-textures.mjs   →  public/textures/<name>_{a,n,r}.webp
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = new URL('../public/textures/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

// ---------- noise ----------
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function makeNoise(seed, period = 256) {
  const r = rng(seed), g = new Float32Array(period * period); for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => g[((y % period + period) % period) * period + ((x % period + period) % period)];
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
}
// tileable fbm: noise lattice period equals the frequency so textures wrap seamlessly
function fbm(N, seed, base, oct = 5) {
  const ns = Array.from({ length: oct }, (_, i) => makeNoise(seed + i * 101, base << i));
  return (x, y) => { let v = 0, a = 0.5, f = base, sum = 0; for (let i = 0; i < oct; i++) { v += ns[i](x / N * f, y / N * f) * a; sum += a; a *= 0.5; f *= 2; } return v / sum; };
}
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const lerp3 = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];

// ---------- writer: height → normal map via Sobel ----------
async function write(name, N, fn, strength = 2.5) {
  const alb = Buffer.alloc(N * N * 3), rough = Buffer.alloc(N * N), height = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const { c, h, r } = fn(x, y), i = y * N + x;
    alb[i * 3] = clamp(c[0]) * 255; alb[i * 3 + 1] = clamp(c[1]) * 255; alb[i * 3 + 2] = clamp(c[2]) * 255;
    rough[i] = clamp(r) * 255; height[i] = h;
  }
  const nrm = Buffer.alloc(N * N * 3), H = (x, y) => height[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = -dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 3; nrm[i] = (nx * 0.5 + 0.5) * 255; nrm[i + 1] = (ny * 0.5 + 0.5) * 255; nrm[i + 2] = (nz * 0.5 + 0.5) * 255;
  }
  await sharp(alb, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 88 }).toFile(OUT + name + '_a.webp');
  await sharp(nrm, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 92 }).toFile(OUT + name + '_n.webp');
  await sharp(rough, { raw: { width: N, height: N, channels: 1 } }).webp({ quality: 85 }).toFile(OUT + name + '_r.webp');
  console.log('texture', name);
}

// ---------- materials ----------
function planks(N, seed, { light, dark, gap, planksAcross, rough }) {
  const r = rng(seed), grain = fbm(N, seed + 7, 4, 4), fine = fbm(N, seed + 9, 32, 3), L = hex(light), Dk = hex(dark);
  const pw = N / planksAcross, rows = Array.from({ length: planksAcross }, () => { const segs = []; let y = -r() * N; while (y < N * 2) { const len = N * (0.4 + r() * 0.5); segs.push([y, len, r(), r()]); y += len; } return segs; });
  return (x, y) => {
    const col = Math.floor(x / pw), seg = rows[col].find(([y0, len]) => (y >= y0 && y < y0 + len) || (y + N >= y0 && y + N < y0 + len)) || rows[col][0];
    const tone = seg[2], yy = (y - seg[0] + N) % N, inX = x - col * pw;
    const rings = Math.sin(inX * 0.32 + grain(x * 0.6 + seg[3] * 300, yy * 0.12) * 7 + seg[3] * 40) * 0.5 + 0.5;
    const g = rings * 0.55 + fine(x, y) * 0.45;
    let c = lerp3(Dk, L, clamp(0.25 + tone * 0.5 + (g - 0.5) * 0.5));
    const edgeX = Math.min(inX, pw - inX), edgeY = Math.min(yy, seg[1] - yy), edge = Math.min(edgeX, edgeY);
    let h = g * 0.3;
    if (edge < 1.6) { c = lerp3(c, hex(gap), 0.7); h = -0.6; } else if (edge < 4) h -= (4 - edge) * 0.08;
    return { c, h, r: rough + (1 - g) * 0.12 + (edge < 2 ? 0.2 : 0) };
  };
}
function tiles(N, seed, { a, b, grout, n, rough, marbleVein }) {
  const r = rng(seed), sz = N / n, tone = Array.from({ length: n * n }, () => r()), nz = fbm(N, seed, 8, 4);
  return (x, y) => {
    const i = Math.floor(x / sz), j = Math.floor(y / sz), ix = x - i * sz, iy = y - j * sz, e = Math.min(ix, iy, sz - ix, sz - iy);
    let c = lerp3(hex(a), hex(b), clamp(tone[j * n + i] * 0.7 + nz(x, y) * 0.3));
    let h = 0.2 + nz(x, y) * 0.05, rr = rough;
    if (marbleVein) { const v = Math.abs(Math.sin((x + y) * 0.02 + nz(x * 1.3, y * 1.3) * 9)); if (v < 0.06) c = lerp3(c, [0.55, 0.53, 0.5], 0.5); }
    if (e < 2.5) { c = hex(grout); h = -0.5; rr = 0.95; } else if (e < 5) h -= (5 - e) * 0.05;
    return { c, h, r: rr };
  };
}
function marble(N, seed, base, vein, warm) {
  const n1 = fbm(N, seed, 2, 4), n2 = fbm(N, seed + 3, 4, 5), B = hex(base), V = hex(vein), Wm = hex(warm);
  return (x, y) => {
    const t = n1(x, y) * 6 + x / N * 3.2 + y / N * 1.3, v = Math.pow(1 - Math.abs(Math.sin(t * Math.PI)), 7), v2 = Math.pow(1 - Math.abs(Math.sin((n2(x, y) * 3 + y / N * 2) * Math.PI)), 18);
    let c = lerp3(B, Wm, n2(x, y) * 0.35); c = lerp3(c, V, clamp(v * 0.55 + v2 * 0.3));
    return { c, h: -v * 0.08, r: 0.08 + v * 0.1 };
  };
}
function fabric(N, seed, { base, threads, rough, pile }) {
  const nz = fbm(N, seed, 16, 3), B = hex(base);
  return (x, y) => {
    const wx = Math.sin(x * Math.PI * 2 / (N / threads)), wy = Math.sin(y * Math.PI * 2 / (N / threads));
    const over = ((Math.floor(x / (N / threads / 2)) + Math.floor(y / (N / threads / 2))) % 2) ? wx : wy;
    const h = over * 0.4 + nz(x, y) * (pile ? 0.9 : 0.3);
    const k = 0.9 + over * 0.05 + (nz(x, y) - 0.5) * (pile ? 0.25 : 0.12);
    return { c: [B[0] * k, B[1] * k, B[2] * k], h, r: rough + (pile ? (nz(x, y) - 0.5) * 0.2 : 0) };
  };
}
function noiseSurface(N, seed, { base, var: vv, scale, rough, speck, bump = 0.3 }) {
  const nz = fbm(N, seed, scale, 6), sp = rng(seed + 5), B = hex(base);
  const specks = new Float32Array(N * N); if (speck) for (let i = 0; i < N * N * speck; i++) specks[Math.floor(sp() * N * N)] = sp() > 0.5 ? 1 : -1;
  return (x, y) => { const n = nz(x, y), s = specks[y * N + x] * 0.12, k = 1 + (n - 0.5) * vv + s; return { c: [B[0] * k, B[1] * k, B[2] * k], h: n * bump + s, r: rough + (n - 0.5) * 0.15 }; };
}
function grass(N, seed) {
  const nz = fbm(N, seed, 8, 5), r = rng(seed), blades = new Float32Array(N * N);
  for (let k = 0; k < N * N * 0.25; k++) { const x = Math.floor(r() * N), y0 = Math.floor(r() * N), l = 3 + r() * 8, v = r(); for (let i = 0; i < l; i++) blades[((y0 - i + N) % N) * N + x] = v; }
  return (x, y) => { const b = blades[y * N + x], n = nz(x, y); const c = lerp3(hex('#4f6e37'), hex('#8aa65a'), clamp(n * 0.6 + b * 0.5)); return { c, h: b * 0.5 + n * 0.3, r: 0.85 }; };
}
function grain(N, seed) {
  const g = fbm(N, seed, 3, 4), f = fbm(N, seed + 1, 48, 2);
  return (x, y) => { const rings = Math.sin(y * 0.05 + g(x, y) * 26) * 0.5 + 0.5, k = 0.86 + rings * 0.1 + (f(x, y) - 0.5) * 0.08; return { c: [k, k * 0.985, k * 0.965], h: rings * 0.2 + f(x, y) * 0.1, r: 0.5 + (1 - rings) * 0.15 }; };
}

async function alphaShape(name, W, H, draw) {
  const buf = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [r, g, b, a] = draw(x, y), i = (y * W + x) * 4; buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a; }
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(OUT + name + '.png');
  console.log('alpha', name);
}

const jobs = [
  ['oak', 1024, planks(1024, 11, { light: '#e2c49a', dark: '#b48a5a', gap: '#5a3d22', planksAcross: 12, rough: 0.48 })],
  ['walnut', 1024, planks(1024, 12, { light: '#7b5539', dark: '#3e2819', gap: '#1a0f08', planksAcross: 12, rough: 0.38 })],
  ['maple', 1024, planks(1024, 13, { light: '#f2dcb6', dark: '#d2ad7a', gap: '#7a5a34', planksAcross: 10, rough: 0.5 })],
  ['deck', 1024, planks(1024, 14, { light: '#a89580', dark: '#7a6a58', gap: '#2a221b', planksAcross: 16, rough: 0.75 })],
  ['marble', 1024, marble(1024, 21, '#f1efeb', '#7f7b76', '#e6dccd')],
  ['tile', 1024, tiles(1024, 22, { a: '#e9e7e2', b: '#d9d6cf', grout: '#bdb8b0', n: 4, rough: 0.35 })],
  ['tileblue', 1024, tiles(1024, 23, { a: '#eaf4f7', b: '#cbe3ec', grout: '#b7cfd6', n: 8, rough: 0.3 })],
  ['stone', 1024, tiles(1024, 24, { a: '#d9d2c4', b: '#c7bfb0', grout: '#aba395', n: 3, rough: 0.55 })],
  ['concrete', 1024, noiseSurface(1024, 25, { base: '#cfccc6', var: 0.18, scale: 6, rough: 0.7, speck: 0.01 })],
  ['plaster', 512, noiseSurface(512, 26, { base: '#ffffff', var: 0.05, scale: 12, rough: 0.92, bump: 0.15 })],
  ['paving', 1024, tiles(1024, 27, { a: '#d4cdc1', b: '#bdb5a8', grout: '#8d877d', n: 4, rough: 0.8 })],
  ['asphalt', 1024, noiseSurface(1024, 28, { base: '#4a4c50', var: 0.25, scale: 24, rough: 0.9, speck: 0.08, bump: 0.6 })],
  ['grass', 1024, grass(1024, 29)],
  ['grain', 512, grain(512, 31)],
  ['linen', 512, fabric(512, 32, { base: '#ffffff', threads: 96, rough: 0.92 })],
  ['velvet', 512, fabric(512, 33, { base: '#ffffff', threads: 160, rough: 0.7, pile: true })],
  ['boucle', 512, noiseSurface(512, 34, { base: '#ffffff', var: 0.18, scale: 64, rough: 0.95, bump: 1.2 })]
];
for (const [name, N, fn] of jobs) await write(name, N, fn, name === 'marble' ? 1.2 : 2.6);

// alpha-tested foliage and the soft contact shadow
const inLeaf = (u, v) => { const w = Math.sin(Math.PI * Math.pow(v, 0.85)) * 0.48; return Math.abs(u - 0.5) < w; };
await alphaShape('leaf', 128, 256, (x, y) => {
  const u = x / 127, v = 1 - y / 255; if (!inLeaf(u, v)) return [0, 0, 0, 0];
  const mid = Math.abs(u - 0.5) < 0.012, vein = Math.abs(Math.abs(u - 0.5) * 1.6 - ((v * 7) % 1) * 0.5) < 0.012, edge = !inLeaf(u + 0.02, v) || !inLeaf(u - 0.02, v);
  const k = (mid ? 245 : vein ? 215 : edge ? 150 : 195) - Math.abs(u - 0.5) * 60; return [k, k, k, 255];
});
await alphaShape('frond', 64, 512, (x, y) => {
  const u = x / 63 - 0.5, v = 1 - y / 511; if (Math.abs(u) < 0.03) return [225, 225, 225, 255];
  const len = Math.sin(v * Math.PI) * 0.5, lf = (v * 64 + Math.abs(u) * 8) % 1; return Math.abs(u) < len && lf < 0.42 ? [200, 200, 200, 255] : [0, 0, 0, 0];
});
await alphaShape('blob', 128, 128, (x, y) => { const d = Math.hypot(x - 63.5, y - 63.5) / 64, a = Math.round(clamp(1 - d) ** 1.6 * 255); return [a, a, a, 255]; });
console.log('done');
