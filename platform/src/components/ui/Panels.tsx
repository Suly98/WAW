'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import { count, facts, flatName, levelLabel, money, num, t, viewName } from '@/i18n';
import { CURRENCY, LEVELS, ROOF_LEVEL, TYPES, unitId } from '@/config/showcase';
import { keyOf, MEDIA, placesOf, roomsOf } from '@/config/journey';
import { whatsappLink, whatsappRequest } from './links';
import type { Unit } from '@/engine/types';

const ROOF = ROOF_LEVEL, FLATS = Object.values(TYPES), codeOf = (u: Unit) => FLATS.find(x => x.flat === u.flat)!.code;
const pictureOf = (plan: string) => MEDIA.roomSmall(plan, roomsOf(plan)[0].id);
/** the show residence closest to a unit: the same type, on the nearest floor where it can be visited */
const nearest = (u: Unit) => placesOf(codeOf(u)).sort((a, b) => Math.abs(a.level - u.level) - Math.abs(b.level - u.level))[0];

function Sheet({ title, children, wide, testid }: { title: string; children: React.ReactNode; wide?: boolean; testid?: string }) {
  const lang = useStore(s => s.lang), set = useStore(s => s.set), box = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null; box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); set({ panel: null }); }
      if (e.key !== 'Tab' || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea')].filter(x => x.offsetParent), a = all[0], z = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === box.current)) { e.preventDefault(); z?.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a?.focus(); }
    };
    document.addEventListener('keydown', key, true); return () => { document.removeEventListener('keydown', key, true); before?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className="sheet-wrap" onClick={e => { if (e.target === e.currentTarget) set({ panel: null }); }}>
      <section ref={box} tabIndex={-1} className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} data-testid={testid}>
        <header><h2>{title}</h2><button className="x" onClick={() => set({ panel: null })} aria-label={t(lang, 'close')}><svg viewBox="0 0 20 20" aria-hidden><path d="M4 4l12 12M16 4L4 16" /></svg></button></header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}
const openUnit = (u: Unit) => useStore.getState().set({ panel: 'booking', bookingUnit: u.id });
const visit = (key: string) => useStore.getState().set({ panel: null, selected: key });
const Status = ({ u }: { u: Unit }) => { const lang = useStore(s => s.lang); return <span className={`status s-${u.status}`}>{t(lang, u.status)}</span>; };

/* ---------------- choosing a residence: six homes, the roof and the residents' floor ---------------- */
export function Residences() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units);
  return (
    <Sheet title={t(lang, 'browse')} wide testid="residences">
      <div className="homes">
        {FLATS.map(tp => {
          const places = placesOf(tp.code).map(p => ({ p, u: units.find(x => x.id === unitId(p.level, tp.code)) })), open = places.filter(x => x.u && x.u.status !== 'sold'), from = open.length ? Math.min(...open.map(x => x.u!.price)) : 0;
          return (
            <article key={tp.code} className="homecard" data-testid={`type-${tp.code}`}>
              <button className="pic" onClick={() => visit(keyOf((open[0] ?? places[0]).p))} aria-label={`${t(lang, 'seeInside')}: ${flatName(lang, tp.flat)}`}><img src={pictureOf(tp.code)} alt="" loading="lazy" /></button>
              <h3>{flatName(lang, tp.flat)}</h3>
              <p>{facts(lang, tp).slice(0, 3).join(lang === 'ar' ? '، ' : ', ')}</p>
              {from > 0 && <p className="from">{t(lang, 'fromPrice')} <strong>{money(lang, from, CURRENCY)}</strong></p>}
              <div className="floors"><span>{t(lang, 'onFloors')}</span>{places.map(({ p, u }) => <button key={p.level} className={`s-${u?.status ?? 'available'}`} onClick={() => visit(keyOf(p))} aria-label={`${levelLabel(lang, p.level, ROOF)}${u ? `, ${t(lang, u.status)}` : ''}`} data-testid={`res-${keyOf(p)}`}>{num(lang, p.level)}</button>)}</div>
            </article>
          );
        })}
        {([['roof', 'R', 'roofGarden', 'roofDesc'], ['amenity', 'L1', 'amenityTitle', 'amenityDesc']] as const).map(([key, plan, name, desc]) => (
          <article key={key} className="homecard shared"><button className="pic" onClick={() => visit(key)} data-testid={`res-${key}`} aria-label={t(lang, name)}><img src={pictureOf(plan)} alt="" loading="lazy" /></button><h3>{t(lang, name)}</h3><p>{t(lang, desc)}</p></article>
        ))}
      </div>
    </Sheet>
  );
}

/* ---------------- availability ---------------- */
export function Availability() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites);
  const [beds, setBeds] = useState(0), [status, setStatus] = useState<'all' | Unit['status']>('available'), [floor, setFloor] = useState(0), [max, setMax] = useState(0), [sort, setSort] = useState<'price' | 'area' | 'floor'>('floor');
  const maxPrice = Math.max(...units.map(u => u.price), 1);
  const list = useMemo(() => units.filter(u => (!beds || u.bedrooms === beds) && (status === 'all' || u.status === status) && (!floor || u.level === floor) && (!max || u.price <= max))
    .sort((a, b) => sort === 'price' ? a.price - b.price : sort === 'area' ? b.area - a.area : a.level - b.level || a.flat.localeCompare(b.flat)), [units, beds, status, floor, max, sort]);
  return (
    <Sheet title={t(lang, 'availability')} wide testid="availability">
      <div className="avail">
        {/* the building as a table of windows: every residence on its floor, coloured by status */}
        <figure className="facade"><figcaption>{t(lang, 'showBuilding')}</figcaption>
          {LEVELS.map(lv => <div key={lv}><button className={`lv ${floor === lv ? 'on' : ''}`} aria-pressed={floor === lv} onClick={() => setFloor(floor === lv ? 0 : lv)} aria-label={levelLabel(lang, lv, ROOF)}>{num(lang, lv)}</button>{FLATS.map(ty => { const u = units.find(x => x.level === lv && x.flat === ty.flat); return u ? <button key={u.id} className={`cell s-${u.status} ${list.includes(u) ? '' : 'dim'}`} disabled={u.status === 'sold'} aria-label={`${u.id}, ${t(lang, u.status)}`} title={u.id} onClick={() => openUnit(u)} /> : <i key={ty.code} />; })}</div>)}
          <p className="key">{(['available', 'reserved', 'sold'] as const).map(q => <span key={q} className={`status s-${q}`}>{t(lang, q)}</span>)}</p>
        </figure>
        <div>
          <div className="filters">
            <label>{t(lang, 'bedrooms')}<select value={beds} onChange={e => setBeds(+e.target.value)}><option value={0}>{t(lang, 'any')}</option><option value={1}>{num(lang, 1)}</option><option value={2}>{num(lang, 2)}</option></select></label>
            <label>{t(lang, 'status')}<select value={status} onChange={e => setStatus(e.target.value as any)} data-testid="f-status"><option value="all">{t(lang, 'all')}</option><option value="available">{t(lang, 'available')}</option><option value="reserved">{t(lang, 'reserved')}</option><option value="sold">{t(lang, 'sold')}</option></select></label>
            <label>{t(lang, 'floor')}<select value={floor} onChange={e => setFloor(+e.target.value)}><option value={0}>{t(lang, 'allFloors')}</option>{[...LEVELS].reverse().map(l => <option key={l} value={l}>{levelLabel(lang, l, ROOF)}</option>)}</select></label>
            <label>{t(lang, 'maxPrice')}<select value={max} onChange={e => setMax(+e.target.value)}><option value={0}>{t(lang, 'any')}</option>{[0.6, 0.7, 0.8, 0.9].map(k => { const v = Math.round(maxPrice * k / 10000) * 10000; return <option key={k} value={v}>{money(lang, v, CURRENCY)}</option>; })}</select></label>
            <label>{t(lang, 'sortBy')}<select value={sort} onChange={e => setSort(e.target.value as any)}><option value="floor">{t(lang, 'sortFloor')}</option><option value="price">{t(lang, 'sortPrice')}</option><option value="area">{t(lang, 'sortArea')}</option></select></label>
          </div>
          <p className="count" data-testid="count">{num(lang, list.length)} {t(lang, 'resultCount')}</p>
          <div className="ulist">
            {list.length === 0 && <p className="empty">{t(lang, 'none')}</p>}
            {list.map(u => (
              <button key={u.id} className="urow" disabled={u.status === 'sold'} onClick={() => openUnit(u)} data-testid={`row-${u.id}`}>
                <img src={pictureOf(codeOf(u))} alt="" loading="lazy" />
                <span className="what"><b>{flatName(lang, u.flat)}{favorites.includes(u.id) && <em>{t(lang, 'removeFav')}</em>}</b><small>{levelLabel(lang, u.level, ROOF)}{lang === 'ar' ? '، ' : ', '}{viewName(lang, u.view)}</small></span>
                <span className="size"><b>{count(lang, 'bed', u.bedrooms)}</b><small>{num(lang, u.area, 1)} {t(lang, 'sqm')}</small></span>
                <span className="cost">{u.status !== 'sold' && <b>{money(lang, u.price, CURRENCY)}</b>}<Status u={u} /></span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="note">{t(lang, 'sampleNote')}</p>
    </Sheet>
  );
}

/* ---------------- favourites & compare ---------------- */
const Browse = () => { const lang = useStore(s => s.lang), set = useStore(s => s.set); return <button className="btn main" onClick={() => set({ panel: 'residences' })}>{t(lang, 'browse')}</button>; };
export function Favorites() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), favorites = useStore(s => s.favorites), toggle = useStore(s => s.toggleFavorite);
  const list = units.filter(u => favorites.includes(u.id));
  return (
    <Sheet title={t(lang, 'favorites')} testid="favorites">
      {list.length === 0 ? <div className="empty"><p>{t(lang, 'favEmpty')}</p><Browse /></div> : list.map(u => (
        <article className="kept" key={u.id}><button className="pic" onClick={() => visit(keyOf(nearest(u)))} aria-label={t(lang, 'seeInside')}><img src={pictureOf(codeOf(u))} alt="" /></button>
          <div><h3>{flatName(lang, u.flat)}</h3><p>{levelLabel(lang, u.level, ROOF)}{lang === 'ar' ? '، ' : ', '}{num(lang, u.area, 1)} {t(lang, 'sqm')}</p><p className="from"><strong>{money(lang, u.price, CURRENCY)}</strong> <Status u={u} /></p>
            <div className="row small">{u.status !== 'sold' && <button className="btn text" onClick={() => openUnit(u)}>{t(lang, u.status === 'reserved' ? 'contact' : 'reserve')}</button>}<button className="btn text" onClick={() => toggle(u.id)}>{t(lang, 'remove')}</button></div></div>
        </article>
      ))}
    </Sheet>
  );
}
export function Compare() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), compare = useStore(s => s.compare), toggle = useStore(s => s.toggleCompare);
  const list = compare.map(id => units.find(u => u.id === id)).filter(Boolean) as Unit[];
  const rows: [string, (u: Unit) => React.ReactNode][] = [
    [t(lang, 'price'), u => <b>{money(lang, u.price, CURRENCY)}</b>], [t(lang, 'perSqm'), u => money(lang, u.price / u.area, CURRENCY)], [t(lang, 'area'), u => `${num(lang, u.area, 1)} ${t(lang, 'sqm')}`],
    [t(lang, 'bedrooms'), u => facts(lang, TYPES[codeOf(u)])[0]], [t(lang, 'bathrooms'), u => num(lang, u.bathrooms)], [t(lang, 'floor'), u => levelLabel(lang, u.level, ROOF)], [t(lang, 'view'), u => viewName(lang, u.view)], [t(lang, 'status'), u => <Status u={u} />]
  ];
  return (
    <Sheet title={t(lang, 'compareTitle')} wide testid="compare">
      {list.length === 0 ? <div className="empty"><p>{t(lang, 'compareEmpty')}</p><Browse /></div> : (
        <div className="scroll"><table className="cmp">
          <thead><tr><td />{list.map(u => <th key={u.id} scope="col"><img src={pictureOf(codeOf(u))} alt="" /><span>{flatName(lang, u.flat)}</span></th>)}</tr></thead>
          <tbody>{rows.map(([k, f]) => <tr key={k}><th scope="row">{k}</th>{list.map(u => <td key={u.id}>{f(u)}</td>)}</tr>)}
            <tr><td />{list.map(u => <td key={u.id}><div className="row small">{u.status !== 'sold' && <button className="btn" onClick={() => openUnit(u)}>{t(lang, u.status === 'reserved' ? 'contact' : 'reserve')}</button>}<button className="btn text" onClick={() => toggle(u.id)}>{t(lang, 'remove')}</button></div></td>)}</tr></tbody>
        </table></div>
      )}
    </Sheet>
  );
}

/* ---------------- booking ---------------- */
export function Booking() {
  const lang = useStore(s => s.lang), units = useStore(s => s.units), bookingUnit = useStore(s => s.bookingUnit);
  const [f, setF] = useState({ name: '', phone: '', email: '', message: '', contact: 'whatsapp', unitId: bookingUnit || '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'whatsapp' | 'error'>('idle'), [err, setErr] = useState('');
  const u = units.find(x => x.id === f.unitId), code = u ? codeOf(u) : null, near = u ? nearest(u) : null;
  const request = whatsappRequest(lang, [[t(lang, 'interest'), u ? `${flatName(lang, u.flat)}${lang === 'ar' ? '، ' : ', '}${levelLabel(lang, u.level, ROOF)} (${u.id})` : ''], [t(lang, 'name'), f.name], [t(lang, 'phone'), f.phone], [t(lang, 'email'), f.email], [t(lang, 'message'), f.message]]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !/^[+\d][\d\s-]{6,}$/.test(f.phone.trim())) { setErr(t(lang, 'required')); return; }
    setErr(''); setState('sending');
    try {
      const res = await fetch('/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...f, type: 'reservation', lang, source: 'web-3d' }) });
      if (!res.ok) throw new Error(String(res.status));
      setState((await res.json()).delivered === 'crm' ? 'sent' : 'whatsapp');   // until a sales system is connected, the request reaches the team as a WhatsApp message
    } catch { setState('error'); setErr(t(lang, 'sendFail')); }
  };
  return (
    <Sheet title={t(lang, 'bookingTitle')} testid="booking">
      {u && code && (
        <div className="bookhead"><img src={MEDIA.room(code, roomsOf(code)[0].id)} alt="" />
          <div><h3>{flatName(lang, u.flat)}</h3><p>{levelLabel(lang, u.level, ROOF)}{lang === 'ar' ? '، ' : ', '}{facts(lang, TYPES[code]).slice(0, 3).join(lang === 'ar' ? '، ' : ', ')}</p><p className="from"><strong>{money(lang, u.price, CURRENCY)}</strong>{near && <button className="btn text" onClick={() => visit(keyOf(near))} data-testid="see-inside">{t(lang, 'seeInside')}</button>}</p></div>
        </div>
      )}
      {state === 'sent' ? <div className="done" data-testid="sent"><p>{t(lang, 'sent')}</p></div>
        : state === 'whatsapp' ? <div className="done" data-testid="sent"><h3>{t(lang, 'almost')}</h3><p>{t(lang, 'almostText')}</p><a className="btn main" href={request} target="_blank" rel="noopener noreferrer" data-testid="send-whatsapp">{t(lang, 'sendWhats')}</a></div> : (
        <form onSubmit={submit} className="form" noValidate>
          <label className="full">{t(lang, 'interest')}<select value={f.unitId} onChange={e => setF({ ...f, unitId: e.target.value })}><option value="">{t(lang, 'anyResidence')}</option>{units.filter(x => x.status !== 'sold').map(x => <option key={x.id} value={x.id}>{flatName(lang, x.flat)}{lang === 'ar' ? '، ' : ', '}{levelLabel(lang, x.level, ROOF)}</option>)}</select></label>
          <label>{t(lang, 'name')}<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} autoComplete="name" name="name" /></label>
          <label>{t(lang, 'phone')}<input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} type="tel" autoComplete="tel" name="phone" dir="ltr" /></label>
          <label><span>{t(lang, 'email')} <i>{t(lang, 'optional')}</i></span><input value={f.email} onChange={e => setF({ ...f, email: e.target.value })} type="email" autoComplete="email" name="email" dir="ltr" /></label>
          <label>{t(lang, 'preferred')}<select value={f.contact} onChange={e => setF({ ...f, contact: e.target.value })}><option value="whatsapp">{t(lang, 'whatsapp')}</option><option value="call">{t(lang, 'call')}</option><option value="email">{t(lang, 'email')}</option></select></label>
          <label className="full"><span>{t(lang, 'message')} <i>{t(lang, 'optional')}</i></span><textarea value={f.message} onChange={e => setF({ ...f, message: e.target.value })} rows={2} name="message" /></label>
          {err && <p className="err full" role="alert">{err}</p>}
          <div className="row full"><button className="btn main" type="submit" disabled={state === 'sending'} data-testid="send">{t(lang, state === 'sending' ? 'sending' : 'send')}</button><a className="btn" href={whatsappLink(lang, u ? u.id : undefined)} target="_blank" rel="noopener noreferrer">{t(lang, 'whatsapp')}</a></div>
        </form>
      )}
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
