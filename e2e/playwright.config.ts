import { defineConfig, devices } from "@playwright/test";
import { DATABASE_URL } from "./support/env";

const CI = !!process.env.CI;
const API_PORT = 3100;
const WEB_PORT = 5180;

const backendEnv = {
  DATABASE_URL,
  SESSION_SECRET: "e2e-session-secret-ni-skrivnost",
  PORT: String(API_PORT),
  NODE_ENV: "test",
};

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./support/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: CI
    ? [["list"], ["github"]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: "sl-SI",
    timezoneId: "Europe/Ljubljana",
    video: "retain-on-failure",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command:
        "npx prisma generate && npx prisma migrate deploy && npx tsx src/server.ts",
      cwd: "../backend",
      env: backendEnv,
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: !CI,
      timeout: 120_000,
      stdout: "pipe",
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      cwd: "../frontend",
      env: { API_URL: `http://localhost:${API_PORT}` },
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
