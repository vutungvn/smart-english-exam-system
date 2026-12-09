import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        // Tách thư viện nền (trang nào cũng dùng) ra chunk riêng: tải song song với code app và giữ
        // được cache trình duyệt khi chỉ code app thay đổi. Chỉ liệt kê thư viện vốn nằm sẵn trong
        // bundle chính; thư viện chỉ trang tải chậm mới dùng (Recharts…) vẫn đi theo trang đó
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-redux|@reduxjs|redux|immer|reselect)[\\/]/,
              priority: 2,
            },
            {
              name: 'form-vendor',
              test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/,
              priority: 1,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      // Socket.IO (namespace /notifications): đường dẫn mặc định /socket.io, cần bật ws
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
      },
    },
  },
});
