import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,png}'] },
      manifest: {
        name: 'Night Dice',
        short_name: 'Night Dice',
        lang: 'ja',
        display: 'standalone',
        orientation: 'any',
        background_color: '#14080f',
        theme_color: '#14080f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
});
