import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Where the app is served from: '/' locally; e.g. '/creative-life-hub/' on GitHub Pages (set by the publish workflow).
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered in src/pwa.ts, so the app can also look for updates when it is opened again.
      injectRegister: false,
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Creative Life Hub',
        short_name: 'Life Hub',
        description: 'Your private, calm creative life hub.',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#F8F2F4',
        theme_color: '#F8F2F4',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Cache API holds only the app shell; personal data stays in IndexedDB.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The Anthropic SDK is only needed to send (which needs a connection anyway): keep it out of the offline cache.
        globIgnores: ['**/sdk-*.js', '**/node.browser-*.js'],
        navigateFallback: `${base}index.html`,
        // A new version takes over straight away instead of waiting until every window of the app is closed
        // (on iPhone a home-screen app is rarely closed completely, so updates would never arrive).
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
