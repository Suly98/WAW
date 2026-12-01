'use client';
import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useStore } from '@/state/store';
import { getRuntime } from '@/lib/runtime';
import { bus, fadeTo } from '@/lib/bus';
import { SHARED } from '@/engine/materials/library';
import type { TourStop } from '@/engine/types';

const ease = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
const UP = new THREE.Vector3(0, 1, 0);
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ tours */
interface Curve { pc: THREE.CatmullRomCurve3; lc: THREE.CatmullRomCurve3; T: number[]; N: number; dur: number; stop: TourStop }
/** Time table limits travel AND turning speed and eases in/out at the ends of each segment. */
function prepare(stops: TourStop[]): Curve[] {
  const rt = getRuntime()!, c = rt.ctx;
  return stops.map(s => {
    const y0 = s.lv >= 0 ? c.levels[s.lv].y : 0;
    const P = s.pts.map(p => new THREE.Vector3(c.WX(p[0]), y0 + p[1], c.WZ(p[2])));
    const L = s.pts.map(p => new THREE.Vector3(c.WX(p[3]), y0 + p[4], c.WZ(p[5])));
    const pc = new THREE.CatmullRomCurve3(P, false, 'centripetal'), lc = new THREE.CatmullRomCurve3(L, false, 'centripetal');
    const N = 300, T = [0];
    let pp = pc.getPointAt(0), pd = lc.getPointAt(0).sub(pp).normalize();
    for (let i = 1; i <= N; i++) {
      const u = i / N, p = pc.getPointAt(u), d = lc.getPointAt(u).sub(p).normalize();
      const ds = p.distanceTo(pp), da = Math.acos(Math.min(1, Math.max(-1, d.dot(pd))));
      const edge = Math.min(u, 1 - u + 1 / N), slow = edge < 0.12 ? 1 + (0.12 - edge) * 14 : 1;
      T.push(T[i - 1] + Math.max(ds / s.speed, da / 0.5, 0.004) * slow);
      pp = p; pd = d;
    }
    return { pc, lc, T, N, dur: T[N], stop: s };
  });
}
function param(c: Curve, t: number) {
  if (t >= c.dur) return 1;
  let lo = 0, hi = c.N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c.T[m] <= t) lo = m; else hi = m; }
  return (lo + (t - c.T[lo]) / Math.max(1e-6, c.T[hi] - c.T[lo])) / c.N;
}

/* ------------------------------------------------------------------ explore framing */
function framing(focus: number, unitId: string | null) {
  const rt = getRuntime()!, c = rt.ctx, st = useStore.getState();
  const u = unitId ? st.units.find(x => x.id === unitId) : null;
  if (u) {
    const [x0, x1, z0, z1] = u.rect, cx = c.WX((x0 + x1) / 2), cz = c.WZ((z0 + z1) / 2), y = c.levels[u.level].y + SHARED.uLevelOffset.value[u.level].y;
    // same viewing direction as the floor view, simply closer: the model never spins when a residence is picked
    return { target: new THREE.Vector3(cx, y + 0.6, cz), pos: new THREE.Vector3(cx + 7.4, y + 14, cz + 10) };
  }
  const lv = Math.max(0, focus), y = c.levels[lv].y + 0.5;
  // three-quarter model view; narrower screens stand further back so the whole plate fits
  const k = typeof window !== 'undefined' && window.innerWidth / window.innerHeight < 1 ? 1.75 : 1;
  return { target: new THREE.Vector3(0, y, 0), pos: new THREE.Vector3(15.5 * k, y + 29 * k, 21 * k) };
}

/* ------------------------------------------------------------------ cinematic intro: aerial arc down to the dollhouse */
function introCurve() {
  const P = [[-150, 95, 120], [-60, 60, 150], [40, 44, 110], [70, 36, 60], [38, 36, 48]].map(p => new THREE.Vector3(...(p as [number, number, number])));
  const L = [[0, 30, 0], [0, 24, 0], [0, 19, 0], [0, 17, 0], [0, 17, 0]].map(p => new THREE.Vector3(...(p as [number, number, number])));
  return { pc: new THREE.CatmullRomCurve3(P, false, 'centripetal'), lc: new THREE.CatmullRomCurve3(L, false, 'centripetal') };
}

export function CameraDirector() {
  const { camera, gl, size } = useThree();
  const controls = useRef<any>(null);
  const mode = useStore(s => s.mode), focus = useStore(s => s.focus), selected = useStore(s => s.selected), exploded = useStore(s => s.exploded), tourState = useStore(s => s.tour), ready = useStore(s => s.ready);
  const fly = useRef<{ t: number; dur: number; p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3 } | null>(null);
  const intro = useRef({ t: 0, dur: 11, curve: null as ReturnType<typeof introCurve> | null });
  const walk = useRef({ lv: 1, x: 12.9, z: 16.5, yaw: Math.PI, pitch: -0.05, y: 0, keys: {} as Record<string, boolean>, locked: false, drag: null as null | { id: number; x: number; y: number }, busy: false });
  const tour = useRef({ curves: [] as Curve[], seg: 0, t: 0, fading: false, hold: 0, key: '' });
  const q = useRef(new THREE.Quaternion()), m4 = useRef(new THREE.Matrix4());
  const lastCaption = useRef(''), shift = useRef(0);
  const pcam = camera as THREE.PerspectiveCamera;

  const setNear = (n: number) => { if (pcam.near !== n) { pcam.near = n; pcam.updateProjectionMatrix(); } };
  const caption = (lv: number, x: number, z: number, label?: string, labelAr?: string) => {
    const rt = getRuntime(); if (!rt) return;
    const r = lv >= 0 ? rt.ctx.roomAt(lv, x, z) : null;
    const key = `${lv}|${r?.flat}|${r?.name}|${label}`;
    if (key === lastCaption.current) return; lastCaption.current = key;
    useStore.getState().set({ caption: { lv, flat: r?.flat || '', room: r?.name || (lv >= 0 ? '' : 'Outside'), label, labelAr } });
  };
  const startFly = (dur = 1.6) => {
    const ctl = controls.current; if (!ctl || !getRuntime()) return;
    const f = framing(useStore.getState().focus, useStore.getState().selected);
    fly.current = { t: 0, dur: reduceMotion() ? 0.01 : dur, p0: camera.position.clone(), p1: f.pos, t0: ctl.target.clone(), t1: f.target };
  };

  /* ---------- mode changes ---------- */
  useEffect(() => {
    const rt = getRuntime(); if (!rt) return;
    rt.mode = mode;
    if (document.pointerLockElement) document.exitPointerLock();
    if (mode === 'intro') { intro.current.t = reduceMotion() ? intro.current.dur : 0; intro.current.curve = introCurve(); rt.setFocus(-1, false); setNear(0.5); }
    if (mode !== 'intro') pcam.clearViewOffset();
    if (mode === 'explore') { setNear(0.3); rt.setFocus(useStore.getState().focus, false); lastCaption.current = ''; useStore.getState().set({ caption: null }); startFly(1.4); }
    if (mode === 'walk') {
      setNear(0.05);
      const st = useStore.getState(), u = st.selected ? st.units.find(x => x.id === st.selected) : null;
      const lv = u ? u.level : st.focus < 0 ? 1 : st.focus;
      const s = u ? unitStart(lv, u.entrance, u.rect) : defaultStart(lv);
      Object.assign(walk.current, { lv, x: s[0], z: s[1], yaw: s[2], pitch: -0.05 });
      walk.current.y = floorY(lv, s[0], s[1]) + rt.project.heights.eye;
      rt.setIsolation(null); rt.setFocus(lv, false); rt.applyVisibility();
      st.set({ walkLevel: lv });
    }
    if (mode !== 'walk') walk.current.keys = {};
    rt.applyVisibility();
  }, [mode, ready]);   // re-run once the project has finished building

  useEffect(() => { const rt = getRuntime(); if (!rt || mode !== 'explore') return; rt.setFocus(focus, true); startFly(1.5); }, [focus]);
  useEffect(() => {
    const rt = getRuntime(); if (!rt) return;
    const u = selected ? useStore.getState().units.find(x => x.id === selected) : null;
    rt.setIsolation(mode === 'explore' ? u || null : null);
    if (mode === 'explore') startFly(1.3);
  }, [selected]);
  useEffect(() => { const rt = getRuntime(); if (!rt) return; rt.setExploded(exploded); if (mode === 'explore') startFly(1.6); }, [exploded]);

  /* ---------- tours ---------- */
  const enterSegment = async (i: number) => {
    const T = tour.current, rt = getRuntime()!;
    if (i >= T.curves.length) { await fadeTo(1, 450); useStore.getState().stopTour(); await fadeTo(0, 600); return; }
    const s = T.curves[i].stop, prev = i > 0 ? T.curves[i - 1].stop : null, changing = !prev || s.lv !== prev.lv;
    if (changing) { T.fading = true; await fadeTo(1, 550); if (useStore.getState().mode !== 'tour') { fadeTo(0, 200); return; } }
    T.seg = i; T.t = 0;
    rt.setFocus(s.lv, false); rt.applyVisibility();
    place(0, true);
    useStore.getState().set({ tour: { ...useStore.getState().tour!, seg: i, segCount: T.curves.length, progress: 0 } });
    if (changing) { await fadeTo(0, 650); T.fading = false; }
  };
  useEffect(() => {
    if (mode !== 'tour' || !tourState || !getRuntime()) return;
    const key = `${tourState.kind}|${tourState.unitId}|${tourState.restartToken}`;
    if (key === tour.current.key) return;
    tour.current.key = key;
    const rt = getRuntime()!, st = useStore.getState();
    const unit = tourState.unitId ? st.units.find(u => u.id === tourState.unitId) : null;
    const stops = tourState.kind === 'unit' && unit ? rt.project.tours.apartment(unit) : rt.project.tours.building;
    tour.current.curves = prepare(stops); setNear(0.05); rt.setIsolation(null);
    enterSegment(0);
  }, [mode, ready, tourState?.restartToken, tourState?.kind, tourState?.unitId]);
  useEffect(() => { if (mode === 'tour' && tourState && tourState.skipToken > 0 && !tour.current.fading) enterSegment(tour.current.seg + 1); }, [tourState?.skipToken]);
  useEffect(() => { if (mode !== 'tour') tour.current.key = ''; }, [mode]);

  const place = (u: number, snap = false, dt = 0.016) => {
    const T = tour.current, c = T.curves[T.seg]; if (!c) return;
    const p = c.pc.getPointAt(u), l = c.lc.getPointAt(u);
    camera.position.copy(p);
    m4.current.lookAt(p, l, UP); q.current.setFromRotationMatrix(m4.current);
    if (snap) camera.quaternion.copy(q.current); else camera.quaternion.slerp(q.current, 1 - Math.exp(-dt / 0.4));
    const rt = getRuntime()!, s = c.stop;
    if (s.lv < 0) caption(-1, 0, 0, s.label, s.labelAr); else caption(s.lv, p.x + rt.ctx.W / 2, p.z + rt.ctx.D / 2);
    bus.cam.x = p.x + rt.ctx.W / 2; bus.cam.z = p.z + rt.ctx.D / 2; bus.cam.lv = s.lv;
    const d = l.clone().sub(p); bus.cam.yaw = Math.atan2(-d.x, -d.z);
  };

  /* ---------- walk ---------- */
  const floorY = (lv: number, x: number, z: number) => { const rt = getRuntime()!; return lv !== 0 || rt.ctx.roomAt(0, x, z) ? rt.ctx.levels[lv].y : 0; };
  const free = (lv: number, x: number, z: number) => { const g = getRuntime()!.ctx.grid, r = 0.2; for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]]) if (g.blocked(lv, x + dx, z + dz)) return false; return true; };
  const defaultStart = (lv: number): [number, number, number] => { const rt = getRuntime()!; return lv === 0 ? [7.0, 16.4, 0] : lv === rt.ctx.ROOF ? [10.0, 6.2, Math.PI] : [9.6, 11.1, Math.PI]; };
  /** Just inside the unit's front door, facing into the residence. */
  const unitStart = (lv: number, e: [number, number], rect: [number, number, number, number]): [number, number, number] => {
    const east = e[0] > 10, dir = east ? 1 : -1;
    for (let k = 0.7; k < 2.6; k += 0.1) { const x = e[0] + dir * k; if (x > rect[0] && x < rect[1] && free(lv, x, e[1])) return [x, e[1], east ? -Math.PI / 2 : Math.PI / 2]; }
    return [9.6, e[1], east ? -Math.PI / 2 : Math.PI / 2];
  };
  const teleport = async (lv: number, x?: number, z?: number, yaw?: number) => {
    const W = walk.current, rt = getRuntime()!; if (W.busy) return; W.busy = true;
    await fadeTo(1, 320);
    const s = x === undefined ? defaultStart(lv) : [x, z!, yaw ?? W.yaw];
    Object.assign(W, { lv, x: s[0], z: s[1], yaw: s[2] }); W.y = floorY(lv, W.x, W.z) + rt.project.heights.eye;
    rt.setFocus(lv, false); rt.applyVisibility(); useStore.getState().set({ walkLevel: lv, focus: lv });
    await fadeTo(0, 380); W.busy = false;
  };
  useEffect(() => {
    const el = gl.domElement, W = walk.current;
    const look = (dx: number, dy: number) => { W.yaw -= dx * 0.0019; W.pitch = Math.max(-1.3, Math.min(1.3, W.pitch - dy * 0.0019)); };
    const click = () => { if (useStore.getState().mode === 'walk' && !document.pointerLockElement && el.requestPointerLock) { try { const p: any = el.requestPointerLock(); p?.catch?.(() => {}); } catch { /* drag fallback */ } } };
    const plc = () => { W.locked = document.pointerLockElement === el; };
    const down = (e: PointerEvent) => { if (useStore.getState().mode === 'walk' && !W.locked) W.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
    const up = (e: PointerEvent) => { if (W.drag?.id === e.pointerId) W.drag = null; };
    const move = (e: PointerEvent) => { if (useStore.getState().mode !== 'walk') return; if (W.locked) look(e.movementX, e.movementY); else if (W.drag?.id === e.pointerId) { look(e.clientX - W.drag.x, e.clientY - W.drag.y); W.drag.x = e.clientX; W.drag.y = e.clientY; } };
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      const st = useStore.getState();
      if (st.mode === 'walk') {
        if (e.code.startsWith('Arrow') || e.code === 'PageUp' || e.code === 'PageDown') e.preventDefault();
        W.keys[e.code] = true;
        const roof = getRuntime()!.ctx.ROOF;
        if (e.code === 'PageUp' && W.lv < roof) teleport(W.lv + 1);
        if (e.code === 'PageDown' && W.lv > 0) teleport(W.lv - 1);
      }
      if (st.mode === 'tour' && st.tour) {
        if (e.code === 'Space') { e.preventDefault(); st.set({ tour: { ...st.tour, playing: !st.tour.playing } }); }
        if (e.code === 'ArrowRight') st.set({ tour: { ...st.tour, skipToken: st.tour.skipToken + 1 } });
      }
      if (e.code === 'Escape' && (st.mode === 'tour' || st.mode === 'intro')) { if (st.mode === 'tour') st.stopTour(); else st.set({ mode: 'explore' }); }
    };
    const ku = (e: KeyboardEvent) => { W.keys[e.code] = false; };
    const blur = () => { W.keys = {}; };
    el.addEventListener('click', click); document.addEventListener('pointerlockchange', plc); el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up); window.addEventListener('pointermove', move); window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    return () => { el.removeEventListener('click', click); document.removeEventListener('pointerlockchange', plc); el.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointermove', move); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); };
  }, [gl]);

  useEffect(() => { Object.assign(window as any, { __camera: camera, __controls: controls }); }, [camera]);   // handles for automated screenshots

  /* ---------- per frame ---------- */
  useFrame((_, rawDt) => {
    const rt = getRuntime(); if (!rt) return;
    const dt = Math.min(0.05, rawDt), st = useStore.getState(), ctl = controls.current;
    if (ctl) ctl.enabled = st.mode === 'explore' && !fly.current;
    if (st.mode === 'intro') {
      const I = intro.current; if (!I.curve) I.curve = introCurve();
      I.t = Math.min(I.dur, I.t + dt);
      const u = ease(I.t / I.dur), p = I.curve.pc.getPointAt(u), l = I.curve.lc.getPointAt(u);
      camera.position.copy(p); camera.lookAt(l); if (ctl) ctl.target.copy(l);
      // keep the tower clear of the hero text, easing back to centre at the end of the move
      const e2 = Math.min(1, Math.max(0, (u - 0.7) / 0.3)), shift = 0.17 * (1 - e2 * e2 * (3 - 2 * e2)) * (st.lang === 'ar' ? 1 : -1);
      pcam.setViewOffset(size.width, size.height, shift * size.width, 0, size.width, size.height);
      if (I.t >= I.dur) { pcam.clearViewOffset(); st.set({ mode: 'explore' }); }
      return;
    }
    if (st.mode === 'explore') {
      if (fly.current && ctl) {
        const F = fly.current; F.t += dt; const e = ease(F.t / F.dur);
        camera.position.lerpVectors(F.p0, F.p1, e); ctl.target.lerpVectors(F.t0, F.t1, e); camera.lookAt(ctl.target);
        if (F.t >= F.dur) { fly.current = null; ctl.update(); }
      } else ctl?.update();
      // keep the model clear of the residence panel: slide the picture sideways while a residence is open
      const wide = size.width > 1000, want = st.selected && wide ? (st.lang === 'ar' ? -0.17 : 0.17) : 0;
      shift.current += (want - shift.current) * Math.min(1, dt * 4);
      if (Math.abs(shift.current) > 0.002) pcam.setViewOffset(size.width, size.height, shift.current * size.width, 0, size.width, size.height); else if (pcam.view) pcam.clearViewOffset();
      if (ctl) { const rtc = rt.ctx; bus.cam.x = ctl.target.x + rtc.W / 2; bus.cam.z = ctl.target.z + rtc.D / 2; bus.cam.lv = st.focus; const d = ctl.target.clone().sub(camera.position); bus.cam.yaw = Math.atan2(-d.x, -d.z); }
      return;
    }
    if (st.mode === 'walk') {
      const W = walk.current, k = W.keys;
      if (bus.teleport && !W.busy) { const tp = bus.teleport; bus.teleport = null; if (tp.pitch !== undefined) W.pitch = tp.pitch; teleport(tp.lv, tp.x, tp.z, tp.yaw); }
      if (st.walkLevel !== W.lv && !W.busy) teleport(st.walkLevel);
      const f = (k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0) - bus.joy.z, s = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0) + bus.joy.x;
      const sp = (k.ShiftLeft || k.ShiftRight ? 2.5 : 1.25) * dt * Math.min(1, Math.hypot(f, s));
      if (Math.abs(f) + Math.abs(s) > 0.05 && !W.busy) {
        const sy = Math.sin(W.yaw), cy = Math.cos(W.yaw), n = Math.hypot(f, s);
        const dx = (-sy * f + cy * s) / n * sp, dz = (-cy * f - sy * s) / n * sp;
        if (free(W.lv, W.x + dx, W.z + dz)) { W.x += dx; W.z += dz; } else if (free(W.lv, W.x + dx, W.z)) W.x += dx; else if (free(W.lv, W.x, W.z + dz)) W.z += dz;
      }
      const ty = floorY(W.lv, W.x, W.z) + rt.project.heights.eye;
      W.y += (ty - W.y) * Math.min(1, dt * 6);
      camera.position.set(rt.ctx.WX(W.x), W.y, rt.ctx.WZ(W.z));
      camera.rotation.order = 'YXZ'; camera.rotation.set(W.pitch, W.yaw, 0);
      caption(W.lv, W.x, W.z);
      bus.cam.x = W.x; bus.cam.z = W.z; bus.cam.yaw = W.yaw; bus.cam.lv = W.lv;
      return;
    }
    if (st.mode === 'tour' && st.tour) {
      const T = tour.current; if (T.fading || !T.curves.length) return;
      const c = T.curves[T.seg]; if (!c) return;
      if (st.tour.playing) T.t += dt * st.tour.speed;
      place(param(c, T.t), false, dt * Math.max(1, st.tour.speed));
      const prog = Math.min(1, T.t / c.dur);
      if (Math.abs(prog - st.tour.progress) > 0.02) st.set({ tour: { ...st.tour, progress: prog } });
      if (T.t > c.dur + 1.6 / Math.max(0.5, st.tour.speed)) enterSegment(T.seg + 1);
    }
  });

  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} maxPolarAngle={1.48} minDistance={6} maxDistance={110} enablePan={false} />;
}
