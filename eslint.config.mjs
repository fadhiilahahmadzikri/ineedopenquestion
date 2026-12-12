import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const sliceDeepImports = (layer) => [`@/${layer}/*/*`, `!@/${layer}/*/server`, `!@/${layer}/*/@x`];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    '.next-e2e/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'src/shared/api/supabase/database.types.ts',
    'prd/**',
    'public/vad/**',
    'myghost.tsx',
  ]),
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                ...['pages', 'widgets', 'features', 'entities'].flatMap(sliceDeepImports),
                '@/shared/config/*',
                '@/shared/i18n/*',
                '@/shared/api/*',
                '!@/shared/api/server',
                '@/shared/hotkeys/*',
                '!@/shared/hotkeys/platform',
              ],
              message:
                'Import a slice or shared segment only through its public API (index.ts, server.ts, or @x/*).',
            },
          ],
        },
      ],
    },
  },
]);
