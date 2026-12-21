import { defineConfig, devices } from "@playwright/test";

// End-to-end tests (phase 16). They use the demo data of the dev database
// (php artisan db:seed --class=DemoSeeder) and the two dev servers.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  expect: { timeout: 10000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:5173",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.js/ },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      dependencies: ["setup"],
    },
  ],
  webServer: [
    {
      command: "php artisan serve --port=8000",
      cwd: "../backend",
      // The e2e tests send more than 120 requests a minute from one address.
      env: { API_RATE_LIMIT: "2000" },
      url: "http://127.0.0.1:8000/up",
      reuseExistingServer: true,
      timeout: 60000,
    },
    {
      command: "npm run dev",
      url: "http://localhost:5173",
      reuseExistingServer: true,
      timeout: 60000,
    },
  ],
});
