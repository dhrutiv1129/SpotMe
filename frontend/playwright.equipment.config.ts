import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: 'equipment.spec.ts',
  timeout: 30000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8082',
    trace: 'retain-on-failure',
    launchOptions: process.env.PLAYWRIGHT_CHANNEL === 'chromium' ? {} : {channel: 'chrome'},
  },
  projects: [
    {name: 'desktop', use: {viewport: {width: 1280, height: 900}}},
    {name: 'phone', use: {viewport: {width: 390, height: 844}}},
  ],
  webServer: {
    command: 'npx expo start --web --localhost --port 8082',
    url: 'http://localhost:8082',
    timeout: 120000,
    reuseExistingServer: !process.env.CI,
  },
});
