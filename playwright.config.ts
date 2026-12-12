import { defineConfig, devices } from "@playwright/test";

// Not 3000: another local server may already be listening there.
const port = 3100;
const baseURL = `http://localhost:${port}`;
const fakeTmdbPort = 3998;
// Invented: the fake TMDB accepts only this token, so the test also proves the app sends it.
const e2eToken = "e2e-tmdb-token";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    // Where Playwright's own Chromium can't be downloaded, an installed Chrome: PLAYWRIGHT_CHROME_PATH=/usr/bin/google-chrome.
    launchOptions: process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Always test the build made for this run; fail if something already holds a port.
  // The fetch cache survives builds (ADR-0003): it's emptied so the fake TMDB's data is always read anew.
  webServer: [
    {
      command: "node e2e/fake-tmdb.mjs",
      url: `http://localhost:${fakeTmdbPort}`,
      env: { FAKE_TMDB_PORT: String(fakeTmdbPort), E2E_TMDB_TOKEN: e2eToken },
      reuseExistingServer: false,
    },
    {
      command: `rm -rf .next/cache/fetch-cache && npm run build && npm run start -- --port ${port}`,
      url: `${baseURL}/it`,
      env: {
        TMDB_API_URL: `http://localhost:${fakeTmdbPort}`,
        TMDB_AUTH_URL: `http://localhost:${fakeTmdbPort}/authenticate`,
        TMDB_API_READ_TOKEN: e2eToken,
        TMDB_DEMO_LIST_ID: "7001",
      },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
