import { defineConfig, devices } from "@playwright/test";

// Not 3000: another local server may already be listening there.
const port = 3100;
const baseURL = `http://localhost:${port}`;
const fakeTmdbPort = 3998;
// The in-memory Postgres of the shared lists (e2e/fake-db.mjs).
const fakeDbPort = 3997;
// The fake Streaming Availability API (e2e/fake-streaming.mjs), with its invented key.
const fakeStreamingPort = 3996;
const e2eStreamingKey = "e2e-streaming-key";
// Invented: the fake TMDB accepts only this token, so the test also proves the app sends it.
const e2eToken = "e2e-tmdb-token";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    // The first-visit lily (first-visit-lily.tsx) is already seen: it would cover every page. welcome.spec.ts clears it.
    // The same for the Christmas one, so the tests also pass on 24 and 25 December.
    storageState: {
      cookies: [
        { name: "welcomed", value: "1", domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" },
        { name: "christmas", value: String(new Date().getFullYear()), domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" },
      ],
      origins: [],
    },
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
      command: "node e2e/fake-streaming.mjs",
      url: `http://localhost:${fakeStreamingPort}`,
      env: { FAKE_STREAMING_PORT: String(fakeStreamingPort), E2E_STREAMING_KEY: e2eStreamingKey },
      reuseExistingServer: false,
    },
    {
      command: "node e2e/fake-db.mjs",
      port: fakeDbPort,
      env: { FAKE_DB_PORT: String(fakeDbPort) },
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
        DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${fakeDbPort}/postgres`,
        DATABASE_POOL_MAX: "1",
        STREAMING_AVAILABILITY_API_URL: `http://localhost:${fakeStreamingPort}`,
        STREAMING_AVAILABILITY_API_KEY: e2eStreamingKey,
      },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
