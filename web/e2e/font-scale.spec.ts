// E2E cỡ chữ 小 Tiểu / 中 Trung / 大 Đại (plan/co-chu Q5): nút "Aa" trong CornerDock, lưu jp:font-scale,
// script đầu trang gắn <html data-fs> trước khi vẽ, điện thoại giảm bậc, không trang nào cuộn ngang ở cỡ lớn.
import { expect, expectNoHorizontalScroll, openDock, presetFontScale, test } from "./fixtures";

const rootSize = (page: import("@playwright/test").Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
const isMobile = (page: import("@playwright/test").Page): boolean => (page.viewportSize()?.width ?? 1280) < 640;

test("nút Aa: chọn Đại → áp ngay, tải lại vẫn giữ; Esc đóng, focus về nút", async ({ page }) => {
  await page.goto("");
  expect(await rootSize(page)).toBe("16px");
  const toggle = page.locator("[data-fs-toggle]");
  const pop = page.locator("[data-fs-pop]");
  await expect(pop).toBeHidden();
  await openDock(page);
  await toggle.click();
  await expect(pop).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(pop.locator('input[value="s"]')).toBeChecked();

  await pop.getByText("Đại").click();
  await expect(page.locator("html")).toHaveAttribute("data-fs", "l");
  expect(await rootSize(page)).toBe(isMobile(page) ? "20px" : "22.4px");
  await expect(pop).toBeVisible(); // chọn xong vẫn mở để thử tiếp

  await page.keyboard.press("Escape");
  await expect(pop).toBeHidden();
  await expect(toggle).toBeFocused();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-fs", "l");
  await openDock(page);
  await toggle.click();
  await expect(pop.locator('input[value="l"]')).toBeChecked();

  // về Tiểu → bỏ data-fs; bấm ra ngoài thì đóng
  await pop.getByText("Tiểu").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-fs", /./);
  expect(await rootSize(page)).toBe("16px");
  await page.locator("h1").first().click();
  await expect(pop).toBeHidden();
});

test("hệ số: PC Trung 19.2px / Đại 22.4px; điện thoại giảm bậc 18.4px / 20px", async ({ page }) => {
  await presetFontScale(page, "m");
  await page.goto("kanji/");
  expect(await rootSize(page)).toBe(isMobile(page) ? "18.4px" : "19.2px");
});

test("script đầu trang gắn data-fs trước khi trang hiện (không nháy chữ nhỏ)", async ({ page }) => {
  await presetFontScale(page, "l");
  // Ghi lại data-fs ngay khi parser vừa xong <head>/<body> (DOMContentLoaded) — trước cả script module của trang
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      (window as unknown as { fsAtDcl: string | undefined }).fsAtDcl = document.documentElement.dataset.fs;
    });
  });
  await page.goto("vocabulary/1/");
  expect(await page.evaluate(() => (window as unknown as { fsAtDcl: string | undefined }).fsAtDcl)).toBe("l");
});

test("giá trị lưu lạ → cỡ Tiểu", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jp:font-scale", "xx"));
  await page.goto("");
  await expect(page.locator("html")).not.toHaveAttribute("data-fs", /./);
  expect(await rootSize(page)).toBe("16px");
});

test("popover chọn cỡ chữ nằm trọn trong màn hình ở cỡ Đại", async ({ page }) => {
  await presetFontScale(page, "l");
  await page.goto("");
  await openDock(page);
  await page.locator("[data-fs-toggle]").click();
  const box = await page.locator("[data-fs-pop]").boundingBox();
  const vw = page.viewportSize()!.width;
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vw);
});

test("nút nổi góc phải dưới và popup chọn cỡ chữ không đổi kích thước theo cỡ chữ", async ({ page }) => {
  const measure = async (): Promise<number[]> => {
    await openDock(page);
    await page.locator("[data-fs-toggle]").click();
    const boxes = await Promise.all(
      ["[data-fs-toggle]", "[data-fs-pop]", '[data-dock-link="contact"]'].map((s) => page.locator(s).boundingBox()),
    );
    return boxes.flatMap((b) => [Math.round(b!.width), Math.round(b!.height)]);
  };
  await page.goto("");
  const small = await measure();
  await page.locator("[data-fs-pop]").getByText("Đại").click();
  await expect(page.locator("html")).toHaveAttribute("data-fs", "l");
  await page.keyboard.press("Escape");
  expect(await measure()).toEqual(small);
});

test("đổi cỡ ở tab này → tab khác đổi theo", async ({ page, context }) => {
  await page.goto("");
  const other = await context.newPage();
  await other.goto("kanji/");
  await openDock(page);
  await page.locator("[data-fs-toggle]").click();
  await page.locator("[data-fs-pop]").getByText("Trung").click();
  await expect(other.locator("html")).toHaveAttribute("data-fs", "m");
  await other.close();
});

// Trang tiêu biểu: không cuộn ngang ở cả 3 cỡ (mỗi project desktop 1280 / mobile 375 chạy một lượt)
const PAGES = [
  "",
  "vocabulary/1/",
  "kanji/%E6%97%A5/",
  "kanji/bo-thu/",
  "chia-the/",
  "chia-the/dong-tu/",
  "dem-so/bien-am/",
  "tu-noi/",
  "moi-ca-phe/",
];
for (const fs of ["s", "m", "l"] as const) {
  test(`cỡ ${fs}: các trang chính không cuộn ngang`, async ({ page }) => {
    test.setTimeout(60_000);
    await presetFontScale(page, fs);
    for (const p of PAGES) {
      await page.goto(p);
      await expectNoHorizontalScroll(page, p);
    }
    // flashcard Kanji: Từng thẻ + lật mặt sau
    await page.goto("kanji/n5/gt-1/");
    await page.locator(".word-list .word-card").first().locator(".card-front").click();
    await page.locator(".word-list .word-card.is-current .card-front").click();
    await expect(page.locator(".word-list .word-card.is-current .card-back")).toBeVisible();
    await expectNoHorizontalScroll(page, "flashcard Kanji mặt sau");
    // quiz: bảng tùy chọn + đang làm bài
    await page.goto("vocabulary/quiz/");
    await expectNoHorizontalScroll(page, "quiz tùy chọn");
    await page.locator('[data-q="start"]').click();
    await expect(page.locator('[data-q="card"]')).toBeVisible();
    await expectNoHorizontalScroll(page, "quiz đang làm");
  });
}

test("điện thoại cỡ Đại: thanh Trước / Sau của flashcard không chồng chữ", async ({ page }) => {
  test.skip(!isMobile(page), "chỉ điện thoại");
  await presetFontScale(page, "l");
  await page.goto("vocabulary/1/");
  await page.locator(".word-list .word-card").first().locator(".card-front").click();
  const nav = page.locator(".word-list .word-card.is-current .card-nav");
  const boxes = await Promise.all(
    [nav.locator('a[rel="prev"]'), nav.locator(".card-pos"), nav.locator('a[rel="next"]')].map((l) => l.boundingBox()),
  );
  const [prev, pos, next] = boxes.map((b) => b!);
  const overlap = (a: typeof prev, b: typeof prev): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(overlap(prev, pos)).toBe(false);
  expect(overlap(next, pos)).toBe(false);
  expect(overlap(prev, next)).toBe(false);
});
