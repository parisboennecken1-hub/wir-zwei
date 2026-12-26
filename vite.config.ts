import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Nie mitten in einer Übung neu laden: Die App fragt vorher.
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}', '**/nunito-latin{,-ext}-*normal*.woff2', '**/nunito-cyrillic-wght-normal*.woff2'],
      },
      manifest: {
        name: 'Wir Zwei',
        short_name: 'Wir Zwei',
        description: 'Kleine gemeinsame Übungen, jeden Tag.',
        lang: 'de',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fbeee9',
        theme_color: '#fbeee9',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
