/**
 * Assembles the public journey media.
 *   node scripts/build-cinema.mjs [--clips] [--only orbit,dive-6-R1,walk-D]
 *
 * Sources
 *   media-src/frames/<shot>/f####.jpg   frames rendered from the model (scripts/render-shots.cjs)
 *   media-src/frames/zones.json         facade hit-zones for every orbit frame
 *   media-src/hf/<shot>.mp4             the photoreal version of a shot (Higgsfield), when there is one
 * Outputs
 *   media-src/clips/<shot>.mp4          24 fps master of each render (what is sent for the photoreal pass)   [--clips]
 *   media-src/web/orbit/f###.jpg + zones.json, media-src/web/dive/<key>.mp4|.jpg, media-src/web/walk/<W>.mp4|.jpg
 *   src/config/cinema.json              frame count, best frame per residence, walkthrough room times
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const args = process.argv.slice(2), has = k => args.includes('--' + k), opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : null; };
const FR = 'media-src/frames', HF = 'media-src/hf', CL = 'media-src/clips', PUB = 'media-src/web', FPS = 24, W = 1280, H = 720;
const only = opt('only') ? new Set(opt('only').split(',')) : null;
const LOOP = 15;   // orbit frames repeated after the full turn (seam blend)
const ff = a => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const probeFrames = f => +execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f]).toString().trim();
const shots = fs.existsSync(FR) ? fs.readdirSync(FR).filter(d => fs.existsSync(path.join(FR, d, 'meta.json'))) : [];
for (const d of ['orbit', 'dive', 'walk']) fs.mkdirSync(path.join(PUB, d), { recursive: true });
fs.mkdirSync(CL, { recursive: true });

/** 24 fps master from rendered frames; renders made every 2nd frame are motion-interpolated back to 24 fps */
function master(shot) {
  const dir = path.join(FR, shot), meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'))), every = meta.every || 1;
  const files = fs.readdirSync(dir).filter(f => /^f\d+\.jpg$/.test(f)).sort();
  const need = Math.floor((meta.frames - 1) / every) + 1;
  if (files.length < need) return null;                        // still rendering
  const out = path.join(CL, shot + '.mp4');
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(path.join(dir, files[files.length - 1])).mtimeMs) return out;
  const list = path.join(CL, shot + '.txt');
  const seq = shot === 'orbit' ? files.concat(files.slice(0, LOOP)) : files;   // the turn runs on past 360° so the loop seam can be blended
  fs.writeFileSync(list, seq.map(f => `file '${path.resolve(dir, f)}'\nduration ${every / FPS}`).join('\n') + `\nfile '${path.resolve(dir, seq[seq.length - 1])}'\n`);
  const vf = every > 1 ? `minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,scale=${W}:${H}` : `fps=${FPS},scale=${W}:${H}`;
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', out]);
  fs.unlinkSync(list);
  return out;
}
const source = shot => { const hf = path.join(HF, shot + '.mp4'); return fs.existsSync(hf) ? { file: hf, hf: true } : { file: master(shot), hf: false }; };
/** web film: cover-fitted to the render size, timed to the render's own frame count */
/**
 * web film: cover-fitted to the render size, timed to the render's own frame count.
 * `head`/`tail` are stills the film must start from / come to rest on exactly (the orbit frame it
 * leaves from, the walkthrough frame it hands over to): the first and last JOIN frames are blended
 * into them, so the hand-overs between films are frame-identical — one continuous camera.
 */
const JOIN = 14, EXT_FROM = 32, EXT_LEN = 14, EXT_FRAMES = 52;   // dives: photoreal exterior for frames 0–52, handing over to the render at 32–46
const walkOf = key => (key === 'roof' ? 'R' : key === 'amenity' ? 'L1' : (+key.split('-')[0] % 2 === 0 ? { R1: 'A', R2: 'B', L: 'C' } : { R1: 'D', R2: 'E', L: 'F' })[key.split('-')[1]]);
function web(src, frames, out, head = null, tail = null, exterior = null) {
  const n = probeFrames(src), k = frames && n ? frames / n : 1, total = frames || n;
  const base = [`scale=${W}:${H}:force_original_aspect_ratio=increase`, `crop=${W}:${H}`, k !== 1 ? `setpts=${k.toFixed(5)}*PTS` : null, `fps=${FPS}`, 'format=yuv420p'].filter(Boolean).join(',');
  const inputs = ['-i', src], chain = [`[0:v]${base}[v0]`]; let last = 'v0', idx = 1;
  if (exterior) {   // photoreal exterior for the opening of a dive, handing over to the render as the building melts into the studio backdrop
    const fit0 = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},format=yuv420p,tpad=stop_mode=clone:stop=${total}`;
    inputs.push('-i', exterior.file); chain.push(`[${idx}:v]${fit0}[x]`, `[${last}][x]blend=all_expr='A*clip((N-${exterior.from})/${exterior.len}\\,0\\,1)+B*(1-clip((N-${exterior.from})/${exterior.len}\\,0\\,1))':shortest=1[v${idx}]`); last = `v${idx}`; idx++;
  }
  const fit = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},format=yuv420p`;
  if (head) { inputs.push('-loop', '1', '-i', head); chain.push(`[${idx}:v]${fit}[h]`, `[${last}][h]blend=all_expr='A*min(1\\,N/${JOIN})+B*(1-min(1\\,N/${JOIN}))':shortest=1[v${idx}]`); last = `v${idx}`; idx++; }
  if (tail) { const t0 = total - 1 - JOIN; inputs.push('-loop', '1', '-i', tail); chain.push(`[${idx}:v]${fit}[t]`, `[${last}][t]blend=all_expr='A*(1-clip((N-${t0})/${JOIN}\\,0\\,1))+B*clip((N-${t0})/${JOIN}\\,0\\,1)':shortest=1[v${idx}]`); last = `v${idx}`; idx++; }
  ff([...inputs, '-an', '-filter_complex', chain.join(';'), '-map', `[${last}]`, '-frames:v', String(total), '-c:v', 'libx264', '-preset', 'slow', '-crf', out.includes('/dive/') ? '23' : '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-g', '24', out]);
}
const still = (src, out, last) => ff([...(last ? ['-sseof', '-0.08'] : []), '-i', src, '-frames:v', '1', '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`, '-q:v', '3', '-update', '1', out]);

const report = [];
for (const shot of shots) {
  if (only && !only.has(shot)) continue;
  const meta = JSON.parse(fs.readFileSync(path.join(FR, shot, 'meta.json')));
  if (has('clips')) { const m = master(shot); report.push([shot, m ? 'master ready' : 'incomplete']); continue; }
  const s = source(shot); if (!s.file) { report.push([shot, 'incomplete']); continue; }
  if (shot === 'orbit') {
    const out = path.join(PUB, 'orbit'), name = f => path.join(out, `f${String(f).padStart(3, '0')}.jpg`);
    const save = (img, f) => img.resize(W, H, { fit: 'cover' }).jpeg({ quality: 72, mozjpeg: true }).toFile(name(f));
    if (!s.hf) {   // straight from the renders
      for (let f = 0; f < meta.frames; f++) await save(sharp(path.join(FR, 'orbit', `f${String(f).padStart(4, '0')}.jpg`)), f);
    } else {
      const tmp = path.join(CL, 'orbit-frames'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
      ff(['-i', s.file, '-q:v', '1', path.join(tmp, 'g%04d.jpg')]);
      const n = fs.readdirSync(tmp).length, at = f => path.join(tmp, `g${String(Math.min(n, f + 1)).padStart(4, '0')}.jpg`);   // the photoreal pass keeps the frame count: frame f is frame f
      for (let f = LOOP; f < meta.frames; f++) await save(sharp(at(f)), f);
      // the first frames are blended with the same views filmed at the end of the turn: the loop has no seam
      for (let k = 0; k < LOOP; k++) {
        const over = await sharp(at(k)).resize(W, H, { fit: 'cover' }).ensureAlpha(k / LOOP).png().toBuffer();
        await save(sharp(await sharp(at(meta.frames + k)).resize(W, H, { fit: 'cover' }).composite([{ input: over }]).png().toBuffer()), k);
      }
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } else if (shot.startsWith('dive-')) {
    const key = shot.slice(5), out = path.join(PUB, 'dive', key + '.mp4');
    const z = fs.existsSync(path.join(FR, 'zones.json')) ? JSON.parse(fs.readFileSync(path.join(FR, 'zones.json'))) : null;
    const head = z ? path.join(PUB, 'orbit', `f${String(z.best[key]).padStart(3, '0')}.jpg`) : null;
    const tail = path.join(PUB, 'walk', walkOf(key) + '.jpg');
    const ext = path.join(HF, shot + '.mp4'), raw = master(shot);   // photoreal opening + clean rendered model
    if (!raw) { report.push([shot, 'incomplete']); continue; }
    web(raw, meta.frames, out, head && fs.existsSync(head) ? head : null, fs.existsSync(tail) ? tail : null, fs.existsSync(ext) ? { file: ext, from: EXT_FROM, len: EXT_LEN } : null);
    still(out, path.join(PUB, 'dive', key + '.jpg'), true);
  } else if (shot.startsWith('walk-')) {
    const key = shot.slice(5), out = path.join(PUB, 'walk', key + '.mp4');
    web(s.file, meta.frames, out); still(out, path.join(PUB, 'walk', key + '.jpg'), false);
  }
  report.push([shot, s.hf ? 'photoreal' : 'render']);
}

/* the way back: every film also runs outwards, so leaving a residence is the same unbroken camera move */
const outOf = (from, to, speed, blur) => {
  if (!fs.existsSync(from) || (fs.existsSync(to) && fs.statSync(to).mtimeMs > fs.statSync(from).mtimeMs)) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  ff(['-i', from, '-an', '-vf', `reverse,${blur ? 'tmix=frames=2,' : ''}setpts=PTS/${speed},fps=${FPS}`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-g', '12', to]);
};
for (const f of fs.readdirSync(path.join(PUB, 'dive')).filter(f => f.endsWith('.mp4'))) if (!only || only.has('dive-' + f.slice(0, -4))) outOf(path.join(PUB, 'dive', f), path.join(PUB, 'dive-out', f), 1.4, false);
for (const f of fs.readdirSync(path.join(PUB, 'walk')).filter(f => f.endsWith('.mp4'))) if (!only || only.has('walk-' + f.slice(0, -4))) outOf(path.join(PUB, 'walk', f), path.join(PUB, 'walk-out', f), 2, true);

/* config for the site */
const zfile = path.join(FR, 'zones.json'), cfgFile = 'src/config/cinema.json';
const prev = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile)) : {};
const cfg = { version: Date.now().toString(36), frames: 240, size: { w: W, h: H }, start: 0, best: prev.best || {}, walks: prev.walks || {}, photoreal: prev.photoreal || {} };
if (fs.existsSync(zfile)) {
  const z = JSON.parse(fs.readFileSync(zfile));
  cfg.frames = z.frames; cfg.best = z.best;
  fs.writeFileSync(path.join(PUB, 'orbit', 'zones.json'), JSON.stringify({ frames: z.frames, size: z.size, zones: z.zones }));
}
for (const shot of shots.filter(s => s.startsWith('walk-'))) {
  const meta = JSON.parse(fs.readFileSync(path.join(FR, shot, 'meta.json')));
  cfg.walks[shot.slice(5)] = { duration: +(meta.frames / FPS).toFixed(2), stops: (meta.stops || []).map(s => ({ room: s.room, t: +(s.frame / FPS).toFixed(2) })) };
}
for (const [shot, how] of report) if (how === 'photoreal' || how === 'render') cfg.photoreal[shot] = how === 'photoreal';
// what can be chosen on the site: a residence needs its dive and the walkthrough it hands over to
const published = (d, f) => fs.existsSync(path.join(PUB, d, f));
cfg.ready = Object.keys(cfg.best).filter(k => published('dive', k + '.mp4') && published('walk', walkOf(k) + '.mp4'));
fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 1));
for (const r of report) console.log(r.join(': '));
console.log('wrote', cfgFile);
