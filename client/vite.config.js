import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the browser only talks to Vite. Any request starting
    // with /api is forwarded to the Express backend, so the frontend never
    // hard-codes the backend's address and the backend needs no CORS setup.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
