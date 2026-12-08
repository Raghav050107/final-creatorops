import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    // Same-origin /api in development, matching production.
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: false },
    },
  },
})
