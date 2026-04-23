import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// -----------------------------------------------------------------------------
// Configuration Vite pour le dashboard admin
//
// - base: '/admin/' → les assets hashés sont servis sous /admin/assets/...
//   aussi bien en dev (Vite :5173) qu'en prod (Express sert admin/dist).
// - resolve.alias '@' → standard shadcn/ui, pointe sur admin/src.
// - server.proxy → en dev, Vite relaye /api/* et /uploads/* vers Express :3000.
//   Le browser voit tout en same-origin :5173, les cookies HttpOnly passent.
// -----------------------------------------------------------------------------
export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
