import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

const WEEK = 60 * 60 * 24 * 7

const cacheFirst = (cacheName: string, urlPattern: RegExp) => ({
  urlPattern,
  handler: "CacheFirst" as const,
  options: {
    cacheName,
    expiration: { maxEntries: 300, maxAgeSeconds: WEEK * 4 },
    cacheableResponse: { statuses: [0, 200] },
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "Lectern",
        short_name: "Lectern",
        description: "MiniMessage editor and legacy formatting converter",
        display: "standalone",
        background_color: "#1f1f23",
        theme_color: "#1f1f23",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,otf,woff2}"],
        runtimeCaching: [
          cacheFirst("skins", /^https:\/\/(corsjang\w*\.b-cdn\.net|textures\.minecraft\.net)\//),
          cacheFirst("sprites", /^https:\/\/cdn\.jsdelivr\.net\/gh\/InventivetalentDev\/minecraft-assets@/),
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
      // The package's "browser" field points at a UMD build with no named exports.
      "minimessage-js": "minimessage-js/dist/minimessage.esm.js",
    },
  },
})
