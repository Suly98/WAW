'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import { flatName, levelLabel, money, num, roomName, t } from '@/i18n';
import { CURRENCY, LEVELS, ROOF_LEVEL, TYPES, typeAt, unitId, type Slot } from '@/config/showcase';
import CINEMA from '@/config/cinema.json';
import { whatsappLink } from './links';

/**
 * The visitor journey as one continuous camera move, rendered from the
 * building model and finished as photoreal film:
 *   home   the tower turns slowly; drag to turn it a full 360°, point at a residence
 *   turn   the tower turns to that residence's best angle
 *   dive   the camera pushes in on its floor and the building opens down to it
 *   model  the furnished residence from above, with facts and price
 *   tour   the camera swoops through the front door and walks the rooms
 *   end    the last view, with reservation and contact
 */
type Pick = { kind: 'unit'; level: number; slot: Slot; type: string } | { kind: 'roof' } | { kind: 'amenity' };
type Stage = 'home' | 'turn' | 'dive' | 'model' | 'tour' | 'end';
interface Cinema { version: string; frames: number; size: { w: number; h: number }; start: number; best: Record<string, number>; ready?: string[]; walks: Record<string, { duration: number; stops: { room: string; t: number }[] }> }
const C = CINEMA as Cinema;
const N = C.frames, IW = C.size.w, IH = C.size.h;
const keyOf = (p: Pick) => (p.kind === 'unit' ? `${p.level}-${p.slot}` : p.kind);
const walkKey = (p: Pick) => (p.kind === 'unit' ? p.type : p.kind === 'roof' ? 'R' : 'L1');
const SRC = {
  frame: (f: number) => `/media/orbit/f${String(f).padStart(3, '0')}.jpg?v=${C.version}`,
  dive: (p: Pick) => `/media/dive/${keyOf(p)}.mp4?v=${C.version}`,
  divePoster: (p: Pick) => `/media/dive/${keyOf(p)}.jpg?v=${C.version}`,
  walk: (p: Pick) => `/media/walk/${walkKey(p)}.mp4?v=${C.version}`
};
const wrapF = (f: number) => ((f % N) + N) % N;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** loading order: a coarse ring first, then the gaps — the tower can be turned while the rest streams in */
const ORDER = (() => { const seen = new Set<number>(), out: number[] = []; for (let step = 32; step >= 1; step /= 2) for (let f = 0; f < N; f += step) if (!seen.has(f)) { seen.add(f); out.push(f); } return out; })();

export function Showcase() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), panel = useStore(s => s.panel), set = useStore(s => s.set);
  const [stage, setStage] = useState<Stage>('home');
  const [hover, setHover] = useState<Pick | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [fi, setFi] = useState(C.start);
  const [moving, setMoving] = useState(false);
  const [zones, setZones] = useState<Record<string, number[][][][]> | null>(null);
  const [fit, setFit] = useState({ s: 1, ox: 0, oy: 0, w: 1280, h: 720 });
  const [diveOn, setDiveOn] = useState(false), [walkOn, setWalkOn] = useState(false);
  const [count, setCount] = useState(0), [tNow, setTNow] = useState(0);
  const [byTouch, setByTouch] = useState(false);
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const dive = useRef<HTMLVideoElement>(null), walk = useRef<HTMLVideoElement>(null);
  const ctl = useRef({ pos: C.start, vel: 0, drag: null as null | { x: number; pos: number; t: number; moved: boolean }, hovering: false, lastMove: 0, hold: false, turn: null as null | { from: number; to: number; t0: number; dur: number; done: () => void }, dirty: true, stage: 'home' as Stage, suppressClick: false });
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const touch = useRef(false);
  useEffect(() => { touch.current = window.matchMedia('(hover: none)').matches; if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) ctl.current.hold = true; }, []);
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
    const load = () => {
      if (!alive || next >= ORDER.length) return;
      const f = ORDER[next++], im = new Image();
      im.decoding = 'async';
      im.onload = () => { if (!alive) return; imgs.current[f] = im; ctl.current.dirty = true; load(); };
      im.onerror = () => load();
      im.src = SRC.frame(f);
    };
    for (let k = 0; k < 6; k++) load();
    fetch(`/media/orbit/zones.json?v=${C.version}`).then(r => r.json()).then(z => alive && setZones(z.zones)).catch(() => {});
    return () => { alive = false; };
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
      if (i1 && a > 0.02) { g.globalAlpha = a; g.drawImage(i1, x, y, w, h); g.globalAlpha = 1; }
    };
    const tick = (now: number) => {
      const c = ctl.current, dt = Math.min(0.05, (now - last) / 1000); last = now;
      const before = c.pos;
      if (c.turn) {
        const u = Math.min(1, (now - c.turn.t0) / (c.turn.dur * 1000));
        c.pos = c.turn.from + (c.turn.to - c.turn.from) * ease(u);
        if (u >= 1) { const done = c.turn.done; c.pos = c.turn.to; c.turn = null; done(); }
      } else if (c.stage === 'home' && !c.drag) {
        if (Math.abs(c.vel) > 0.05) { c.pos += c.vel * dt; c.vel *= Math.pow(0.04, dt); }   // inertia after a drag
        else if (!c.hovering && !c.hold && now - c.lastMove > 2500) c.pos += dt * 2.6;        // the slow idle turn, paused while a residence is pointed at
      }
      if (c.pos !== before) c.dirty = true;
      if (c.dirty && (c.stage === 'home' || c.stage === 'turn' || c.stage === 'dive')) { c.dirty = false; draw(); }
      const f = wrapF(Math.round(c.pos)); if (f !== lastFi) { lastFi = f; setFi(f); }
      const mv = !!c.turn || !!(c.drag && c.drag.moved) || Math.abs(c.vel) > 2; setMoving(m => (m !== mv ? mv : m));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------- turning the tower by hand ---------- */
  const onDown = (e: React.PointerEvent) => {
    if (stage !== 'home') return;
    if (e.pointerType !== 'mouse') touch.current = true;
    ctl.current.drag = { x: e.clientX, pos: ctl.current.pos, t: performance.now(), moved: false }; ctl.current.vel = 0; ctl.current.lastMove = performance.now();
  };
  const onMove = (e: React.PointerEvent) => {
    const c = ctl.current; c.lastMove = performance.now();
    if (!c.drag) return;
    const dx = e.clientX - c.drag.x;
    if (!c.drag.moved && Math.abs(dx) > 6) { c.drag.moved = true; setHover(null); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }
    if (c.drag.moved) {
      const k = N / Math.max(600, fitRef.current.w * 1.25), np = c.drag.pos - dx * k, now = performance.now();
      c.vel = ((np - c.pos) / Math.max(0.008, (now - c.drag.t) / 1000)) * 0.6 + c.vel * 0.4; c.drag.t = now; c.pos = np;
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

  /* ---------- choosing a residence ---------- */
  const prime = (p: Pick) => { const v = dive.current; if (v && !v.src.includes(`/dive/${keyOf(p)}.mp4`)) { v.src = SRC.dive(p); v.preload = 'auto'; v.load(); } };
  const enter = (p: Pick) => { if (stage !== 'home' || ctl.current.drag?.moved) return; setHover(p); prime(p); };
  const leave = () => { if (!touch.current) setHover(null); };
  const start = (p: Pick) => {
    const c = ctl.current;
    setPick(p); setHover(null); setByTouch(false); setDiveOn(false); setWalkOn(false); setCount(0);
    prime(p);
    const w = walk.current; if (w) { w.pause(); w.src = SRC.walk(p); w.preload = 'auto'; w.load(); }
    const target = C.best[keyOf(p)] ?? 0, d = ((((target - c.pos) % N) + N + N / 2) % N) - N / 2;
    c.vel = 0; c.drag = null;
    setStage('turn');
    c.turn = { from: c.pos, to: c.pos + d, t0: performance.now(), dur: Math.min(2.2, 0.55 + (Math.abs(d) / N) * 3.4), done: () => { c.pos = target; c.dirty = true; playDive(); } };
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
    setCount(0); setStage('tour');
    w.currentTime = 0; w.play().catch(() => {});
  };
  const home = () => {
    dive.current?.pause(); walk.current?.pause();
    setStage('home'); setDiveOn(false); setWalkOn(false); setHover(null); setCount(0);
    if (pick) ctl.current.pos = C.best[keyOf(pick)] ?? ctl.current.pos;
    ctl.current.dirty = true; ctl.current.lastMove = performance.now(); setPick(null);
  };
  const replay = () => { const w = walk.current; if (!w) return; setStage('tour'); w.currentTime = 0; w.play().catch(() => {}); };

  /* after the dive, the walkthrough carries on by itself unless the visitor takes over */
  useEffect(() => {
    if (stage !== 'model') { setCount(0); return; }
    setCount(4); const id = setInterval(() => setCount(c => { if (c <= 1) { clearInterval(id); startWalk(); return 0; } return c - 1; }), 1000);
    return () => clearInterval(id);
  }, [stage]);
  useEffect(() => { if (panel && stage === 'model') setCount(0); }, [panel]);
  // the residences list (and tests) can open a residence directly
  useEffect(() => { (window as any).__showcase = { start, home, stage: () => stage, pos: () => ctl.current.pos, setPos: (f: number) => { ctl.current.pos = f; ctl.current.vel = 0; ctl.current.dirty = true; }, hold: (on: boolean) => { ctl.current.hold = on; } }; });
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
  const W = pick ? C.walks[walkKey(pick)] : null;
  const roomNow = W ? [...W.stops].reverse().find(s => tNow >= s.t - 0.15) : null;

  return (
    <section ref={box} className={`show stage-${stage} ${hover ? 'has-hover' : ''} ${moving ? 'moving' : ''}`} data-testid="showcase" data-stage={stage}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}>
      <canvas ref={canvas} className="orbit" data-testid="orbit" />

      {/* facade hit-zones, projected from the model for every frame of the turn */}
      <svg className="zones" viewBox={`0 0 ${fit.w} ${fit.h}`} aria-label={t(lang, 'homeHint2')}>
        <g transform={`translate(${fit.ox} ${fit.oy}) scale(${fit.s})`}>
          {picks.map(p => {
            const polys = polysOf(p); if (!polys.length) return null;
            const on = !!hover && keyOf(hover) === keyOf(p);
            return (
              <g key={keyOf(p)} className={`zone ${on ? 'on' : ''}`} data-testid={`zone-${keyOf(p)}`} tabIndex={stage === 'home' ? 0 : -1} role="button" aria-label={p.kind === 'unit' ? `${levelLabel(lang, p.level, ROOF_LEVEL)} ${title(p)}` : title(p)}
                onPointerEnter={e => { if (e.pointerType === 'mouse') enter(p); }} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }} onFocus={() => enter(p)} onPointerDown={e => press(p, e)} onClick={e => click(p, e)} onKeyDown={e => { if (e.key === 'Enter') start(p); }}>
                {polys.map((q, i) => <polygon key={i} points={q.map(v => v.join(',')).join(' ')} />)}
              </g>
            );
          })}
        </g>
        {card && <line className="lead" x1={card.lx} y1={card.ly} x2={card.x} y2={card.y} />}
      </svg>
      {hover && card && stage === 'home' && (
        <div className={`zcard ${byTouch ? 'touch' : ''} side-${card.side}`} data-testid="zone-card" style={{ left: card.x, top: card.y }}>
          <small>{hover.kind === 'roof' ? t(lang, 'roof') : t(lang, 'floor')}</small>
          <strong>{hover.kind === 'unit' ? num(lang, hover.level) : hover.kind === 'roof' ? 'R' : num(lang, 1)}</strong>
          <div><b>{title(hover)}</b>{facts.length > 0 && <span>{facts.slice(0, 3).join(' · ')}</span>}{hover.kind === 'roof' && <span>{t(lang, 'roofDesc')}</span>}{hover.kind === 'amenity' && <span>{t(lang, 'amenityDesc')}</span>}{priceLine && <em className={`s-${u!.status}`}>{priceLine}</em>}</div>
          <button className="gold" onClick={() => start(hover)} data-testid="zone-enter">{t(lang, 'enterResidence')}</button>
        </div>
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

      {/* one camera: the dive and the walkthrough continue the turn without a cut */}
      <video ref={dive} className={`fill reel ${diveOn && stage !== 'home' ? 'on' : ''}`} muted playsInline preload="none" data-testid="dive-video"
        onPlaying={() => setDiveOn(true)} onEnded={() => setStage(s => (s === 'dive' ? 'model' : s))} onError={() => setStage(s => (s === 'dive' || s === 'turn' ? 'model' : s))} />
      {pick && stage === 'model' && !diveOn && <img className="fill reel on" src={SRC.divePoster(pick)} alt="" data-testid="cutaway" />}
      <video ref={walk} className={`fill reel walk ${walkOn && (stage === 'tour' || stage === 'end') ? 'on' : ''}`} muted playsInline preload="none" data-testid="walk-video"
        onPlaying={() => setWalkOn(true)} onTimeUpdate={e => setTNow((e.target as HTMLVideoElement).currentTime)} onEnded={() => setStage(s => (s === 'tour' ? 'end' : s))} />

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
