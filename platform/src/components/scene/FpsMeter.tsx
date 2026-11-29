'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '@/state/store';

/**
 * True frame rate: measured from wall-clock time between rendered frames
 * (not the clamped simulation step), averaged over one second, with the
 * 1 % low reported separately.
 */
export function FpsMeter() {
  const s = useRef({ last: 0, start: 0, frames: [] as number[] });
  useFrame(() => {
    const now = performance.now(), S = s.current;
    if (!S.last) { S.last = S.start = now; return; }
    S.frames.push(now - S.last); S.last = now;
    if (now - S.start >= 1000) {
      const n = S.frames.length, total = S.frames.reduce((a, b) => a + b, 0), sorted = [...S.frames].sort((a, b) => b - a);
      const worst = sorted.slice(0, Math.max(1, Math.ceil(n * 0.01))), lowMs = worst.reduce((a, b) => a + b, 0) / worst.length;
      useStore.getState().set({ fps: { avg: Math.round((n * 1000) / total), low: Math.round(1000 / lowMs) } });
      S.frames = []; S.start = now;
    }
  });
  return null;
}
