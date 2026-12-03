import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  typescript: { tsConfig: { compilerOptions: { noUncheckedIndexedAccess: false } }, nodeTsConfig: { compilerOptions: { noUncheckedIndexedAccess: false } } },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@vite-pwa/nuxt'],
  css: ['@fontsource-variable/inter', '@fontsource/poppins/600.css', '@fontsource/poppins/700.css', '~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: {
    smtpHost: '', smtpPort: '587', smtpSecure: 'false', smtpRequireTls: 'true', smtpUser: '', smtpPass: '', smtpFrom: '',
    devShowCode: '', cookieSecure: '', secretKey: '', googleClientId: '', googleClientSecret: '', msClientId: '', msClientSecret: '', msTenant: 'common', evolutionUrl: '', evolutionApiKey: '', evolutionInstance: '', publicUrl: '', aiBaseUrl: '', aiApiKey: '', aiModel: '', osrmUrl: '', geocodeUrl: 'https://nominatim.openstreetmap.org',
    public: { siteUrl: 'http://localhost:3000', mapTileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', mapAttribution: '© OpenStreetMap' }
  },
  app: {
    head: {
      htmlAttrs: { lang: 'nl' },
      title: 'Freshchoi OS',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#386B3A' },
        { name: 'description', content: 'Freshchoi OS – bestellingen, picken en facturatie (demo met fictieve data)' }
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' }, { rel: 'apple-touch-icon', href: '/icon-192.png' }]
    }
  },
  nitro: { preset: 'node-server', experimental: { asyncContext: true } },
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Freshchoi OS', short_name: 'Freshchoi', description: 'Bestellingen, picken en facturatie voor Freshchoi',
      lang: 'nl', start_url: '/', scope: '/', display: 'standalone', orientation: 'portrait', theme_color: '#386B3A', background_color: '#FFFFFF',
      icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
    },
    workbox: { navigateFallback: undefined, globPatterns: ['**/*.{js,css,woff2,svg,png}'] },
    client: { installPrompt: false },
    devOptions: { enabled: false }
  }
})
