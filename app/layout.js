import './globals.css';

export const metadata = {
  title: 'Bookmarks',
  description: 'Your links, to-dos and notes, synced with the URL Bookmarker extension.',
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Bookmarks', statusBarStyle: 'black-translucent' },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#11151c', colorScheme: 'dark' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="photo">{children}</body>
    </html>
  );
}
