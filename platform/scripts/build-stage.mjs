/**
 * Everything the stage shows, from the sources in media-src to public/media.
 *   node scripts/build-stage.mjs [--only turn,flow,enter,plan,room,opening]
 *
 *   hd/<light>/f###.jpg   the turn at 1920 px (240 frames, loop closed)   → turn/<light>/f###.webp, turn-s at 1440 px for phones
 *   hd/flow/f###.png      motion between neighbours (scripts/flow.py)     → turn/flow.bin (WebP pictures end to end) + stage.json
 *   hf/dive-<key>.mp4     the camera pushing in on a residence            → enter/<key>.mp4, its photographed part only
 *   maq/<type>.png        the residence as a model on the sand            → plan/<type>.webp, plan/<type>-s.webp
 *   <type>/<room>.png     the rooms, with depth/<type>-<room>.png         → room/<type>-<room>.webp, -s.webp, -d.webp
 *   hf/opening.mp4        the sand film, landing on frame LAND            → opening.mp4
 * F is the mirrored plan of D, so its pictures are D's, mirrored.
 */
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import sharp from 'sharp';
const run = promisify(execFile), SRC = 'media-src', PUB = 'public/media', N = 240, LAND = 192;
const i = process.argv.indexOf('--only'), only = i > 0 ? process.argv[i + 1].split(',') : null, on = k => !only || only.includes(k);
const ff = a => run('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const f3 = f => String(f).padStart(3, '0'), dir = d => fs.mkdirSync(path.join(PUB, d), { recursive: true });
const each = async (list, n, fn) => { let k = 0; await Promise.all(Array.from({ length: n }, async () => { while (k < list.length) await fn(list[k++]); })); };
const CFG = 'src/config/stage.json', cfg = fs.existsSync(CFG) ? JSON.parse(fs.readFileSync(CFG)) : {};
const best = JSON.parse(fs.readFileSync('src/config/cinema.json')).best;

if (on('turn')) for (const light of ['day', 'sunset', 'night']) {
  for (const [set, width, quality] of [['turn', 1920, 60], ['turn-s', 1440, 58]]) {   // phones take the lighter set
    dir(`${set}/${light}`);
    await each([...Array(N).keys()], 4, f => sharp(`${SRC}/hd/${light}/f${f3(f)}.jpg`).resize(width).webp({ quality, effort: 5 }).toFile(`${PUB}/${set}/${light}/f${f3(f)}.webp`));
  }
  console.log('turn', light);
}
if (on('flow')) {
  dir('turn'); const peak = Object.assign({}, ...fs.readdirSync(`${SRC}/hd/flow`).filter(f => f.startsWith('max-')).map(f => JSON.parse(fs.readFileSync(`${SRC}/hd/flow/${f}`))));
  const parts = []; for (let f = 0; f < N; f++) parts.push(await sharp(`${SRC}/hd/flow/f${f3(f)}.png`).webp({ quality: 90, effort: 6 }).toBuffer());
  fs.writeFileSync(`${PUB}/turn/flow.bin`, Buffer.concat(parts));
  cfg.flow = { sizes: parts.map(p => p.length), peak: Array.from({ length: N }, (_, f) => peak[f]) };
  console.log('flow', (fs.statSync(`${PUB}/turn/flow.bin`).size / 1e6).toFixed(2), 'MB');
}
if (on('enter')) {
  dir('enter'); const LEN = 46, JOIN = 10, fit = 'scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos,crop=1280:720,format=yuv420p';
  await each(Object.keys(best), 2, key => ff(['-i', `${SRC}/hf/dive-${key}.mp4`, '-loop', '1', '-i', `${SRC}/hd/day/f${f3(best[key])}.jpg`, '-an', '-filter_complex',
    `[0:v]${fit},fps=24[a];[1:v]${fit}[h];[a][h]blend=all_expr='A*min(1\\,N/${JOIN})+B*(1-min(1\\,N/${JOIN}))':shortest=1[v]`, '-map', '[v]', '-frames:v', String(LEN), '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-g', '12', `${PUB}/enter/${key}.mp4`]));
  console.log('enter', Object.keys(best).length);
}
const MAQ = { A: 'A2', B: 'B2', C: 'C', D: 'D', E: 'E2', F: 'D', R: 'R', L1: 'L1' };
if (on('plan')) {
  dir('plan');
  for (const [k, file] of Object.entries(MAQ)) { const im = () => { const s = sharp(`${SRC}/maq/${file}.png`); return k === 'F' ? sharp(`${SRC}/maq/${file}.png`).flop() : s; }; await im().resize(2560).webp({ quality: 72, effort: 6 }).toFile(`${PUB}/plan/${k}.webp`); await im().resize(720).webp({ quality: 72 }).toFile(`${PUB}/plan/${k}-s.webp`); const d = sharp(`${SRC}/depth/maq-${file}.png`); await (k === 'F' ? d.flop() : d).webp({ quality: 86 }).toFile(`${PUB}/plan/${k}-d.webp`); }
  console.log('plan');
}
const ROOMS = { A: ['living', 'kitchen', 'bedroom', 'bathroom'], B: ['living', 'kitchen', 'bedroom', 'bathroom'], C: ['living', 'kitchen', 'bedroom', 'bedroom2', 'bathroom'], D: ['living', 'kitchen', 'bedroom', 'bathroom'], E: ['living', 'kitchen', 'bedroom', 'bathroom'], F: ['living', 'kitchen', 'bedroom', 'bathroom'], R: ['lounge', 'dining', 'garden'], L1: ['cardio', 'strength', 'prayer'] };
if (on('room')) {
  dir('room');
  await each(Object.entries(ROOMS).flatMap(([k, rs]) => rs.map(r => [k, r])), 3, async ([k, r]) => {
    const from = k === 'F' ? 'D' : k, turn = s => (k === 'F' ? s.flop() : s), out = `${PUB}/room/${k}-${r}`;
    await turn(sharp(`${SRC}/${from}/${r}.png`)).resize(2240).webp({ quality: 74, effort: 6 }).toFile(`${out}.webp`);
    await turn(sharp(`${SRC}/${from}/${r}.png`)).resize(720).webp({ quality: 72 }).toFile(`${out}-s.webp`);
    await turn(sharp(`${SRC}/depth/${from}-${r}.png`)).webp({ quality: 86 }).toFile(`${out}-d.webp`);
  });
  cfg.rooms = ROOMS; console.log('room');
}
if (on('opening')) {
  const CUT = 204, JOIN = 10, t0 = CUT - 1 - JOIN, fit = 'scale=1280:720:flags=lanczos,format=yuv420p';
  await ff(['-i', `${SRC}/hf/opening.mp4`, '-loop', '1', '-i', `${SRC}/hd/day/f${f3(LAND)}.jpg`, '-filter_complex',
    `[0:v]${fit},fps=24[a];[1:v]${fit}[b];[a][b]blend=all_expr='A*(1-clip((N-${t0})/${JOIN}\\,0\\,1))+B*clip((N-${t0})/${JOIN}\\,0\\,1)':shortest=1[v];[0:a]afade=t=out:st=${CUT / 24 - 1.5}:d=1.5[s]`,
    '-map', '[v]', '-map', '[s]', '-t', String(CUT / 24), '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-g', '24', `${PUB}/opening.mp4`]);
  await ff(['-i', `${SRC}/hf/opening.mp4`, '-frames:v', '1', '-vf', 'scale=1280:720', `${SRC}/opening-0.png`]); await sharp(`${SRC}/opening-0.png`).webp({ quality: 60 }).toFile(`${PUB}/opening.webp`);
  console.log('opening');
}
cfg.version = Date.now().toString(36); cfg.frames = N; cfg.lights = ['day', 'sunset', 'night']; cfg.land = LAND; cfg.start = JSON.parse(fs.readFileSync('src/config/cinema.json')).start; cfg.best = best;
if (fs.existsSync(`${SRC}/web/orbit/zones.json`)) { dir('turn'); fs.copyFileSync(`${SRC}/web/orbit/zones.json`, `${PUB}/turn/zones.json`); }
fs.writeFileSync(CFG, JSON.stringify(cfg) + '\n');
