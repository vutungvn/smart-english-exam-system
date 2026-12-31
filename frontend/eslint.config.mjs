// @ts-check
/// <reference types="node" />
import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['**/dist/', '**/coverage/']),

  {
    files: ['**/*.{js,mjs,cjs,ts,tsx}'],
    extends: [eslint.configs.recommended, tseslint.configs.recommended],
  },

  {
    files: ['**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: {
      globals: globals.browser,
    },
  },

  // Script tĩnh chạy thẳng trong trình duyệt, không qua Vite
  {
    files: ['public/**/*.js'],
    languageOptions: { globals: globals.browser },
  },

  // File do shadcn sinh export kèm hằng số (buttonVariants)
  {
    files: ['src/components/ui/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },

  // File do @rtk-query/codegen-openapi sinh: trường JSON tự do (audit before/after) thành
  // { [key: string]: any }; code tự viết đọc lại bằng Record<string, unknown>
  {
    files: ['src/api/generated.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },

  // Tệp test và tiện ích test không chạy qua Fast Refresh
  {
    files: ['src/test/**', '**/*.test.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },

  prettier,
);
