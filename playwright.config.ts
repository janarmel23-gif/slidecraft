import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests drive the real app in a browser.
 * Locally they use your installed Google Chrome (no extra download); CI installs Chromium.
 */
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    ...(isCI ? {} : { channel: 'chrome' }),
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, ...(isCI ? {} : { channel: 'chrome' }) } }],
  webServer: {
    // The production build, served exactly as GitHub Pages would.
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !isCI,
    timeout: 420_000,
  },
});
