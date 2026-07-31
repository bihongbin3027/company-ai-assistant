import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Tauri 2 推荐配置: 固定端口, 关闭清屏 (不清 Tauri 日志)
export default defineConfig(() => ({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: false,
    hmr: {
      protocol: 'ws',
      host: 'localhost',
      port: 1421,
    },
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  envPrefix: ['VITE_', 'TAURI_'],
  build: {
    target: 'es2021',
    minify: !process.env.TAURI_DEBUG ? ('esbuild' as const) : false,
    sourcemap: !!process.env.TAURI_DEBUG,
  },
}));
