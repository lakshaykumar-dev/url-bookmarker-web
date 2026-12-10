import { Overpass } from 'next/font/google';
import './globals.css';

// Overpass is drawn from US highway signage: the "Wayfinding Lines" type voice. Self-hosted by Next at build time.
const sign = Overpass({ subsets: ['latin'], variable: '--font-sign', display: 'swap' });

export const metadata = {
  title: 'Bookmarks',
  description: 'Your links, to-dos and notes, synced with the URL Bookmarker extension.',
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Bookmarks', statusBarStyle: 'black' },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#16181d', colorScheme: 'light' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={sign.variable}>
      <body>{children}</body>
    </html>
  );
}
