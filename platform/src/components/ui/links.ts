import { WHATSAPP } from '@/config/media';
import { t } from '@/i18n';
const to = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
export const whatsappLink = (lang: 'en' | 'ar', about?: string) => to(about ? `${t(lang, 'shareWhats')} ${about}` : t(lang, 'shareWhats'));
/** a whole booking request as a message to the sales team */
export const whatsappRequest = (lang: 'en' | 'ar', lines: [string, string][]) => to([`${t(lang, 'bookingTitle')}: ${t(lang, 'brand')}`, ...lines.filter(l => l[1]).map(([k, v]) => `${k}: ${v}`)].join('\n'));
