'use client';
import { useMemo, useState } from 'react';
import { useStore } from '@/state/store';
import { flatName, levelLabel, money, num, t, viewName } from '@/i18n';
import { CURRENCY, LEVELS, ROOF_LEVEL, TYPES, typeAt, unitId, type Slot } from '@/config/showcase';
import CINEMA from '@/config/cinema.json';
import { whatsappLink } from './links';
import type { Unit } from '@/engine/types';

const ROOF = ROOF_LEVEL;
const tower = { currency: CURRENCY, unitTypes: Object.values(TYPES) };
function Sheet({ title, children, wide, testid }: { title: string; children: React.ReactNode; wide?: boolean; testid?: string }) {
  const lang = useStore(s => s.lang), set = useStore(s => s.set);
  return (
    <div className="sheet-wrap" onClick={e => { if (e.target === e.currentTarget) set({ panel: null }); }}>
      <section className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-label={title} data-testid={testid}>
        <header><h3>{title}</h3><button className="x" onClick={() => set({ panel: null })} aria-label={t(lang, 'close')}>×</button></header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}
/** the booking table leads straight to a reservation request */
const openUnit = (u: Unit) => useStore.getState().set({ panel: 'booking', bookingUnit: u.id });

/* ---------------- availability ---------------- */
export function Availability() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites);
  const [beds, setBeds] = useState(0), [status, setStatus] = useState<'all' | Unit['status']>('available'), [floor, setFloor] = useState(0), [max, setMax] = useState(0), [sort, setSort] = useState<'price' | 'area' | 'floor'>('floor');
  const maxPrice = Math.max(...units.map(u => u.price), 1);
  const list = useMemo(() => units.filter(u => (!beds || u.bedrooms === beds) && (status === 'all' || u.status === status) && (!floor || u.level === floor) && (!max || u.price <= max))
    .sort((a, b) => sort === 'price' ? a.price - b.price : sort === 'area' ? b.area - a.area : a.level - b.level || a.flat.localeCompare(b.flat)), [units, beds, status, floor, max, sort]);
  return (
    <Sheet title={t(lang, 'availability')} wide testid="availability">
      <div className="filters">
        <label>{t(lang, 'bedrooms')}<select value={beds} onChange={e => setBeds(+e.target.value)}><option value={0}>{t(lang, 'any')}</option><option value={1}>1</option><option value={2}>2</option></select></label>
        <label>{t(lang, 'status')}<select value={status} onChange={e => setStatus(e.target.value as any)} data-testid="f-status"><option value="all">{t(lang, 'all')}</option><option value="available">{t(lang, 'available')}</option><option value="reserved">{t(lang, 'reserved')}</option><option value="sold">{t(lang, 'sold')}</option></select></label>
        <label>{t(lang, 'floor')}<select value={floor} onChange={e => setFloor(+e.target.value)}><option value={0}>{t(lang, 'allFloors')}</option>{Array.from({ length: ROOF - 2 }, (_, i) => <option key={i} value={i + 2}>{levelLabel(lang, i + 2, ROOF)}</option>)}</select></label>
        <label>{t(lang, 'maxPrice')}<select value={max} onChange={e => setMax(+e.target.value)}><option value={0}>{t(lang, 'any')}</option>{[0.6, 0.7, 0.8, 0.9].map(k => { const v = Math.round(maxPrice * k / 10000) * 10000; return <option key={k} value={v}>{money(lang, v)}</option>; })}</select></label>
        <label>{t(lang, 'sortBy')}<select value={sort} onChange={e => setSort(e.target.value as any)}><option value="floor">{t(lang, 'sortFloor')}</option><option value="price">{t(lang, 'sortPrice')}</option><option value="area">{t(lang, 'sortArea')}</option></select></label>
        <span className="count" data-testid="count">{num(lang, list.length)} {t(lang, 'resultCount')}</span>
      </div>
      {/* stacking diagram: every residence by floor, coloured by status */}
      <div className="stack" aria-hidden>
        {Array.from({ length: ROOF - 2 }, (_, i) => ROOF - 1 - i).map(lv => (
          <div className="stack-row" key={lv}><span>{num(lang, lv)}</span>{tower.unitTypes.map(ty => { const u = units.find(x => x.level === lv && x.flat === ty.flat); return u ? <button key={u.id} className={`cell s-${u.status} ${list.includes(u) ? '' : 'dim'}`} title={u.id} onClick={() => openUnit(u)} /> : null; })}</div>
        ))}
      </div>
      <div className="ulist">
        {list.length === 0 && <p className="empty">{t(lang, 'none')}</p>}
        {list.map(u => (
          <button key={u.id} className="urow" onClick={() => openUnit(u)} data-testid={`row-${u.id}`}>
            <span className="uid">{u.id}</span><span>{levelLabel(lang, u.level, ROOF)}</span><span>{flatName(lang, u.flat)}</span>
            <span>{num(lang, u.bedrooms)} {t(lang, 'bedroom')}</span><span>{num(lang, u.area, 1)} {t(lang, 'sqm')}</span><span>{viewName(lang, u.view)}</span>
            <span className={`status s-${u.status}`}>{t(lang, u.status)}</span><strong>{u.status === 'sold' ? '—' : money(lang, u.price)}</strong>{favorites.includes(u.id) ? <span className="heart">♥</span> : <span />}
          </button>
        ))}
      </div>
      <p className="note">{t(lang, 'sampleNote')}</p>
    </Sheet>
  );
}

/* ---------------- favourites & compare ---------------- */
export function Favorites() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites), toggle = useStore(s => s.toggleFavorite);
  const list = units.filter(u => favorites.includes(u.id));
  return (
    <Sheet title={t(lang, 'favorites')} testid="favorites">
      {list.length === 0 ? <p className="empty">{t(lang, 'favEmpty')}</p> : list.map(u => (
        <div className="fav" key={u.id}><div><b>{u.id}</b> · {flatName(lang, u.flat)} · {levelLabel(lang, u.level, ROOF)}<br /><small>{money(lang, u.price)} · {t(lang, u.status)}</small></div><button onClick={() => openUnit(u)}>{t(lang, 'open')}</button><button onClick={() => toggle(u.id)}>{t(lang, 'remove')}</button></div>
      ))}
    </Sheet>
  );
}
export function Compare() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), compare = useStore(s => s.compare), toggle = useStore(s => s.toggleCompare);
  const list = compare.map(id => units.find(u => u.id === id)).filter(Boolean) as Unit[];
  const rows: [string, (u: Unit) => string][] = [
    [t(lang, 'floor'), u => levelLabel(lang, u.level, ROOF)], [t(lang, 'type'), u => `${u.type} · ${flatName(lang, u.flat)}`], [t(lang, 'area'), u => `${num(lang, u.area, 1)} ${t(lang, 'sqm')}`],
    [t(lang, 'bedrooms'), u => num(lang, u.bedrooms) + (tower.unitTypes.find(x => x.code === u.type)?.maid ? ` + ${t(lang, 'maid')}` : '')], [t(lang, 'bathrooms'), u => num(lang, u.bathrooms)],
    [t(lang, 'view'), u => viewName(lang, u.view)], [t(lang, 'status'), u => t(lang, u.status)], [t(lang, 'price'), u => money(lang, u.price)], [`${t(lang, 'price')} / ${t(lang, 'sqm')}`, u => money(lang, u.price / u.area)]
  ];
  return (
    <Sheet title={t(lang, 'compareTitle')} wide testid="compare">
      {list.length === 0 ? <p className="empty">{t(lang, 'compareEmpty')}</p> : (
        <table className="cmp"><thead><tr><th />{list.map(u => <th key={u.id}>{u.id}<button className="link" onClick={() => toggle(u.id)}>{t(lang, 'remove')}</button></th>)}</tr></thead>
          <tbody>{rows.map(([k, f]) => <tr key={k}><th>{k}</th>{list.map(u => <td key={u.id}>{f(u)}</td>)}</tr>)}<tr><th /> {list.map(u => <td key={u.id}><button onClick={() => openUnit(u)}>{t(lang, 'open')}</button></td>)}</tr></tbody></table>
      )}
    </Sheet>
  );
}

/* ---------------- booking ---------------- */
export function Booking() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), bookingUnit = useStore(s => s.bookingUnit), set = useStore(s => s.set);
  const [f, setF] = useState({ name: '', phone: '', email: '', message: '', contact: 'whatsapp', unitId: bookingUnit || '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle'), [err, setErr] = useState('');
  const u = units.find(x => x.id === f.unitId);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !/^[+\d][\d\s-]{6,}$/.test(f.phone.trim())) { setErr(t(lang, 'required')); return; }
    setErr(''); setState('sending');
    try {
      const res = await fetch('/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...f, type: 'reservation', lang, source: 'web-3d' }) });
      if (!res.ok) throw new Error(String(res.status));
      setState('sent');
    } catch { setState('error'); setErr(lang === 'ar' ? 'تعذر الإرسال، حاول مجدداً أو تواصل عبر واتساب.' : 'Could not send — please try again or use WhatsApp.'); }
  };
  return (
    <Sheet title={t(lang, 'bookingTitle')} testid="booking">
      {state === 'sent' ? <p className="ok" data-testid="sent">{t(lang, 'sent')}</p> : (
        <form onSubmit={submit} className="form">
          <label>{t(lang, 'interest')}<select value={f.unitId} onChange={e => setF({ ...f, unitId: e.target.value })}><option value="">—</option>{units.filter(x => x.status !== 'sold').map(x => <option key={x.id} value={x.id}>{x.id} · {flatName(lang, x.flat)} · {levelLabel(lang, x.level, ROOF)}</option>)}</select></label>
          {u && <p className="hint-line">{num(lang, u.area, 1)} {t(lang, 'sqm')} · {num(lang, u.bedrooms)} {t(lang, 'bedroom')} · {money(lang, u.price)}</p>}
          <label>{t(lang, 'name')}<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} autoComplete="name" name="name" /></label>
          <label>{t(lang, 'phone')}<input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} inputMode="tel" autoComplete="tel" name="phone" dir="ltr" /></label>
          <label>{t(lang, 'email')}<input value={f.email} onChange={e => setF({ ...f, email: e.target.value })} type="email" autoComplete="email" name="email" dir="ltr" /></label>
          <label>{t(lang, 'preferred')}<select value={f.contact} onChange={e => setF({ ...f, contact: e.target.value })}><option value="whatsapp">{t(lang, 'whatsapp')}</option><option value="call">{t(lang, 'call')}</option><option value="email">{t(lang, 'email')}</option></select></label>
          <label>{t(lang, 'message')}<textarea value={f.message} onChange={e => setF({ ...f, message: e.target.value })} rows={3} name="message" /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="actions"><button className="gold" type="submit" disabled={state === 'sending'} data-testid="send">{t(lang, 'send')}</button><a className="btn wa" href={whatsappLink(lang, u ? u.id : undefined)} target="_blank" rel="noopener noreferrer">{t(lang, 'whatsapp')}</a></div>
        </form>
      )}
    </Sheet>
  );
}

/* ---------------- show residences: the 24 on the building film, for touch screens and quick access ---------------- */
/** the furnished model of a residence (last frame of its dive) */
const READY = (CINEMA as { ready?: string[] }).ready;
const ready = (k: string) => !READY || READY.includes(k);
const Thumb = ({ k }: { k: string }) => <img className="thumb" src={`/media/dive/${k}.jpg?v=${(CINEMA as { version: string }).version}`} alt="" loading="lazy" onError={e => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />;
export function Residences() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), set = useStore(s => s.set);
  const open = (key: string) => set({ panel: null, selected: key });
  return (
    <Sheet title={t(lang, 'residences')} wide testid="residences">
      <div className="resgrid">
        {ready('roof') && <button className="rescard" onClick={() => open('roof')} data-testid="res-roof"><Thumb k="roof" /><small>{t(lang, 'roof')}</small><b>{t(lang, 'roofGarden')}</b><span>{t(lang, 'roofDesc')}</span></button>}
        {ready('amenity') && <button className="rescard" onClick={() => open('amenity')} data-testid="res-amenity"><Thumb k="amenity" /><small>{levelLabel(lang, 1, ROOF)}</small><b>{t(lang, 'amenityTitle')}</b><span>{t(lang, 'amenityDesc')}</span></button>}
        {LEVELS.flatMap(level => (['R1', 'R2', 'L'] as Slot[]).filter(slot => ready(`${level}-${slot}`)).map(slot => {
          const type = typeAt(level, slot), tp = TYPES[type], u = units.find(x => x.id === unitId(level, type));
          return (
            <button key={level + slot} className="rescard" onClick={() => open(`${level}-${slot}`)} data-testid={`res-${level}-${slot}`}>
              <Thumb k={`${level}-${slot}`} /><small>{levelLabel(lang, level, ROOF)}</small><b>{flatName(lang, tp.flat)}</b>
              <span>{num(lang, tp.bedrooms)} {t(lang, 'bedroom')} · {num(lang, tp.area, 1)} {t(lang, 'sqm')}</span>
              {u && <em className={`s-${u.status}`}>{u.status === 'sold' ? t(lang, 'sold') : money(lang, u.price, CURRENCY)}</em>}
            </button>
          );
        }))}
      </div>
    </Sheet>
  );
}

export function Panels() {
  const panel = useStore(s => s.panel);
  if (panel === 'availability') return <Availability />;
  if (panel === 'favorites') return <Favorites />;
  if (panel === 'compare') return <Compare />;
  if (panel === 'booking') return <Booking />;
  if (panel === 'residences') return <Residences />;
  return null;
}
