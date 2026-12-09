import { defineConfig, devices } from '@playwright/test';

const E2E_PORT = 3100;
const E2E_ORIGIN = `http://localhost:${E2E_PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: E2E_ORIGIN,
    trace: 'on-first-retry',
    ...devices['Pixel 7'],
    permissions: ['microphone', 'camera'],
    launchOptions: {
      args: [
        '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream',
        '--use-file-for-fake-audio-capture=tests/fixtures/audio/sample-id.wav',
      ],
    },
  },
  webServer: {
    command: `bunx next dev -p ${E2E_PORT}`,
    url: `${E2E_ORIGIN}/api/health`,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_E2E: '1',
      NEXT_PUBLIC_ENABLE_VOICE_LAB: '1',
      STT_PROVIDER: 'none',
      NEXT_DIST_DIR: '.next-e2e',
    },
  },
});
