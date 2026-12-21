import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxy = {
  '/api': 'http://127.0.0.1:5000',
  '/socket.io': { target: 'http://127.0.0.1:5000', ws: true },
};

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: mode === 'test' ? { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') } : {},
  server: { proxy },
  preview: { proxy },
}));
