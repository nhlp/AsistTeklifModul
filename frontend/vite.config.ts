import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'https://localhost:5183', //'https://localhost:5183'   prod 'https://localhost:8088'
        secure: false,
        changeOrigin: true
      }
    }
  }
})