'use client';
import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { hydrateStore, persist, useStore } from '@/state/store';
import { TopNav, Hero, FloorRail, ModeDock, TourBar, Caption, WalkHud, ExploreHint, Loader, Toast, StyleBanner, FpsBadge } from './Hud';
import { UnitDrawer } from './UnitDrawer';
import { Panels } from './Panels';
import { MiniMap } from './PlanSvg';
import { getRuntime } from '@/lib/runtime';
import { bus } from '@/lib/bus';

const Experience = dynamic(() => import('@/components/scene/Experience'), { ssr: false });

export default function Shell() {
  const lang = useStore(s => s.lang), mode = useStore(s => s.mode), ready = useStore(s => s.ready);
  useEffect(() => { hydrateStore(); const q = new URLSearchParams(location.search); if (q.get('skipIntro') === '1') useStore.getState().set({ mode: 'explore' });
    const ql = q.get('quality'); if (ql && ['low', 'medium', 'high', 'ultra'].includes(ql)) useStore.getState().set({ quality: ql as any }); }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; persist('lang', lang); }, [lang]);
  // expose a read-only handle for automated browser tests
  useEffect(() => { Object.assign(window as any, { __store: useStore, __rt: getRuntime, __bus: bus }); }, []);
  return (
    <main className={`app mode-${mode}`}>
      <Experience />
      <div id="fade" />
      <TopNav />
      <Hero />
      {ready && <>
        <FloorRail />
        <ModeDock />
        {mode !== 'intro' && <MiniMap />}
        <UnitDrawer />
        <TourBar />
        <Caption />
        <WalkHud />
        <ExploreHint />
      </>}
      <Panels />
      <StyleBanner />
      <FpsBadge />
      <Toast />
      <Loader />
    </main>
  );
}
