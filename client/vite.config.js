import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const mockApi = 'http://localhost:3001'
const proxy = { '/api': mockApi, '/assets/previews': mockApi }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 4173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
})
