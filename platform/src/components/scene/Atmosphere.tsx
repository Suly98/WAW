'use client';
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '@/state/store';
import { getRuntime } from '@/lib/runtime';
import { cutPlane } from '@/engine/materials/library';

/**
 * Studio lighting for the floor-plate model: a soft key "sun" with baked
 * shadows, sky/ground fill, and a deep gradient backdrop (the floor floats
 * like an architect's model — the real surroundings are shown on film).
 */
const SUN = new THREE.Vector3(0.52, 0.72, 0.46).normalize();
function backdrop() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 512;
  const g = c.getContext('2d')!, grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#0f1a2e'); grd.addColorStop(0.5, '#1b2c49'); grd.addColorStop(1, '#31466a');
  g.fillStyle = grd; g.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function Atmosphere() {
  const ready = useStore(s => s.ready), quality = useStore(s => s.quality), focus = useStore(s => s.focus), selected = useStore(s => s.selected);
  const { gl, scene, camera } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null!);
  const shadowDirty = useRef(true);
  const bg = useMemo(() => (typeof document !== 'undefined' ? backdrop() : null), []);
  const shadowSize = quality === 'ultra' || quality === 'high' ? 4096 : quality === 'low' ? 1024 : 2048;

  useEffect(() => { scene.background = bg; scene.fog = null; gl.toneMappingExposure = 1; getRuntime()?.setTime('day'); }, [bg, ready]);
  useEffect(() => { shadowDirty.current = true; const id = setTimeout(() => { shadowDirty.current = true; }, 1200); return () => clearTimeout(id); }, [quality, focus, ready, selected]);
  useEffect(() => { const s = sun.current; if (!s) return; s.shadow.mapSize.set(shadowSize, shadowSize); s.shadow.map?.dispose(); (s.shadow as any).map = null; shadowDirty.current = true; }, [shadowSize]);

  useFrame(() => {
    const rt = getRuntime(); if (!rt || !rt.root.parent || rt.focus < 0) return;
    const y = rt.ctx.levels[rt.focus].y;
    if (sun.current) { sun.current.position.copy(SUN).multiplyScalar(70).add(new THREE.Vector3(0, y, 0)); sun.current.target.position.set(0, y, 0); sun.current.target.updateMatrixWorld(); }
    if (shadowDirty.current) {   // bake: only the chosen floor casts (the section is open to the sky)
      shadowDirty.current = false;
      const c = cutPlane.constant; cutPlane.constant = 1e6;
      gl.shadowMap.needsUpdate = true; gl.render(scene, camera);
      cutPlane.constant = c;
    }
  });

  return (
    <>
      <hemisphereLight args={['#e3ecfa', '#d9cfc0', 0.62]} />
      <directionalLight ref={sun} color="#fff2e0" intensity={2.6} castShadow
        shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-near={10} shadow-camera-far={140} shadow-bias={-0.0004} shadow-normalBias={0.03} />
    </>
  );
}
