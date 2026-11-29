import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backend = 'http://127.0.0.1:8000'
const proxy = {
  '/api': { target: backend, changeOrigin: true, timeout: 0, proxyTimeout: 0 },
  '/ws': { target: backend, ws: true, changeOrigin: true },
}

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { proxy },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.js', restoreMocks: true },
})
