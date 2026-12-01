'use client';
import { useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Runtime, getRuntime, setRuntime } from '@/lib/runtime';
import { tower, towerHooks } from '@/projects/residential-tower';
import { useStore } from '@/state/store';
import { setMaxAnisotropy } from '@/engine/materials/library';
import type { Unit } from '@/engine/types';

/** Builds the project once (staged so the loader can paint), then drives per-frame engine animation. */
export function World() {
  const { gl, invalidate } = useThree();
  const [rt, setRt] = useState<Runtime | null>(getRuntime());
  const style = useStore(s => s.style), quality = useStore(s => s.quality);

  useEffect(() => {
    if (getRuntime()) { setRt(getRuntime()); return; }
    let cancelled = false;
    const set = useStore.getState().set, tick = () => new Promise(r => setTimeout(r, 30));
    (async () => {
      set({ loadMsg: 'structure', loadPct: 0.15 }); await tick();
      setMaxAnisotropy(Math.min(8, gl.capabilities.getMaxAnisotropy()));
      const r = new Runtime(tower, { ground: towerHooks.ground, roof: towerHooks.roof }, {   // exterior is shown as film; only floor plates are modelled live
        physical: useStore.getState().quality !== 'low' });
      if (cancelled) return;
      set({ loadMsg: 'lighting', loadPct: 0.7 }); await tick();
      r.makeEnvironments(gl); r.setTime(useStore.getState().time);
      setRuntime(r); setRt(r);
      set({ units: tower.units, loadPct: 0.85 });
      try {   // live sales data (CRM) overrides the sample statuses when available
        const res = await fetch('/api/units', { cache: 'no-store' });
        if (res.ok) { const live: Unit[] = (await res.json()).units; const m = new Map(live.map(u => [u.id, u])); set({ units: tower.units.map(u => ({ ...u, ...(m.get(u.id) || {}) })) }); }
      } catch { /* offline: keep sample data */ }
      r.onChange = () => invalidate();
      await r.refreshDetail();
      set({ ready: true, loadPct: 1 });
    })();
    return () => { cancelled = true; };
  }, [gl]);

  useEffect(() => { if (rt) rt.setStyle(style); }, [style, rt]);
  useEffect(() => { if (rt) { rt.detail = quality !== 'low'; rt.refreshDetail(); } }, [quality, rt]);

  useFrame((_, dt) => { const r = getRuntime(); if (!r) return; const d = Math.min(0.05, dt); r.update(d); r.stepOffsets(d); });
  return rt ? <primitive object={rt.root} /> : null;
}
