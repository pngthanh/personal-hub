import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Khi build cho web (GitHub Pages) có biến VITE_SUPABASE_*: xuất thêm config.json để app .exe tự lấy cấu hình đồng bộ.
function cloudConfig(env) {
  return {
    name: 'pthanh-cloud-config',
    generateBundle() {
      if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) {
        this.emitFile({ type: 'asset', fileName: 'config.json', source: JSON.stringify({ url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_PUBLISHABLE_KEY }) });
      }
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) };
  return { plugins: [react(), cloudConfig(env)], base: './', build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 } };
});
