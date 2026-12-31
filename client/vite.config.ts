import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => {
  const proxy = {
    '/api': {
      target: loadEnv(mode, process.cwd(), 'API_').API_PROXY_TARGET || 'http://127.0.0.1:4000',
      changeOrigin: true,
    },
  };
  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
    define: { 'import.meta.env.DEMO_ONLY': JSON.stringify(process.env.VERCEL_ENV === 'preview') },
  };
});
