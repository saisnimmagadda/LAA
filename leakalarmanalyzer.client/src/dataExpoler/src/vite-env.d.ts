/// <reference types="vite/client" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost',
    port: 5174,
    strictPort: true,
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      clientPort: 5174,
    },
  },
  resolve: {
    alias: {
      buffer: 'buffer',
      'plotly.js': 'plotly.js-dist-min',
      'plotly.js/lib': 'plotly.js-dist-min'
    },
  },
  optimizeDeps: {
    include: ['buffer', 'plotly.js-dist-min'],
  },
})
