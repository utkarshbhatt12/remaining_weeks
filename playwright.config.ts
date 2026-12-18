import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4173);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    trace: 'retain-on-failure',
    timezoneId: 'UTC',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/index.html`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'mock',
      testMatch: /\.spec\.ts$/,
      testIgnore: /extension\.spec\.ts$/,
      use: {
        baseURL: `http://localhost:${PORT}`,
        viewport: { width: 1440, height: 1000 },
        timezoneId: 'UTC',
      },
    },
    {
      name: 'extension',
      testMatch: /extension\.spec\.ts$/,
      use: {
        viewport: { width: 1440, height: 1000 },
        timezoneId: 'UTC',
      },
    },
  ],
});
