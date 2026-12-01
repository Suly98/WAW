import { WHATSAPP } from '@/config/media';
import { t } from '@/i18n';
export const whatsappLink = (lang: 'en' | 'ar', about?: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(about ? `${t(lang, 'shareWhats')} ${about}` : t(lang, 'shareWhats'))}`;
