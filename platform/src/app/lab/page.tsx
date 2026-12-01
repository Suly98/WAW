'use client';
import { Canvas } from '@react-three/fiber';
import { Environment, Gltf, OrbitControls } from '@react-three/drei';
import { Suspense } from 'react';
import META from '@/config/models.json';

/** Internal: contact sheet of the furniture library. */
export default function Lab() {
  const ids = Object.keys(META);
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#ddd' }}>
      <Canvas camera={{ position: [7, 9, 16], fov: 38 }} onCreated={() => { (window as any).__lab = true; }}>
        <Suspense fallback={null}>
          <Environment files="/hdri/day.hdr" />
          {ids.map((id, i) => { const x = (i % 9) * 2.6 - 10.4, z = Math.floor(i / 9) * 3 - 6; return <group key={id} position={[x, 0, z]}><Gltf src={`/models/ph/${id}.glb`} useDraco={false} /><mesh position={[0, 0.5, 0.9]}><boxGeometry args={[0.05, 1, 0.05]} /><meshBasicMaterial color="red" /></mesh></group>; })}
        </Suspense>
        <gridHelper args={[40, 40, '#999', '#bbb']} />
        <OrbitControls target={[0, 0.5, 0]} />
      </Canvas>
    </div>
  );
}
