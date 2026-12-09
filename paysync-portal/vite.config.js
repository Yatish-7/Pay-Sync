import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The React dev server runs on 5173 and proxies API calls to the Spring Boot
// backend on port 4414, so the frontend can call "/api/..." directly.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4414',
        changeOrigin: true,
      },
    },
  },
});
