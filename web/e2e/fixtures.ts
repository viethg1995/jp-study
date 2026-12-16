// Fixture chung cho e2e:
// - chặn mạng ngoài (Google Fonts…): test không phụ thuộc Internet, sự kiện load không phải chờ font;
// - mọi test tự fail nếu trang có lỗi JS hoặc console.error.
import { test as base, expect, type Page } from "@playwright/test";

export const test = base.extend<{ jsErrors: string[] }>({
  jsErrors: [
    async ({ page }, use) => {
      await page.route(/^https?:\/\/(?!localhost[:/])/, (route) =>
        route.request().resourceType() === "stylesheet"
          ? route.fulfill({ status: 200, contentType: "text/css", body: "" })
          : route.abort(),
      );
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await use(errors);
      expect(errors, "lỗi JS/console trên trang").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Trang bài từ vựng trên mobile: bảng "Hiển thị" thu gọn → bấm nút tóm tắt để hiện nhóm chọn một. PC: không làm gì. */
export async function openDisplayOptions(page: Page): Promise<void> {
  const btn = page.locator(".display-opts-btn");
  if ((await btn.isVisible()) && !(await page.locator("#toggle-display-opts").isChecked())) await btn.click();
}

/** Cụm nút nổi góc phải dưới: điện thoại gộp sau nút "⋯" → mở ra trước khi bấm Aa / Liên hệ / Mời cà phê. PC: không làm gì. */
export async function openDock(page: Page): Promise<void> {
  const btn = page.locator("[data-dock-toggle]");
  if ((await btn.isVisible()) && (await btn.getAttribute("aria-expanded")) !== "true") await btn.click();
}

/** Màu thật (rgb) của một token CSS, vd "--color-success". */
export async function tokenColor(page: Page, token: string, prop: "color" | "backgroundColor" = "color"): Promise<string> {
  return page.evaluate(
    ([t, p]) => {
      const el = document.createElement("span");
      el.style[p as "color"] = `var(${t})`;
      document.body.append(el);
      const c = getComputedStyle(el)[p as "color"];
      el.remove();
      return c;
    },
    [token, prop] as const,
  );
}

/** Chiều cao (px) của mọi điều khiển trong bảng "Tùy chọn luyện tập" — phải bằng nhau (2rem). */
export async function optionHeights(page: Page): Promise<number[]> {
  return page
    .locator(
      // dải liền (overflow-hidden) đo cả dải; dải xuống dòng (flex-wrap) đo từng nút — khung của nó cao theo số dòng
      ".quiz-options select, .quiz-options input[type=number], .quiz-options .combo-trigger, .quiz-options [role=radiogroup] > div.overflow-hidden, .quiz-options [role=radiogroup] > div.flex-wrap > label, .quiz-options [role=group] label",
    )
    .evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => Math.round(e.getBoundingClientRect().height)));
}

/** Bấm "Bắt đầu" (bảng tùy chọn → khung quiz) và chờ câu hỏi đầu tiên. */
export async function startQuiz(page: Page): Promise<void> {
  await page.locator('[data-q="start"]').click();
  await expect(page.locator('[data-q="card"]')).toBeVisible();
}

/** "Kết thúc lượt" giữa lượt; đã làm ≥ 1 câu thì xác nhận "Kết thúc". */
export async function finishRound(page: Page): Promise<void> {
  await page.locator('[data-q="finish"]').click();
  if (await page.locator('[data-q="finish-confirm"]').isVisible()) await page.locator('[data-q="finish-ok"]').click();
  await expect(page.locator('[data-q="summary"]')).toBeVisible();
}

/** Từ tổng kết hoặc giữa lượt: Kết thúc lượt → "Đổi tùy chọn" (mở khóa bảng tùy chọn). */
export async function backToSetup(page: Page): Promise<void> {
  if (await page.locator('[data-q="card"]').isVisible()) await finishRound(page);
  await page.locator('[data-q="setup"]').click();
  await expect(page.locator('[data-q="start"]')).toBeVisible();
}

/** Đặt cỡ chữ trước khi trang tải — như người dùng đã chọn từ lần trước (plan/co-chu). */
export async function presetFontScale(page: Page, fs: "s" | "m" | "l"): Promise<void> {
  await page.addInitScript((v) => localStorage.setItem("jp:font-scale", v), fs);
}

export async function presetTheme(page: Page, theme: "system" | "light" | "dark"): Promise<void> {
  await page.addInitScript((v) => localStorage.setItem("jp:theme", v), theme);
}

/** Cả trang không cuộn ngang (bảng cuộn ngang bên trong khung vẫn được phép). */
export async function expectNoHorizontalScroll(page: Page, where = ""): Promise<void> {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(sw, `cuộn ngang ${where}`).toBeLessThanOrEqual(cw);
}
