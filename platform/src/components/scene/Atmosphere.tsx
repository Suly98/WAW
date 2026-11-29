'use client';
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Sky, Stars } from '@react-three/drei';
import { useStore } from '@/state/store';
import { getRuntime } from '@/lib/runtime';
import { SHARED, cutPlane } from '@/engine/materials/library';

/** Sun / sky / fog per time of day, baked shadows, and the evening lamp light pool. */
const PRESET = {
  day: { sun: new THREE.Vector3(30, 32, 36), sunColor: '#fff1dc', sunI: 3.2, hemiSky: '#dce8fb', hemiGround: '#d9d2c6', hemiI: 0.75, fog: '#cfdbe6', exposure: 1.0, turbidity: 6, rayleigh: 1.2 },
  sunset: { sun: new THREE.Vector3(-46, 7, 18), sunColor: '#ffb070', sunI: 2.6, hemiSky: '#f3c6a0', hemiGround: '#6f5a4c', hemiI: 0.5, fog: '#e8b892', exposure: 0.95, turbidity: 9, rayleigh: 3 },
  night: { sun: new THREE.Vector3(20, 34, -30), sunColor: '#9fb4dd', sunI: 0.12, hemiSky: '#2c3a5a', hemiGround: '#141312', hemiI: 0.25, fog: '#141b2a', exposure: 1.0, turbidity: 2, rayleigh: 0.2 }
} as const;

export function Atmosphere() {
  const time = useStore(s => s.time), quality = useStore(s => s.quality), style = useStore(s => s.style), mode = useStore(s => s.mode), focus = useStore(s => s.focus);
  const { gl, scene, camera, controls } = useThree() as any;
  const sun = useRef<THREE.DirectionalLight>(null!), hemi = useRef<THREE.HemisphereLight>(null!);
  const shadowDirty = useRef(true);
  const pool = useMemo(() => Array.from({ length: 8 }, () => { const l = new THREE.PointLight('#ffd8aa', 0, 4.6, 2); l.userData = { on: false, lamp: null, next: null }; return l; }), []);
  const P = PRESET[time];
  const shadowSize = quality === 'ultra' ? 4096 : quality === 'low' ? 1024 : 2048;

  useEffect(() => { scene.fog = new THREE.Fog(P.fog, 160, 760); gl.toneMappingExposure = P.exposure; getRuntime()?.setTime(time); shadowDirty.current = true; }, [time]);
  useEffect(() => { shadowDirty.current = true; }, [quality, style, focus, mode]);
  useEffect(() => { const s = sun.current; if (!s) return; s.shadow.mapSize.set(shadowSize, shadowSize); s.shadow.map?.dispose(); (s.shadow as any).map = null; shadowDirty.current = true; }, [shadowSize]);

  // lamp pool: nearest lamps to the viewer; lights fade out before moving (no popping)
  let acc = 0;
  useFrame((_, dt) => {
    const rt = getRuntime(); if (!rt) return;
    acc += dt;
    if (acc > 0.3) {
      acc = 0;
      const night = time === 'night';
      if (!night) for (const pl of pool) { pl.userData.on = false; pl.userData.next = null; }
      else {
        const lv = rt.mode === 'walk' || rt.mode === 'tour' || rt.focus >= 0 ? rt.focus : -1, ref = rt.mode === 'explore' && controls ? controls.target : camera.position;
        const cand = rt.ctx.lamps.filter(l => lv < 0 || l.lv === lv).map(l => ({ l, d: l.p.distanceToSquared(ref) })).sort((a, b) => a.d - b.d).slice(0, pool.length);
        const want = new Set(cand.map(c => c.l)), spare: THREE.PointLight[] = [];
        for (const pl of pool) { const cur = pl.userData.next || pl.userData.lamp; if (cur && want.has(cur)) { want.delete(cur); if (!pl.userData.next) pl.userData.on = true; } else spare.push(pl); }
        const rest = [...want]; for (const pl of spare) { pl.userData.next = rest.shift() || null; pl.userData.on = false; }
      }
    }
    const lampI = useStore.getState().style === 'luxury' ? 6.5 : 5.5;
    for (const l of pool) {
      const u = l.userData;
      if (u.next && l.intensity < 0.06) { u.lamp = u.next; u.next = null; l.position.copy(u.lamp.p); const off = SHARED.uLevelOffset.value[u.lamp.lv]; if (off) l.position.add(off); u.on = time === 'night'; }
      l.intensity += ((u.on ? lampI : 0) - l.intensity) * Math.min(1, dt * 2.5);
    }
    // shadows are baked on demand with every floor drawn (upper floors still shade the open floor)
    if (shadowDirty.current && rt) {
      shadowDirty.current = false;
      const bs = [rt.ctx.arch, rt.ctx.furn], c = cutPlane.constant;
      bs.forEach(b => b.setCut(-1)); cutPlane.constant = 1e6;
      gl.shadowMap.needsUpdate = true; gl.render(scene, camera);
      cutPlane.constant = c; rt.applyVisibility();
    }
  });

  return (
    <>
      {time !== 'night' ? <Sky distance={1000} sunPosition={P.sun.toArray()} turbidity={P.turbidity} rayleigh={P.rayleigh} mieCoefficient={0.004} mieDirectionalG={0.85} /> : <><color attach="background" args={['#0a1222']} /><Stars radius={400} depth={60} count={2500} factor={6} fade speed={0} /></>}
      <hemisphereLight ref={hemi} args={[P.hemiSky, P.hemiGround, P.hemiI]} />
      <directionalLight ref={sun} position={P.sun.clone().normalize().multiplyScalar(80).add(new THREE.Vector3(0, 17, 0)).toArray()} color={P.sunColor} intensity={P.sunI} castShadow={quality !== 'low' || true}
        shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={32} shadow-camera-bottom={-32} shadow-camera-near={10} shadow-camera-far={170} shadow-bias={-0.0004} shadow-normalBias={0.035}>
        <object3D attach="target" position={[0, 17, 0]} />
      </directionalLight>
      {pool.map((l, i) => <primitive key={i} object={l} />)}
    </>
  );
}
