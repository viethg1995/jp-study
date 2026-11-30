// E2E "Đã thuộc" ở trang bài từ vựng (LessonView + lib/known.ts, sessionStorage jp:known):
// - nút chỉ hiện ở chế độ Từng thẻ; "Học theo phần" có "Chưa thuộc (N)" lọc cả Lưới lẫn Từng thẻ;
// - đang học Chưa thuộc mà đánh dấu → sang thẻ chưa thuộc kế tiếp; hết → khung "Đã thuộc hết" + Học lại tất cả;
// - tải lại trang (F5) giữ danh sách; vào trang bằng link / Back / bài khác → reset rỗng.
import type { Page } from "@playwright/test";
import { expect, openDisplayOptions, test } from "./fixtures";

const current = ".word-list .word-card.is-current";
const knownBtn = `${current} [data-known]`;
const unknownLabel = "label:has(#part-unknown)";

async function openSingle(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await openDisplayOptions(page);
  await page.locator("label:has(#view-single)").click();
}

/** Bấm "Đã thuộc" cho thẻ đang xem rồi sang thẻ sau (bấm nút Sau). */
async function markAndNext(page: Page): Promise<void> {
  await page.locator(knownBtn).click();
  await page.locator(current).getByRole("link", { name: /Sau/ }).click();
}

test("nút Đã thuộc chỉ ở Từng thẻ; bật/tắt; Chưa thuộc lọc cả Lưới và Từng thẻ", async ({ page }) => {
  await page.goto("vocabulary/1/");
  await expect(page.locator(".word-list [data-known]:visible")).toHaveCount(0); // Lưới: không có nút
  await openDisplayOptions(page);
  await page.locator("label:has(#view-single)").click();

  const btn = page.locator(knownBtn);
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute("aria-pressed", "false");
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await expect(btn.locator(".known-on")).toBeVisible(); // chữ "✓ Đã thuộc"
  await expect(btn.locator(".known-off")).toBeHidden();
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-001"); // không tự chuyển ở "Tất cả"
  await expect(page.locator("#flip-mn-01-001")).not.toBeChecked(); // bấm nút không lật thẻ
  await btn.click(); // bỏ đánh dấu
  await expect(btn).toHaveAttribute("aria-pressed", "false");

  await markAndNext(page); // 001
  await markAndNext(page); // 002
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (43)");

  await page.locator(unknownLabel).click();
  await expect(page).toHaveURL(/\?phan=chua-thuoc/);
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-003");
  await expect(page.locator(current).locator(".card-pos")).toHaveText("1 / 43");
  await page.locator(current).getByRole("link", { name: /Trước/ }).click(); // quay vòng, bỏ qua 001–002
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-045");

  // Lưới + Chưa thuộc: 43 thẻ, không có 001/002
  await page.locator("label:has(#view-grid)").click();
  await expect(page.locator(".word-list .word-card:visible")).toHaveCount(43);
  await expect(page.locator("#mn-01-001")).toBeHidden();
  // Quiz vẫn nạp cả bài như bình thường
  await expect(page.locator("[data-lesson-quiz]")).toHaveText("Luyện tập bài này →");
});

test("đang học Chưa thuộc: đánh dấu → sang thẻ chưa thuộc kế; hết → khung Đã thuộc hết + Học lại tất cả", async ({ page }) => {
  await openSingle(page, "vocabulary/25/"); // 9 từ
  await page.locator(unknownLabel).click();
  await expect(page.locator(current).locator(".card-pos")).toHaveText("1 / 9");

  await page.locator(knownBtn).click();
  await expect(page.locator(current)).toHaveAttribute("id", "mn-25-002");
  await expect(page.locator(current).locator(".card-pos")).toHaveText("1 / 8");
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (8)");

  for (let i = 0; i < 8; i++) await page.locator(knownBtn).click();
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (0)");
  await expect(page.locator("[data-known-done]")).toBeVisible();
  await expect(page.locator(".word-list .word-card:visible")).toHaveCount(0);

  await page.getByRole("button", { name: "Học lại tất cả" }).click();
  await expect(page.locator("#part-all")).toBeChecked();
  await expect(page.locator("[data-known-done]")).toBeHidden();
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (9)");
  await expect(page.locator(current).locator(".card-pos")).toHaveText("1 / 9");
});

test("F5 giữ danh sách; mở lại bằng link, sang bài khác, Back → reset rỗng", async ({ page }) => {
  await openSingle(page, "vocabulary/1/");
  await markAndNext(page);
  await markAndNext(page);
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (43)");

  await page.reload();
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (43)");
  await expect(page.locator("#mn-01-001")).toHaveClass(/is-known/);

  // Sang bài khác → bài 2 bắt đầu rỗng; quay lại bài 1 bằng Back → bài 1 cũng rỗng
  await page.goto("vocabulary/2/");
  await expect(page.locator(unknownLabel)).toHaveText(/Chưa thuộc \(\d+\)/);
  await expect(page.locator(".word-list .word-card.is-known")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/vocabulary\/1\//);
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (45)");

  // Mở lại cùng bài bằng link (không phải tải lại) → cũng reset
  await openSingle(page, "vocabulary/1/");
  await markAndNext(page);
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (44)");
  await page.goto("vocabulary/1/");
  await expect(page.locator(unknownLabel)).toHaveText("Chưa thuộc (45)");
});
