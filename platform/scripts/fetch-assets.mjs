/**
 * Downloads real-world assets from Poly Haven (CC0) and converts them for the web:
 *   - scanned PBR texture sets  → public/textures/<name>_{a,n,r}.webp
 *   - HDRI skies                → public/hdri/<time>.hdr (1k, lighting) + <time>.jpg (4k, backdrop)
 * HDRIs are rotated so the sun sits at the azimuth the scene uses, and the
 * measured sun direction is written to src/config/sky.json.
 *   node scripts/fetch-assets.mjs            (needs network access to polyhaven)
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const OUT = path.resolve('public'), CACHE = path.resolve('.cache/polyhaven');
mkdirSync(CACHE, { recursive: true }); mkdirSync(OUT + '/textures', { recursive: true }); mkdirSync(OUT + '/hdri', { recursive: true });
async function get(url, file) {   // curl honours the system proxy settings; node's fetch does not
  const f = path.join(CACHE, file);
  if (!existsSync(f)) execFileSync('curl', ['-sSfL', '--retry', '4', '--retry-delay', '2', '-m', '300', '-o', f, url], { stdio: 'inherit' });
  return readFileSync(f);
}

/* ---------------- textures ----------------
   name: [polyhaven id, options]   grey: tint-able (desaturated, normalised to a light mean)   gain/sat: colour correction */
const TEX = {
  oak: ['laminate_floor_02', { gain: 1.12 }], walnut: ['herringbone_parquet', { gain: 0.8, sat: 0.85 }], maple: ['oak_wood_planks', { gain: 1.15, sat: 0.8 }],
  deck: ['wood_floor', { gain: 1.05 }], marble: ['marble_01', { gain: 1.12, sat: 0.7 }], tile: ['interior_tiles', { gain: 1.1, sat: 0.6 }],
  tileblue: ['long_white_tiles', {}], stone: ['large_floor_tiles_02', { gain: 1.45, sat: 0.5 }], concrete: ['brushed_concrete', { grey: 0.78 }],
  plaster: ['painted_plaster_wall', { grey: 0.93, contrast: 0.3 }], stucco: ['white_stucco_02', { grey: 0.92, contrast: 0.45 }], paving: ['concrete_pavers', { gain: 1.25, sat: 0.6 }],
  asphalt: ['clean_asphalt', { gain: 1.1 }], grass: ['leafy_grass', { gain: 1.0 }], sand: ['sand_01', { gain: 1.2, sat: 0.55 }], gravel: ['gravel_floor', { gain: 1.0, sat: 0.8 }],
  grain: ['white_oak_veneer', { grey: 0.86 }], linen: ['rough_linen', { grey: 0.9 }], velvet: ['velour_velvet', { grey: 0.88 }],
  cladding: ['exterior_wall_cladding', { grey: 0.85 }], sandstone: ['white_sandstone_bricks_03', { gain: 1.1, sat: 0.7 }]
};
async function textures() {
  for (const [name, [id, o]] of Object.entries(TEX)) {
    const base = `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${id}/${id}_`;
    const [d, n, r] = await Promise.all([get(base + 'diff_1k.jpg', id + '_d.jpg'), get(base + 'nor_gl_1k.jpg', id + '_n.jpg'), get(base + 'rough_1k.jpg', id + '_r.jpg')]);
    let a = sharp(d);
    if (o.grey) {   // neutral, light map that the material colour tints
      const { channels } = await sharp(d).greyscale().stats(); const mean = channels[0].mean / 255;
      const k = o.contrast ?? 1, g = o.grey / mean;   // contrast < 1 flattens blotches so large walls stay calm
      a = a.greyscale().linear(g * k, 255 * o.grey * (1 - k)).toColourspace('srgb');
    } else a = a.modulate({ brightness: o.gain || 1, saturation: o.sat ?? 1 });
    await a.webp({ quality: 84 }).toFile(`${OUT}/textures/${name}_a.webp`);
    await sharp(n).webp({ quality: 90 }).toFile(`${OUT}/textures/${name}_n.webp`);
    await sharp(r).greyscale().webp({ quality: 80 }).toFile(`${OUT}/textures/${name}_r.webp`);
    console.log('texture', name, '←', id);
  }
}

/* ---------------- HDRI skies ---------------- */
function readHDR(buf) {
  let pos = 0, line = ''; const next = () => { const e = buf.indexOf(10, pos); const s = buf.toString('latin1', pos, e); pos = e + 1; return s; };
  while ((line = next()) !== '') { /* header */ }
  const m = /-Y (\d+) \+X (\d+)/.exec(next()); const h = +m[1], w = +m[2], data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    if (buf[pos] !== 2 || buf[pos + 1] !== 2) throw new Error('unsupported HDR encoding');
    pos += 4;
    for (let c = 0; c < 4; c++) { let x = 0; while (x < w) { let n = buf[pos++]; if (n > 128) { n -= 128; const v = buf[pos++]; while (n--) data[(y * w + x++) * 4 + c] = v; } else while (n--) data[(y * w + x++) * 4 + c] = buf[pos++]; } }
  }
  return { w, h, data };
}
function writeHDR({ w, h, data }) {   // flat (non-RLE) RGBE is valid Radiance and loads in three.js
  return Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`, 'latin1'), Buffer.from(data.buffer)]);
}
/** time → [polyhaven id, azimuth the sun should have in the scene (degrees, atan2(x, z))] */
const SKY = { day: ['qwantani_puresky', 40], sunset: ['qwantani_sunset_puresky', -68], night: ['qwantani_night_puresky', 146] };
async function skies() {
  const info = {};
  for (const [time, [id, wantAz]] of Object.entries(SKY)) {
    const hdr = readHDR(await get(`https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/${id}_1k.hdr`, id + '.hdr'));
    // brightest region = sun (or moon)
    let best = -1, bx = 0, by = 0; const { w, h, data } = hdr;
    for (let y = 0; y < h / 2; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4, e = Math.pow(2, data[i + 3] - 136), l = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) * e; if (l > best) { best = l; bx = x; by = y; } }
    const elev = 90 - ((by + 0.5) / h) * 180;
    // three.js equirect: u = atan2(dir.z, dir.x) / 2π + 0.5 → azimuth as atan2(x, z)
    const phi = ((bx + 0.5) / w - 0.5) * 2 * Math.PI, curAz = (Math.atan2(Math.cos(phi), Math.sin(phi)) * 180) / Math.PI;
    // rolling the image by s pixels shifts u; solve for the shift that puts the sun at wantAz
    const wantPhi = Math.atan2(Math.cos((wantAz * Math.PI) / 180), Math.sin((wantAz * Math.PI) / 180)), shiftU = (wantPhi - phi) / (2 * Math.PI);
    const roll = img => { const s = ((Math.round(shiftU * img.w) % img.w) + img.w) % img.w, out = new Uint8Array(img.data.length), ch = img.data.length / (img.w * img.h); for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const a = (y * img.w + x) * ch, b = (y * img.w + ((x + s) % img.w)) * ch; for (let c = 0; c < ch; c++) out[b + c] = img.data[a + c]; } return { w: img.w, h: img.h, data: out }; };
    writeFileSync(`${OUT}/hdri/${time}.hdr`, writeHDR(roll(hdr)));
    const jpg = await get(`https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/${id}.jpg`, id + '.jpg');
    const raw = await sharp(jpg, { limitInputPixels: false }).resize(4096, 2048).removeAlpha().raw().toBuffer();
    const r = roll({ w: 4096, h: 2048, data: new Uint8Array(raw) });
    await sharp(Buffer.from(r.data.buffer), { raw: { width: 4096, height: 2048, channels: 3 } }).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/hdri/${time}.jpg`);
    info[time] = { source: id, azimuth: wantAz, elevation: +elev.toFixed(1), measuredAzimuth: +curAz.toFixed(1) };
    console.log('sky', time, '←', id, info[time]);
  }
  mkdirSync('src/config', { recursive: true }); writeFileSync('src/config/sky.json', JSON.stringify(info, null, 2) + '\n');
}

const only = process.argv[2];
if (!only || only === 'textures') await textures();
if (!only || only === 'skies') await skies();
