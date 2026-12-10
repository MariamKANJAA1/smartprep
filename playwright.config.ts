import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT) || 3210;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    // Uses the locally installed Google Chrome — no browser download required.
    // Set PW_CHANNEL= (empty) to use Playwright's bundled Chromium instead.
    channel: process.env.PW_CHANNEL ?? 'chrome'
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      testIgnore: /responsive.spec.ts/
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /responsive\.spec\.ts/ }
  ],
  // Tests run against the real production bundle (code-split chunks included), built in
  // "e2e" mode so the workspace store hook is exposed, into its own output folder.
  webServer: {
    command: 'npx vite build --mode e2e --outDir .e2e-dist --emptyOutDir && npx tsx server.ts --production',
    url: `http://localhost:${PORT}/api/health`,
    env: { PORT: String(PORT), GEMINI_API_KEY: '', DIST_DIR: '.e2e-dist' },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
