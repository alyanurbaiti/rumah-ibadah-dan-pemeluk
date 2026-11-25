// File: vite.config.js
// Fungsi: Konfigurasi bundler Vite untuk lingkungan pengembangan React, proxy API backend, dan pengecualian watcher.
// Dipakai oleh: Vite CLI (pnpm run dev, pnpm run build).
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Konfigurasi server pengembangan Vite dengan proxy ke backend Express (port 3001)
export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: ['**/scratch/**', '**/.gemini/**', '**/dist/**']
    },
    // Proxy request /api ke server backend Express port 3001
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
})

