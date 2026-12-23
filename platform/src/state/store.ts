'use client';
import { create } from 'zustand';
import type { Unit } from '@/engine/types';
import type { StyleKey } from '@/engine/materials/library';
import type { TimeOfDay, ViewMode } from '@/lib/runtime';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type Lang = 'en' | 'ar';
export type Panel = null | 'availability' | 'compare' | 'favorites' | 'booking' | 'settings' | 'tour' | 'residences' | 'calculator';

interface TourState { kind: 'building' | 'unit'; unitId?: string; playing: boolean; speed: number; seg: number; segCount: number; progress: number; restartToken: number; skipToken: number }
interface State {
  lang: Lang; style: StyleKey; time: TimeOfDay; quality: Quality; ultra4k: boolean; showFps: boolean;
  mode: ViewMode; focus: number; exploded: boolean;
  units: Unit[]; selected: string | null; hovered: string | null; hoverLevel: number | null;
  favorites: string[]; compare: string[]; panel: Panel; bookingUnit: string | null;
  tour: TourState | null; caption: { lv: number; flat: string; room: string; label?: string; labelAr?: string } | null;
  fps: { avg: number; low: number }; walkLevel: number; ready: boolean; loadMsg: string; loadPct: number; toast: string | null;
  set: (p: Partial<State>) => void;
  toggleFavorite: (id: string) => void; toggleCompare: (id: string) => void;
  startTour: (kind: 'building' | 'unit', unitId?: string) => void; stopTour: () => void;
}
const load = <T,>(k: string, d: T): T => { try { const v = typeof window !== 'undefined' ? localStorage.getItem(k) : null; return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage optional */ } };

export const useStore = create<State>((set, get) => ({
  lang: 'en', style: 'luxury', time: 'day', quality: 'high', ultra4k: false, showFps: false,
  mode: 'explore', focus: -1, exploded: false,
  units: [], selected: null, hovered: null, hoverLevel: null,
  favorites: [], compare: [], panel: null, bookingUnit: null,
  tour: null, caption: null, fps: { avg: 0, low: 0 }, walkLevel: 1, ready: false, loadMsg: '', loadPct: 0, toast: null,
  set: p => set(p),
  toggleFavorite: id => { const f = get().favorites.includes(id) ? get().favorites.filter(x => x !== id) : [...get().favorites, id]; save('favorites', f); set({ favorites: f }); },
  toggleCompare: id => { const c = get().compare; const n = c.includes(id) ? c.filter(x => x !== id) : [...c, id].slice(-3); save('compare', n); set({ compare: n }); },
  startTour: (kind, unitId) => set({ mode: 'tour', panel: null, tour: { kind, unitId, playing: true, speed: 1, seg: 0, segCount: 0, progress: 0, restartToken: 0, skipToken: 0 } }),
  stopTour: () => set({ mode: 'explore', tour: null, caption: null })
}));
export function hydrateStore() {
  useStore.setState({ favorites: load('favorites', [] as string[]), compare: load('compare', [] as string[]), lang: load('lang', (navigator.language?.startsWith('ar') ? 'ar' : 'en') as Lang), quality: load('quality', defaultQuality()) });
}
export function defaultQuality(): Quality {
  if (typeof window === 'undefined') return 'high';
  const mobile = /iPhone|iPad|Android/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
  return mobile ? 'medium' : 'high';
}
export const persist = save;
