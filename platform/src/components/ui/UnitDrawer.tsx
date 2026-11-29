'use client';
import { useMemo, useState } from 'react';
import { useStore } from '@/state/store';
import { flatName, levelLabel, money, num, t, viewName } from '@/i18n';
import { tower } from '@/projects/residential-tower';
import { UnitPlan } from './PlanSvg';
import { WHATSAPP } from '@/config/media';
import type { Unit } from '@/engine/types';

export const whatsappLink = (lang: 'en' | 'ar', u?: Unit) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(u ? `${t(lang, 'shareWhats')} ${u.id} (${flatName(lang, u.flat)}, ${levelLabel(lang, u.level, tower.levels.length - 1)})` : t(lang, 'shareWhats'))}`;

/** Standard amortised instalment: M = P·r / (1 − (1 + r)^−n). */
export function instalment(price: number, downPct: number, years: number, ratePct: number) {
  const P = price * (1 - downPct / 100), n = years * 12, r = ratePct / 100 / 12;
  const m = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
  return { financed: P, monthly: m, total: m * n + price * (downPct / 100) };
}

export function Calculator({ price }: { price: number }) {
  const lang = useStore(s => s.lang);
  const [down, setDown] = useState(20), [years, setYears] = useState(15), [rate, setRate] = useState(5.5);
  const r = useMemo(() => instalment(price, down, years, rate), [price, down, years, rate]);
  return (
    <div className="calc" data-testid="calculator">
      <label><span>{t(lang, 'downPayment')} <b>{num(lang, down)}% · {money(lang, price * down / 100)}</b></span><input type="range" min={10} max={60} step={5} value={down} onChange={e => setDown(+e.target.value)} aria-label={t(lang, 'downPayment')} /></label>
      <label><span>{t(lang, 'years')} <b>{num(lang, years)}</b></span><input type="range" min={1} max={25} value={years} onChange={e => setYears(+e.target.value)} aria-label={t(lang, 'years')} /></label>
      <label><span>{t(lang, 'rate')} <b>{num(lang, rate, 1)}%</b></span><input type="range" min={0} max={10} step={0.25} value={rate} onChange={e => setRate(+e.target.value)} aria-label={t(lang, 'rate')} /></label>
      <div className="calc-out"><div><small>{t(lang, 'monthly')}</small><strong data-testid="monthly">{money(lang, r.monthly)}</strong></div><div><small>{t(lang, 'financed')}</small><span>{money(lang, r.financed)}</span></div><div><small>{t(lang, 'totalCost')}</small><span>{money(lang, r.total)}</span></div></div>
    </div>
  );
}

export function UnitDrawer() {
  const lang = useStore(s => s.lang), selected = useStore(s => s.selected), units = useStore(s => s.units), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), mode = useStore(s => s.mode);
  const st = useStore.getState();
  const u = units.find(x => x.id === selected);
  const [tab, setTab] = useState<'plan' | 'calc'>('plan');
  if (!u || mode !== 'explore') return null;
  const type = tower.unitTypes.find(x => x.code === u.type)!;
  const fav = favorites.includes(u.id), cmp = compare.includes(u.id), open = u.status !== 'sold';
  return (
    <aside className="drawer" data-testid="unit-drawer" aria-label={u.id}>
      <button className="x" onClick={() => st.set({ selected: null })} aria-label={t(lang, 'close')}>×</button>
      <div className="eyebrow">{levelLabel(lang, u.level, tower.levels.length - 1)} · {t(lang, 'type')} {u.type}</div>
      <h2>{flatName(lang, u.flat)} <span className="uid">{u.id}</span></h2>
      <div className={`status s-${u.status}`}>{t(lang, u.status)}</div>
      <div className="price">{u.status === 'sold' ? '—' : money(lang, u.price, tower.currency)}</div>
      <dl className="facts">
        <div><dt>{t(lang, 'area')}</dt><dd>{num(lang, u.area, 1)} {t(lang, 'sqm')}</dd></div>
        <div><dt>{t(lang, 'bedrooms')}</dt><dd>{num(lang, u.bedrooms)}{type.maid ? ` + ${t(lang, 'maid')}` : ''}</dd></div>
        <div><dt>{t(lang, 'bathrooms')}</dt><dd>{num(lang, u.bathrooms)}</dd></div>
        <div><dt>{t(lang, 'balconies')}</dt><dd>{num(lang, type.balconies)}</dd></div>
        <div><dt>{t(lang, 'view')}</dt><dd>{viewName(lang, u.view)}</dd></div>
      </dl>
      <div className="tabs"><button className={tab === 'plan' ? 'on' : ''} onClick={() => setTab('plan')}>{t(lang, 'plan')}</button><button className={tab === 'calc' ? 'on' : ''} onClick={() => setTab('calc')} data-testid="tab-calc">{t(lang, 'calculator')}</button></div>
      {tab === 'plan' ? <UnitPlan unit={u} /> : <Calculator price={u.price} />}
      <div className="actions">
        <button className="primary" onClick={() => st.startTour('unit', u.id)} data-testid="unit-tour">{t(lang, 'tourApartment')}</button>
        <button onClick={() => st.set({ mode: 'walk' })} data-testid="unit-walk">{t(lang, 'walkInside')}</button>
      </div>
      <div className="actions sm">
        <button className={fav ? 'on' : ''} onClick={() => st.toggleFavorite(u.id)} data-testid="fav">{fav ? '♥ ' + t(lang, 'removeFav') : '♡ ' + t(lang, 'addFav')}</button>
        <button className={cmp ? 'on' : ''} onClick={() => st.toggleCompare(u.id)} data-testid="cmp">{cmp ? t(lang, 'inCompare') : t(lang, 'addCompare')}</button>
        <a className="btn wa" href={whatsappLink(lang, u)} target="_blank" rel="noopener noreferrer">{t(lang, 'whatsapp')}</a>
      </div>
      {open && <button className="gold wide" onClick={() => st.set({ panel: 'booking', bookingUnit: u.id })} data-testid="reserve">{t(lang, 'reserve')}</button>}
      <p className="note">{t(lang, 'sampleNote')}</p>
    </aside>
  );
}
