// E2e tài khoản (plan/tai-khoan): trang trong dist/ gọi BE thật chạy trên máy (wrangler dev + D1 cục bộ riêng).
// Chạy: npm run build && npm run test:e2e:account (cần `npm install` trong api/). Tách khỏi playwright.config.ts
// để bộ test trang học không cần BE.
import { defineConfig } from "@playwright/test";
import { API_PORT, WEB_PORT } from "./e2e-account/fixtures";

const STATE = "--persist-to .wrangler/e2e"; // không đụng dữ liệu của `npm run dev` trong api/

export default defineConfig({
  testDir: "e2e-account",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  outputDir: "test-results/account",
  use: {
    baseURL: `http://localhost:${WEB_PORT}/`,
    trace: "retain-on-failure", screenshot: "only-on-failure", colorScheme: "light",
    // Trang do fixture chèn data-api bị Chrome coi là từ Internet → chặn gọi BE ở localhost. Chỉ tắt kiểm tra này trong test.
    launchOptions: { args: ["--disable-features=LocalNetworkAccessChecks"] },
  },
  projects: [
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1280, height: 900 } } },
    { name: "mobile", use: { browserName: "chromium", viewport: { width: 375, height: 800 }, hasTouch: true } },
  ],
  webServer: [
    {
      command: "node scripts/serve-dist.mjs",
      url: `http://localhost:${WEB_PORT}/`,
      env: { PORT: String(WEB_PORT), BASE_PATH: "/" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx wrangler d1 migrations apply DB --local ${STATE} && npx wrangler dev --port ${API_PORT} ${STATE}`,
      cwd: "../api",
      url: `http://localhost:${API_PORT}/health`,
      env: { CI: "1", WRANGLER_SEND_METRICS: "false" },
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
    },
  ],
});
