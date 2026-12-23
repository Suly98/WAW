'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import { flatName, levelLabel, money, num, roomName, t } from '@/i18n';
import { CURRENCY, LEVELS, ROOF_LEVEL, TYPES, typeAt, unitId, type Slot } from '@/config/showcase';
import CINEMA from '@/config/cinema.json';
import LIGHT from '@/config/light.json';
import { whatsappLink } from './links';
import { ambience } from './ambience';

/**
 * The site opens on a dune at first light: the wind lifts the sand into the tower, and the film
 * lands on a frame of the turn below. The tower can then be turned through 360° and through the
 * day (afternoon, sunset, night), every light filmed from the same camera.
 *
 * The visitor journey as one continuous camera move, rendered from the
 * building model and finished as photoreal film:
 *   home   the tower turns slowly; drag to turn it a full 360°, point at a residence
 *   turn   the tower turns to that residence's best angle
 *   dive   the camera pushes in on its floor and the building opens down to it
 *   model  the furnished residence from above, with facts and price
 *   tour   the camera swoops through the front door and walks the rooms
 *   end    the last view, with reservation and contact
 *   out    the way back: the camera flies out of the rooms, over the model and back to the tower
 * There is no cut anywhere: leaving a residence, or going from one to the next, is the same
 * camera travelling back out, turning and diving in again, and it never quite stands still.
 */
type Pick = { kind: 'unit'; level: number; slot: Slot; type: string } | { kind: 'roof' } | { kind: 'amenity' };
type Stage = 'home' | 'turn' | 'dive' | 'model' | 'tour' | 'end' | 'out';
type Film = 'dive' | 'walk' | 'walkOut' | 'diveOut';
interface Cinema { version: string; frames: number; size: { w: number; h: number }; start: number; best: Record<string, number>; ready?: string[]; walks: Record<string, { duration: number; stops: { room: string; t: number }[] }> }
const C = CINEMA as Cinema;
const N = C.frames, IW = C.size.w, IH = C.size.h;
const keyOf = (p: Pick) => (p.kind === 'unit' ? `${p.level}-${p.slot}` : p.kind);
const walkKey = (p: Pick) => (p.kind === 'unit' ? p.type : p.kind === 'roof' ? 'R' : 'L1');
const SRC = {
  light: (k: number, f: number) => `/media/orbit-${LIGHTS[k]}/f${String(f).padStart(3, '0')}.jpg?v=${LIGHT.version}`,
  opening: `/media/opening.mp4?v=${LIGHT.version}`,
  frame: (f: number) => `/media/orbit/f${String(f).padStart(3, '0')}.jpg?v=${C.version}`,
  dive: (p: Pick) => `/media/dive/${keyOf(p)}.mp4?v=${C.version}`,
  divePoster: (p: Pick) => `/media/dive/${keyOf(p)}.jpg?v=${C.version}`,
  walk: (p: Pick) => `/media/walk/${walkKey(p)}.mp4?v=${C.version}`,
  diveOut: (p: Pick) => `/media/dive-out/${keyOf(p)}.mp4?v=${C.version}`,
  walkOut: (p: Pick) => `/media/walk-out/${walkKey(p)}.mp4?v=${C.version}`
};
/** how much faster than the original the fly-out films are encoded (scripts/build-cinema.mjs) */
const OUT = { walk: 2, dive: 1.4 };
/** the opening move: the camera comes round the tower and settles on the hero view */
const INTRO = { frames: 48, secs: 4.6, zoom: 1.5 };
const MAX_ZOOM = 1.9;
/** the same turn in every light, frame for frame: 0 afternoon, 1 sunset, 2 night */
const LIGHTS = ['day', ...(LIGHT.lights as string[])];
const LAST = LIGHTS.length - 1;
const SEEN = 'k1-opening';
const sunAt = (u: number) => ({ x: 14 + 292 * u, y: 30 - 20 * Math.cos(Math.PI * u) });
const wrapF = (f: number) => ((f % N) + N) % N;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** loading order: a coarse ring first, then the gaps — the tower can be turned while the rest streams in */
const ORDER = (() => { const seen = new Set<number>(), out: number[] = [], add = (f: number) => { f = wrapF(f); if (!seen.has(f)) { seen.add(f); out.push(f); } }; for (const step of [8, 4, 2]) for (let k = INTRO.frames; k >= 0; k -= step) add(C.start - k); for (let step = 32; step >= 1; step /= 2) for (let f = 0; f < N; f += step) add(f); return out; })();
const INTRO_NEED = INTRO.frames / 2 + 1;

export function Showcase() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), panel = useStore(s => s.panel), set = useStore(s => s.set);
  const [stage, setStage] = useState<Stage>('home');
  const [hover, setHover] = useState<Pick | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [fi, setFi] = useState(C.start);
  const [moving, setMoving] = useState(false);
  const [zones, setZones] = useState<Record<string, number[][][][]> | null>(null);
  const [fit, setFit] = useState({ s: 1, ox: 0, oy: 0, w: 1280, h: 720 });
  const [film, setFilm] = useState<{ top: Film | null; under: Film | null }>({ top: null, under: null });   // the film on screen, and the one it is taking over from
  const [opened, setOpened] = useState(false);
  const [opening, setOpening] = useState(false), [sound, setSound] = useState(false);
  const film0 = useRef<HTMLVideoElement>(null), sunEl = useRef<SVGGElement>(null), sunIn = useRef<HTMLInputElement>(null), soundOn = useRef(false);
  const sun = useRef({ v: 0, to: 0, from: 0, auto: true, ph: 0, asked: false, loaded: false });
  const sets = useRef<(HTMLImageElement | null)[][]>([]);
  const [count, setCount] = useState(0), [tNow, setTNow] = useState(0);
  const [byTouch, setByTouch] = useState(false);
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const dive = useRef<HTMLVideoElement>(null), walk = useRef<HTMLVideoElement>(null), diveOut = useRef<HTMLVideoElement>(null), walkOut = useRef<HTMLVideoElement>(null);
  const world = useRef<HTMLDivElement>(null), cardEl = useRef<HTMLDivElement>(null), cardAt = useRef<{ x: number; y: number } | null>(null);
  const next = useRef<(() => void) | null>(null), outTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cam = useRef({ z: INTRO.zoom, zt: 1, x: 0, y: 0, fx: 0, fy: 0, mx: 0, my: 0, sx: 0, sy: 0, since: 0, calm: false });
  const ctl = useRef({ pos: C.start, vel: 0, drag: null as null | { x: number; pos: number; to: number; moved: boolean }, hovering: false, lastMove: 0, hold: false, turn: null as null | { from: number; to: number; t0: number; dur: number; done: () => void }, dirty: true, stage: 'home' as Stage, suppressClick: false, intro: null as null | { t0: number }, introDone: false, opening: false, landed: false });
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const touch = useRef(false);
  useEffect(() => { touch.current = window.matchMedia('(hover: none)').matches; if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { ctl.current.hold = true; ctl.current.introDone = true; cam.current.calm = true; cam.current.z = 1; return; }
    let seen = false; try { seen = !!sessionStorage.getItem(SEEN); sessionStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
    if (seen || !LIGHT.opening || (navigator as any).connection?.saveData) return;
    ctl.current.opening = true; cam.current.z = 1; ctl.current.pos = LIGHT.opening.land; setOpening(true);
  }, []);
  /* the opening film: sand, wind, tower — then the camera simply carries on round it */
  const endOpening = () => {
    const c = ctl.current; if (!c.opening) return;
    c.opening = false; c.landed = true; c.pos = LIGHT.opening!.land; c.dirty = true; c.intro = { t0: performance.now() };
    setOpened(true); setOpening(false); setTimeout(() => film0.current?.pause(), 900);
  };
  useEffect(() => {
    if (!opening) return; const v = film0.current; if (!v) { endOpening(); return; }
    v.src = SRC.opening; v.play().catch(endOpening);
    const slow = setTimeout(() => { if (v.currentTime < 0.05) endOpening(); }, 7000);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') endOpening(); };
    window.addEventListener('keydown', key); return () => { clearTimeout(slow); window.removeEventListener('keydown', key); };
  }, [opening]);
  const toggleSound = () => { const on = !soundOn.current; soundOn.current = on; setSound(on); if (film0.current) film0.current.muted = !on; ambience(on ? 1 : 0, sun.current.v); };
  /* the other lights stream in on request, or by themselves on a desktop once the day is complete */
  const loadLights = () => {
    if (sun.current.asked || LAST === 0) return; sun.current.asked = true;
    const list = ORDER.filter(f => !touch.current || f % 2 === 0).flatMap(f => LIGHTS.slice(1).map((_, k) => [k + 1, f] as const)); let n = 0, done = 0;
    const load = () => {
      if (n >= list.length) return; const [k, f] = list[n++], im = new Image(); im.decoding = 'async';
      const fin = () => { if (++done === list.length) sun.current.loaded = true; load(); };
      im.onload = () => { (sets.current[k] ||= new Array(N).fill(null))[f] = im; ctl.current.dirty = true; fin(); }; im.onerror = fin; im.src = SRC.light(k, f);
    };
    for (let j = 0; j < 6; j++) load();
  };
  const setSun = (v: number) => { sun.current.auto = false; sun.current.to = v; ctl.current.lastMove = performance.now(); loadLights(); };
  ctl.current.stage = stage; ctl.current.hovering = !!hover;

  const picks = useMemo(() => {
    const list: Pick[] = [{ kind: 'roof' }];
    for (const level of LEVELS) for (const slot of ['L', 'R1', 'R2'] as Slot[]) list.push({ kind: 'unit', level, slot, type: typeAt(level, slot) });
    list.push({ kind: 'amenity' });
    return C.ready ? list.filter(p => C.ready!.includes(keyOf(p))) : list;   // only residences whose films are published
  }, []);
  const unitOf = (p: Pick | null) => (p && p.kind === 'unit' ? units.find(u => u.id === unitId(p.level, p.type)) : undefined);

  /* ---------- orbit frames: stream in, draw with a cross-blend between neighbours ---------- */
  useEffect(() => {
    let alive = true, next = 0;
    imgs.current = new Array(N).fill(null);
    let got = 0, all = 0;
    const open = () => { if (!alive || ctl.current.opening || ctl.current.landed) return; setOpened(true); const c = ctl.current; if (!c.introDone && !c.intro && c.stage === 'home') { c.intro = { t0: performance.now() }; c.pos = C.start - INTRO.frames; c.dirty = true; } };
    const slow = setTimeout(open, 5000);
    const load = () => {
      if (!alive || next >= ORDER.length) return;
      const f = ORDER[next++], im = new Image();
      im.decoding = 'async';
      im.onload = () => { if (!alive) return; imgs.current[f] = im; ctl.current.dirty = true; if (++got === INTRO_NEED) { clearTimeout(slow); open(); } if (++all === N && !touch.current && !(navigator as any).connection?.saveData) loadLights(); load(); };
      im.onerror = () => load();
      im.src = SRC.frame(f);
    };
    for (let k = 0; k < 6; k++) load();
    fetch(`/media/orbit/zones.json?v=${C.version}`).then(r => r.json()).then(z => alive && setZones(z.zones)).catch(() => {});
    return () => { alive = false; clearTimeout(slow); };
  }, []);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const measure = () => { const w = el.clientWidth, h = el.clientHeight, s = Math.max(w / IW, h / IH); setFit({ s, ox: (w - IW * s) / 2, oy: (h - IH * s) / 2, w, h }); ctl.current.dirty = true; };
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);
  const fitRef = useRef(fit); fitRef.current = fit;
  useEffect(() => {
    let raf = 0, last = performance.now(), lastFi = -1;
    const nearest = (f: number) => { for (let d = 0; d < N / 2; d++) { const a = imgs.current[wrapF(f + d)]; if (a) return a; const b = imgs.current[wrapF(f - d)]; if (b) return b; } return null; };
    const draw = () => {
      const cv = canvas.current, F = fitRef.current; if (!cv) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(F.w * dpr), H = Math.round(F.h * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const g = cv.getContext('2d'); if (!g) return;
      const p = ctl.current.pos, f0 = Math.floor(p), a = p - f0, i0 = imgs.current[wrapF(f0)] || nearest(f0), i1 = imgs.current[wrapF(f0 + 1)];
      if (!i0) return;
      const x = F.ox * dpr, y = F.oy * dpr, w = IW * F.s * dpr, h = IH * F.s * dpr;
      g.globalAlpha = 1; g.drawImage(i0, x, y, w, h);
      if (i1 && a > 0.02) { g.globalAlpha = a; g.drawImage(i1, x, y, w, h); }
      // the other lights lie over the day, on the same frame of the turn
      const v = sun.current.v;
      for (let k = Math.max(1, Math.floor(v)); k <= Math.min(LAST, Math.ceil(v)); k++) {
        const L = sets.current[k], o = Math.min(1, v - k + 1); if (!L || o < 0.01) continue;
        const near = [0, 1, -1, 2, -2].map(d => L[wrapF(f0 + d)]).find(Boolean), nx = L[wrapF(f0 + 1)]; if (!near) continue;
        g.globalAlpha = o; g.drawImage(near, x, y, w, h);
        if (nx && a > 0.02) { g.globalAlpha = a * o; g.drawImage(nx, x, y, w, h); }
      }
      g.globalAlpha = 1;
    };
    const tick = (now: number) => {
      const c = ctl.current, dt = Math.min(0.05, (now - last) / 1000); last = now;
      const before = c.pos;
      let introZ = 0;
      if (c.intro) {
        const u = Math.min(1, (now - c.intro.t0) / (INTRO.secs * 1000)), e = c.landed ? ease(u) : 1 - Math.pow(1 - u, 3.2);
        c.pos = C.start - INTRO.frames * (1 - e); introZ = c.landed ? 0 : (INTRO.zoom - 1) * (1 - e); c.lastMove = now;
        if (u >= 1) { c.intro = null; c.introDone = true; }
      }
      if (c.turn) {
        const u = Math.min(1, (now - c.turn.t0) / (c.turn.dur * 1000));
        c.pos = c.turn.from + (c.turn.to - c.turn.from) * ease(u);
        if (u >= 1) { const done = c.turn.done; c.pos = c.turn.to; c.turn = null; done(); }
      } else if (c.drag?.moved) {   // the tower glides after the finger, and leaves it at the speed it was turning
        const step = (c.drag.to - c.pos) * (1 - Math.exp(-dt * 18)); c.pos += step;
        if (dt > 0) c.vel += (Math.max(-150, Math.min(150, step / dt)) - c.vel) * 0.35;
      } else if (c.stage === 'home' && !c.drag && !c.intro) {
        if (Math.abs(c.vel) > 0.05) { c.pos += c.vel * dt; c.vel *= Math.pow(0.04, dt); }   // inertia after a drag
        else if (!c.hovering && !c.hold && now - c.lastMove > 2500) c.pos += dt * 2.6;        // the slow idle turn, paused while a residence is pointed at
      }
      if (c.pos !== before) c.dirty = true;
      /* the sun: where the visitor puts it; the films are shot by day, so choosing a residence brings the day back */
      const q = sun.current, v0 = q.v;
      if (c.stage === 'home') {
        if (q.auto && q.loaded && !c.hold && !c.hovering && !c.drag && !c.intro && now - c.lastMove > 6000) { q.ph += dt / 9; q.to = (LAST / 2) * (1 - Math.cos(q.ph)); }
        const d = q.to - q.v; q.v = Math.abs(d) < 0.002 ? q.to : q.v + d * (1 - Math.exp(-dt * 3.2)); q.from = q.v;
      } else if (c.turn) q.v = q.from * (1 - ease(Math.min(1, ((now - c.turn.t0) / (c.turn.dur * 1000)) * 1.1)));
      else q.v = 0;
      if (q.v !== v0) {
        c.dirty = true; const u = LAST ? q.v / LAST : 0, at = sunAt(u);
        if (sunEl.current) { sunEl.current.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`); sunEl.current.style.setProperty('--u', u.toFixed(3)); }
        if (sunIn.current && document.activeElement !== sunIn.current) sunIn.current.value = String(q.v);
        if (box.current) box.current.style.setProperty('--night', u.toFixed(3));
        if (soundOn.current) ambience(1, q.v);
      }
      if (c.dirty && (c.stage === 'home' || c.stage === 'turn' || c.stage === 'dive' || c.stage === 'out')) { c.dirty = false; draw(); }
      /* the camera itself: follows the pointer for depth, zooms with the wheel, and keeps drifting while a view is held */
      const m = cam.current, F = fitRef.current, held = c.stage === 'model' || c.stage === 'end', live = c.stage === 'home';
      m.since = held ? m.since + dt : 0;
      const zt = (live ? m.zt : 1) + (held && !m.calm ? 0.07 * (1 - Math.exp(-m.since / 7)) : 0), k = 1 - Math.exp(-dt * (held ? 1.1 : 2.8));
      if (c.intro) m.z = 1 + introZ; else m.z += (zt - m.z) * k;
      m.sx += (m.mx - m.sx) * (1 - Math.exp(-dt * 3)); m.sy += (m.my - m.sy) * (1 - Math.exp(-dt * 3));
      const fx = live ? m.fx * (m.zt - 1) : 0, fy = live ? m.fy * (m.zt - 1) : 0;
      m.x += (fx - m.x) * k; m.y += (fy - m.y) * k;
      const depth = m.calm ? 0 : live ? 12 : 7, over = 1 + (depth * 2) / Math.max(320, Math.min(F.w, F.h)), Z = m.z * over;
      const tx = m.x - m.sx * depth, ty = m.y - m.sy * depth * 0.7;
      if (world.current) world.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${Z.toFixed(5)})`;
      if (box.current) { box.current.style.setProperty('--mx', m.sx.toFixed(3)); box.current.style.setProperty('--my', m.sy.toFixed(3)); }
      if (cardEl.current && cardAt.current) { cardEl.current.style.left = `${F.w / 2 + (cardAt.current.x - F.w / 2) * Z + tx}px`; cardEl.current.style.top = `${F.h / 2 + (cardAt.current.y - F.h / 2) * Z + ty}px`; }
      const f = wrapF(Math.round(c.pos)); const mv = !!c.turn || !!c.intro || !!(c.drag && c.drag.moved) || Math.abs(c.vel) > 2;
      if (!mv && f !== lastFi) { lastFi = f; setFi(f); }   // the zones are hidden while the tower turns: nothing to redraw until it rests
      setMoving(m => (m !== mv ? mv : m));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------- turning the tower by hand ---------- */
  const onDown = (e: React.PointerEvent) => {
    if (stage !== 'home' || ctl.current.opening || !e.isPrimary) return;
    if (e.pointerType !== 'mouse') touch.current = true;
    if (ctl.current.intro) { ctl.current.intro = null; ctl.current.introDone = true; }   // the visitor takes the camera
    ctl.current.drag = { x: e.clientX, pos: ctl.current.pos, to: ctl.current.pos, moved: false }; ctl.current.vel = 0; ctl.current.lastMove = performance.now();
  };
  const onMove = (e: React.PointerEvent) => {
    const c = ctl.current; c.lastMove = performance.now();
    if (e.pointerType === 'mouse') { cam.current.mx = (e.clientX / fitRef.current.w) * 2 - 1; cam.current.my = (e.clientY / fitRef.current.h) * 2 - 1; }
    if (!c.drag || !e.isPrimary) return;
    const dx = e.clientX - c.drag.x;
    if (!c.drag.moved && Math.abs(dx) > 6) { c.drag.moved = true; c.drag.x = e.clientX; setHover(null); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }
    if (c.drag.moved) {
      c.drag.to = c.drag.pos - (e.clientX - c.drag.x) * (N / Math.max(600, fitRef.current.w * 1.25));
    }
  };
  const onUp = () => { const c = ctl.current; if (c.drag?.moved) { c.suppressClick = true; setTimeout(() => (c.suppressClick = false), 50); } else c.vel = 0; c.drag = null; };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useStore.getState().panel) return;
      if (e.key === 'Escape' && stage !== 'home') home();
      if (stage === 'home' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { ctl.current.vel = (e.key === 'ArrowLeft' ? 1 : -1) * 40; ctl.current.lastMove = performance.now(); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [stage]);

  /* wheel: move in on the tower towards the pointer */
  useEffect(() => {
    const el = box.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (ctl.current.stage !== 'home' || ctl.current.opening || useStore.getState().panel) return; e.preventDefault();
      const m = cam.current, F = fitRef.current; ctl.current.lastMove = performance.now();
      if (e.deltaY < 0) { m.fx = F.w / 2 - e.clientX; m.fy = F.h / 2 - e.clientY; }
      m.zt = Math.min(MAX_ZOOM, Math.max(1, m.zt * Math.exp(-e.deltaY * 0.0012)));
    };
    el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel);
  }, []);

  /* ---------- the films: each one takes over from the last on an identical frame ---------- */
  const filmOf = (f: Film) => ({ dive, walk, diveOut, walkOut })[f].current;
  const show = (f: Film) => setFilm(q => (q.top === f ? q : { top: f, under: q.top }));
  const clearFilms = () => { (['dive', 'walk', 'diveOut', 'walkOut'] as Film[]).forEach(f => filmOf(f)?.pause()); setFilm({ top: null, under: null }); };
  const cue = (v: HTMLVideoElement | null, src: string) => { if (v && !v.src.endsWith(src)) { v.src = src; v.preload = 'auto'; v.load(); } };
  const landed = () => {   // back at the tower, on the very frame the dive left from
    if (outTimer.current) clearTimeout(outTimer.current);
    clearFilms(); setCount(0); setHover(null);
    const go = next.current; next.current = null; ctl.current.dirty = true; ctl.current.lastMove = performance.now();
    if (go) go(); else { setStage('home'); setPick(null); }
  };
  const playFrom = (v: HTMLVideoElement | null, at: number, fail: () => void) => {
    if (outTimer.current) clearTimeout(outTimer.current);
    if (!v || v.error) { fail(); return; }
    outTimer.current = setTimeout(fail, 6000);   // a slow connection never traps the visitor
    const go = () => { v.currentTime = Math.min(Math.max(0, at), Math.max(0, (v.duration || at) - 0.05)); v.play().catch(fail); };
    if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
  };
  const outDive = (at = 0) => { if (ctl.current.stage === 'out') playFrom(diveOut.current, at, landed); };
  /** travel back out to the tower from wherever the camera is, then carry on with `then` (another residence) */
  const flyOut = (then: (() => void) | null = null) => {
    next.current = then;
    if (stage === 'out') return;
    if (!pick || stage === 'turn' || stage === 'home' || cam.current.calm) { ctl.current.turn = null; landed(); return; }
    ctl.current.pos = C.best[keyOf(pick)] ?? ctl.current.pos; ctl.current.dirty = true;
    dive.current?.pause(); walk.current?.pause(); setCount(0); setStage('out'); ctl.current.stage = 'out';
    if (stage === 'tour' || stage === 'end') { const w = walk.current; playFrom(walkOut.current, w ? ((w.duration || 0) - w.currentTime) / OUT.walk : 0, () => outDive()); }
    else { const d = dive.current; outDive(stage === 'dive' && d ? ((d.duration || 0) - d.currentTime) / OUT.dive : 0); }
  };

  /* ---------- choosing a residence ---------- */
  const prime = (p: Pick) => { const v = dive.current; if (v && !v.src.includes(`/dive/${keyOf(p)}.mp4`)) { v.src = SRC.dive(p); v.preload = 'auto'; v.load(); } };
  const enter = (p: Pick) => { if (stage !== 'home' || ctl.current.drag?.moved) return; setHover(p); prime(p); };
  const leave = () => { if (!touch.current) setHover(null); };
  const start = (p: Pick) => {
    if (stage !== 'home') { flyOut(() => begin(p)); return; }   // from one residence to the next: out, round and in again
    begin(p);
  };
  const begin = (p: Pick) => {
    const c = ctl.current;
    c.intro = null; c.introDone = true; cam.current.zt = 1;
    setPick(p); setHover(null); setByTouch(false); setFilm({ top: null, under: null }); setCount(0); setTNow(0);
    prime(p); cue(walk.current, SRC.walk(p)); cue(diveOut.current, SRC.diveOut(p));
    const target = C.best[keyOf(p)] ?? 0, d = ((((target - c.pos) % N) + N + N / 2) % N) - N / 2;
    c.vel = 0; c.drag = null; c.stage = 'turn';
    setStage('turn');
    c.turn = { from: c.pos, to: c.pos + d, t0: performance.now(), dur: Math.max(sun.current.v > 0.2 ? 1.8 : 0, Math.min(2.4, 0.6 + (Math.abs(d) / N) * 3.8)), done: () => { c.pos = target; sun.current.v = 0; c.dirty = true; playDive(); } };
  };
  const playDive = () => {
    setStage('dive');
    const v = dive.current; if (!v) { setStage('model'); return; }
    v.currentTime = 0;
    v.play().catch(() => setStage('model'));
  };
  const press = (p: Pick, e: React.PointerEvent) => { if (e.pointerType !== 'mouse') { touch.current = true; (e.currentTarget as any).__wasOn = !!hover && keyOf(hover) === keyOf(p); } else (e.currentTarget as any).__wasOn = true; };
  const click = (p: Pick, e: React.MouseEvent) => {
    if (stage !== 'home' || ctl.current.suppressClick) return;
    if (touch.current && !(e.currentTarget as any).__wasOn) { setHover(p); prime(p); setByTouch(true); return; }
    start(p);
  };
  const startWalk = () => {
    const w = walk.current; if (!w) return;
    setCount(0); setStage('tour'); if (pick) cue(walkOut.current, SRC.walkOut(pick));
    w.currentTime = 0; w.play().catch(() => {});
  };
  const home = () => flyOut();
  const replay = () => { const w = walk.current; if (!w) return; setStage('tour'); w.currentTime = 0; w.play().catch(() => {}); };
  const following = () => { const i = pick ? picks.findIndex(q => keyOf(q) === keyOf(pick)) : -1; return picks[(i + 1) % picks.length]; };

  /* after the dive, the walkthrough carries on by itself unless the visitor takes over */
  useEffect(() => {
    if (stage !== 'model') { setCount(0); return; }
    setCount(3); const id = setInterval(() => setCount(c => { if (c <= 1) { clearInterval(id); startWalk(); return 0; } return c - 1; }), 1000);
    return () => clearInterval(id);
  }, [stage]);
  useEffect(() => { if (panel && stage === 'model') setCount(0); }, [panel]);
  // the residences list (and tests) can open a residence directly
  useEffect(() => { (window as any).__showcase = { start, home, stage: () => stage, pos: () => ctl.current.pos, setPos: (f: number) => { ctl.current.pos = f; ctl.current.vel = 0; ctl.current.intro = null; ctl.current.introDone = true; ctl.current.dirty = true; }, sun: () => sun.current.v, lightsLoaded: () => sun.current.loaded, hold: (on: boolean) => { ctl.current.hold = on; } }; });
  const openRef = useStore(s => s.selected);
  useEffect(() => {
    if (!openRef) return; set({ selected: null });
    if (openRef === 'roof') { start({ kind: 'roof' }); return; }
    if (openRef === 'amenity') { start({ kind: 'amenity' }); return; }
    const m = /^(\d+)-(L|R1|R2)$/.exec(openRef); if (m) start({ kind: 'unit', level: +m[1], slot: m[2] as Slot, type: typeAt(+m[1], m[2] as Slot) });
  }, [openRef]);

  /* ---------- what is shown ---------- */
  const shown = hover || (stage === 'home' ? null : pick), u = unitOf(shown), tp = shown?.kind === 'unit' ? TYPES[shown.type] : null;
  const facts = tp ? [`${num(lang, tp.bedrooms)} ${t(lang, 'bedroom')}${tp.maid ? ` + ${t(lang, 'maid')}` : ''}`, `${num(lang, tp.bathrooms)} ${t(lang, 'bathrooms')}`, `${num(lang, tp.area, 1)} ${t(lang, 'sqm')}`, `${num(lang, tp.balconies)} ${t(lang, 'balconies')}`] : [];
  const title = (p: Pick) => (p.kind === 'roof' ? t(lang, 'roofGarden') : p.kind === 'amenity' ? t(lang, 'amenityTitle') : flatName(lang, TYPES[p.type].flat));
  const where = (p: Pick) => (p.kind === 'unit' ? `${levelLabel(lang, p.level, ROOF_LEVEL)} · ${t(lang, 'type')} ${p.type}` : p.kind === 'roof' ? t(lang, 'roof') : levelLabel(lang, 1, ROOF_LEVEL));
  const priceLine = u ? (u.status === 'sold' ? t(lang, 'sold') : `${t(lang, u.status)} · ${money(lang, u.price, CURRENCY)}`) : '';
  const polysOf = (p: Pick) => zones?.[keyOf(p)]?.[fi] ?? [];
  const toScreen = (x: number, y: number) => [fit.ox + x * fit.s, fit.oy + y * fit.s];
  let card: { x: number; y: number; side: 'r' | 'l'; lx: number; ly: number } | null = null;
  if (hover && stage === 'home') {
    const ps = polysOf(hover).flat();
    if (ps.length) {
      const xs = ps.map(q => q[0]), ys = ps.map(q => q[1]), cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const [rx, sy] = toScreen(Math.max(...xs), cy), [lx] = toScreen(Math.min(...xs), cy);
      const side = rx + 360 < fit.w ? 'r' : 'l';
      card = side === 'r' ? { x: rx + 48, y: sy, side, lx: rx, ly: sy } : { x: lx - 48, y: sy, side, lx, ly: sy };
    }
  }
  cardAt.current = card;
  const reel = (f: Film) => `fill reel ${film.top === f ? 'on top' : film.under === f ? 'on' : ''}`;
  const W = pick ? C.walks[walkKey(pick)] : null;
  const roomNow = W ? [...W.stops].reverse().find(s => tNow >= s.t - 0.15) : null;

  return (
    <section ref={box} className={`show stage-${stage} ${hover ? 'has-hover' : ''} ${moving ? 'moving' : ''} ${opening ? 'opening' : ''}`} data-testid="showcase" data-stage={stage}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}>
      <div ref={world} className="world">
      <canvas ref={canvas} className="orbit" data-testid="orbit" />

      {/* facade hit-zones, projected from the model for every frame of the turn */}
      <svg className="zones" viewBox={`0 0 ${fit.w} ${fit.h}`} aria-label={t(lang, 'homeHint2')}>
        <g transform={`translate(${fit.ox} ${fit.oy}) scale(${fit.s})`}>
          {picks.map(p => {
            const polys = polysOf(p); if (!polys.length) return null;
            const on = !!hover && keyOf(hover) === keyOf(p);
            return (
              <g key={keyOf(p)} className={`zone ${on ? 'on' : ''}`} data-testid={`zone-${keyOf(p)}`} tabIndex={stage === 'home' ? 0 : -1} role="button" aria-label={p.kind === 'unit' ? `${levelLabel(lang, p.level, ROOF_LEVEL)} ${title(p)}` : title(p)}
                onPointerEnter={e => { if (e.pointerType === 'mouse' && !window.matchMedia('(hover: none)').matches) enter(p); }} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }} onFocus={() => enter(p)} onPointerDown={e => press(p, e)} onClick={e => click(p, e)} onKeyDown={e => { if (e.key === 'Enter') start(p); }}>
                {polys.map((q, i) => <polygon key={i} points={q.map(v => v.join(',')).join(' ')} />)}
              </g>
            );
          })}
        </g>
        {card && <line className="lead" x1={card.lx} y1={card.ly} x2={card.x} y2={card.y} />}
      </svg>
      {/* one camera: every film starts on the frame the last one rests on */}
      <video ref={dive} className={reel('dive')} muted playsInline preload="none" data-testid="dive-video"
        onPlaying={() => { if (ctl.current.stage === 'dive') show('dive'); }} onEnded={() => setStage(q => (q === 'dive' ? 'model' : q))} onError={() => setStage(q => (q === 'dive' || q === 'turn' ? 'model' : q))} />
      {pick && stage === 'model' && film.top !== 'dive' && <img className="fill reel on" src={SRC.divePoster(pick)} alt="" data-testid="cutaway" />}
      <video ref={walk} className={reel('walk')} muted playsInline preload="none" data-testid="walk-video"
        onPlaying={() => { if (ctl.current.stage === 'tour') show('walk'); }} onTimeUpdate={e => setTNow((e.target as HTMLVideoElement).currentTime)} onEnded={() => setStage(q => (q === 'tour' ? 'end' : q))} />
      <video ref={walkOut} className={reel('walkOut')} muted playsInline preload="none" data-testid="walk-out" onPlaying={() => { if (outTimer.current) clearTimeout(outTimer.current); if (ctl.current.stage === 'out') show('walkOut'); }} onEnded={() => outDive()} />
      <video ref={diveOut} className={reel('diveOut')} muted playsInline preload="none" data-testid="dive-out" onPlaying={() => { if (outTimer.current) clearTimeout(outTimer.current); if (ctl.current.stage === 'out') show('diveOut'); }} onEnded={() => { if (ctl.current.stage === 'out') landed(); }} />
      <video ref={film0} className={`fill opening-film ${opening ? 'on' : ''}`} muted playsInline preload="none" data-testid="opening-film" onPlaying={() => setOpened(true)} onEnded={endOpening} onError={endOpening} />
      </div>
      <div className="lens" aria-hidden />
      {opening && <><p className="open-line">{t(lang, 'openLine')}</p><button className="open-skip" onClick={endOpening} data-testid="skip-opening">{t(lang, 'skipOpening')}</button></>}
      <button className="sound" onPointerDown={e => e.stopPropagation()} onClick={toggleSound} aria-pressed={sound} data-testid="sound"><i aria-hidden className={sound ? 'on' : ''}><u /><u /><u /></i>{t(lang, sound ? 'soundOff' : 'soundOn')}</button>
      <div className={`veil ${opened ? 'open' : ''}`} aria-hidden><b>{t(lang, 'brand')}</b></div>

      {hover && card && stage === 'home' && (
        <div className={`zcard ${byTouch ? 'touch' : ''} side-${card.side}`} data-testid="zone-card" ref={cardEl}><div className="zcard-in">
          <small>{hover.kind === 'roof' ? t(lang, 'roof') : t(lang, 'floor')}</small>
          <strong>{hover.kind === 'unit' ? num(lang, hover.level) : hover.kind === 'roof' ? 'R' : num(lang, 1)}</strong>
          <div><b>{title(hover)}</b>{facts.length > 0 && <span>{facts.slice(0, 3).join(' · ')}</span>}{hover.kind === 'roof' && <span>{t(lang, 'roofDesc')}</span>}{hover.kind === 'amenity' && <span>{t(lang, 'amenityDesc')}</span>}{priceLine && <em className={`s-${u!.status}`}>{priceLine}</em>}</div>
          <button className="gold" onClick={() => start(hover)} data-testid="zone-enter">{t(lang, 'enterResidence')}</button>
        </div></div>
      )}

      <div className="home-shade" />
      <div className="home-copy">
        <p className="eyebrow">{t(lang, 'tagline')}</p>
        <h1>{t(lang, 'heroTitle')}</h1>
        <p className="sub">{t(lang, 'heroSub')}</p>
        <div className="hero-cta">
          <button className="gold" onClick={() => set({ panel: 'residences' })} data-testid="cta-explore">{t(lang, 'explore')}</button>
          <button className="ghost" onClick={() => set({ panel: 'booking', bookingUnit: null })}>{t(lang, 'contact')}</button>
        </div>
      </div>
      <p className="home-hint"><span className="spin" aria-hidden>⟲</span> {t(lang, touch.current ? 'dragHintTouch' : 'dragHint')}</p>

      {LAST > 0 && (
        <div className="sunpath" data-testid="sunpath" onPointerDown={e => e.stopPropagation()}>
          <svg viewBox="0 0 320 60" aria-hidden>
            <line x1="0" y1="30" x2="320" y2="30" className="hz" />
            <path d={Array.from({ length: 41 }, (_, i) => { const a = sunAt(i / 40); return `${i ? 'L' : 'M'}${a.x.toFixed(1)} ${a.y.toFixed(1)}`; }).join('')} className="arc" />
            <g ref={sunEl} className="sun" transform="translate(14 10)"><circle r="13" className="halo" /><circle r="6" /></g>
          </svg>
          <input ref={sunIn} type="range" min={0} max={LAST} step={0.01} defaultValue={0} aria-label={t(lang, 'timeOfDay')} onChange={e => setSun(+e.target.value)} data-testid="sun" />
          <div className="sun-names">{LIGHTS.map((l, k) => <button key={l} onClick={() => setSun(k)} data-testid={`light-${l}`}>{t(lang, l === 'day' ? 'lightDay' : l === 'sunset' ? 'lightSunset' : 'lightNight')}</button>)}</div>
        </div>
      )}

      {pick && stage !== 'home' && (
        <div className={`cap ${stage === 'turn' || stage === 'dive' ? 'on' : ''}`}><small>{where(pick)}</small><b>{title(pick)}</b></div>
      )}

      {pick && (stage === 'model' || stage === 'end') && (
        <div className={`model-ui show ${stage === 'end' ? 'end' : ''}`} data-testid="model-ui">
          <div className="m-head">
            <button className="back" onClick={home} data-testid="back">← {t(lang, 'backTower')}</button>
            <p className="eyebrow">{where(pick)}</p>
            <h2>{title(pick)}</h2>
            {facts.length > 0 && <ul className="facts-line">{facts.map(f => <li key={f}>{f}</li>)}</ul>}
            {pick.kind === 'roof' && <p className="m-desc">{t(lang, 'roofLong')}</p>}
            {pick.kind === 'amenity' && <p className="m-desc">{t(lang, 'amenityLong')}</p>}
            {u && <div className="tour-price"><span className={`status s-${u.status}`}>{t(lang, u.status)}</span><strong>{u.status === 'sold' ? '—' : money(lang, u.price, CURRENCY)}</strong></div>}
          </div>
          <div className="m-actions">
            {stage === 'model' && <button className="primary" onClick={startWalk} data-testid="start-tour">▶ {count > 0 ? `${t(lang, 'startsIn')} ${num(lang, count)}` : t(lang, 'walkStart')}</button>}
            {stage === 'end' && <button className="primary" onClick={replay} data-testid="replay">↺ {t(lang, 'replay')}</button>}
            <button onClick={() => start(following())} data-testid="next-residence">{t(lang, 'nextRes')} →</button>
            {u && u.status !== 'sold' && <button className="gold" onClick={() => { setCount(0); set({ panel: 'booking', bookingUnit: u.id }); }} data-testid="reserve">{t(lang, 'reserve')}</button>}
            {u && <button className={favorites.includes(u.id) ? 'on' : ''} onClick={() => useStore.getState().toggleFavorite(u.id)} data-testid="fav">{favorites.includes(u.id) ? '♥' : '♡'} {t(lang, 'addFav')}</button>}
            {u && <button className={compare.includes(u.id) ? 'on' : ''} onClick={() => useStore.getState().toggleCompare(u.id)} data-testid="cmp">{t(lang, 'addCompare')}</button>}
            <a className="btn wa" href={whatsappLink(lang, u ? `${u.id} (${flatName(lang, u.flat)})` : undefined)} target="_blank" rel="noopener noreferrer">{t(lang, 'whatsapp')}</a>
          </div>
        </div>
      )}

      {pick && stage === 'tour' && W && (
        <div className="walk-ui" data-testid="tourstage">
          <div className="tour-top"><button className="back" onClick={home} data-testid="tour-back">← {t(lang, 'backTower')}</button><span><b>{title(pick)}</b>{u && u.status !== 'sold' && <strong>{money(lang, u.price, CURRENCY)}</strong>}</span></div>
          <div className="chips tour-chips">
            {W.stops.filter(s => s.room && s.room !== 'Entrance').map(s => (
              <button key={s.room + s.t} className={roomNow === s ? 'on' : ''} onClick={() => { const v = walk.current; if (v) { v.currentTime = s.t; v.play().catch(() => {}); } }}>{roomName(lang, s.room)}</button>
            ))}
          </div>
          <div className="walk-bar"><i style={{ width: `${Math.min(100, (tNow / W.duration) * 100)}%` }} /></div>
        </div>
      )}
    </section>
  );
}
