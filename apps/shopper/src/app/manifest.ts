import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BozorlikGo Shopper',
    short_name: 'Shopper',
    description: 'BozorlikGo shaxsiy xaridor-kuryer (Personal Shopper) PWA paneli',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F6F5F1',
    theme_color: '#0B0C0F',
    icons: [
      {
        src: '/icons/icon-192.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
