import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FiereLink',
    short_name: 'FiereLink',
    description: 'Les foires de Corse : exposants, partenaires, visiteurs et organisateurs bénévoles.',
    start_url: '/',
    lang: 'fr',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#5a3378',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}