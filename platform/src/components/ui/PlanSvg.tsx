'use client';
import { useEffect, useRef } from 'react';
import { tower } from '@/projects/residential-tower';
import type { PlanPart, Room, Unit, WallLike } from '@/engine/types';
import { useStore } from '@/state/store';
import { num, roomName, t } from '@/i18n';
import { bus } from '@/lib/bus';
import { getRuntime } from '@/lib/runtime';
import { STATUS_COLOR } from '@/components/scene/Hotspots';

const FILL: Record<string, string> = { floorWood: '#efe4d2', floorTile: '#e3e7ea', deck: '#e6d6bd', corridor: '#ecebe7', shopFloor: '#eee8de', lobbyFloor: '#efe9df' };
function partsFor(lv: number): { rooms: Room[]; walls: WallLike[] } {
  if (lv === 0) return { rooms: tower.ground.rooms, walls: tower.ground.walls };
  if (lv === tower.levels.length - 1) return { rooms: tower.roof.rooms, walls: [] };
  const parts = tower.levelPlan?.(lv) ?? tower.typical;
  return { rooms: parts.flatMap((p: PlanPart) => p.rooms), walls: parts.flatMap((p: PlanPart) => p.walls) };
}
const area = (r: Room) => (r.x1 - r.x0) * (r.z1 - r.z0);

/** Architectural plan of one residence, drawn from the same data as the 3D model. */
export function UnitPlan({ unit }: { unit: Unit }) {
  const lang = useStore(s => s.lang);
  const { rooms, walls } = partsFor(unit.level);
  const [x0, x1, z0, z1] = unit.rect, pad = 0.4;
  const mine = rooms.filter(r => r.flat === unit.flat);
  const inRect = (w: WallLike) => w.x1 > x0 - 0.05 && w.x0 < x1 + 0.05 && w.z1 > z0 - 0.05 && w.z0 < z1 + 0.05;
  return (
    <svg className="plan" viewBox={`${x0 - pad} ${z0 - pad} ${x1 - x0 + pad * 2} ${z1 - z0 + pad * 2}`} role="img" aria-label={t(lang, 'plan')}>
      {mine.map((r, i) => <rect key={i} x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} fill={FILL[r.fl || ''] || '#f1ede6'} />)}
      {walls.filter(inRect).map((w, i) => <rect key={'w' + i} x={w.x0} y={w.z0} width={Math.max(0.05, w.x1 - w.x0)} height={Math.max(0.05, w.z1 - w.z0)} className={(w as any).rail ? 'rail' : 'wall'} />)}
      {walls.filter(inRect).flatMap((w: any, i) => (w.rail ? [] : w.o).map(([a, b, ty]: any, k: number) => {
        const along = w.x1 - w.x0 >= w.z1 - w.z0, win = String(ty).startsWith('w');
        return along ? <rect key={`o${i}-${k}`} x={a} y={w.z0 - 0.01} width={b - a} height={w.z1 - w.z0 + 0.02} className={win ? 'win' : 'door'} />
          : <rect key={`o${i}-${k}`} x={w.x0 - 0.01} y={a} width={w.x1 - w.x0 + 0.02} height={b - a} className={win ? 'win' : 'door'} />;
      }))}
      {mine.filter(r => area(r) > 2.2).map((r, i) => {
        const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, small = Math.min(r.x1 - r.x0, r.z1 - r.z0) < 1.8;
        return <g key={'l' + i} className="lbl"><text x={cx} y={cz - 0.05} fontSize={small ? 0.26 : 0.32}>{roomName(lang, r.name)}</text><text x={cx} y={cz + 0.36} fontSize={0.24} className="dim">{(r.x1 - r.x0).toFixed(2)} × {(r.z1 - r.z0).toFixed(2)}</text></g>;
      })}
    </svg>
  );
}

/**
 * Interactive mini-map: the current level with sales colours and a live
 * camera marker. Click a residence to select it, or in walk mode click
 * anywhere walkable to move there.
 */
export function MiniMap() {
  const lang = useStore(s => s.lang), mode = useStore(s => s.mode), focus = useStore(s => s.focus), walkLevel = useStore(s => s.walkLevel), units = useStore(s => s.units), selected = useStore(s => s.selected), tourS = useStore(s => s.tour);
  const marker = useRef<SVGGElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const lv = mode === 'walk' ? walkLevel : mode === 'tour' ? -2 : focus;
  const shownLv = lv === -2 ? (bus.cam.lv >= 0 ? bus.cam.lv : 1) : lv < 0 ? 1 : lv;
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const m = marker.current; if (!m) return;
      const deg = (-bus.cam.yaw * 180) / Math.PI;
      m.setAttribute('transform', `translate(${bus.cam.x.toFixed(2)} ${bus.cam.z.toFixed(2)}) rotate(${deg.toFixed(1)})`);
      m.style.opacity = bus.cam.lv === shownLv || (bus.cam.lv < 0 && mode === 'explore') ? '1' : '0.25';
    };
    loop(); return () => cancelAnimationFrame(raf);
  }, [shownLv, mode]);
  const { rooms, walls } = partsFor(shownLv);
  const W = tower.footprint.W, D = tower.footprint.D, pad = 1.2;
  const onClick = (e: React.MouseEvent) => {
    const el = svg.current; if (!el) return;
    const pt = el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(el.getScreenCTM()!.inverse()), st = useStore.getState();
    if (st.mode === 'walk') {
      const rt = getRuntime(); if (!rt) return;
      if (rt.ctx.grid.free(shownLv, p.x, p.y, 0.22)) bus.teleport = { lv: shownLv, x: p.x, z: p.y };
      else st.set({ toast: lang === 'ar' ? 'لا يمكن الوصول إلى هذه النقطة' : 'That spot is not walkable' });
      return;
    }
    if (st.mode !== 'explore') return;
    const u = st.units.find(u => u.level === shownLv && p.x >= u.rect[0] && p.x <= u.rect[1] && p.y >= u.rect[2] && p.y <= u.rect[3]);
    if (u) st.set({ focus: u.level, selected: u.id }); else if (st.focus < 0) st.set({ focus: shownLv });
  };
  const levelUnits = shownLv >= 1 && shownLv < tower.levels.length - 1 ? units.filter(u => u.level === shownLv) : [];
  return (
    <div className={`minimap ${tourS ? 'touring' : ''}`} aria-label={t(lang, 'minimap')}>
      <div className="mm-head"><span>{t(lang, 'mapTitle')}</span><b>{shownLv === 0 ? t(lang, 'ground') : shownLv === tower.levels.length - 1 ? t(lang, 'roof') : `${t(lang, 'level')} ${num(lang, shownLv)}`}</b></div>
      <svg ref={svg} viewBox={`${-pad} ${-pad} ${W + pad * 2} ${D + pad * 2}`} onClick={onClick}>
        {rooms.map((r, i) => <rect key={i} x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} fill={FILL[r.fl || ''] || '#f1ede6'} opacity={0.9} />)}
        {levelUnits.map(u => <rect key={u.id} x={u.rect[0]} y={u.rect[2]} width={u.rect[1] - u.rect[0]} height={u.rect[3] - u.rect[2]} fill={STATUS_COLOR[u.status]} opacity={selected === u.id ? 0.5 : 0.2} className="mm-unit" />)}
        {walls.map((w, i) => <rect key={'w' + i} x={w.x0} y={w.z0} width={Math.max(0.06, w.x1 - w.x0)} height={Math.max(0.06, w.z1 - w.z0)} className={(w as any).rail ? 'rail' : 'wall'} />)}
        <text x={W + 0.2} y={-0.2} className="north" fontSize={0.9}>{t(lang, 'north')} ↑</text>
        <g ref={marker}><path d="M0 -0.9 L0.55 0.45 L0 0.15 L-0.55 0.45 Z" className="cam" /><circle r={2.2} className="cone" /></g>
      </svg>
    </div>
  );
}
