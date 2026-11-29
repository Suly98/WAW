/**
 * External cinematic films (e.g. Higgsfield renders). Drop the MP4/WebM into
 * public/media and list it here — films play in an overlay and never touch the
 * 3D geometry. Leave `src` empty to hide a film.
 */
export interface Film { id: string; title: string; titleAr: string; src: string; poster?: string }
export const FILMS: Film[] = [
  { id: 'hero', title: 'The residence — film', titleAr: 'فيلم المشروع', src: process.env.NEXT_PUBLIC_FILM_URL || '' }
];
export const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP || '966500000000';
