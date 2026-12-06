import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: /sqlite-tenancy\.spec\.ts/,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://app1.localhost:3000",
    channel: "chrome",
    locale: "el-GR",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "rm -rf ./data/e2e-sqlite ./data/e2e-storage && DB_PROVIDER=sqlite SQLITE_DATA_DIR=./data/e2e-sqlite TENANT_BASE_DOMAIN=localhost STORAGE_ROOT=./data/e2e-storage AI_PROVIDER=mock npm run dev",
    url: "http://app1.localhost:3000/el",
    reuseExistingServer: false,
    timeout: 180_000,
    env: { AI_PROVIDER: "mock" },
  },
});
