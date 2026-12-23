/**
 * The day on the tower, and the film that opens the site.
 *   node scripts/build-light.mjs [--only sunset,night,opening]
 *   media-src/hf/orbit-sunset.mp4, orbit-night.mp4   the orbit relit, frame-matched to the day orbit → media-src/web/orbit-<light>/f###.jpg
 *   media-src/hf/opening.mp4                          the sand opening, landing on orbit frame LAND     → media-src/web/opening.mp4
 * Run scripts/build-cinema.mjs first when the day orbit itself changes.
 */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import sharp from 'sharp';
const HF = 'media-src/hf', PUB = 'media-src/web', W = 1280, H = 720, N = 240, LOOP = 15, LAND = 192, CUT = 204, JOIN = 10;
const i = process.argv.indexOf('--only'), only = i > 0 ? process.argv[i + 1].split(',') : ['sunset', 'night', 'opening'];
const ff = a => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const lights = [];
for (const light of ['sunset', 'night']) {
  const src = path.join(HF, `orbit-${light}.mp4`), out = path.join(PUB, `orbit-${light}`);
  if (only.includes(light) && fs.existsSync(src)) {
    const tmp = path.join('media-src/clips', `orbit-${light}-frames`); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync(out, { recursive: true });
    ff(['-i', src, '-q:v', '1', path.join(tmp, 'g%04d.jpg')]);
    const n = fs.readdirSync(tmp).length, at = f => path.join(tmp, `g${String(Math.min(n, f + 1)).padStart(4, '0')}.jpg`), fit = f => sharp(at(f)).resize(W, H, { fit: 'cover' });
    const save = (img, f) => img.jpeg({ quality: 72, mozjpeg: true }).toFile(path.join(out, `f${String(f).padStart(3, '0')}.jpg`));
    for (let f = 0; f < N; f++) {
      if (f >= LOOP) { await save(fit(f), f); continue; }
      const over = await fit(f).ensureAlpha(f / LOOP).png().toBuffer();   // the turn closes without a seam, as in the day orbit
      await save(sharp(await fit(N + f).composite([{ input: over }]).png().toBuffer()), f);
    }
    fs.rmSync(tmp, { recursive: true, force: true }); console.log(light, n, 'frames');
  }
  if (fs.existsSync(path.join(out, 'f239.jpg'))) lights.push(light);
}
const op = path.join(HF, 'opening.mp4'), opOut = path.join(PUB, 'opening.mp4');
if (only.includes('opening') && fs.existsSync(op)) {
  const t0 = CUT - 1 - JOIN, land = path.join(PUB, 'orbit', `f${LAND}.jpg`);
  ff(['-i', op, '-loop', '1', '-i', land, '-filter_complex',
    `[0:v]scale=${W}:${H},fps=24,format=yuv420p[a];[1:v]scale=${W}:${H},format=yuv420p[b];[a][b]blend=all_expr='A*(1-clip((N-${t0})/${JOIN}\\,0\\,1))+B*clip((N-${t0})/${JOIN}\\,0\\,1)':shortest=1[v];[0:a]afade=t=out:st=${CUT / 24 - 1.5}:d=1.5[s]`,
    '-map', '[v]', '-map', '[s]', '-t', String(CUT / 24), '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-g', '24', opOut]);
  console.log('opening', (fs.statSync(opOut).size / 1e6).toFixed(1), 'MB');
}
fs.writeFileSync('src/config/light.json', JSON.stringify({ version: Date.now().toString(36), lights, opening: fs.existsSync(opOut) ? { land: LAND } : null }, null, 1) + '\n');
