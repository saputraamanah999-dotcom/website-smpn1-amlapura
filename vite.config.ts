import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const plugins = [react(), tailwindcss()];
  try {
    // File opsional yang mungkin tidak ada di semua lingkungan.
    // @ts-expect-error modul lokal opsional tanpa deklarasi tipe
    const m = await import('./.vite-source-tags.js');
    plugins.push(m.sourceTags());
  } catch {
    // modul tidak ada: lanjut tanpa plugin tambahan
  }

  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_']);
  const processEnvDefines: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value);
  }

  return {
    plugins,
    server: {
      host: true,
      allowedHosts: true as const,
      // `vercel dev` (port 3000) menjalankan /api secara lokal. Tanpa proxy,
      // permintaan /api di Vite akan mengembalikan index.html dan pencarian
      // terlihat "tidak berfungsi" saat pengembangan.
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
      },
    },
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            supabase: ['@supabase/supabase-js'],
            motion: ['framer-motion'],
            leaflet: ['leaflet'],
          },
        },
      },
    },
  };
})
