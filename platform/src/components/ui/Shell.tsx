'use client';
import { useEffect, useState } from 'react';
import { hydrateStore, persist, useStore } from '@/state/store';
import { num, t } from '@/i18n';
import { Showcase } from './Showcase';
import { Panels } from './Panels';
import type { Unit } from '@/engine/types';

/** two dunes and the ridge the wind draws between them */
const Dune = () => <svg className="dune" viewBox="0 0 32 20" aria-hidden><path d="M1 18C8 17 11 4 17 3c-1 5 1 11 14 15z" /><path d="M17 3c-3 5-4 10-1 15" /></svg>;
function Nav() {
  const lang = useStore(s => s.lang), favorites = useStore(s => s.favorites), compare = useStore(s => s.compare), set = useStore(s => s.set);
  const [menu, setMenu] = useState(false);
  useEffect(() => { if (!menu) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [menu]);
  const go = (p: any) => { set({ panel: p }); setMenu(false); };
  return (
    <header className={`nav ${menu ? 'menu' : ''}`}>
      <button className="brand" onClick={() => { set({ panel: null }); (window as any).__showcase?.home(); }} data-testid="brand"><Dune /><span>{t(lang, 'brand')}</span></button>
      <nav className={menu ? 'open' : ''}>
        <button onClick={() => go('residences')} data-testid="nav-residences">{t(lang, 'residences')}</button>
        <button onClick={() => go('availability')} data-testid="nav-availability">{t(lang, 'availability')}</button>
        <button onClick={() => go('favorites')} data-testid="nav-fav">{t(lang, 'favorites')}{favorites.length ? <i>{num(lang, favorites.length)}</i> : null}</button>
        <button onClick={() => go('compare')} data-testid="nav-compare">{t(lang, 'compare')}{compare.length ? <i>{num(lang, compare.length)}</i> : null}</button>
        <button className="cta" onClick={() => { set({ bookingUnit: null }); go('booking'); }} data-testid="nav-contact">{t(lang, 'contact')}</button>
      </nav>
      <button className="lang" onClick={() => set({ lang: lang === 'en' ? 'ar' : 'en' })} data-testid="lang">{lang === 'en' ? 'العربية' : 'English'}</button>
      <button className="burger" aria-label={t(lang, 'menu')} aria-expanded={menu} onClick={() => setMenu(!menu)}><i /><i /></button>
    </header>
  );
}
function Toast() {
  const toast = useStore(s => s.toast), set = useStore(s => s.set);
  useEffect(() => { if (toast) { const id = setTimeout(() => set({ toast: null }), 2600); return () => clearTimeout(id); } }, [toast]);
  return toast ? <div className="toast" role="status">{toast}</div> : null;
}

/** Public site: one stage for the whole visit, with the interface over it. */
export default function Shell() {
  const lang = useStore(s => s.lang);
  useEffect(() => {
    hydrateStore(); (window as any).__store = useStore;
    fetch('/api/units', { cache: 'no-store' }).then(r => r.json()).then((d: { units: Unit[] }) => useStore.getState().set({ units: d.units, ready: true })).catch(() => {});
  }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; persist('lang', lang); }, [lang]);
  return (
    <main className="app">
      <Showcase />
      <Nav />
      <Panels />
      <Toast />
    </main>
  );
}
