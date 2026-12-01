'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import { flatName, levelLabel, money, num, roomName, t } from '@/i18n';
import { AMENITY_ZONE, CURRENCY, IMG, LEVELS, MEDIA, ROOF_LEVEL, ROOF_ZONE, TYPES, cardAnchor, centre, typeAt, unitId, zone, type Poly, type Slot } from '@/config/showcase';
import { HERO_IMAGE, HERO_VIDEO } from '@/config/media';
import TOURS from '@/config/tours.json';
import { whatsappLink } from './links';

type Pick = { kind: 'unit'; level: number; slot: Slot; type: string } | { kind: 'roof' } | { kind: 'amenity' };
type Stage = 'home' | 'dive' | 'model' | 'tour';
const keyOf = (p: Pick) => (p.kind === 'unit' ? `${p.level}-${p.slot}` : p.kind);
const polyOf = (p: Pick): Poly => (p.kind === 'unit' ? zone(p.level, p.slot) : p.kind === 'roof' ? ROOF_ZONE : AMENITY_ZONE);
const mediaKey = (p: Pick) => (p.kind === 'unit' ? p.type : p.kind === 'roof' ? 'R' : 'L1');
const pts = (p: Poly) => p.map(q => q.join(',')).join(' ');
const ZOOM = 3.2;
const tours = TOURS as Record<string, { video: string; poster: string; rooms: { key: string; src: string }[] }>;

/**
 * The whole visitor journey on film:
 *   home   the tower; moving over the facade pauses the film and outlines a residence
 *   dive   the picture pushes into that residence and hands over to the dive film
 *   model  the furnished residence seen from above, with its facts and price
 *   tour   the room-by-room walkthrough film
 */
export function Showcase() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), panel = useStore(s => s.panel), set = useStore(s => s.set);
  const [stage, setStage] = useState<Stage>('home');
  const [hover, setHover] = useState<Pick | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [still, setStill] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [byTouch, setByTouch] = useState(false);
  const hero = useRef<HTMLVideoElement>(null), dive = useRef<HTMLVideoElement>(null), tourV = useRef<HTMLVideoElement>(null);
  const resume = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touch = useRef(false);
  useEffect(() => { touch.current = window.matchMedia('(hover: none)').matches; }, []);

  const zones = useMemo(() => {
    const list: Pick[] = [{ kind: 'roof' }];
    for (const level of LEVELS) for (const slot of ['L', 'R1', 'R2'] as Slot[]) list.push({ kind: 'unit', level, slot, type: typeAt(level, slot) });
    list.push({ kind: 'amenity' });
    return list;
  }, []);
  const unitOf = (p: Pick | null) => (p && p.kind === 'unit' ? units.find(u => u.id === unitId(p.level, p.type)) : undefined);

  /* film pauses while the visitor is choosing, and carries on when they stop */
  const enter = (p: Pick) => { if (stage !== 'home') return; if (resume.current) clearTimeout(resume.current); hero.current?.pause(); setHover(p); const k = mediaKey(p); if (dive.current && !dive.current.src.endsWith(MEDIA.dive(k))) { dive.current.src = MEDIA.dive(k); dive.current.load(); } };
  const leave = () => { if (touch.current) return; setHover(null); if (resume.current) clearTimeout(resume.current); resume.current = setTimeout(() => { if (stage === 'home') hero.current?.play().catch(() => {}); }, 700); };
  useEffect(() => { if (stage === 'home' && !hover && !panel) hero.current?.play().catch(() => {}); if (panel) hero.current?.pause(); }, [stage, panel]);

  const start = (p: Pick) => {
    setPick(p); setHover(null); setStage('dive'); setStill(null);
    const v = dive.current; if (!v) return;
    const k = MEDIA.dive(mediaKey(p)); if (!v.src.endsWith(k)) { v.src = k; v.load(); }
    v.currentTime = 0;
    setTimeout(() => { v.play().catch(() => setStage('model')); }, 520);   // the push-in leads, the film takes over
  };
  // touch has no hover: the first tap shows the card, the card's button (or a second tap) enters
  const down = useRef({ touch: false, wasOn: false });
  const press = (p: Pick, e: React.PointerEvent) => { down.current = { touch: e.pointerType !== 'mouse', wasOn: !!hover && keyOf(hover) === keyOf(p) }; if (e.pointerType !== 'mouse') touch.current = true; };
  const click = (p: Pick) => { if (stage !== 'home') return; if (down.current.touch && !down.current.wasOn) { enter(p); setByTouch(true); return; } start(p); };
  const home = () => { setStage('home'); setPick(null); setHover(null); setStill(null); dive.current?.pause(); tourV.current?.pause(); };
  const tourOf = (p: Pick | null) => (p ? tours[mediaKey(p)] ?? null : null);
  const startTour = () => { setStage('tour'); setStill(null); const v = tourV.current; if (v) { v.currentTime = 0; v.play().catch(() => {}); } };

  /* after the dive, the walkthrough begins by itself unless the visitor takes over */
  useEffect(() => {
    if (stage !== 'model' || !tourOf(pick)) { setCount(0); return; }
    setCount(5); const id = setInterval(() => setCount(c => { if (c <= 1) { clearInterval(id); startTour(); return 0; } return c - 1; }), 1000);
    return () => clearInterval(id);
  }, [stage, pick]);
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && stage !== 'home' && !useStore.getState().panel) home(); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [stage]);
  // lets the residences list and tests open a residence directly
  useEffect(() => { (window as any).__showcase = { start, home, stage: () => stage }; });
  const openRef = useStore(s => s.selected);
  useEffect(() => {
    if (!openRef) return; set({ selected: null });
    if (openRef === 'roof') { start({ kind: 'roof' }); return; }
    if (openRef === 'amenity') { start({ kind: 'amenity' }); return; }
    const m = /^(\d+)-(L|R1|R2)$/.exec(openRef); if (m) start({ kind: 'unit', level: +m[1], slot: m[2] as Slot, type: typeAt(+m[1], m[2] as Slot) });
  }, [openRef]);

  const shown = hover || (stage === 'home' ? null : pick), u = unitOf(shown), tp = shown?.kind === 'unit' ? TYPES[shown.type] : null;
  const origin = pick ? centre(polyOf(pick)) : [IMG.w / 2, IMG.h / 2];
  const anchor = hover ? cardAnchor(polyOf(hover)) : null, tr = tourOf(pick);
  const facts = tp && u ? [`${num(lang, tp.bedrooms)} ${t(lang, 'bedroom')}${tp.maid ? ` + ${t(lang, 'maid')}` : ''}`, `${num(lang, tp.bathrooms)} ${t(lang, 'bathrooms')}`, `${num(lang, tp.area, 1)} ${t(lang, 'sqm')}`, `${num(lang, tp.balconies)} ${t(lang, 'balconies')}`] : [];
  const title = (p: Pick) => p.kind === 'roof' ? t(lang, 'roofGarden') : p.kind === 'amenity' ? t(lang, 'amenityTitle') : `${flatName(lang, TYPES[p.type].flat)}`;
  const priceLine = u ? (u.status === 'sold' ? t(lang, 'sold') : `${t(lang, u.status)} · ${money(lang, u.price, CURRENCY)}`) : '';

  return (
    <section className={`show stage-${stage} ${hover ? 'has-hover' : ''}`} data-testid="showcase" data-stage={stage}>
      {/* the building: film + facade zones, all in the picture's own coordinates */}
      <div className="stagebox" style={{ transformOrigin: `${(origin[0] / IMG.w) * 100}% ${(origin[1] / IMG.h) * 100}%`, transform: stage === 'home' ? 'none' : `scale(${ZOOM})` }}>
        <video ref={hero} className="fill" src={HERO_VIDEO} poster={HERO_IMAGE} muted loop playsInline autoPlay preload="auto" data-testid="hero-video" />
        <svg className="zones" viewBox={`0 0 ${IMG.w} ${IMG.h}`} preserveAspectRatio="none" aria-label={t(lang, 'homeHint')}>
          {zones.map(z => (
            <polygon key={keyOf(z)} points={pts(polyOf(z))} className={`zone ${hover && keyOf(hover) === keyOf(z) ? 'on' : ''}`} data-testid={`zone-${keyOf(z)}`} tabIndex={stage === 'home' ? 0 : -1} role="button" aria-label={z.kind === 'unit' ? `${levelLabel(lang, z.level, ROOF_LEVEL)} ${title(z)}` : title(z)}
              onPointerEnter={e => { if (e.pointerType === 'mouse') enter(z); }} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }} onFocus={() => enter(z)} onPointerDown={e => press(z, e)} onClick={() => click(z)} onKeyDown={e => { if (e.key === 'Enter') start(z); }} />
          ))}
          {hover && anchor && <line className="lead" x1={Math.max(...polyOf(hover).map(q => q[0]))} y1={centre(polyOf(hover))[1]} x2={anchor[0]} y2={anchor[1]} />}
        </svg>
        {hover && anchor && stage === 'home' && (
          <div className={`zcard ${byTouch ? 'touch' : ''}`} data-testid="zone-card" style={{ left: `${(anchor[0] / IMG.w) * 100}%`, top: `${(anchor[1] / IMG.h) * 100}%` }}>
            <small>{hover.kind === 'unit' ? t(lang, 'floor') : hover.kind === 'roof' ? t(lang, 'roof') : t(lang, 'floor')}</small>
            <strong>{hover.kind === 'unit' ? num(lang, hover.level) : hover.kind === 'roof' ? 'R' : num(lang, 1)}</strong>
            <div><b>{title(hover)}</b>{facts.length > 0 && <span>{facts.slice(0, 3).join(' · ')}</span>}{hover.kind === 'roof' && <span>{t(lang, 'roofDesc')}</span>}{hover.kind === 'amenity' && <span>{t(lang, 'amenityDesc')}</span>}{priceLine && <em className={`s-${u!.status}`}>{priceLine}</em>}</div>
            <button className="gold" onClick={() => start(hover)} data-testid="zone-enter">{t(lang, 'enter')}</button>
          </div>
        )}
      </div>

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
      <p className="home-hint">{t(lang, 'homeHint2')}</p>

      {/* dive film → furnished model */}
      <video ref={dive} className={`fill dive ${stage === 'dive' || stage === 'model' || stage === 'tour' ? 'show' : ''}`} muted playsInline preload="none" onEnded={() => setStage(s => (s === 'dive' ? 'model' : s))} onError={() => setStage(s => (s === 'dive' ? 'model' : s))} data-testid="dive-video" />
      {pick && <img className={`fill cut ${stage === 'model' || stage === 'tour' ? 'show' : ''}`} src={MEDIA.cut(mediaKey(pick))} alt="" data-testid="cutaway" />}

      {pick && stage !== 'home' && (
        <div className={`model-ui ${stage === 'model' ? 'show' : ''}`} data-testid="model-ui">
          <div className="m-head">
            <button className="back" onClick={home} data-testid="back">← {t(lang, 'building')}</button>
            <p className="eyebrow">{pick.kind === 'unit' ? `${levelLabel(lang, pick.level, ROOF_LEVEL)} · ${t(lang, 'type')} ${pick.type}` : pick.kind === 'roof' ? t(lang, 'roof') : levelLabel(lang, 1, ROOF_LEVEL)}</p>
            <h2>{title(pick)}</h2>
            {facts.length > 0 && <ul className="facts-line">{facts.map(f => <li key={f}>{f}</li>)}</ul>}
            {pick.kind === 'roof' && <p className="m-desc">{t(lang, 'roofLong')}</p>}
            {pick.kind === 'amenity' && <p className="m-desc">{t(lang, 'amenityLong')}</p>}
            {u && <div className="tour-price"><span className={`status s-${u.status}`}>{t(lang, u.status)}</span><strong>{u.status === 'sold' ? '—' : money(lang, u.price, CURRENCY)}</strong></div>}
          </div>
          <div className="m-actions">
            {tr && <button className="primary" onClick={startTour} data-testid="start-tour">▶ {t(lang, 'walkthrough')}{count > 0 ? ` · ${num(lang, count)}` : ''}</button>}
            {u && u.status !== 'sold' && <button className="gold" onClick={() => { setCount(0); set({ panel: 'booking', bookingUnit: u.id }); }} data-testid="reserve">{t(lang, 'reserve')}</button>}
            {u && <button className={favorites.includes(u.id) ? 'on' : ''} onClick={() => useStore.getState().toggleFavorite(u.id)} data-testid="fav">{favorites.includes(u.id) ? '♥' : '♡'} {t(lang, 'addFav')}</button>}
            {u && <button className={compare.includes(u.id) ? 'on' : ''} onClick={() => useStore.getState().toggleCompare(u.id)} data-testid="cmp">{t(lang, 'addCompare')}</button>}
            <a className="btn wa" href={whatsappLink(lang, u ? `${u.id} (${flatName(lang, u.flat)})` : undefined)} target="_blank" rel="noopener noreferrer">{t(lang, 'whatsapp')}</a>
          </div>
        </div>
      )}

      {/* walkthrough */}
      {tr && (
        <div className={`tourstage ${stage === 'tour' ? 'show' : ''}`} data-testid="tourstage">
          {still ? <img className="fill contain" src={still} alt="" /> : null}
          <video ref={tourV} className={`fill contain ${still ? 'hidden' : ''}`} src={stage === 'tour' || stage === 'model' ? tr.video : undefined} poster={tr.poster} playsInline controls={stage === 'tour'} preload="metadata" onEnded={() => setStage('model')} data-testid="tour-video" />
          <div className="tour-top"><button className="back" onClick={() => { tourV.current?.pause(); setStage('model'); }} data-testid="tour-back">← {pick ? title(pick) : ''}</button>{u && <strong>{u.status === 'sold' ? '' : money(lang, u.price, CURRENCY)}</strong>}</div>
          <div className="chips tour-chips">
            <button className={!still ? 'on' : ''} onClick={() => { setStill(null); tourV.current?.play().catch(() => {}); }}>▶ {t(lang, 'walkthroughTitle')}</button>
            {tr.rooms.map(r => <button key={r.key} className={still === r.src ? 'on' : ''} onClick={() => { tourV.current?.pause(); setStill(r.src); }}>{roomName(lang, r.key)}</button>)}
          </div>
        </div>
      )}
    </section>
  );
}
