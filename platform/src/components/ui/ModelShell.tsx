'use client';
import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { hydrateStore, persist, useStore } from '@/state/store';
import { TopNav, Home, FloorRail, FloorHeader, Loader, Toast, FpsBadge } from './Hud';
import { UnitDrawer } from './UnitDrawer';
import { Panels } from './Panels';
import { getRuntime } from '@/lib/runtime';
import { bus } from '@/lib/bus';
import { SHARED } from '@/engine/materials/library';

const Experience = dynamic(() => import('@/components/scene/Experience'), { ssr: false });

export default function ModelShell() {
  const lang = useStore(s => s.lang), focus = useStore(s => s.focus);
  useEffect(() => {
    hydrateStore();
    const q = new URLSearchParams(location.search), ql = q.get('quality'), fl = q.get('floor');
    if (ql && ['low', 'medium', 'high', 'ultra'].includes(ql)) useStore.getState().set({ quality: ql as any });
    if (fl) useStore.getState().set({ focus: +fl });
    if (q.get('fps') === '1') useStore.getState().set({ showFps: true });
  }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; persist('lang', lang); }, [lang]);
  useEffect(() => { Object.assign(window as any, { __store: useStore, __rt: getRuntime, __bus: bus, __shared: SHARED }); }, []);   // handles for automated tests
  return (
    <main className={`app ${focus < 0 ? 'at-home' : 'at-floor'}`}>
      <Experience />
      <div id="fade" />
      <Home />
      <TopNav />
      <FloorHeader />
      <FloorRail />
      <UnitDrawer />
      <Panels />
      <FpsBadge />
      <Toast />
      <Loader />
    </main>
  );
}
