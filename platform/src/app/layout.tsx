import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

/* one family for both languages, drawn together (SIL Open Font License, src/app/fonts/LICENSE.txt) */
const latin = localFont({ src: './fonts/alexandria-latin-wght-normal.woff2', weight: '100 900', variable: '--f-latin', display: 'swap', declarations: [{ prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215' }] });
const arabic = localFont({ src: './fonts/alexandria-arabic-wght-normal.woff2', weight: '100 900', variable: '--f-arabic', display: 'swap', declarations: [{ prop: 'unicode-range', value: 'U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC' }] });

const site = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
const title = 'Kuthban 1 | كثبان ١', description = 'Turn the tower, walk into its homes and reserve yours. 48 residences in Muscat.';
export const metadata: Metadata = {
  metadataBase: new URL(site), title, description,
  openGraph: { title, description, type: 'website', locale: 'en_US', alternateLocale: 'ar_OM', images: [{ url: '/og.jpg', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', title, description, images: ['/og.jpg'] }
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#1e121f' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" dir="ltr" className={`${latin.variable} ${arabic.variable}`}><body>{children}</body></html>;
}
