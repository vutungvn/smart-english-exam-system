import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      // Xóa lịch sử gọi của hàm giả giữa các test
      clearMocks: true,
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/api/generated.ts',
          'src/components/ui/**',
          'src/test/**',
          'src/main.tsx',
          '**/*.test.{ts,tsx}',
        ],
        reporter: ['text', 'html'],
      },
    },
  }),
);
