'use client';
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import SKY from '@/config/sky.json';
import { useStore } from '@/state/store';
import { getRuntime } from '@/lib/runtime';
import { SHARED, cutPlane } from '@/engine/materials/library';

/** Real HDRI sky backdrop, sun matched to the sky's measured sun position, fog, baked shadows, evening lamp pool. */
const sunDir = (t: 'day' | 'sunset' | 'night') => { const k = (SKY as any)[t], az = (k.azimuth * Math.PI) / 180, el = (Math.max(k.elevation, t === 'night' ? 38 : 5) * Math.PI) / 180; return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); };
const PRESET = {
  day: { sun: sunDir('day'), sunColor: '#fff0dc', sunI: 3.4, hemiSky: '#cfe0fb', hemiGround: '#cdbfa6', hemiI: 0.42, fog: '#c7d6e8', bg: 1, exposure: 1.0 },
  sunset: { sun: sunDir('sunset'), sunColor: '#ffab66', sunI: 2.6, hemiSky: '#a9b9d6', hemiGround: '#7a6654', hemiI: 0.4, fog: '#cfc0b4', bg: 1, exposure: 0.95 },
  night: { sun: sunDir('night'), sunColor: '#9fb4dd', sunI: 0.14, hemiSky: '#2c3a5a', hemiGround: '#141312', hemiI: 0.22, fog: '#15161b', bg: 0.16, exposure: 1.0 }
} as const;
const skyCache: Partial<Record<string, THREE.Texture>> = {};

export function Atmosphere() {
  const ready = useStore(s => s.ready), time = useStore(s => s.time), quality = useStore(s => s.quality), style = useStore(s => s.style), mode = useStore(s => s.mode), focus = useStore(s => s.focus);
  const { gl, scene, camera, controls } = useThree() as any;
  const sun = useRef<THREE.DirectionalLight>(null!), hemi = useRef<THREE.HemisphereLight>(null!);
  const shadowDirty = useRef(true);
  const pool = useMemo(() => Array.from({ length: 8 }, () => { const l = new THREE.PointLight('#ffd8aa', 0, 4.6, 2); l.userData = { on: false, lamp: null, next: null }; return l; }), []);
  const P = PRESET[time];
  const shadowSize = quality === 'ultra' || quality === 'high' ? 4096 : quality === 'low' ? 1024 : 2048;

  useEffect(() => {
    scene.fog = new THREE.Fog(P.fog, 260, 5200); gl.toneMappingExposure = P.exposure; getRuntime()?.setTime(time); shadowDirty.current = true;
    if (!scene.background) scene.background = new THREE.Color(P.fog);
    let live = true;
    const apply = (tex: THREE.Texture) => { if (!live) return; scene.background = tex; scene.backgroundIntensity = P.bg; };
    if (skyCache[time]) apply(skyCache[time]!);
    else new THREE.TextureLoader().load(`/hdri/${time}.jpg`, tex => { tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; skyCache[time] = tex; apply(tex); });
    return () => { live = false; };
  }, [time]);
  useEffect(() => { shadowDirty.current = true; const id = setTimeout(() => { shadowDirty.current = true; }, 1500); return () => clearTimeout(id); }, [quality, style, focus, mode, ready]);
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
    if (shadowDirty.current && rt && rt.root.parent) {
      shadowDirty.current = false;
      const bs = [rt.ctx.arch, rt.ctx.furn], c = cutPlane.constant;
      bs.forEach(b => b.setCut(-1)); cutPlane.constant = 1e6;
      gl.shadowMap.needsUpdate = true; gl.render(scene, camera);
      cutPlane.constant = c; rt.applyVisibility();
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={[P.hemiSky, P.hemiGround, P.hemiI]} />
      <directionalLight ref={sun} position={P.sun.clone().normalize().multiplyScalar(90).add(new THREE.Vector3(0, 17, 0)).toArray()} color={P.sunColor} intensity={P.sunI} castShadow={quality !== 'low' || true}
        shadow-camera-left={-52} shadow-camera-right={52} shadow-camera-top={50} shadow-camera-bottom={-50} shadow-camera-near={5} shadow-camera-far={240} shadow-bias={-0.0004} shadow-normalBias={0.035}>
        <object3D attach="target" position={[0, 17, 0]} />
      </directionalLight>
      {pool.map((l, i) => <primitive key={i} object={l} />)}
    </>
  );
}
