// Lets phones "Add to Home screen" / install it, and on Android puts it in the Share menu:
// sharing a page to Bookmarks opens the Add link panel with that page filled in.
export default function manifest() {
  return {
    name: 'Bookmarks',
    short_name: 'Bookmarks',
    start_url: '/',
    display: 'standalone',
    background_color: '#11151c',
    theme_color: '#11151c',
    icons: [{ src: '/icon.png', sizes: '128x128', type: 'image/png' }],
    share_target: { action: '/', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
  };
}
