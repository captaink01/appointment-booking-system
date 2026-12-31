import { defineConfig } from '@playwright/test';
const target = 'http://127.0.0.1:4017';
const baseURL = 'http://127.0.0.1:4173';
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      cwd: '../server',
      command: 'node --import tsx test/sandbox.ts',
      env: { SANDBOX_PORT: '4017' },
      url: target + '/health',
      timeout: 110000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 7000 },
    },
    {
      command:
        'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort',
      env: { API_PROXY_TARGET: target },
      url: baseURL,
      gracefulShutdown: { signal: 'SIGINT', timeout: 5000 },
    },
  ],
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } },
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
});
