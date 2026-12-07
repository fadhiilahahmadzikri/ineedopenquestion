import { defineConfig } from 'steiger';
import fsd from '@feature-sliced/steiger-plugin';

export default defineConfig([
  ...fsd.configs.recommended,
  {
    rules: {
      'fsd/insignificant-slice': 'off',
      // Next.js App Router requires client-safe `index.ts` and `server-only` `server.ts` dual entrypoints.
      // Deep imports are strictly blocked by ESLint `no-restricted-imports` in eslint.config.mjs.
      'fsd/no-public-api-sidestep': 'off',
    },
  },
]);
