/**
 * External cinematic films (e.g. Higgsfield renders). Drop the MP4/WebM into
 * public/media and list it here — films play in an overlay and never touch the
 * 3D geometry. Leave `src` empty to hide a film.
 */
export interface Film { id: string; title: string; titleAr: string; src: string; poster?: string }
export const FILMS: Film[] = [
  { id: 'hero', title: 'Kuthban 1 — the film', titleAr: 'كثبان ١ — الفيلم', src: process.env.NEXT_PUBLIC_FILM_URL || '/media/kuthban-film.mp4', poster: '/media/hero.jpg' }
];
/** Marketing stills (rendered from the 3D model, then finished photographically). */
export const HERO_IMAGE = '/media/hero.jpg';
export const GALLERY: { src: string; title: string; titleAr: string }[] = [
  { src: '/media/hero.jpg', title: 'Kuthban 1 at sunset', titleAr: 'كثبان ١ عند الغروب' },
  { src: '/media/living.jpg', title: 'Living room', titleAr: 'غرفة المعيشة' },
  { src: '/media/bedroom.jpg', title: 'Bedroom', titleAr: 'غرفة النوم' }
];
export const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP || '96872220255';
