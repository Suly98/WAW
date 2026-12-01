'use client';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Suspense, useEffect, useState } from 'react';
import { useStore, type Quality } from '@/state/store';
import { World } from './World';
import { Atmosphere } from './Atmosphere';
import { Effects } from './Effects';
import { CameraDirector } from './CameraDirector';
import { Hotspots } from './Hotspots';
import { FpsMeter } from './FpsMeter';

const DPR: Record<Quality, [number, number]> = { low: [0.6, 0.85], medium: [0.75, 1.1], high: [0.9, 1.5], ultra: [1, 2] };

/** The WebGL canvas: quality tier decides resolution range, shadows and post-processing. */
export default function Experience() {
  const quality = useStore(s => s.quality), ultra4k = useStore(s => s.ultra4k), focus = useStore(s => s.focus), ready = useStore(s => s.ready);
  const [range, setRange] = useState<[number, number]>(DPR[quality]);
  const [dpr, setDpr] = useState(1);
  useEffect(() => {
    const dev = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    let r = DPR[quality];
    if (ultra4k && quality === 'ultra') { const k = Math.max(1, 3840 / window.innerWidth); r = [k, k]; }   // 3840 px wide render
    else r = [r[0], Math.min(r[1], Math.max(dev, 1))];
    setRange(r); setDpr(r[1]);
  }, [quality, ultra4k]);

  return (
    <Canvas
      className="scene"
      frameloop={ready && focus < 0 ? 'never' : 'always'}   // the home screen is film: no 3D work, no battery drain
      dpr={dpr}
      shadows={quality === 'low' ? false : { type: THREE.PCFSoftShadowMap }}
      camera={{ fov: 36, near: 0.3, far: 600, position: [26, 62, 34] }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
        gl.shadowMap.autoUpdate = false;
        gl.toneMapping = THREE.NoToneMapping; // ACES is applied in the post stack; Low tier switches below
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      onPointerMissed={() => { const s = useStore.getState(); if (s.mode === 'explore' && s.selected) s.set({ selected: null }); }}
    >
      <ToneMapForLow />
      <PerformanceMonitor bounds={() => [50, 58]} flipflops={4} onDecline={() => setDpr(d => Math.max(range[0], +(d - 0.15).toFixed(2)))} onIncline={() => setDpr(d => Math.min(range[1], +(d + 0.1).toFixed(2)))} />
      <Suspense fallback={null}>
        <World />
        <Atmosphere />
        <Hotspots />
      </Suspense>
      <CameraDirector />
      <Effects />
      <FpsMeter />
    </Canvas>
  );
}

import { useThree } from '@react-three/fiber';
import { getRuntime } from '@/lib/runtime';
/** Low tier has no post stack, so tone mapping moves onto the renderer. */
function ToneMapForLow() {
  const quality = useStore(s => s.quality), { gl } = useThree();
  useEffect(() => { const tm = quality === 'low' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; if (gl.toneMapping === tm) return; gl.toneMapping = tm; for (const m of Object.values(getRuntime()?.mats.mats || {})) m.needsUpdate = true; }, [quality, gl]);
  return null;
}
