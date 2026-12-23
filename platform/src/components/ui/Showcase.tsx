'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import { facts, flatName, levelLabel, money, roomName, t } from '@/i18n';
import { CURRENCY, ROOF_LEVEL, TYPES, unitId } from '@/config/showcase';
import { BEST, keyOf, LAND, MEDIA, PICKS, pickOf, planOf, roomsOf, SPAN, START, type Pick } from '@/config/journey';
import { LAST, LIGHTS, N, Turn, wrapF } from '@/stage/frames';
import { Stage2D, StageGL, type Scene, type Stage as Canvas, type Still, type View } from '@/stage/gl';
import { still, stillNow } from '@/stage/stills';
import { whatsappLink } from './links';
import { ambience, gustOf } from './ambience';

/**
 * The visit, as one camera that never cuts. It opens on a dune whose sand the wind lifts into the
 * tower; from then on sand is how every place gives way to the next.
 *   home   the tower, turned by hand through 360° and through the day
 *   turn   the tower comes round to the chosen residence
 *   dive   the camera pushes in on its floor
 *   model  the facade blows away: the residence as a model on the sand, its rooms marked
 *   tour   the rooms themselves, photographed, with depth the camera can move through
 *   end    the tower again at sunset, that residence alight
 *   out    the way back to the tower from anywhere
 * All of it is drawn on one canvas (src/stage); this component is the camera and the interface.
 */
type Stage = 'home' | 'turn' | 'dive' | 'model' | 'tour' | 'end' | 'out';
interface Photo { born: number; plan: string; room?: string; still: Still; leave?: { t0: number; x: number; y: number } }
type Shot = { kind: 'turn'; born: number } | { kind: 'film'; born: number } | ({ kind: 'plan' } & Photo) | ({ kind: 'room' } & Photo);
interface Change { to: Shot; t0: number; dur: number; wind: [number, number]; seed: number; half?: () => void; done?: () => void }
const IW = 1280, IH = 720, SEEN = 'k1-opening', MAX_ZOOM = 1.9, DWELL = 7, WAIT = 8;
const INTRO = { frames: 48, secs: 4.6, zoom: 1.45 };
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), out3 = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const sunAt = (u: number) => ({ x: 14 + 292 * u, y: 30 - 20 * Math.cos(Math.PI * u) });
const zoomed = (v: View, z: number, fx: number, fy: number, dx = 0, dy = 0): View => ({ x: fx + (v.x - fx) * z + dx, y: fy + (v.y - fy) * z + dy, w: v.w * z, h: v.h * z });
const cover = (w: number, h: number): View => { const s = Math.max(w / IW, h / IH); return { x: (w - IW * s) / 2, y: (h - IH * s) / 2, w: IW * s, h: IH * s }; };
const tall = (w: number, h: number) => w / h < 0.9;

export function Showcase() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), panel = useStore(s => s.panel), set = useStore(s => s.set);
  const [stage, setStageState] = useState<Stage>('home'), [hover, setHover] = useState<Pick | null>(null), [pick, setPick] = useState<Pick | null>(null);
  const [fi, setFi] = useState(START), [moving, setMoving] = useState(false), [zones, setZones] = useState<Record<string, number[][][][]> | null>(null);
  const [opened, setOpened] = useState(false), [opening, setOpening] = useState(false), [sound, setSound] = useState(false), [byTouch, setByTouch] = useState(false);
  const [size, setSize] = useState({ w: 1280, h: 720 }), [room, setRoom] = useState(-1), [playing, setPlaying] = useState(true), [hot, setHot] = useState(-1), [waiting, setWaiting] = useState(false);
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), film = useRef<HTMLVideoElement>(null), film0 = useRef<HTMLVideoElement>(null);
  const zoneG = useRef<SVGGElement>(null), cardEl = useRef<HTMLDivElement>(null), spotsEl = useRef<HTMLDivElement>(null), sunEl = useRef<SVGGElement>(null), sunIn = useRef<HTMLInputElement>(null), barEl = useRef<HTMLElement>(null);
  const gl = useRef<Canvas | null>(null), turn = useRef<Turn | null>(null), touch = useRef(false), soundOn = useRef(false);
  /** the camera and everything it is doing; read and written every frame, outside React */
  const c = useRef({
    stage: 'home' as Stage, W: 1280, H: 720, rtl: false, calm: false, panel: false, hovering: false, hold: false, auto: true,
    pos: START as number, vel: 0, lastMove: 0, drag: null as null | { x: number; y: number; pos: number; to: number; moved: boolean; pan: number; look: number }, suppressClick: false,
    turn: null as null | { from: number; to: number; t0: number; dur: number; done: () => void },
    intro: null as null | { t0: number }, introDone: false, opening: false, landed: false,
    frame: 0, frameTw: null as null | { from: number; to: number; t0: number; dur: number },
    z: INTRO.zoom, zt: 1, fx: 0, fy: 0, x: 0, y: 0, mx: 0, my: 0, sx: 0, sy: 0, home: null as null | { ix: number; iy: number; k: number },
    sun: 0, sunTo: 0, sunFrom: 0, sunAuto: true, sunPh: 0,
    cur: { kind: 'turn', born: 0 } as Shot, change: null as Change | null, count: 0, roomAge: 0, pan: 0.5, panTo: null as number | null, look: 0, heldUntil: 0, back: 0,
    card: null as null | { x: number; y: number; side: 'l' | 'r' }, pick: null as Pick | null, room: -1, token: 0, seed: 1, watching: false, zones: null as Record<string, number[][][][]> | null
  }).current;
  const setStage = (s: Stage) => { c.stage = s; setStageState(s); };
  c.panel = !!panel; c.hovering = !!hover || hot >= 0; c.rtl = lang === 'ar'; c.auto = playing;

  /* ---------- arriving: the opening film, or straight to the tower ---------- */
  useEffect(() => {
    touch.current = window.matchMedia('(hover: none)').matches;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { c.hold = c.introDone = c.calm = true; c.z = 1; setPlaying(false); return; }
    let seen = false; try { seen = !!sessionStorage.getItem(SEEN); sessionStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
    if (seen || (navigator as any).connection?.saveData) return;
    c.opening = true; c.z = 1; c.pos = LAND; c.frame = 1; setOpening(true);
  }, []);
  const endOpening = () => {
    if (!c.opening) return;
    c.opening = false; c.landed = true; c.pos = LAND; c.intro = { t0: performance.now() }; frameTo(0, 3.2);
    if (turn.current) { turn.current.paused = false; turn.current.pump(); }
    setOpened(true); setOpening(false); setTimeout(() => film0.current?.pause(), 900);
  };
  useEffect(() => {
    if (!opening) return; const v = film0.current; if (!v) { endOpening(); return; }
    v.src = MEDIA.opening; v.play().catch(endOpening);
    const slow = setTimeout(() => { if (v.currentTime < 0.05) endOpening(); }, 7000), key = (e: KeyboardEvent) => { if (e.key === 'Escape') endOpening(); };
    window.addEventListener('keydown', key); return () => { clearTimeout(slow); window.removeEventListener('keydown', key); };
  }, [opening]);
  const toggleSound = () => { const on = !soundOn.current; soundOn.current = on; setSound(on); if (film0.current) film0.current.muted = !on; ambience(on ? 1 : 0, c.sun); };
  const setSun = (v: number) => { c.sunAuto = false; c.sunTo = v; c.lastMove = performance.now(); for (let l = 1; l <= Math.ceil(v); l++) turn.current?.want(l); };
  const frameTo = (to: number, dur: number) => { c.frameTw = { from: c.frame, to, t0: performance.now(), dur }; };

  /* ---------- where each scene's picture lies on the screen ---------- */
  const views = {
    /** at rest: beside the text on a wide screen, whole and above it on a phone */
    home(): View {
      const { W, H } = c, v = cover(W, H);
      if (!tall(W, H)) { const k = 1.065, w = v.w * k, h = v.h * k, over = (w - W) / 2; return { x: -over + Math.min(over, W * 0.036) * (c.rtl ? -1 : 1), y: v.y - (h - v.h) * 0.12, w, h }; }
      const w = Math.min(v.w, W * 2.46), h = (w * IH) / IW; return { x: (W - w) / 2, y: h < H ? Math.min(58, (H - h) / 2) : (H - h) / 2, w, h };
    },
    tower(): View { const a = views.home(), b = cover(c.W, c.H), k = c.frame; return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k), h: mix(a.h, b.h, k) }; },
    plan(key: string): View {
      const { W, H } = c, [a, b] = SPAN[key];
      if (!tall(W, H)) { const v = cover(W, H), room = Math.max(0, Math.min(0.075, 0.965 - b, 0.965 - (1 - a))); return { ...v, x: v.x + v.w * room * (c.rtl ? -1 : 1) }; }
      const w = (W * 0.95) / (b - a), h = (w * IH) / IW; return { x: W / 2 - w * ((a + b) / 2), y: Math.max(64, H * 0.342 - h / 2), w, h };
    },
    room(): View {
      const { W, H } = c; if (!tall(W, H)) return cover(W, H);
      const h = Math.min(H * 0.64, (W * 2.6 * IH) / IW), w = (h * IW) / IH; return { x: -(w - W) * c.pan, y: 0, w, h };
    }
  };
  /** the camera drifts a little with the pointer; the margin keeps the picture's edge out of sight */
  const margin = () => (c.calm ? { d: 0, z: 1 } : { d: 11, z: 1 + 22 / Math.max(320, Math.min(c.W, c.H)) });
  const sceneOf = (s: Shot, now: number): Scene => {
    const { W, H } = c, age = (now - s.born) / 1000, m = margin(), dx = -c.sx * m.d, dy = -c.sy * m.d * 0.7;
    if (s.kind === 'turn') {
      const back = c.back ? 1 + 0.55 * (1 - out3((now - c.back) / 2600)) : 1; let v = zoomed(views.tower(), c.z * m.z * back, W / 2, H / 2, c.x + dx, c.y + dy);
      if (c.home) { const k = c.home.k, px = v.x + (c.home.ix / IW) * v.w, py = v.y + (c.home.iy / IH) * v.h; v = zoomed(v, 1 + 0.32 * k, px, py); }
      return { kind: 'turn', view: v, pos: c.pos, sun: c.sun };
    }
    if (s.kind === 'film') return { kind: 'film', video: film.current!, view: zoomed(cover(W, H), m.z * (1 + 0.012 * age + 0.03 * Math.max(0, age - 1.2) ** 2), W / 2, H / 2, dx, dy) };
    const gone = s.leave ? clamp((now - s.leave.t0) / 1500) : 0, go = gone * gone;
    if (s.kind === 'plan') {
      let v = zoomed(views.plan(s.plan), m.z * (1 + 0.2 * (1 - out3(age / 2.6)) + (c.calm ? 0 : 0.035 * (1 - Math.exp(-age / 9)))), W / 2, H * 0.45, dx * 1.4, dy * 1.4);
      if (s.leave) { const px = v.x + s.leave.x * v.w, py = v.y + s.leave.y * v.h; v = zoomed(v, 1 + 2.1 * go, px, py, (W / 2 - px) * go * 0.7, (H * 0.42 - py) * go * 0.7); }
      return { kind: 'still', still: s.still, view: v, dolly: c.calm ? 0 : 0.05 * (1 - Math.exp(-age / 6)), shift: [(c.sx + c.look * 1.6) * 0.022, c.sy * 0.014], eye: [0.5, 0.5] };
    }
    const settle = 1 - out3(age / 2.4), t = tall(W, H);
    return { kind: 'still', still: s.still, view: zoomed(views.room(), m.z * (1 + 0.07 * settle + 0.5 * go), W / 2, H * (t ? 0.3 : 0.52), dx, dy), dolly: c.calm ? 0 : 0.03 + 0.15 * (1 - Math.exp(-age / 9)) + 0.55 * go, shift: [(c.sx + c.look * 2.2) * (t ? 0.02 : 0.03), c.sy * 0.018], eye: [0.5, 0.5] };
  };

  /** the wind takes the present scene away and leaves `to` */
  const blow = (to: Shot, o: { dur?: number; half?: () => void; done?: () => void } = {}) => {
    if (c.change) { c.change.half?.(); c.cur = c.change.to; c.change.done?.(); c.change = null; }
    const side = c.rtl ? -1 : 1, dur = c.calm ? 0.5 : o.dur ?? 1.75; c.seed = (c.seed * 1.7 + 3.1) % 23;
    c.change = { to, t0: performance.now(), dur, wind: [0.94 * side, 0.34], seed: c.seed, half: o.half, done: o.done }; if (!c.calm) gustOf(dur);
  };

  /* ---------- the stage itself ---------- */
  useEffect(() => {
    const el = box.current!, cv = canvas.current!, small = Math.min(window.innerWidth, window.innerHeight) < 700, slow = (navigator as any).connection?.saveData || /2g|3g/.test((navigator as any).connection?.effectiveType || '');
    const T = new Turn(small ? 14 : 26, slow ? 3 : 6, !slow, small ? 'turn-s' : 'turn'); turn.current = T; if (c.opening) { T.paused = true; setTimeout(() => { T.paused = false; T.pump(); }, 2200); } T.start(c.pos);
    const draw = () => new StageGL(cv, T, small ? 1.7e6 : 3.4e6, small ? 26000 : 60000);
    let S: Canvas; try { S = draw(); } catch (e) { if (!/webgl2/.test(String(e))) console.error(e); const plain = cv.cloneNode() as HTMLCanvasElement; cv.replaceWith(plain); canvas.current = plain; S = new Stage2D(plain, T); }
    gl.current = S;
    const measure = () => { c.W = el.clientWidth || 1; c.H = el.clientHeight || 1; S.resize(c.W, c.H); setSize({ w: c.W, h: c.H }); }; measure();
    const again = () => { try { S = gl.current = draw(); measure(); } catch (e) { console.error(e); } }; cv.addEventListener('webglcontextrestored', again);   // a phone may take the graphics away while the visitor is in another app
    const ro = new ResizeObserver(measure); ro.observe(el);
    let alive = true; fetch(MEDIA.zones).then(r => r.json()).then(z => { if (alive) { c.zones = z.zones; setZones(z.zones); } }).catch(() => {});
    let raf = 0, last = performance.now(), lastFi = -1, first = false, seen = 0, slowMs = 0, slowN = 0, lastSun = -1; const born = last;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick); const gap = now - last, dt = Math.min(0.05, gap / 1000), real = Math.min(0.5, gap / 1000); last = now;   // real: the clock the visit runs on, however slow the device
      if (c.panel && first && !c.change && c.stage !== 'turn' && c.stage !== 'dive' && ++seen % 6) return;   // behind an open sheet the picture only idles
      /* the first pictures are in: raise the curtain */
      if (!first && !c.opening && (T.nearest(0, Math.round(c.pos)) >= 0) && (T.count(0) >= 14 || now - born > 4000)) {
        first = true; setOpened(true); if (!c.introDone && !c.intro && !c.landed && c.stage === 'home') { c.intro = { t0: now }; }
      }
      /* the turn */
      const before = c.pos; let introZ = 0;
      if (c.intro) { const u = Math.min(1, (now - c.intro.t0) / (INTRO.secs * 1000)), e = c.landed ? ease(u) : 1 - Math.pow(1 - u, 3.2); c.pos = START - INTRO.frames * (1 - e); introZ = c.landed ? 0 : (INTRO.zoom - 1) * (1 - e); c.lastMove = now; if (u >= 1) { c.intro = null; c.introDone = true; } }
      if (c.turn) { const u = Math.min(1, (now - c.turn.t0) / (c.turn.dur * 1000)); c.pos = mix(c.turn.from, c.turn.to, ease(u)); if (u >= 1) { const done = c.turn.done; c.pos = c.turn.to; c.turn = null; done(); } }
      else if (c.drag?.moved && c.stage === 'home') { const step = (c.drag.to - c.pos) * (1 - Math.exp(-dt * 18)); c.pos += step; if (dt > 0) c.vel += (clamp(step / dt, -150, 150) - c.vel) * 0.35; }   // the tower glides after the finger, and leaves it at the speed it was turning
      else if (c.stage === 'home' && !c.drag && !c.intro) { if (Math.abs(c.vel) > 0.05) { c.pos += c.vel * dt; c.vel *= Math.pow(0.04, dt); } else if (!c.hovering && !c.hold && !c.panel && !c.opening && now - c.lastMove > 2500) c.pos += dt * 2.6; }
      const v = dt > 0 ? (c.pos - before) / dt : 0;
      /* the sun: where the visitor puts it; the approach films are shot by day, and the visit ends at sunset */
      if (c.stage === 'home' || c.stage === 'end') {
        if (c.stage === 'home' && c.sunAuto && !c.hold && !c.hovering && !c.drag && !c.intro && now - c.lastMove > 6000 && T.count(1) === N && T.count(LAST) === N) { c.sunPh += dt / 9; c.sunTo = (LAST / 2) * (1 - Math.cos(c.sunPh)); }
        const d = c.sunTo - c.sun; c.sun = Math.abs(d) < 0.002 ? c.sunTo : c.sun + d * (1 - Math.exp(-dt * 3.2)); c.sunFrom = c.sun;
      } else if (c.turn) c.sun = c.sunFrom * (1 - ease(Math.min(1, ((now - c.turn.t0) / (c.turn.dur * 1000)) * 1.1)));
      if (first && !touch.current && T.count(0) === N && !slow) for (let l = 1; l <= LAST; l++) T.want(l);
      if (c.sun !== lastSun) { lastSun = c.sun; const u = LAST ? c.sun / LAST : 0, at = sunAt(u); sunEl.current?.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`); if (sunIn.current && document.activeElement !== sunIn.current) sunIn.current.value = String(c.sun); if (soundOn.current) ambience(1, c.sun); }
      /* the camera */
      if (c.frameTw) { const u = clamp((now - c.frameTw.t0) / (c.frameTw.dur * 1000)); c.frame = mix(c.frameTw.from, c.frameTw.to, ease(u)); if (u >= 1) c.frameTw = null; }
      const live = c.stage === 'home', k = 1 - Math.exp(-dt * 2.8); if (c.intro) c.z = 1 + introZ; else c.z += ((live ? c.zt : 1) - c.z) * k;
      c.sx += (c.mx - c.sx) * (1 - Math.exp(-dt * 3)); c.sy += (c.my - c.sy) * (1 - Math.exp(-dt * 3)); c.x += ((live ? c.fx * (c.zt - 1) : 0) - c.x) * k; c.y += ((live ? c.fy * (c.zt - 1) : 0) - c.y) * k;
      if (!c.drag) c.look *= Math.pow(0.12, dt);
      if (c.home) c.home.k += ((c.stage === 'end' ? 1 : 0) - c.home.k) * (1 - Math.exp(-dt * 1.5)); if (c.home && c.stage !== 'end' && c.home.k < 0.004) c.home = null;
      /* the visit moves on by itself unless the visitor holds it */
      const quiet = !c.panel && !c.change && c.auto && !c.drag && now > c.heldUntil && !document.hidden;
      if (c.stage === 'model') { if (quiet && !c.hovering) c.count += real; barEl.current?.style.setProperty('--p', clamp(c.count / WAIT).toFixed(4)); if (c.count >= WAIT) enterRoom(0); }
      if (c.stage === 'tour') {
        if (quiet) c.roomAge += real; barEl.current?.style.setProperty('--p', clamp(c.roomAge / DWELL).toFixed(4));
        if (c.panTo !== null && !c.drag) c.pan += (c.panTo - c.pan) * (1 - Math.exp(-dt * 0.42)); if (c.roomAge >= DWELL) nextRoom();
      }
      if (c.cur.kind === 'film') watchFilm();
      /* draw */
      T.prepare(c.pos, v || (c.intro || live ? 1 : 0), c.sun > 0.002 ? [Math.floor(c.sun), Math.min(LAST, Math.floor(c.sun) + 1)].filter((l, i, a) => a.indexOf(l) === i) : c.stage === 'tour' && T.has(1, c.pos) ? [0, 1] : [0]);
      let p = 0; const ch = c.change; if (ch) { p = clamp((now - ch.t0) / (ch.dur * 1000)); if (p >= 0.5 && ch.half) { ch.half(); ch.half = undefined; } if (p >= 1) { c.cur = ch.to; c.change = null; ch.done?.(); p = 0; } }
      const nx = c.change?.to, a = sceneOf(c.cur, now), b = nx ? sceneOf(nx, now) : null; S.render({ a, b, p: nx ? p : 0, wind: ch?.wind ?? [1, 0], seed: ch?.seed ?? 0, span: ch?.dur ?? 1, plain: c.calm, time: now / 1000, vignette: 0.42 });
      /* what is pinned to the picture follows it */
      if (a.kind === 'turn') {
        zoneG.current?.setAttribute('transform', `translate(${a.view.x.toFixed(2)} ${a.view.y.toFixed(2)}) scale(${(a.view.w / IW).toFixed(5)})`);
        if (cardEl.current && c.card) { cardEl.current.style.left = `${a.view.x + (c.card.x / IW) * a.view.w}px`; cardEl.current.style.top = `${clamp(a.view.y + (c.card.y / IH) * a.view.h, 150, c.H - 130)}px`; }
      }
      const on = nx?.kind === 'plan' ? b!.view : c.cur.kind === 'plan' ? a.view : null;
      if (on && spotsEl.current) for (const e of spotsEl.current.children as unknown as HTMLElement[]) { const x = on.x + +e.dataset.x! * on.w; e.style.transform = `translate(${x.toFixed(1)}px, ${(on.y + +e.dataset.y! * on.h).toFixed(1)}px)`; e.classList.toggle('flip', x > c.W - 128); }
      const f = wrapF(Math.round(c.pos)), mv = !!c.turn || !!c.intro || !!(c.drag?.moved) || Math.abs(c.vel) > 2; if (!mv && f !== lastFi) { lastFi = f; setFi(f); } setMoving(q => (q !== mv ? mv : q));
      /* a slower graphics card gets a lighter picture, not a slower one */
      if (S instanceof StageGL && first && gap < 400) { slowMs += gap; if (++slowN === 50) { if (slowMs / 50 > 27 && S.maxPixels > 5e5) { S.maxPixels = Math.max(5e5, Math.min(S.maxPixels, c.W * c.H * Math.min(2, devicePixelRatio) ** 2) * 0.62); S.resize(c.W, c.H); } slowMs = slowN = 0; } }
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); cv.removeEventListener('webglcontextrestored', again); T.stop(); };
  }, []);

  /* ---------- choosing a residence ---------- */
  const prime = (p: Pick) => { const v = film.current, src = MEDIA.enter(p); if (v && !v.src.endsWith(src)) { v.src = src; v.preload = 'auto'; v.load(); } };
  const loadPlan = (k: string) => still(MEDIA.plan(k), MEDIA.planDepth(k)), loadRoom = (k: string, r: string) => still(MEDIA.room(k, r), MEDIA.roomDepth(k, r));
  const soon = (q: Promise<Still>) => { q.then(s => { if (!c.change) gl.current?.warm(s); }).catch(() => {}); };
  const enter = (p: Pick) => { if (c.stage !== 'home' || c.drag?.moved || c.opening) return; setHover(p); prime(p); loadPlan(planOf(p)).catch(() => {}); };
  const leave = () => { if (!touch.current) setHover(null); };
  const start = (p: Pick) => { if (c.opening) endOpening(); if (c.stage === 'home') begin(p); else flyOut(() => begin(p)); };
  const begin = (p: Pick) => {
    const plan = planOf(p); c.token++; c.intro = null; c.introDone = true; c.zt = 1; c.pick = p; c.card = null; c.room = -1; c.count = 0;
    setPick(p); setHover(null); setByTouch(false); setRoom(-1); setHot(-1); setWaiting(false);
    prime(p); const rooms = roomsOf(plan); loadPlan(plan).then(() => loadRoom(plan, rooms[0].id)).catch(() => {});
    const target = BEST[keyOf(p)] ?? 0, d = ((((target - c.pos) % N) + N + N / 2) % N) - N / 2; c.vel = 0; c.drag = null; setStage('turn');
    const dur = c.calm ? 0.01 : Math.max(c.sun > 0.2 ? 1.6 : 0, Math.min(2.2, 0.55 + (Math.abs(d) / N) * 3.4)); frameTo(1, dur); c.sunFrom = c.sun; c.sunTo = 0;
    c.turn = { from: c.pos, to: c.pos + d, t0: performance.now(), dur, done: () => { c.pos = target; c.sun = 0; dive(plan); } };
  };
  const dive = (plan: string) => {
    setStage('dive'); const token = c.token, v = film.current;
    if (!v || c.calm) { toPlan(plan); return; }
    let on = false; const show = () => { if (on || token !== c.token || c.stage !== 'dive') return; if (!gl.current?.filmReady(v) || v.currentTime <= 0) { requestAnimationFrame(show); return; } on = true; c.cur = { kind: 'film', born: performance.now() }; };
    v.currentTime = 0; v.play().then(show).catch(() => { if (token === c.token && c.stage === 'dive') toPlan(plan); });
    setTimeout(() => { if (!on && token === c.token && c.stage === 'dive') toPlan(plan); }, 3500);   // a slow connection goes straight to the model
  };
  const watchFilm = () => { const v = film.current!; if (c.stage !== 'dive' || c.change || c.watching) return; if (v.currentTime >= 0.95 || v.ended) toPlan(planOf(c.pick!)); };
  /** the facade blows away and the residence stands on the sand */
  const toPlan = (plan: string) => {
    if (c.change?.to.kind === 'plan') return; const s = stillNow(MEDIA.plan(plan)), token = c.token;
    if (!s) { if (!c.watching) { c.watching = true; const w = setTimeout(() => setWaiting(true), 1200); loadPlan(plan).catch(() => null).then(x => { clearTimeout(w); setWaiting(false); c.watching = false; if (token === c.token && c.stage === 'dive') { if (x) toPlan(plan); else flyOut(); } }); } return; }
    const born = performance.now(); c.count = 0; c.look = 0; c.sun = 0;
    blow({ kind: 'plan', born, plan, still: s }, { dur: 1.9, half: () => { if (token === c.token) setStage('model'); }, done: () => { film.current?.pause(); if (c.pick) { const r = roomsOf(plan); soon(loadRoom(plan, r[0].id)); } } });
  };

  /* ---------- the rooms ---------- */
  const enterRoom = async (i: number) => {
    const p = c.pick; if (!p || !['model', 'tour', 'end'].includes(c.stage) || (c.stage === 'tour' && i === c.room)) return; const plan = planOf(p), rooms = roomsOf(plan), r = rooms[i]; if (!r) return;
    const token = ++c.token, url = MEDIA.room(plan, r.id); c.room = i; setRoom(i); setHot(-1); c.count = 0; c.roomAge = 0; setStage('tour'); let s = stillNow(url);
    if (!s) { const w = setTimeout(() => token === c.token && setWaiting(true), 500); s = await loadRoom(plan, r.id).catch(() => null); clearTimeout(w); setWaiting(false); if (token !== c.token) return; if (!s) { flyOut(); return; } }
    if (c.cur.kind === 'plan' && !c.change) c.cur.leave = { t0: performance.now(), x: r.spot[0], y: r.spot[1] }; else if (c.cur.kind === 'room') c.cur.leave = { t0: performance.now(), x: 0.5, y: 0.5 };
    const still_ = s, go = () => {
      if (token !== c.token) return; const t = tall(c.W, c.H), from = i % 2 ? 0.8 : 0.2; if (t && c.cur.kind !== 'room') { c.pan = from; }
      blow({ kind: 'room', born: performance.now(), plan, room: r.id, still: still_ }, { dur: 1.6, half: () => { c.pan = from; c.panTo = c.calm ? 0.5 : 1 - from; }, done: () => { const n = rooms[i + 1]; if (n) soon(loadRoom(plan, n.id)); else if (turn.current) { turn.current.pos = c.pos; } if (turn.current && LAST > 0) { turn.current.urgent = 1; turn.current.want(1); } } });
    };
    if (c.cur.kind === 'plan' && !c.calm) setTimeout(go, 330); else go();
  };
  const nextRoom = () => { const p = c.pick; if (!p) return; if (c.room + 1 < roomsOf(planOf(p)).length) enterRoom(c.room + 1); else finish(); };
  /** the visit ends where it began, at sunset, with the residence alight on the tower */
  const finish = () => {
    const p = c.pick; if (!p || c.stage === 'end') return; c.token++; const f = BEST[keyOf(p)] ?? 0; c.pos = f; c.vel = 0; c.frame = 0; c.frameTw = null; c.z = 1; c.zt = 1; setFi(f);
    const lit = LAST > 0 && !!turn.current?.has(1, f); c.sun = c.sunTo = lit ? 1 : 0; c.back = performance.now(); const q = (c.zones?.[keyOf(p)]?.[f] ?? []).flat();
    c.home = q.length ? { ix: q.reduce((s, v) => s + v[0], 0) / q.length, iy: q.reduce((s, v) => s + v[1], 0) / q.length, k: 0 } : null;
    if (c.cur.kind === 'room') c.cur.leave = { t0: performance.now(), x: 0.5, y: 0.5 }; setStage('end'); setWaiting(false); blow({ kind: 'turn', born: performance.now() }, { dur: 2 });
  };

  /* ---------- back to the tower ---------- */
  const flyOut = (then: (() => void) | null = null) => {
    if (c.stage === 'home') { then?.(); return; } const token = ++c.token; setWaiting(false); setRoom(-1); setHot(-1);
    const land = () => { if (token !== c.token) return; c.lastMove = performance.now(); setHover(null); setStage('home'); if (then) then(); else { setPick(null); c.pick = null; } };
    if (c.stage === 'turn' || c.stage === 'end' || (c.cur.kind === 'turn' && !c.change)) { c.turn = null; if (!then) frameTo(0, 1.6); land(); return; }
    film.current?.pause(); if (c.pick) c.pos = BEST[keyOf(c.pick)] ?? c.pos; c.vel = 0; c.sun = c.sunTo = 0; c.home = null; c.frameTw = null; c.frame = then ? 1 : 0; c.back = performance.now(); c.z = 1; setFi(wrapF(c.pos)); setStage('out');
    blow({ kind: 'turn', born: performance.now() }, { dur: then ? 1.4 : 1.7, done: land });
  };
  const home = () => flyOut();
  const following = () => { const i = pick ? PICKS.findIndex(q => keyOf(q) === keyOf(pick)) : -1; return PICKS[(i + 1) % PICKS.length]; };

  /* ---------- hands ---------- */
  const onDown = (e: React.PointerEvent) => {
    if (c.opening || !e.isPrimary || !['home', 'model', 'tour'].includes(c.stage) || (e.target as Element).closest('.ui')) return;
    if (e.pointerType !== 'mouse') touch.current = true; if (c.intro) { c.intro = null; c.introDone = true; if (c.frame > 0) frameTo(0, 0.8); }   // the visitor takes the camera
    c.drag = { x: e.clientX, y: e.clientY, pos: c.pos, to: c.pos, moved: false, pan: c.pan, look: c.look }; if (c.stage === 'home') c.vel = 0; c.lastMove = performance.now();
  };
  const onMove = (e: React.PointerEvent) => {
    c.lastMove = performance.now(); if (e.pointerType === 'mouse') { c.mx = (e.clientX / c.W) * 2 - 1; c.my = (e.clientY / c.H) * 2 - 1; }
    const d = c.drag; if (!d || !e.isPrimary) return; const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) { d.moved = true; d.x = e.clientX; setHover(null); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); return; }
    if (!d.moved) return;
    if (c.stage === 'home') d.to = d.pos - dx * (N / Math.max(600, c.W * 1.25));
    else { c.heldUntil = performance.now() + 5000; c.look = clamp(d.look - (dx / c.W) * 1.6, -1, 1); if (c.stage === 'tour' && tall(c.W, c.H)) { const v = views.room(); c.panTo = null; c.pan = clamp(d.pan - dx / Math.max(1, v.w - c.W), -0.04, 1.04); } }
  };
  const onUp = (e: React.PointerEvent) => {
    const d = c.drag; if (d?.moved) { c.suppressClick = true; setTimeout(() => (c.suppressClick = false), 50); if (c.stage === 'tour') { const dx = e.clientX - d.x, far = Math.abs(dx) > c.W * 0.3, t = tall(c.W, c.H); if (far && (!t || (dx < 0 ? c.pan >= 1 && d.pan > 0.93 : c.pan <= 0 && d.pan < 0.07))) { if (dx < 0) nextRoom(); else if (c.room > 0) enterRoom(c.room - 1); } c.pan = clamp(c.pan); } } else if (c.stage === 'home') c.vel = 0; c.drag = null;
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useStore.getState().panel || /INPUT|SELECT|TEXTAREA/.test((e.target as Element)?.tagName ?? '')) return; const left = e.key === 'ArrowLeft', right = e.key === 'ArrowRight';
      if (e.key === 'Escape' && c.stage !== 'home') flyOut();
      if (c.stage === 'home' && (left || right)) { c.vel = (left ? 1 : -1) * 40; c.lastMove = performance.now(); }
      if (c.stage === 'tour' && (left || right)) { if (left === c.rtl) nextRoom(); else if (c.room > 0) enterRoom(c.room - 1); }
      if (c.stage === 'model' && (left || right || e.key === 'Enter') && !(e.target as Element)?.closest?.('button,a')) enterRoom(0);
    };
    const onWheel = (e: WheelEvent) => {
      if (c.stage !== 'home' || c.opening || useStore.getState().panel) return; e.preventDefault(); c.lastMove = performance.now();
      if (e.deltaY < 0) { c.fx = c.W / 2 - e.clientX; c.fy = c.H / 2 - e.clientY; } c.zt = clamp(c.zt * Math.exp(-e.deltaY * 0.0012), 1, MAX_ZOOM);
    };
    const el = box.current!; window.addEventListener('keydown', onKey); el.addEventListener('wheel', onWheel, { passive: false });
    return () => { window.removeEventListener('keydown', onKey); el.removeEventListener('wheel', onWheel); };
  }, []);
  const press = (p: Pick, e: React.PointerEvent) => { (e.currentTarget as any).__on = e.pointerType === 'mouse' || (!!hover && keyOf(hover) === keyOf(p)); if (e.pointerType !== 'mouse') touch.current = true; };
  const click = (p: Pick, e: React.MouseEvent) => { if (c.stage !== 'home' || c.suppressClick) return; if (touch.current && !(e.currentTarget as any).__on) { enter(p); setByTouch(true); return; } start(p); };

  /* the residences list (and tests) can open a residence directly */
  useEffect(() => {
    (window as any).__showcase = {
      start, home, enterRoom, finish, stage: () => c.stage, pos: () => c.pos, room: () => c.room, zoom: () => c.z, sun: () => c.sun, changing: () => !!c.change, lightsLoaded: () => LIGHTS.every((_, l) => turn.current!.count(l) === N), loaded: () => turn.current!.count(0), kind: () => (gl.current instanceof StageGL ? 'webgl' : '2d'),
      setPos: (f: number) => { c.pos = f; c.vel = 0; c.intro = null; c.introDone = true; c.frame = 0; c.frameTw = null; c.z = 1; }, hold: (on: boolean) => { c.hold = on; }, pause: (on: boolean) => setPlaying(!on),
      /** mean brightness of what is on screen, measured on a freshly drawn frame */
      light: () => new Promise<number>(res => requestAnimationFrame(now => { gl.current!.render({ a: sceneOf(c.cur, now), b: null, p: 0, wind: [1, 0], seed: 0, span: 1, plain: true, time: 0, vignette: 0 }); const k = document.createElement('canvas'); k.width = 64; k.height = 36; const g = k.getContext('2d')!; g.drawImage(canvas.current!, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; res(s / (64 * 36 * 3)); }))
    };
  });
  const openRef = useStore(s => s.selected);
  useEffect(() => { if (!openRef) return; set({ selected: null }); const p = pickOf(openRef); if (p) start(p); }, [openRef]);

  /* ---------- words ---------- */
  const unitOf = (p: Pick | null) => (p?.kind === 'unit' ? units.find(q => q.id === unitId(p.level, p.type)) : undefined);
  const factsOf = (p: Pick | null) => (p?.kind === 'unit' ? facts(lang, TYPES[p.type]) : []);
  const title = (p: Pick) => (p.kind === 'roof' ? t(lang, 'roofGarden') : p.kind === 'amenity' ? t(lang, 'amenityTitle') : flatName(lang, TYPES[p.type].flat));
  const where = (p: Pick) => (p.kind === 'unit' ? levelLabel(lang, p.level, ROOF_LEVEL) : p.kind === 'roof' ? t(lang, 'roof') : levelLabel(lang, 1, ROOF_LEVEL));
  const u = unitOf(pick), hu = unitOf(hover), rooms = useMemo(() => (pick ? roomsOf(planOf(pick)) : []), [pick]);
  const price = (q?: typeof u) => (q ? (q.status === 'sold' ? t(lang, 'sold') : money(lang, q.price, CURRENCY)) : '');
  const polysOf = (p: Pick) => zones?.[keyOf(p)]?.[fi] ?? [];
  if (hover && stage === 'home') { const q = polysOf(hover).flat(); if (q.length) { const xs = q.map(v => v[0]), ys = q.map(v => v[1]), v = views.home(), right = v.x + (Math.max(...xs) / IW) * v.w; const side = right + 370 < size.w ? 'r' : 'l'; c.card = { x: side === 'r' ? Math.max(...xs) : Math.min(...xs), y: (Math.min(...ys) + Math.max(...ys)) / 2, side }; } else c.card = null; } else c.card = null;
  const ask = t(lang, u?.status === 'reserved' ? 'contact' : 'reserve'), reserve = () => set({ panel: 'booking', bookingUnit: u?.id ?? null });
  const wa = whatsappLink(lang, u ? `${u.id} (${flatName(lang, u.flat)})` : undefined);
  const saved = !!u && favorites.includes(u.id), compared = !!u && compare.includes(u.id);

  return (
    <section ref={box} className={`show stage-${stage} ${hover ? 'has-hover' : ''} ${moving ? 'moving' : ''} ${opening ? 'opening' : ''}`} data-testid="showcase" data-stage={stage}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}>
      <canvas ref={canvas} className="stage" data-testid="orbit" role="img" aria-label={t(lang, 'homeHint2')} />
      {/* the residences on the facade, projected from the building model for every step of the turn */}
      <svg className="zones" viewBox={`0 0 ${size.w} ${size.h}`}>
        <g ref={zoneG}>
          {(stage === 'home' ? PICKS : stage === 'end' && pick ? [pick] : []).map(p => {
            const polys = polysOf(p); if (!polys.length) return null; const on = stage === 'end' || (!!hover && keyOf(hover) === keyOf(p));
            return (
              <g key={keyOf(p)} className={`zone ${on ? 'on' : ''}`} data-testid={`zone-${keyOf(p)}`} tabIndex={stage === 'home' ? 0 : -1} role="button" aria-label={p.kind === 'unit' ? `${levelLabel(lang, p.level, ROOF_LEVEL)} ${title(p)}` : title(p)}
                onPointerEnter={e => { if (e.pointerType === 'mouse' && !window.matchMedia('(hover: none)').matches) enter(p); }} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) enter(p); }} onPointerDown={e => press(p, e)} onClick={e => click(p, e)} onKeyDown={e => { if (e.key === 'Enter') start(p); }}>
                {polys.map((q, i) => <polygon key={i} points={q.map(v => v.join(',')).join(' ')} />)}
              </g>
            );
          })}
        </g>
      </svg>
      <video ref={film} className="feed" muted playsInline preload="none" data-testid="dive-video" />
      <video ref={film0} className={`opening-film ${opening ? 'on' : ''}`} poster={opening ? MEDIA.openingPoster : undefined} muted playsInline preload="none" data-testid="opening-film" onCanPlayThrough={() => { if (turn.current?.paused) { turn.current.paused = false; turn.current.pump(); } }} onPlaying={() => setOpened(true)} onEnded={endOpening} onError={() => film0.current?.src && endOpening()} />
      <div className={`veil ${opened ? 'open' : ''}`} aria-hidden><b>{t(lang, 'brand')}</b></div>
      {opening && <div className="ui open-ui"><p>{t(lang, 'openLine')}</p><button className="quiet" onClick={endOpening} data-testid="skip-opening">{t(lang, 'skipOpening')}</button></div>}
      <button className={`ui sound ${sound ? 'on' : ''}`} onClick={toggleSound} aria-pressed={sound} aria-label={t(lang, sound ? 'soundOff' : 'soundOn')} title={t(lang, sound ? 'soundOff' : 'soundOn')} data-testid="sound"><i /><i /><i /><i /></button>

      {hover && stage === 'home' && (c.card || byTouch) && (
        <div className={`ui zcard side-${c.card?.side ?? 'r'} ${byTouch ? 'touch' : ''}`} data-testid="zone-card" ref={cardEl}><div>
          <img src={MEDIA.roomSmall(planOf(hover), roomsOf(planOf(hover))[0].id)} alt="" />
          <p className="z-where">{where(hover)}</p><h3>{title(hover)}</h3>
          <p>{hover.kind === 'unit' ? factsOf(hover).slice(0, 3).join(lang === 'ar' ? '، ' : ', ') : t(lang, hover.kind === 'roof' ? 'roofDesc' : 'amenityDesc')}</p>
          {hu && <p className={`z-price s-${hu.status}`}><strong>{price(hu)}</strong>{hu.status !== 'sold' && <span>{t(lang, hu.status)}</span>}</p>}
          <button className="btn main" onClick={() => start(hover)} data-testid="zone-enter">{t(lang, 'enterResidence')}</button>
          {byTouch && <button className="z-x" onClick={() => { setHover(null); setByTouch(false); }} aria-label={t(lang, 'close')}>×</button>}
        </div></div>
      )}

      <div className="shade" aria-hidden />
      <div className="ui home-copy">
        <h1>{t(lang, 'heroTitle')}</h1>
        <p>{t(lang, 'heroSub')}</p>
        <div className="row"><button className="btn main" onClick={() => set({ panel: 'residences' })} data-testid="cta-explore">{t(lang, 'explore')}</button><button className="btn" onClick={() => set({ panel: 'booking', bookingUnit: null })}>{t(lang, 'contact')}</button></div>
      </div>
      <div className="ui home-tools">
        <p className="home-hint">{t(lang, byTouch || (size.w < 900 && touch.current) ? 'dragHintTouch' : 'dragHint')}</p>
        {LAST > 0 && (
          <div className="sunpath" data-testid="sunpath">
            <svg viewBox="0 0 320 60" aria-hidden><line x1="0" y1="30" x2="320" y2="30" /><path d={Array.from({ length: 41 }, (_, i) => { const a = sunAt(i / 40); return `${i ? 'L' : 'M'}${a.x.toFixed(1)} ${a.y.toFixed(1)}`; }).join('')} /><g ref={sunEl} transform="translate(14 10)"><circle r="14" /><circle r="6.5" /></g></svg>
            <input ref={sunIn} type="range" min={0} max={LAST} step={0.01} defaultValue={0} aria-label={t(lang, 'timeOfDay')} onChange={e => setSun(+e.target.value)} data-testid="sun" />
            <div>{LIGHTS.map((l, k) => <button key={l} onClick={() => setSun(k)} data-testid={`light-${l}`}>{t(lang, l === 'day' ? 'lightDay' : l === 'sunset' ? 'lightSunset' : 'lightNight')}</button>)}</div>
          </div>
        )}
      </div>

      {pick && (stage === 'turn' || stage === 'dive') && <div className="cap"><h2>{title(pick)}</h2><p>{where(pick)}</p></div>}
      {waiting && <p className="waiting" role="status">{t(lang, 'loading')}</p>}

      {pick && stage === 'model' && <>
        <div className="ui spots" ref={spotsEl}>
          {rooms.map((r, i) => <button key={r.id} className={hot === i ? 'on' : ''} data-x={r.spot[0]} data-y={r.spot[1]} style={{ animationDelay: `${0.25 + i * 0.09}s` }} onPointerEnter={e => { if (e.pointerType === 'mouse') { setHot(i); loadRoom(planOf(pick), r.id).catch(() => {}); } }} onPointerLeave={() => setHot(-1)} onClick={() => enterRoom(i)} data-testid={`spot-${r.id}`}><i /><span>{roomName(lang, r.name)}</span></button>)}
        </div>
        <div className="ui story" data-testid="model-ui">
          <button className="back" onClick={home} data-testid="back">{t(lang, 'backTower')}</button>
          <h2>{title(pick)}</h2><p className="where">{where(pick)}</p>
          {pick.kind === 'unit' ? <ul className="facts">{factsOf(pick).map(f => <li key={f}>{f}</li>)}</ul> : <p className="long">{t(lang, pick.kind === 'roof' ? 'roofLong' : 'amenityLong')}</p>}
          {u && <p className={`price s-${u.status}`}><strong>{price(u)}</strong>{u.status !== 'sold' && <span>{t(lang, u.status)}</span>}</p>}
          <div className="row">
            <button className="btn main timed" ref={barEl as any} onClick={() => enterRoom(0)} data-testid="start-tour">{t(lang, pick.kind === 'unit' ? 'walkStart' : 'walkShared')}</button>
            {u && u.status !== 'sold' && <button className="btn" onClick={reserve} data-testid="reserve">{ask}</button>}
          </div>
          <div className="row small">
            {u && <button className={`btn text ${saved ? 'on' : ''}`} aria-pressed={saved} onClick={() => useStore.getState().toggleFavorite(u.id)} data-testid="fav">{t(lang, saved ? 'removeFav' : 'addFav')}</button>}
            {u && <button className={`btn text ${compared ? 'on' : ''}`} aria-pressed={compared} onClick={() => useStore.getState().toggleCompare(u.id)} data-testid="cmp">{t(lang, compared ? 'inCompare' : 'addCompare')}</button>}
            <button className="btn text" onClick={() => start(following())} data-testid="next-residence">{t(lang, 'nextRes')}</button>
          </div>
        </div>
      </>}

      {pick && stage === 'tour' && room >= 0 && (
        <div className="ui rooms" data-testid="tourstage">
          <div className="r-top"><button className="back" onClick={home} aria-label={t(lang, 'backTower')} data-testid="tour-back"><span>{t(lang, 'backTower')}</span></button><p><b>{title(pick)}</b>{u && <span>{price(u)}</span>}</p>{u && u.status !== 'sold' && <button className="btn" onClick={reserve}>{ask}</button>}</div>
          <div className="r-foot">
            <h2 key={room}>{roomName(lang, rooms[room].name)}</h2>
            <nav ref={barEl as any} aria-label={t(lang, 'rooms')}>
              {rooms.map((r, i) => <button key={r.id} className={i === room ? 'on' : i < room ? 'past' : ''} aria-current={i === room} onClick={() => enterRoom(i)} data-testid={`room-${r.id}`}>{roomName(lang, r.name)}</button>)}
              <button className="hold" onClick={() => setPlaying(p => !p)} aria-label={t(lang, playing ? 'pause' : 'play')} title={t(lang, playing ? 'pause' : 'play')} data-testid="hold"><i className={playing ? 'pause' : 'play'} /></button>
            </nav>
          </div>
        </div>
      )}

      {pick && stage === 'end' && (
        <div className="ui story finale" data-testid="end-ui">
          <button className="back" onClick={home} data-testid="back">{t(lang, 'backTower')}</button>
          <h2>{t(lang, pick.kind === 'unit' ? 'endTitle' : 'endTitleShared')}</h2>
          <p className="where">{title(pick)}{lang === 'ar' ? '، ' : ', '}{where(pick)}</p>
          {u && <p className={`price s-${u.status}`}><strong>{price(u)}</strong>{u.status !== 'sold' && <span>{t(lang, u.status)}</span>}</p>}
          <div className="row">{u && u.status !== 'sold' ? <button className="btn main" onClick={reserve} data-testid="reserve">{ask}</button> : <button className="btn main" onClick={() => set({ panel: 'residences' })}>{t(lang, 'explore')}</button>}<a className="btn" href={wa} target="_blank" rel="noopener noreferrer">{t(lang, 'whatsapp')}</a></div>
          <div className="row small"><button className="btn text" onClick={() => enterRoom(0)} data-testid="replay">{t(lang, 'replay')}</button><button className="btn text" onClick={() => start(following())} data-testid="next-residence">{t(lang, 'nextRes')}</button></div>
        </div>
      )}
    </section>
  );
}
