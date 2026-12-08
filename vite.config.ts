import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    // The dev server would otherwise serve any file in the project, including
    // the local database with its password hashes.
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/data/**', '**/server/**', '**/*.db', '**/*.sqlite'],
    },
    // Same-origin /api in development, matching production.
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: false },
    },
  },
})
