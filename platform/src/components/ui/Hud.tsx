'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import { levelLabel, money, num, t } from '@/i18n';
import { tower } from '@/projects/residential-tower';
import { HERO_IMAGE, HERO_VIDEO } from '@/config/media';

const ROOF = tower.levels.length - 1;
const floorTitle = (lang: 'en' | 'ar', lv: number) => (lv === 1 ? (lang === 'ar' ? tower.levels[1].nameAr : tower.levels[1].name) : levelLabel(lang, lv, ROOF));

export function TopNav() {
  const lang = useStore(s => s.lang), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), set = useStore(s => s.set);
  const [menu, setMenu] = useState(false);
  const go = (p: any) => { set({ panel: p }); setMenu(false); };
  return (
    <header className="nav">
      <button className="brand" onClick={() => set({ focus: -1, selected: null, panel: null })} data-testid="brand">
        <span className="mark">◆</span><span>{t(lang, 'brand')}</span>
      </button>
      <nav className={menu ? 'open' : ''}>
        <button onClick={() => go('availability')} data-testid="nav-availability">{t(lang, 'availability')}</button>
        <button onClick={() => go('favorites')} data-testid="nav-fav">{t(lang, 'favorites')}{favorites.length ? <i>{num(lang, favorites.length)}</i> : null}</button>
        <button onClick={() => go('compare')} data-testid="nav-compare">{t(lang, 'compare')}{compare.length ? <i>{num(lang, compare.length)}</i> : null}</button>
        <button className="gold" onClick={() => { set({ bookingUnit: useStore.getState().selected }); go('booking'); }} data-testid="nav-contact">{t(lang, 'contact')}</button>
      </nav>
      <button className="lang" onClick={() => set({ lang: lang === 'en' ? 'ar' : 'en' })} data-testid="lang">{lang === 'en' ? 'العربية' : 'English'}</button>
      <button className="burger" aria-label={t(lang, 'menu')} onClick={() => setMenu(!menu)}>☰</button>
    </header>
  );
}

/** Home: the building on film. Floors are chosen from the rail on the side. */
export function Home() {
  const lang = useStore(s => s.lang), focus = useStore(s => s.focus), hoverLevel = useStore(s => s.hoverLevel), units = useStore(s => s.units), set = useStore(s => s.set);
  const video = useRef<HTMLVideoElement>(null);
  const show = focus < 0;
  useEffect(() => { const v = video.current; if (!v) return; if (show) v.play().catch(() => {}); else v.pause(); }, [show]);
  const lv = hoverLevel, list = lv !== null ? units.filter(u => u.level === lv) : [], avail = list.filter(u => u.status === 'available');
  return (
    <section className={`home ${show ? 'show' : ''}`} data-testid="home" aria-hidden={!show}>
      <video ref={video} className="home-video" src={HERO_VIDEO || undefined} poster={HERO_IMAGE} muted loop playsInline autoPlay preload="auto" />
      <div className="home-shade" />
      <div className="home-copy">
        <p className="eyebrow">{t(lang, 'tagline')}</p>
        <h1>{t(lang, 'heroTitle')}</h1>
        <p className="sub">{t(lang, 'heroSub')}</p>
        <div className="hero-cta">
          <button className="gold" onClick={() => set({ panel: 'availability' })} data-testid="cta-explore">{t(lang, 'explore')}</button>
          <button className="ghost" onClick={() => set({ panel: 'booking', bookingUnit: null })}>{t(lang, 'contact')}</button>
        </div>
      </div>
      {lv !== null && (
        <div className="floor-card" data-testid="floor-card">
          <small>{t(lang, 'floor')}</small>
          <strong>{lv === 0 ? 'G' : lv === ROOF ? 'R' : num(lang, lv)}</strong>
          <span>{lv === 0 ? t(lang, 'groundDesc') : lv === ROOF ? t(lang, 'roofDesc') : lv === 1 ? t(lang, 'amenityDesc') : `${num(lang, avail.length)} ${t(lang, 'availableShort')} · ${t(lang, 'from')} ${avail.length ? money(lang, Math.min(...avail.map(u => u.price))) : '—'}`}</span>
        </div>
      )}
      <p className="home-hint">{t(lang, 'homeHint')}</p>
    </section>
  );
}

/** Clickable floor list with live availability per level. */
export function FloorRail() {
  const lang = useStore(s => s.lang), focus = useStore(s => s.focus), units = useStore(s => s.units), hoverLevel = useStore(s => s.hoverLevel), set = useStore(s => s.set);
  const levels = Array.from({ length: ROOF + 1 }, (_, i) => ROOF - i);
  return (
    <div className={`rail ${focus < 0 ? 'on-film' : ''}`} data-testid="floor-rail">
      {levels.map(lv => {
        const avail = units.filter(u => u.level === lv && u.status === 'available').length;
        return (
          <button key={lv} className={`${focus === lv ? 'on' : ''} ${hoverLevel === lv ? 'hover' : ''}`} onClick={() => set({ focus: lv, selected: null, hoverLevel: null })}
            onMouseEnter={() => set({ hoverLevel: lv })} onMouseLeave={() => set({ hoverLevel: null })} onFocus={() => set({ hoverLevel: lv })} onBlur={() => set({ hoverLevel: null })} data-testid={`lv-${lv}`}>
            <span>{lv === 0 ? 'G' : lv === ROOF ? 'R' : num(lang, lv)}</span>
            <small>{lv === 0 ? t(lang, 'shops') : lv === ROOF ? t(lang, 'roof') : lv === 1 ? t(lang, 'amenity') : avail ? `${num(lang, avail)} ${t(lang, 'availableShort')}` : t(lang, 'sold')}</small>
          </button>
        );
      })}
    </div>
  );
}

/** Floor view header: back to the building, floor title, hint. */
export function FloorHeader() {
  const lang = useStore(s => s.lang), focus = useStore(s => s.focus), selected = useStore(s => s.selected), set = useStore(s => s.set);
  if (focus < 0) return null;
  return (
    <div className="floorhead" data-testid="floorhead">
      <button className="back" onClick={() => (selected ? set({ selected: null }) : set({ focus: -1 }))} data-testid="back">← {selected ? floorTitle(lang, focus) : t(lang, 'building')}</button>
      <h2>{floorTitle(lang, focus)}</h2>
      <p>{focus === 0 ? t(lang, 'groundDesc') : focus === ROOF ? t(lang, 'roofDesc') : focus === 1 ? t(lang, 'amenityDesc') : t(lang, 'hintFloor')}</p>
    </div>
  );
}

export function Loader() {
  const lang = useStore(s => s.lang), ready = useStore(s => s.ready), focus = useStore(s => s.focus), pct = useStore(s => s.loadPct);
  // the film home screen is usable at once; the loader only covers the 3D model while it builds
  if (ready || focus < 0) return null;
  return (
    <div className="loader" data-testid="loader" style={{ backgroundImage: `linear-gradient(rgba(10,11,14,.55), rgba(10,11,14,.8)), url(${HERO_IMAGE})` }}>
      <div className="mark">◆</div><h2>{t(lang, 'brand')}</h2>
      <div className="bar"><i style={{ width: `${Math.round(pct * 100)}%` }} /></div>
      <p>{t(lang, 'loading')}</p>
    </div>
  );
}

export function Toast() {
  const toast = useStore(s => s.toast), set = useStore(s => s.set);
  useEffect(() => { if (toast) { const id = setTimeout(() => set({ toast: null }), 2600); return () => clearTimeout(id); } }, [toast]);
  return toast ? <div className="toast" role="status">{toast}</div> : null;
}

export function FpsBadge() {
  const show = useStore(s => s.showFps), fps = useStore(s => s.fps), quality = useStore(s => s.quality), lang = useStore(s => s.lang);
  if (!show) return null;
  return <div className="fps" data-testid="fps">{fps.avg} fps · 1% {fps.low} · {t(lang, quality)}</div>;
}
