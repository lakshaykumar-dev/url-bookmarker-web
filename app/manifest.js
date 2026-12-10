// Makes the site installable as an app (phone home screen, desktop app window). On Android it also puts
// Bookmarks in the Share menu: sharing a page opens Add link with that page filled in.
export default function manifest() {
  return {
    id: '/',
    name: 'Bookmarks',
    short_name: 'Bookmarks',
    description: 'Your links, to-dos and notes, synced with the URL Bookmarker extension.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f5f5f2',
    theme_color: '#16181d',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Long-press the app icon (Android) or right-click it (desktop).
    shortcuts: [{ name: 'Add link', url: '/?add=1', icons: [{ src: '/icon-192.png', sizes: '192x192' }] }],
    share_target: { action: '/', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
  };
}
