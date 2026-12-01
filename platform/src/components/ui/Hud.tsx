'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import { flatName, levelLabel, num, roomName, t } from '@/i18n';
import { tower } from '@/projects/residential-tower';
import { STYLES } from '@/engine/materials/library';
import { bus } from '@/lib/bus';
import { HERO_IMAGE } from '@/config/media';

const ROOF = tower.levels.length - 1;
const isTouch = () => typeof window !== 'undefined' && (('ontouchstart' in window) || navigator.maxTouchPoints > 0);

export function TopNav() {
  const lang = useStore(s => s.lang), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), mode = useStore(s => s.mode), set = useStore(s => s.set);
  const [menu, setMenu] = useState(false);
  const go = (p: any) => { set({ panel: p }); setMenu(false); };
  return (
    <header className={`nav ${mode === 'intro' ? 'intro' : ''}`}>
      <button className="brand" onClick={() => { const s = useStore.getState(); if (s.mode === 'tour') s.stopTour(); set({ mode: 'explore', focus: -1, selected: null, panel: null }); }}>
        <span className="mark">◆</span><span>{t(lang, 'brand')}</span>
      </button>
      <nav className={menu ? 'open' : ''}>
        <button onClick={() => go('availability')} data-testid="nav-availability">{t(lang, 'availability')}</button>
        <button onClick={() => { setMenu(false); useStore.getState().startTour('building'); }} data-testid="nav-tour">{t(lang, 'tourBuilding')}</button>
        <button onClick={() => go('film')} data-testid="nav-film">{t(lang, 'film')}</button>
        <button onClick={() => go('favorites')} data-testid="nav-fav">{t(lang, 'favorites')}{favorites.length ? <i>{num(lang, favorites.length)}</i> : null}</button>
        <button onClick={() => go('compare')} data-testid="nav-compare">{t(lang, 'compare')}{compare.length ? <i>{num(lang, compare.length)}</i> : null}</button>
        <button onClick={() => go('settings')} data-testid="nav-settings">{t(lang, 'settings')}</button>
        <button className="gold" onClick={() => { set({ bookingUnit: useStore.getState().selected }); go('booking'); }} data-testid="nav-contact">{t(lang, 'contact')}</button>
      </nav>
      <button className="lang" onClick={() => set({ lang: lang === 'en' ? 'ar' : 'en' })} data-testid="lang">{lang === 'en' ? 'العربية' : 'English'}</button>
      <button className="burger" aria-label={t(lang, 'menu')} onClick={() => setMenu(!menu)}>☰</button>
    </header>
  );
}

export function Hero() {
  const lang = useStore(s => s.lang), mode = useStore(s => s.mode), ready = useStore(s => s.ready), set = useStore(s => s.set);
  if (mode !== 'intro') return null;
  return (
    <>
      <div className="letterbox top" /><div className="letterbox bottom" />
      <section className={`hero ${ready ? 'in' : ''}`} data-testid="hero">
        <p className="eyebrow">{t(lang, 'tagline')}</p>
        <h1>{t(lang, 'heroTitle')}</h1>
        <p className="sub">{t(lang, 'heroSub')}</p>
        <div className="hero-cta">
          <button className="gold" onClick={() => set({ mode: 'explore' })} data-testid="cta-explore">{t(lang, 'explore')}</button>
          <button className="ghost" onClick={() => set({ panel: 'film' })}>{t(lang, 'film')}</button>
        </div>
        <button className="skip" onClick={() => set({ mode: 'explore' })} data-testid="skip-intro">{t(lang, 'skipIntro')} →</button>
      </section>
    </>
  );
}

/** Clickable floor list with live availability count per level. */
export function FloorRail() {
  const lang = useStore(s => s.lang), mode = useStore(s => s.mode), focus = useStore(s => s.focus), walkLevel = useStore(s => s.walkLevel), units = useStore(s => s.units), hoverLevel = useStore(s => s.hoverLevel), set = useStore(s => s.set);
  if (mode !== 'explore' && mode !== 'walk') return null;
  const cur = mode === 'walk' ? walkLevel : focus;
  const pick = (lv: number) => { if (mode === 'walk') set({ walkLevel: lv < 0 ? 1 : lv }); else set({ focus: lv, selected: null, exploded: false }); };
  const levels = Array.from({ length: ROOF + 1 }, (_, i) => ROOF - i);
  return (
    <div className="rail" data-testid="floor-rail">
      {mode === 'explore' && <button className={cur < 0 ? 'on' : ''} onClick={() => pick(-1)} data-testid="lv-all">{t(lang, 'whole')}</button>}
      {levels.map(lv => {
        const avail = units.filter(u => u.level === lv && u.status === 'available').length;
        return (
          <button key={lv} className={`${cur === lv ? 'on' : ''} ${hoverLevel === lv ? 'hover' : ''}`} onClick={() => pick(lv)} onMouseEnter={() => set({ hoverLevel: lv })} onMouseLeave={() => set({ hoverLevel: null })} data-testid={`lv-${lv}`}>
            <span>{lv === 0 ? 'G' : lv === ROOF ? 'R' : num(lang, lv)}</span>
            <small>{lv === 0 ? t(lang, 'ground') : lv === ROOF ? t(lang, 'roof') : avail ? `${num(lang, avail)} ${t(lang, 'availableShort')}` : t(lang, 'sold')}</small>
          </button>
        );
      })}
    </div>
  );
}

export function ModeDock() {
  const lang = useStore(s => s.lang), mode = useStore(s => s.mode), set = useStore(s => s.set);
  if (mode === 'intro' || mode === 'tour') return null;
  return (
    <div className="dock" role="tablist">
      <button className={mode === 'explore' ? 'on' : ''} onClick={() => set({ mode: 'explore' })} data-testid="mode-explore">{t(lang, 'dollhouse')}</button>
      <button className={mode === 'walk' ? 'on' : ''} onClick={() => set({ mode: 'walk' })} data-testid="mode-walk">{t(lang, 'walk')}</button>
      <button onClick={() => useStore.getState().startTour('building')} data-testid="mode-tour">{t(lang, 'tourBuilding')}</button>
    </div>
  );
}

export function TourBar() {
  const lang = useStore(s => s.lang), tour = useStore(s => s.tour), set = useStore(s => s.set), stop = useStore(s => s.stopTour);
  if (!tour) return null;
  const upd = (p: Partial<typeof tour>) => set({ tour: { ...useStore.getState().tour!, ...p } });
  return (
    <div className="tourbar" data-testid="tourbar">
      <div className="tb-title">{tour.kind === 'unit' ? `${t(lang, 'tourOf')} · ${tour.unitId}` : t(lang, 'tourBuilding')}<span>{t(lang, 'scene')} {num(lang, tour.seg + 1)} {t(lang, 'of')} {num(lang, tour.segCount || 1)}</span></div>
      <div className="tb-progress"><i style={{ width: `${((tour.seg + tour.progress) / Math.max(1, tour.segCount)) * 100}%` }} /></div>
      <div className="tb-ctl">
        <button onClick={() => upd({ restartToken: tour.restartToken + 1, playing: true })} data-testid="tour-restart" aria-label={t(lang, 'restart')}>⟲</button>
        <button className="big" onClick={() => upd({ playing: !tour.playing })} data-testid="tour-play" aria-label={tour.playing ? t(lang, 'pause') : t(lang, 'play')}>{tour.playing ? '❚❚' : '▶'}</button>
        <button onClick={() => upd({ skipToken: tour.skipToken + 1 })} data-testid="tour-skip" aria-label={t(lang, 'skip')}>⏭</button>
        <div className="speeds" aria-label={t(lang, 'speed')}>{[0.5, 1, 1.5, 2].map(s => <button key={s} className={tour.speed === s ? 'on' : ''} onClick={() => upd({ speed: s })} data-testid={`speed-${s}`}>{num(lang, s, s % 1 ? 1 : 0)}×</button>)}</div>
        <button className="exit" onClick={stop} data-testid="tour-exit">{t(lang, 'exitTour')}</button>
      </div>
    </div>
  );
}

/** Current floor · residence · room. */
export function Caption() {
  const lang = useStore(s => s.lang), caption = useStore(s => s.caption), mode = useStore(s => s.mode);
  if (!caption || (mode !== 'tour' && mode !== 'walk')) return null;
  const outside = caption.lv < 0;
  return (
    <div className="caption" data-testid="caption">
      <div className="c-floor">{outside ? t(lang, 'exterior') : levelLabel(lang, caption.lv, ROOF)}</div>
      {!outside && caption.flat && /^Flat/.test(caption.flat) && <div className="c-flat">{flatName(lang, caption.flat)}</div>}
      <div className="c-room" data-testid="caption-room">{outside ? (lang === 'ar' ? caption.labelAr : caption.label) || '' : roomName(lang, caption.room || (/^Shop/.test(caption.flat) ? caption.flat : ''))}</div>
    </div>
  );
}

export function WalkHud() {
  const lang = useStore(s => s.lang), mode = useStore(s => s.mode);
  const joy = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), id = useRef<number | null>(null);
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(isTouch()), []);
  if (mode !== 'walk') return null;
  const moveJoy = (e: React.PointerEvent) => {
    const r = joy.current!.getBoundingClientRect(), R = r.width / 2 - 12;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = Math.hypot(dx, dy);
    if (m > R) { dx *= R / m; dy *= R / m; }
    knob.current!.style.transform = `translate(${dx}px, ${dy}px)`; bus.joy.x = dx / R; bus.joy.z = dy / R;
  };
  const end = (e: React.PointerEvent) => { if (e.pointerId !== id.current) return; id.current = null; bus.joy.x = bus.joy.z = 0; knob.current!.style.transform = ''; };
  return (
    <>
      <div className="cross" />
      <div className="hint" data-testid="walk-hint">{touch ? t(lang, 'walkHintTouch') : t(lang, 'walkHint')} · PgUp/PgDn</div>
      <div ref={joy} className={`joy ${touch ? 'show' : ''}`} data-testid="joystick"
        onPointerDown={e => { id.current = e.pointerId; try { joy.current!.setPointerCapture(e.pointerId); } catch { /* optional */ } moveJoy(e); e.preventDefault(); e.stopPropagation(); }}
        onPointerMove={e => { if (e.pointerId === id.current) { moveJoy(e); e.stopPropagation(); } }} onPointerUp={end} onPointerCancel={end}>
        <div ref={knob} className="knob" />
      </div>
    </>
  );
}

export function ExploreHint() {
  const lang = useStore(s => s.lang), mode = useStore(s => s.mode), focus = useStore(s => s.focus), selected = useStore(s => s.selected), exploded = useStore(s => s.exploded);
  if (mode !== 'explore' || selected) return null;
  return <div className="hint" data-testid="explore-hint">{exploded ? t(lang, 'explodeHint') + ' · ' : ''}{focus < 0 ? t(lang, 'hintBuilding') : t(lang, 'hintFloor')}</div>;
}

export function Loader() {
  const lang = useStore(s => s.lang), ready = useStore(s => s.ready), pct = useStore(s => s.loadPct), msg = useStore(s => s.loadMsg);
  const [gone, setGone] = useState(false);
  useEffect(() => { if (ready) { const id = setTimeout(() => setGone(true), 900); return () => clearTimeout(id); } }, [ready]);
  if (gone) return null;
  return (
    <div className={`loader ${ready ? 'done' : ''}`} data-testid="loader" style={{ backgroundImage: `linear-gradient(rgba(10,11,14,.35), rgba(10,11,14,.72)), url(${HERO_IMAGE})` }}>
      <div className="mark">◆</div><h2>{t(lang, 'brand')}</h2>
      <div className="bar"><i style={{ width: `${Math.round(pct * 100)}%` }} /></div>
      <p>{msg === 'lighting' ? t(lang, 'loadingLighting') : msg === 'structure' ? t(lang, 'loadingStructure') : t(lang, 'loading')}</p>
    </div>
  );
}

export function Toast() {
  const toast = useStore(s => s.toast), set = useStore(s => s.set);
  useEffect(() => { if (toast) { const id = setTimeout(() => set({ toast: null }), 2600); return () => clearTimeout(id); } }, [toast]);
  return toast ? <div className="toast" role="status">{toast}</div> : null;
}

/** Interior style change: soft fade and the style name shown large for 2 s. */
export function StyleBanner() {
  const lang = useStore(s => s.lang), style = useStore(s => s.style), ready = useStore(s => s.ready);
  const [show, setShow] = useState(false), first = useRef(true), [count, setCount] = useState(0);
  useEffect(() => {
    if (first.current) { first.current = false; return; }   // skip the initial mount only
    if (!ready) return;
    setShow(true); setCount(c => c + 1); const id = setTimeout(() => setShow(false), 2000); return () => clearTimeout(id);
  }, [style]);
  return <div className={`style-banner ${show ? 'show' : ''}`} data-testid="style-banner" data-count={count}><small>{t(lang, 'styleChanged')}</small>{lang === 'ar' ? STYLES[style].nameAr : STYLES[style].name}</div>;
}

export function FpsBadge() {
  const show = useStore(s => s.showFps), fps = useStore(s => s.fps), quality = useStore(s => s.quality), lang = useStore(s => s.lang);
  if (!show) return null;
  return <div className="fps" data-testid="fps">{fps.avg} fps · 1% {fps.low} · {t(lang, quality)}</div>;
}
