/** Photographs for the stage, decoded off the main thread and kept while they are near in the journey. */
import type { Still } from './gl';
const kept = new Map<string, Promise<Still>>(), ready = new Map<string, Still>();
const CAP = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 700 ? 4 : 7;
const pic = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return createImageBitmap(await r.blob()); };
export function still(url: string, depth: string): Promise<Still> {
  let q = kept.get(url);
  if (q) { kept.delete(url); kept.set(url, q); return q; }
  q = Promise.all([pic(url), pic(depth).catch(() => null)]).then(([img, d]) => { const s = { img, depth: d }; ready.set(url, s); return s; });
  q.catch(() => kept.delete(url)); kept.set(url, q);
  while (kept.size > CAP) { const old = kept.keys().next().value as string; kept.delete(old); ready.delete(old); }   // the browser frees the picture once nothing draws it
  return q;
}
export const stillNow = (url: string) => ready.get(url) ?? null;
