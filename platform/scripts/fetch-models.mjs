/**
 * Downloads scanned furniture / decor models from Poly Haven (CC0), simplifies
 * them for real-time use and writes self-contained GLB files with WebP textures:
 *   public/models/ph/<id>.glb   +   src/config/models.json (size and triangle counts)
 *   node scripts/fetch-models.mjs [id ...]
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, simplify, textureCompress, prune, flatten, join, getBounds } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { execFileSync } from 'child_process';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

/** id → [max triangles, texture size] */
export const LIST = {
  sofa_02: [14000, 1024], sofa_03: [14000, 1024], modern_arm_chair_01: [9000, 1024], mid_century_lounge_chair: [9000, 1024], Ottoman_01: [3000, 512],
  modern_coffee_table_01: [4000, 512], modern_coffee_table_02: [4000, 512], coffee_table_round_01: [4000, 512], side_table_01: [3000, 512], side_table_tall_01: [3000, 512],
  dining_chair_02: [5000, 512], dining_table: [6000, 1024], round_wooden_table_01: [5000, 1024], wooden_table_02: [5000, 1024],
  ClassicNightstand_01: [3000, 512], painted_wooden_nightstand: [3000, 512], modern_wooden_cabinet: [5000, 1024], drawer_cabinet: [5000, 1024],
  potted_plant_01: [9000, 1024], potted_plant_02: [9000, 1024], potted_plant_04: [9000, 1024], pachira_aquatica_01: [12000, 1024], calathea_orbifolia_01: [9000, 1024], anthurium_botany_01: [9000, 1024],
  modern_ceiling_lamp_01: [4000, 512], desk_lamp_arm_01: [3000, 512], ceramic_vase_01: [1500, 512], ceramic_vase_02: [1500, 512], ceramic_vase_03: [1500, 512], brass_vase_01: [1500, 512],
  decorative_book_set_01: [1500, 512], book_encyclopedia_set_01: [1500, 512], throw_pillows_01: [4000, 512], hanging_picture_frame_01: [1200, 1024], hanging_picture_frame_02: [1200, 1024], fancy_picture_frame_01: [2000, 1024],
  wicker_basket_01: [3000, 512], planter_box_01: [2500, 512], exterior_aircon_unit: [3000, 512], wall_clock: [1500, 512], jug_01: [1500, 512], carved_wooden_plate: [1200, 512]
};
const CACHE = path.resolve('.cache/polyhaven/models'), OUT = path.resolve('public/models/ph');
mkdirSync(CACHE, { recursive: true }); mkdirSync(OUT, { recursive: true });
const curl = (url, f) => { if (!existsSync(f)) { mkdirSync(path.dirname(f), { recursive: true }); execFileSync('curl', ['-sSfL', '--retry', '4', '--retry-delay', '2', '-m', '600', '-o', f, url], { stdio: 'inherit' }); } };

await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(LIST);
const metaFile = 'src/config/models.json', meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {};
for (const id of ids) {
  try {
    const [maxTris, texSize] = LIST[id] || [5000, 512], dir = path.join(CACHE, id);
    const info = path.join(dir, 'files.json'); curl(`https://api.polyhaven.com/files/${id}`, info);
    const g = JSON.parse(readFileSync(info, 'utf8')).gltf['1k'].gltf;
    curl(g.url, path.join(dir, id + '.gltf'));
    for (const [rel, f] of Object.entries(g.include || {})) curl(f.url, path.join(dir, rel));
    const doc = await io.read(path.join(dir, id + '.gltf'));
    const tris = () => doc.getRoot().listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((a, p) => a + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
    const before = tris();
    await doc.transform(dedup(), flatten(), join(), weld());
    if (before > maxTris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: maxTris / before, error: 0.02, lockBorder: false }));
    await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texSize, texSize], quality: 82 }));
    const b = getBounds(doc.getRoot().listScenes()[0]);
    await io.write(path.join(OUT, id + '.glb'), doc);
    meta[id] = { min: b.min.map(v => +v.toFixed(3)), max: b.max.map(v => +v.toFixed(3)), tris: Math.round(tris()), from: Math.round(before) };
    console.log(id, JSON.stringify(meta[id]));
  } catch (e) { console.log('FAILED', id, String(e.stack || e).slice(0, 500)); }
}
writeFileSync(metaFile, JSON.stringify(meta, null, 1) + '\n');
