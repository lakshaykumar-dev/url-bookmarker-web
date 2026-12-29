import { Poppins, Instrument_Serif, Silkscreen } from 'next/font/google';
import './globals.css';

const sign = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-sign', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: ['400'], style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const pixel = Silkscreen({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-pixel', display: 'swap' });

export const metadata = {
  title: 'Bookmarks',
  description: 'Your links, to-dos and notes, synced with the URL Bookmarker extension.',
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Bookmarks', statusBarStyle: 'black' },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#e7bfd4', colorScheme: 'light' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${sign.variable} ${serif.variable} ${pixel.variable}`}>
      <body>{children}</body>
    </html>
  );
}
