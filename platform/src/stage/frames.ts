/**
 * The turn of the tower as 240 photographs per light. The files stream in as they are needed: a
 * coarse ring first, then outwards from where the visitor is looking. Only a few are kept decoded.
 */
import CFG from '@/config/stage.json';

export const N = CFG.frames, LIGHTS = CFG.lights as string[], LAST = LIGHTS.length - 1;
export const wrapF = (f: number) => ((f % N) + N) % N;
const url = (set: string, l: number, f: number) => `/media/${set}/${LIGHTS[l]}/f${String(f).padStart(3, '0')}.webp?v=${CFG.version}`;
const ring = (a: number, b: number) => { const d = Math.abs(a - b) % N; return Math.min(d, N - d); };

export class Turn {
  private blobs: (Blob | null)[][] = LIGHTS.map(() => new Array(N).fill(null));
  private busy = new Set<number>();
  private pics = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private flowBuf: ArrayBuffer | null = null;
  private flowAt: number[] = [];
  private flows = new Map<number, ImageBitmap>();
  private wanted = new Set<number>([0]);
  private dead = false;
  private alive = 0;
  pos = 0; dir = 1; paused = false; urgent = -1;   // urgent: a light needed soon at the current view
  /** how many decoded pictures may be held at once */
  constructor(private keep: number, private parallel = 6, private full = true, private set = 'turn') { let at = 0; for (const s of CFG.flow.sizes) { this.flowAt.push(at); at += s; } }

  start(pos: number) { this.pos = pos; fetch(`/media/turn/flow.bin?v=${CFG.version}`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => { this.flowBuf = b; }).catch(() => {}); this.pump(); }
  want(light: number) { if (light > 0 && light <= LAST && !this.wanted.has(light)) { this.wanted.add(light); this.pump(); } }
  has(light: number, f: number) { return !!this.blobs[light][wrapF(f)]; }
  count(light: number) { let n = 0; for (const b of this.blobs[light]) if (b) n++; return n; }
  stop() { this.dead = true; this.pics.forEach(p => p.close()); this.flows.forEach(p => p.close()); this.pics.clear(); this.flows.clear(); }

  private pickNext() {
    let best = -1, score = 1e9;
    for (const l of this.wanted) for (let f = 0; f < N; f++) {
      if (this.blobs[l][f] || this.busy.has(l * 1000 + f)) continue;
      const d = ring(f, Math.round(this.pos)), near = d <= 26;
      if (!this.full && !near && f % 2) continue;                                   // a careful connection keeps every second picture away from the view
      const s = (l && !(l === this.urgent && d <= 3) ? 400 : 0) + (near ? d : f % 8 === 0 ? 60 + d / 4 : f % 4 === 0 ? 140 + d / 4 : 200 + d);
      if (s < score) { score = s; best = l * 1000 + f; }
    }
    return best;
  }
  pump() {
    while (!this.dead && !this.paused && this.alive < this.parallel) {
      const k = this.pickNext(); if (k < 0) return;
      const l = Math.floor(k / 1000), f = k % 1000; this.busy.add(k); this.alive++;
      fetch(url(this.set, l, f)).then(r => (r.ok ? r.blob() : null)).then(b => { this.blobs[l][f] = b; }).catch(() => {}).finally(() => { this.alive--; if (this.blobs[l][f]) { this.busy.delete(k); this.pump(); } else setTimeout(() => { this.busy.delete(k); this.pump(); }, 4000); });
    }
  }
  /** keep the pictures around the view decoded, further ahead in the direction of travel */
  prepare(pos: number, vel: number, lights: number[]) {
    this.pos = pos; if (Math.abs(vel) > 0.5) this.dir = Math.sign(vel);
    const base = Math.floor(pos), ahead = Math.max(3, Math.floor(this.keep / lights.length) - 3), step = Math.max(1, Math.round(Math.abs(vel) / 70)), list: number[] = [];
    for (let i = 0; i <= ahead; i++) for (const l of lights) { if (i < 2) list.push(l * 1000 + wrapF(base + i)); else list.push(l * 1000 + wrapF(base + (this.dir > 0 ? i : 1 - i) * (i > 3 ? step : 1))); }
    for (const l of lights) list.push(l * 1000 + wrapF(base - this.dir));
    for (const k of list) {
      if (this.decoding.size >= 4) break;
      const b = this.blobs[Math.floor(k / 1000)][k % 1000]; if (!b || this.pics.has(k) || this.decoding.has(k)) continue;
      this.decoding.add(k); createImageBitmap(b).then(p => { if (this.dead) p.close(); else this.pics.set(k, p); }).catch(() => {}).finally(() => this.decoding.delete(k));
    }
    if (this.pics.size > this.keep) {
      const keep = new Set(list), far = [...this.pics.keys()].filter(k => !keep.has(k)).sort((a, b) => ring(b % 1000, base) - ring(a % 1000, base));
      for (const k of far) { if (this.pics.size <= this.keep) break; this.pics.get(k)!.close(); this.pics.delete(k); }
    }
    if (this.flowBuf) {
      for (let i = -1; i <= 3; i++) { const f = wrapF(base + i * this.dir); if (this.flows.has(f)) continue; const s = this.flowAt[f]; this.flows.set(f, null as any); createImageBitmap(new Blob([this.flowBuf.slice(s, s + CFG.flow.sizes[f])], { type: 'image/webp' })).then(p => this.flows.set(f, p)).catch(() => this.flows.delete(f)); }
      if (this.flows.size > 24) for (const [f, p] of this.flows) { if (p && ring(f, base) > 8) { p.close(); this.flows.delete(f); } }
    }
  }
  pic(light: number, f: number) { return this.pics.get(light * 1000 + wrapF(f)) ?? null; }
  flow(f: number) { return this.flows.get(wrapF(f)) ?? null; }
  /** the nearest picture that can be shown right now */
  nearest(light: number, f: number) { for (let d = 0; d <= N / 2; d++) { if (this.pics.has(light * 1000 + wrapF(f + d))) return wrapF(f + d); if (this.pics.has(light * 1000 + wrapF(f - d))) return wrapF(f - d); } return -1; }
}
export const flowPeak = (f: number) => CFG.flow.peak[wrapF(f)];
