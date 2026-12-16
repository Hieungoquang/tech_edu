import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/ws/voice': {
        target: 'http://localhost:8000',
        ws: true,
        changeOrigin: true,
      },
      '/api/rag': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/auth/oauth2': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/certificates/download': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/certificates/qr': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/classrooms/download': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/admin/documents/download': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/admin/documents/preview': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/admin/question-bank/excel-template': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      '/admin/mock-exams/template/download': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
