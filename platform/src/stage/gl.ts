/** The stage: one canvas on which every scene of the visit is drawn, and the wind between them. */
import { FILM, GRAINS_F, GRAINS_V, OUT, QUAD, STILL, TURN } from './shaders';
import { flowPeak, LAST, wrapF, type Turn } from './frames';

/** a picture's place on screen, in CSS pixels */
export interface View { x: number; y: number; w: number; h: number }
export interface Still { img: TexImageSource & { width: number; height: number }; depth: (TexImageSource & { width: number; height: number }) | null }
export type Scene =
  | { kind: 'turn'; view: View; pos: number; sun: number }
  | { kind: 'film'; view: View; video: HTMLVideoElement }
  | { kind: 'still'; view: View; still: Still; dolly: number; shift: [number, number]; eye: [number, number] };
export interface Frame { a: Scene; b: Scene | null; p: number; wind: [number, number]; seed: number; span: number; plain: boolean; time: number; vignette: number }
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
const DUSK: [number, number, number] = [0.118, 0.071, 0.122];   // --night

export class StageGL {
  private gl: WebGL2RenderingContext; private progs: Record<string, Prog> = {};
  private vao: WebGLVertexArrayObject; private fbo: { f: WebGLFramebuffer; t: WebGLTexture }[] = [];
  private turnTex = new Map<number, { t: WebGLTexture; used: number }>(); private flowTex = new Map<number, { t: WebGLTexture; used: number }>();
  private stills = new Map<Still, { t: WebGLTexture; d: WebGLTexture | null; used: number }>(); private film: WebGLTexture; private filmAt = new WeakMap<HTMLVideoElement, number>(); private filmOf: HTMLVideoElement | null = null; private blank: WebGLTexture;
  private W = 0; private H = 0; private k = 1; private n = 0; lost = false;
  constructor(private cv: HTMLCanvasElement, private turn: Turn, public maxPixels: number, private grains: number) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl2'); this.gl = gl;
    const make = (v: string, f: string): Prog => {
      const p = gl.createProgram()!; for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('stage shader: ' + gl.getAttachedShaders(p)!.map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p));
      const u: Prog['u'] = {}, c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < c; i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    this.progs = { turn: make(QUAD, TURN), film: make(QUAD, FILM), still: make(QUAD, STILL), out: make(QUAD, OUT), grains: make(GRAINS_V, GRAINS_F) };
    this.vao = gl.createVertexArray()!; this.film = this.tex(); this.blank = this.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([30, 18, 31, 255]));
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
  }
  private tex(mip = false) { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  resize(w: number, h: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), k = Math.min(dpr, Math.sqrt(this.maxPixels / Math.max(1, w * h))), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); this.k = W / w;
    if (W === this.W && H === this.H) return; this.W = this.cv.width = W; this.H = this.cv.height = H;
    const gl = this.gl; for (const q of this.fbo) { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t); }
    this.fbo = [0, 1].map(() => { const t = this.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, t }; });
  }
  private bind(unit: number, t: WebGLTexture, loc: WebGLUniformLocation | null | undefined) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); if (loc) gl.uniform1i(loc, unit); }
  private cached<K>(map: Map<K, { t: WebGLTexture; used: number }>, key: K, img: TexImageSource | null, cap: number) {
    const hit = map.get(key); if (hit) { hit.used = this.n; return hit.t; } if (!img) return null;
    const gl = this.gl; let t: WebGLTexture;
    if (map.size >= cap) { let old: K | null = null, u = Infinity; for (const [k, v] of map) if (v.used < u) { u = v.used; old = k; } t = map.get(old!)!.t; map.delete(old!); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); } else { gl.activeTexture(gl.TEXTURE7); t = this.tex(); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); map.set(key, { t, used: this.n }); return t;
  }
  private pic(l: number, f: number) { return this.cached(this.turnTex, l * 1000 + wrapF(f), this.turn.pic(l, f), 10); }
  /** put a photograph on the graphics card before it is needed */
  warm(s: Still) {
    const hit = this.stills.get(s); if (hit) { hit.used = this.n; return hit; }
    const gl = this.gl; if (this.stills.size >= 4) { let old: Still | null = null, u = Infinity; for (const [k, v] of this.stills) if (v.used < u) { u = v.used; old = k; } const o = this.stills.get(old!)!; gl.deleteTexture(o.t); if (o.d) gl.deleteTexture(o.d); this.stills.delete(old!); }
    gl.activeTexture(gl.TEXTURE7); const t = this.tex(true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.img); gl.generateMipmap(gl.TEXTURE_2D);
    let d: WebGLTexture | null = null; if (s.depth) { d = this.tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.depth); }
    const e = { t, d, used: this.n }; this.stills.set(s, e); return e;
  }
  /** true once this film has a picture to show */
  filmReady(v: HTMLVideoElement) { return v.readyState >= 2 && v.videoWidth > 0; }
  private scene(s: Scene, target: number): boolean {
    const gl = this.gl, P = this.progs[s.kind], k = this.k; let ok = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[target].f); gl.useProgram(P.p);
    gl.uniform4f(P.u.uView, s.view.x * k, s.view.y * k, s.view.w * k, s.view.h * k); gl.uniform2f(P.u.uRes, this.W, this.H); gl.uniform3f(P.u.uDusk, ...DUSK);
    const flat = s.kind === 'still', short = (s.view.y + s.view.h) * k < this.H - 1, bare = s.view.x > 0.5 || (s.view.x + s.view.w) * k < this.W - 0.5;   // where the picture ends inside the screen, dusk closes over its edge
    gl.uniform3f(P.u.uFade, flat ? 0.34 : 0.9, short ? (flat ? 0.0001 : 0.1) : 0.2, short ? (flat ? 0.17 : 0.1) : 0); gl.uniform1f(P.u.uSide, bare ? 1 : 0);
    if (s.kind === 'turn') {
      const f0 = Math.floor(s.pos), t = s.pos - f0, l = Math.min(LAST, Math.floor(s.sun)), mix = s.sun - l;
      const one = (light: number): [WebGLTexture, WebGLTexture, boolean] | null => {
        const a = this.pic(light, f0), b = this.pic(light, f0 + 1); if (a && b) return [a, b, true];
        const near = t < 0.5 ? a ?? b : b ?? a; if (near) return [near, near, false];
        const n = this.turn.nearest(light, f0), q = n >= 0 ? this.pic(light, n) : null; if (q) return [q, q, false];
        let best: WebGLTexture | null = null, dd = 40; for (const [key, v] of this.turnTex) if (Math.floor(key / 1000) === light) { const d = Math.abs((((key % 1000) - f0 + 360) % 240) - 120); if (d < dd) { dd = d; best = v.t; } } return best ? [best, best, false] : null;
      };
      let A = one(l), B = mix > 0.002 ? one(l + 1) : null; let m = mix;
      if (!A && B) { A = B; m = 0; } if (!A) { const day = one(0); if (day) A = day; else { ok = false; A = [this.blank, this.blank, false]; } } if (!B) m = 0;
      const fl = A[2] && (!B || B[2]) && t > 0.001 ? this.cached(this.flowTex, wrapF(f0), this.turn.flow(f0), 12) : null, pair = A[2] && fl;
      this.bind(0, A[0], P.u.uA0); this.bind(1, pair ? A[1] : t < 0.5 ? A[0] : A[1], P.u.uA1); this.bind(2, (B ?? A)[0], P.u.uB0); this.bind(3, pair ? (B ?? A)[1] : t < 0.5 ? (B ?? A)[0] : (B ?? A)[1], P.u.uB1);
      if (!pair && t >= 0.5) { this.bind(0, A[1], P.u.uA0); this.bind(2, (B ?? A)[1], P.u.uB0); }
      this.bind(4, fl ?? this.blank, P.u.uFlow); gl.uniform1f(P.u.uT, pair ? t : 0); gl.uniform1f(P.u.uPeak, pair ? flowPeak(f0) : 0); gl.uniform1f(P.u.uMix, m);
    } else if (s.kind === 'film') {
      const v = s.video; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.film); if (P.u.uA0) gl.uniform1i(P.u.uA0, 0);
      if (this.filmReady(v) && (this.filmOf !== v || this.filmAt.get(v) !== v.currentTime)) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); this.filmAt.set(v, v.currentTime); this.filmOf = v; }
    } else {
      const e = this.warm(s.still); this.bind(0, e.t, P.u.uA0); this.bind(1, e.d ?? this.blank, P.u.uDepth); gl.uniform1f(P.u.uHasDepth, e.d ? 1 : 0);
      gl.uniform1f(P.u.uDolly, s.dolly); gl.uniform2f(P.u.uShift, ...s.shift); gl.uniform2f(P.u.uEye, ...s.eye);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3); return ok;
  }
  render(f: Frame): boolean {
    if (this.lost || !this.W) return false; const gl = this.gl; this.n++;
    gl.bindVertexArray(this.vao); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.BLEND);
    const ok = this.scene(f.a, 0), two = f.b && f.p > 0; if (two) this.scene(f.b!, 1);
    const O = this.progs.out; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(O.p);
    this.bind(0, this.fbo[0].t, O.u.uA); this.bind(1, this.fbo[1].t, O.u.uB);
    gl.uniform2f(O.u.uRes, this.W, this.H); gl.uniform2f(O.u.uWind, ...f.wind); gl.uniform1f(O.u.uP, two ? f.p : 0); gl.uniform1f(O.u.uTime, f.time % 100); gl.uniform1f(O.u.uSeed, f.seed); gl.uniform1f(O.u.uPx, this.k); gl.uniform1f(O.u.uPlain, f.plain ? 1 : 0); gl.uniform1f(O.u.uVig, f.vignette);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (two && !f.plain) {
      const G = this.progs.grains; gl.useProgram(G.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.bind(0, this.fbo[0].t, G.u.uA);
      gl.uniform2f(G.u.uRes, this.W, this.H); gl.uniform2f(G.u.uWind, ...f.wind); gl.uniform1f(G.u.uP, f.p); gl.uniform1f(G.u.uSeed, f.seed); gl.uniform1f(G.u.uPx, this.k); gl.uniform1f(G.u.uSpan, f.span * 1.25);
      gl.drawArrays(gl.POINTS, 0, this.grains); gl.disable(gl.BLEND);
    }
    return ok;
  }
  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** the same scenes without a graphics card: plain pictures and cross-fades */
export class Stage2D {
  lost = false; private g: CanvasRenderingContext2D; private k = 1;
  constructor(private cv: HTMLCanvasElement, private turn: Turn) { this.g = cv.getContext('2d', { alpha: false })!; }
  resize(w: number, h: number) { this.k = Math.min(1.5, window.devicePixelRatio || 1); this.cv.width = Math.round(w * this.k); this.cv.height = Math.round(h * this.k); }
  warm() {} filmReady(v: HTMLVideoElement) { return v.readyState >= 2 && v.videoWidth > 0; } dispose() {}
  private put(s: Scene, o: number) {
    const { x, y, w, h } = s.view, k = this.k, g = this.g, d = (i: CanvasImageSource, a: number) => { g.globalAlpha = a; g.drawImage(i, x * k, y * k, w * k, h * k); };
    if (s.kind === 'turn') { const l = Math.floor(s.sun); for (const [q, a] of [[l, 1], [l + 1, s.sun - l]] as const) { if (a <= 0 || q > LAST) continue; const n = this.turn.nearest(q, Math.round(s.pos)), p = n >= 0 ? this.turn.pic(q, n) : null; if (p) d(p, a * o); else if (q === l) return false; } }
    else if (s.kind === 'film') { if (this.filmReady(s.video)) d(s.video, o); } else d(s.still.img as CanvasImageSource, o);
    return true;
  }
  render(f: Frame) { this.g.globalAlpha = 1; this.g.fillStyle = '#1e121f'; this.g.fillRect(0, 0, this.cv.width, this.cv.height); const ok = this.put(f.a, 1); if (f.b && f.p > 0) this.put(f.b, f.p); return ok; }
}
export type Stage = StageGL | Stage2D;
