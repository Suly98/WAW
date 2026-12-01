'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useStore } from '@/state/store';
import { getRuntime } from '@/lib/runtime';
import { SHARED } from '@/engine/materials/library';

export const STATUS_COLOR = { available: '#3f9d6f', reserved: '#d29a3a', sold: '#b0524a' } as const;

/**
 * Clickable volumes: whole floors when the full building is shown, then the
 * residences of the chosen floor. Hover tints the volume in its sales colour.
 */
export function Hotspots() {
  const mode = useStore(s => s.mode), focus = useStore(s => s.focus), units = useStore(s => s.units), hovered = useStore(s => s.hovered), hoverLevel = useStore(s => s.hoverLevel), selected = useStore(s => s.selected);
  const rt = getRuntime();
  const group = useRef<THREE.Group>(null!);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  if (!rt || mode !== 'explore' || focus < 0) return null;
  const c = rt.ctx, P = rt.project, set = useStore.getState().set;
  const stop = (e: ThreeEvent<PointerEvent | MouseEvent>) => { e.stopPropagation(); };

  if (focus < 0) {
    return (
      <group ref={group}>
        {P.levels.map((L, lv) => {
          const h = lv === 0 ? P.heights.gfHeight : lv === c.ROOF ? 3.2 : P.heights.floorToFloor, y = L.y + h / 2 - (lv === 0 ? 0.45 : P.heights.slab);
          const on = hoverLevel === lv;
          return (
            <LevelBox key={lv} lv={lv} geo={geo} pos={[0, y, 0]} scale={[c.W + 0.9, h - 0.04, c.D + 0.9]} on={on}
              onOver={e => { stop(e); set({ hoverLevel: lv }); document.body.style.cursor = 'pointer'; }}
              onOut={() => { set({ hoverLevel: null }); document.body.style.cursor = ''; }}
              onClick={e => { stop(e); set({ focus: lv, hoverLevel: null, selected: null }); document.body.style.cursor = ''; }} />
          );
        })}
      </group>
    );
  }
  const list = units.filter(u => u.level === focus);
  return (
    <group ref={group}>
      {list.map(u => {
        const [x0, x1, z0, z1] = u.rect, y = c.levels[u.level].y + P.heights.wallH / 2;
        const on = hovered === u.id && selected !== u.id;   // the selected unit is shown by isolation, not a tint
        return (
          <LevelBox key={u.id} lv={u.level} geo={geo} pos={[c.WX((x0 + x1) / 2), y, c.WZ((z0 + z1) / 2)]} scale={[x1 - x0 - 0.1, P.heights.wallH, z1 - z0 - 0.1]} on={on} color={STATUS_COLOR[u.status]} unit
            onOver={e => { stop(e); set({ hovered: u.id }); document.body.style.cursor = 'pointer'; }}
            onOut={() => { set({ hovered: null }); document.body.style.cursor = ''; }}
            onClick={e => { stop(e); set({ selected: u.id }); }} />
        );
      })}
    </group>
  );
}

function LevelBox({ lv, geo, pos, scale, on, color = '#e9d9b8', unit, onOver, onOut, onClick }: { lv: number; geo: THREE.BufferGeometry; pos: [number, number, number]; scale: [number, number, number]; on: boolean; color?: string; unit?: boolean; onOver: (e: any) => void; onOut: () => void; onClick: (e: any) => void }) {
  const mesh = useRef<THREE.Mesh>(null!), mat = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame((_, dt) => {
    const off = SHARED.uLevelOffset.value[lv]; if (mesh.current) mesh.current.position.set(pos[0], pos[1] + (off?.y || 0), pos[2]);
    if (mat.current) mat.current.opacity += ((on ? (unit ? 0.22 : 0.16) : 0) - mat.current.opacity) * Math.min(1, dt * 10);
  });
  return (
    <mesh ref={mesh} geometry={geo} position={pos} scale={scale} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick} renderOrder={5}>
      <meshBasicMaterial ref={mat} color={color} transparent opacity={0} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
