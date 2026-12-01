/**
 * Assembles the residence walkthrough films.
 *   media-src/<TYPE>/<room>.png   photoreal still of each room (required)
 *   media-src/<TYPE>/<room>.mp4   optional motion clip of that room
 * For every type the rooms are joined in order with soft cross-fades (a slow
 * push-in is synthesised for rooms that only have a still). Mirrored types
 * reuse their twin's media flipped left-to-right.
 * Output: public/media/tours/<TYPE>.mp4, room stills, src/config/tours.json
 *   node scripts/build-tours.mjs
 */
import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import path from 'path';
import sharp from 'sharp';

const SRC = path.resolve('media-src'), OUT = path.resolve('public/media/tours'), TMP = path.resolve('.cache/tours');
const ORDER = ['living', 'kitchen', 'bedroom', 'bedroom2', 'bathroom', 'lounge', 'dining', 'garden', 'cardio', 'strength', 'prayer'];
const ROOM_KEY = { living: 'Living & dining', kitchen: 'Kitchen', bedroom: 'Bedroom', bedroom2: 'Bedroom 2', bathroom: 'Bathroom', lounge: 'Roof lounge', dining: 'Roof dining', garden: 'Roof garden', cardio: 'Cardio hall', strength: 'Strength hall', prayer: 'Prayer room' };
const MIRROR = { F: 'D' };                       // Flat 06 is the mirror image of Flat 04
const TYPES = ['A', 'B', 'C', 'D', 'E', 'F', 'R', 'L1'];   // R = roof garden, L1 = gym and prayer floor
const W = 1920, H = 1080, FPS = 30, STILL_S = 4.5, CLIP_S = 4.9, XF = 0.7;
const ff = args => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
mkdirSync(OUT, { recursive: true }); rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });

const manifest = {};
for (const type of TYPES) {
  const from = MIRROR[type] || type, flip = !!MIRROR[type], dir = path.join(SRC, from);
  const rooms = ORDER.filter(r => existsSync(path.join(dir, r + '.png')));
  if (!rooms.length) { console.log('skip', type, '(no media)'); continue; }
  const segs = [];
  for (const [i, r] of rooms.entries()) {
    const still = path.join(dir, r + '.png'), clip = path.join(dir, r + '.mp4'), seg = path.join(TMP, `${type}_${i}.mp4`), hf = flip ? ',hflip' : '';
    if (existsSync(clip)) ff(['-i', clip, '-t', String(CLIP_S), '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS}${hf},format=yuv420p`, '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', seg]);
    else {   // slow push-in (alternating direction) on the still
      const n = Math.round(STILL_S * FPS), zin = i % 2 === 0;
      const z = zin ? `1+0.10*on/${n}` : `1.10-0.10*on/${n}`;
      ff(['-loop', '1', '-i', still, '-t', String(STILL_S), '-vf', `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${n}:s=${W}x${H}:fps=${FPS}${hf},format=yuv420p`, '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', seg]);
    }
    segs.push({ seg, dur: existsSync(clip) ? CLIP_S : STILL_S });
    await sharp(still).flop(flip).resize(1600).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(OUT, `${type}-${r}.jpg`));
  }
  // chain cross-fades
  const inputs = segs.flatMap(s => ['-i', s.seg]); let filter = '', last = '[0:v]', t = 0;
  segs.forEach((s, i) => { if (i === 0) { t = s.dur; return; } const o = `[x${i}]`; filter += `${last}[${i}:v]xfade=transition=fade:duration=${XF}:offset=${(t - XF).toFixed(3)}${o};`; last = o; t += s.dur - XF; });
  const out = path.join(OUT, `${type}.mp4`);
  if (segs.length === 1) ff([...inputs, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  else ff([...inputs, '-filter_complex', filter.slice(0, -1), '-map', last, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  manifest[type] = { video: `/media/tours/${type}.mp4`, poster: `/media/tours/${type}-${rooms[0]}.jpg`, rooms: rooms.map(r => ({ key: ROOM_KEY[r], src: `/media/tours/${type}-${r}.jpg` })) };
  console.log('tour', type, rooms.join(' → '), `${t.toFixed(1)} s`);
}
// dive transitions: facade → furnished model (one per type, plus the roof)
const DIVE = path.join(SRC, 'dive'), DOUT = path.resolve('public/media/dive'); mkdirSync(DOUT, { recursive: true });
for (const t of TYPES) { const f = path.join(DIVE, t + '.mp4'); if (!existsSync(f)) continue; ff(['-i', f, '-vf', 'scale=1280:720,format=yuv420p', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-movflags', '+faststart', path.join(DOUT, t + '.mp4')]); console.log('dive', t); }
writeFileSync('src/config/tours.json', JSON.stringify(manifest, null, 1) + '\n');
