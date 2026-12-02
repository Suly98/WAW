'use client';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { EffectComposer, N8AO, Bloom, ToneMapping, SMAA, BrightnessContrast, HueSaturation } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useRef } from 'react';
import SKY from '@/config/sky.json';
import { Runtime, setRuntime } from '@/lib/runtime';
import { tower, towerHooks } from '@/projects/residential-tower';
import { SHARED, cutPlane, setMaxAnisotropy } from '@/engine/materials/library';
import { ORBIT, SIZE, bestFrame, cutPose, keyOf, orbitPose, picks, shotById, walkPlan, zonePolys, type Pose, type Shot } from '@/cinema/shots';

/**
 * Internal render stage for the media pipeline (/render). Builds the whole
 * tower with its street and neighbours, lights it with a real sky, and
 * exposes window.__cin so scripts/render-shots.cjs can step through every
 * shot frame by frame and read the facade hit-zones of the orbit.
 */
const SKY_T = 'sunset', ROT = (14 * Math.PI) / 180;   // late-afternoon sky, turned so the low sun rakes across the hero (south-east) faces
const sunDir = (() => { const k = (SKY as any)[SKY_T], az = (k.azimuth * Math.PI) / 180 + ROT, el = (15 * Math.PI) / 180; return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize(); })();
const NAVY = '#0d1a3a';

let pending = 0;
if (typeof window !== 'undefined') {
  const M = THREE.DefaultLoadingManager as any, s = M.itemStart.bind(M), e = M.itemEnd.bind(M);
  M.itemStart = (u: string) => { pending++; s(u); };
  M.itemEnd = (u: string) => { pending = Math.max(0, pending - 1); e(u); };
}
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

function Director() {
  const { gl, scene, camera, advance } = useThree() as any;
  const sun = useRef<THREE.DirectionalLight>(null!);
  const ao = useRef<any>(null);
  const backdrop = useMemo(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), new THREE.MeshBasicMaterial({ color: NAVY, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.renderOrder = 10; m.frustumCulled = false; return m;
  }, []);

  useEffect(() => {
    let live = true;
    if ((window as any).__cinBuilt) return;   // strict-mode double effects and hot reloads must not build a second tower
    (window as any).__cinBuilt = true;
    (async () => {
      setMaxAnisotropy(Math.min(16, gl.capabilities.getMaxAnisotropy()));
      const rt = new Runtime(tower, towerHooks, { physical: true });
      rt.mode = 'tour'; rt.makeEnvironments(gl); rt.setTime('sunset'); setRuntime(rt);
      scene.add(rt.root, backdrop);
      new THREE.TextureLoader().load(`/hdri/${SKY_T}.jpg`, tex => { tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex; });
      scene.backgroundRotation.set(0, ROT, 0);
      scene.fog = new THREE.Fog('#d9c8b8', 700, 5200);
      gl.toneMappingExposure = 1;
      const c = rt.ctx;
      let shot: Shot | null = null, shadowKey = '', shadowCut = 1e6, p0cut = -1;

      const apply = async (p: Pose) => {
        if (rt.focus !== p.focus) { rt.focus = p.focus; await rt.refreshDetail(); }
        for (const [k, m] of Object.entries(rt.mats.mats)) { const sm = m as any; if (sm.envMapRotation) sm.envMapRotation.set(0, rt.mats.envSide[k] === 'out' ? ROT : 0, 0); }
        const cam = camera as THREE.PerspectiveCamera;
        cam.position.copy(p.pos); cam.fov = p.fov; cam.near = p.fov > 40 ? 0.08 : 0.5; cam.far = 6000; cam.updateProjectionMatrix(); cam.lookAt(p.target); cam.updateMatrixWorld();
        cutPlane.constant = p.cut;
        const inside = p.fov > 40 && p.dissolve === 0 && p.focus >= 0;
        for (const b of [c.arch, c.furn, c.pend]) b.setCut(inside ? Math.min(c.ROOF, p.focus + 1) : -1);
        c.pend.group.visible = true;
        const gone = p.dissolve > 0.994;
        c.fac.group.visible = c.facade.visible = c.site.visible = !gone;
        SHARED.uSolo.value = -1; SHARED.uIsoAmount.value = 0; SHARED.uDissolve.value = p.dissolve;
        if (p.iso) { SHARED.uIsoRect.value.set(...p.iso.rect); SHARED.uIsoLevel.value = p.iso.level; SHARED.uIsoBand.value.set(p.iso.band?.[0] ?? 0, p.iso.band?.[1] ?? -1); }
        else { SHARED.uIsoLevel.value = -9; SHARED.uIsoBand.value.set(0, -1); }
        backdrop.material.opacity = p.backdrop; backdrop.visible = p.backdrop > 0.001; backdrop.position.copy(cam.position);
        const s = sun.current, centre = p.iso ? new THREE.Vector3((p.iso.rect[0] + p.iso.rect[2]) / 2, p.target.y, (p.iso.rect[1] + p.iso.rect[3]) / 2) : inside ? p.pos.clone() : new THREE.Vector3(0, 12, 0);
        s.position.copy(centre).addScaledVector(sunDir, 220); s.target.position.copy(centre); s.target.updateMatrixWorld();
        const sc = s.shadow.camera as THREE.OrthographicCamera; sc.left = sc.bottom = -p.shadow; sc.right = sc.top = p.shadow; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
        s.shadow.normalBias = p.shadow > 60 ? 0.06 : 0.025;
        if (Math.abs(p.cut - shadowCut) > 1.6 || (p.cut === 1e6) !== (shadowCut === 1e6) || Math.abs(p.cut - p0cut) < 1e-6) shadowCut = p.cut;   // during a section sweep the shadows follow in half-floor steps
        const sk = [shadowCut.toFixed(3), p.shadow.toFixed(1), centre.toArray().map(v => v.toFixed(1)).join(), p.focus, gone, inside].join('|');
        if (sk !== shadowKey) { shadowKey = sk; gl.shadowMap.needsUpdate = true; }   // the sun's shadow map is re-rendered only when what casts it changes
        if (ao.current?.configuration) { ao.current.configuration.intensity = (inside ? 2.4 : 3.4) * (1 - p.dissolve * 0.85); ao.current.configuration.aoRadius = inside ? 0.65 : p.shadow > 60 ? 2.6 : 1.6; }
      };
      const settle = async () => { for (let k = 0; k < 600 && pending > 0; k++) await wait(100); await wait(50); };

      (window as any).__cin = {
        ready: false,
        size: SIZE,
        async shot(id: string) { shot = shotById(c, id); p0cut = shot.pose(shot.frames - 1).cut; await apply(shot.pose(0)); await settle(); advance(performance.now()); return { id, frames: shot.frames, stops: shot.stops }; },
        async frame(i: number, quality = 0.93) { if (!shot) throw new Error('no shot'); await apply(shot.pose(i)); if (pending) await settle(); if ((window as any).__cin.plain) gl.render(scene, camera); else advance(performance.now()); return gl.domElement.toDataURL('image/jpeg', quality); },
        pose(i: number) { const p = shot!.pose(i); return { pos: p.pos.toArray(), target: p.target.toArray(), fov: p.fov }; },
        /** facade hit-zones for every orbit frame: { key: [frame][polygon][point] } plus each residence's best frame */
        zones(step = 1) {
          const cam = new THREE.PerspectiveCamera(ORBIT.fov, SIZE.w / SIZE.h, 0.5, 6000), out: Record<string, number[][][][]> = {}, best: Record<string, number> = {};
          for (const p of picks()) { out[keyOf(p)] = []; best[keyOf(p)] = bestFrame(c, p); }
          for (let f = 0; f < ORBIT.frames; f += step) {
            const o = orbitPose(f); cam.position.copy(o.pos); cam.lookAt(o.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
            for (const p of picks()) out[keyOf(p)].push(zonePolys(c, p, cam));
          }
          return { frames: ORBIT.frames, step, size: SIZE, best, zones: out };
        },
        debug: { gl, scene, sun, ao, rt },
        walk(key: string) { return walkPlan(c, key).info; },
        bench() {   // ms per plain render with only one part of the scene shown (performance work)
          const parts: Record<string, THREE.Object3D[]> = { arch: [c.arch.group], furn: [c.furn.group, c.pend.group], fac: [c.fac.group], facade: [c.facade], site: [c.site], floors: rt.root.children.filter((o: any) => o.isMesh && !(o.parent === c.site)) };
          const all = rt.root.children.slice(), px = new Uint8Array(4), out: Record<string, number> = {};
          const run = () => { const t = performance.now(); gl.render(scene, camera); const ctx = gl.getContext(); ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); return Math.round(performance.now() - t); };
          const vis = all.map((o: THREE.Object3D) => o.visible), sm = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false;
          out.full = run();
          all.forEach((o: THREE.Object3D) => (o.visible = false)); out.none = run();
          for (const [k, objs] of Object.entries(parts)) { all.forEach((o: THREE.Object3D) => (o.visible = false)); objs.forEach(o => (o.visible = true)); out[k] = run(); }
          all.forEach((o: THREE.Object3D, i: number) => (o.visible = vis[i])); gl.shadowMap.autoUpdate = true; out.withShadow = run(); gl.shadowMap.autoUpdate = sm;
          return out;
        },
        grid(lv: number, x0: number, x1: number, z0: number, z1: number, r = 0) { const rows: string[] = []; for (let z = z0; z <= z1; z += 0.1) { let row = ''; for (let x = x0; x <= x1; x += 0.1) row += c.grid.blocked(lv, x, z) ? '#' : r && !c.grid.free(lv, x, z, r) ? '+' : '.'; rows.push(z.toFixed(1).padStart(5) + ' ' + row); } return rows.join('\n'); },
        cut(key: string) { const p = picks().find(q => keyOf(q) === key)!; const cp = cutPose(c, p); return { pos: cp.pos.toArray(), target: cp.target.toArray() }; }
      };
      await rt.refreshDetail();
      await settle();
      await wait(400); await settle();
      void live;
      (window as any).__cin.shot('orbit').then(() => { (window as any).__cin.ready = true; });
    })();
    return () => { live = false; };
  }, []);

  return (
    <>
      <hemisphereLight args={['#c9d6ee', '#d8c4ad', 0.5]} />
      <directionalLight ref={sun} color="#ffd6a3" intensity={3.6} castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0003} />
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <N8AO ref={ao} aoRadius={2} distanceFalloff={1} intensity={3.4} halfRes={false} quality="high" color="#1c1611" />
        <Bloom mipmapBlur intensity={0.18} luminanceThreshold={0.92} luminanceSmoothing={0.2} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <HueSaturation saturation={0.05} />
        <BrightnessContrast contrast={0.08} brightness={-0.01} />
        <SMAA />
      </EffectComposer>
    </>
  );
}

export default function RenderStage() {
  return (
    <div style={{ width: SIZE.w, height: SIZE.h, background: NAVY }}>
      <Canvas frameloop="never" dpr={1} shadows={{ type: THREE.PCFSoftShadowMap }} camera={{ fov: 30, near: 0.5, far: 6000, position: [60, 33, 60] }}
        gl={{ antialias: false, preserveDrawingBuffer: true, stencil: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.shadowMap.autoUpdate = false; gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.SRGBColorSpace; }}>
        <Director />
      </Canvas>
    </div>
  );
}
