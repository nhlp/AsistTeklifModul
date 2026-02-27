/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    css: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5183', //'https://localhost:5183'   prod 'https://localhost:8088'
        secure: false,
        changeOrigin: true
      },
      '/hubs': {
        target: 'http://localhost:5183',
        secure: false,
        ws: true,
        changeOrigin: true
      }
    }
  }
})