import { Poppins } from 'next/font/google';
import './globals.css';

// Poppins: clean geometric sans. Not a variable font, so only the three weights in use are loaded. Self-hosted by Next at build time.
const sign = Poppins({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-sign', display: 'swap' });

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
