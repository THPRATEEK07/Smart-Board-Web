import { defineConfig, devices } from '@playwright/test';

// Ensure local preview server probes bypass any HTTP proxy in the shell environment.
const localNoProxy = '127.0.0.1,localhost';
process.env.NO_PROXY = process.env.NO_PROXY
  ? `${process.env.NO_PROXY},${localNoProxy}`
  : localNoProxy;
process.env.no_proxy = process.env.no_proxy
  ? `${process.env.no_proxy},${localNoProxy}`
  : localNoProxy;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4174',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'tablet',
      use: { viewport: { width: 820, height: 1180 } },
    },
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 } },
    },
  ],
});
