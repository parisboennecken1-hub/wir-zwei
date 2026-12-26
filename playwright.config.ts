import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 40_000,
  expect: { timeout: 10_000 },
  use: { actionTimeout: 8_000, baseURL: 'http://127.0.0.1:4173', ...devices['Pixel 7'], locale: 'de-DE', timezoneId: 'Europe/Berlin' },
  // Getestet wird die fertige Fassung, wie sie auch veröffentlicht wird.
  webServer: {
    command: 'npx vite build --logLevel warn && npx vite preview --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60_000,
    env: { VITE_SPOTIFY_CLIENT_ID: 'test-client' },
  },
})
