import { defineConfig } from "@playwright/test";
import { testDatabaseUrl } from "./tests/postgres";
const database = testDatabaseUrl(
  `pastigare_test_e2e_${Date.now()}_${process.pid}`,
);
process.env.DATABASE_URL = database;
const port = Number(process.env.PASTIGARE_TEST_PORT || 3000);
const baseURL = `http://localhost:${port}`;
process.env.BETTER_AUTH_URL = baseURL;
process.env.BETTER_AUTH_SECRET = "e2e-only-secret-not-for-production-000000";
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: process.env.PASTIGARE_CLEAN_TEST
    ? "clean.spec.ts"
    : ["flow.spec.ts", "tenancy.spec.ts", "restyle.spec.ts"],
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  globalSetup: "./tests/e2e/setup.ts",
  globalTeardown: "./tests/e2e/teardown.ts",
  use: {
    baseURL,
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL + "/login",
    reuseExistingServer: false,
    timeout: 60000,
    env: {
      DATABASE_URL: database,
      BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
      MAIL_TRANSPORT: "sendmail",
      SMTP_FROM: "",
      SMTP_HOST: "",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
    },
  },
});
