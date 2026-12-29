import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5191'

// No real account data, credentials, traces, screenshots or videos in artifacts.
// The suite runs against the existing LOCAL database in read-only UI mode.
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: 'phase11-local.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  reporter: 'list',
  outputDir: 'test-results/phase11',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run dev -- --mode local-db --host 127.0.0.1 --port 5191 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
    env: { LP_QA_OWNER_EMAIL: '', LP_QA_OWNER_PASSWORD: '' },
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
