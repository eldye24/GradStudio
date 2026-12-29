import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

const expressApi = 'http://localhost:3001';
const proxy = { '/api': expressApi, '/assets/previews': expressApi };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 4173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
});
