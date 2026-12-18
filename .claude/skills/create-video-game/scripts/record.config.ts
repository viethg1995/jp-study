// Cấu hình Playwright riêng cho việc quay video (không thuộc test:e2e). Chạy qua make-video.sh (script đó tự mở server).
import { defineConfig } from "../../../../web/node_modules/@playwright/test/index.mjs";

export default defineConfig({
  testDir: ".",
  // make-video.sh chọn bộ quay theo game: record.spec.ts (Phi thuyền), record-rail.spec.ts, record-shop.spec.ts
  testMatch: process.env.REC_SPEC || "record.spec.ts",
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    browserName: "chromium",
    video: "off",
    // Máy không có GPU: vẽ WebGL bằng CPU. Chậm nhưng không ảnh hưởng độ mượt vì quay từng khung.
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
  },
});
