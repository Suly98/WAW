/** Mutable per-frame channel between the 3D scene and DOM widgets (no React re-renders). */
export const bus = {
  joy: { x: 0, z: 0 },
  cam: { x: 0, z: 0, yaw: 0, lv: -1 },
  teleport: null as null | { lv: number; x: number; z: number; yaw?: number; pitch?: number },
  flyToken: 0
};
let fadeEl: HTMLElement | null = null;
/** Full-screen fade used for floor changes inside tours and walk mode. */
export function fadeTo(opacity: number, ms = 450, color = '#0e1013'): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  fadeEl = fadeEl && document.body.contains(fadeEl) ? fadeEl : document.getElementById('fade');
  if (!fadeEl) return Promise.resolve();
  fadeEl.style.background = color; fadeEl.style.transitionDuration = ms + 'ms'; fadeEl.style.opacity = String(opacity);
  return new Promise(r => setTimeout(r, ms + 30));
}
