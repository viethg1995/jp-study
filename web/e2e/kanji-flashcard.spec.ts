// E2E flashcard Kanji theo bài (/kanji/<cấp>/<gt|tv>-<bài>/, plan/kanji-flashcard.md):
// vào từ link "Flashcard →" trên trang cấp; Lưới → click thẻ mở Từng thẻ; lật thẻ; Trước/Sau quay vòng;
// "Đã thuộc" → "Chưa thuộc (N)" giảm; bài dài chia phần; chuyển bài ở header; mobile không cuộn ngang.
import { expect, test } from "./fixtures";

const current = ".word-list .word-card.is-current";

test("link Flashcard trên trang /kanji/n5/ mở đúng bài, đủ chữ như trang cấp", async ({ page }) => {
  await page.goto("kanji/n5/");
  const lesson = page.locator("#gt-n5-1");
  const chars = (await lesson.locator("li").allTextContents()).length;
  await lesson.locator("[data-lesson-flashcard]").click();
  await expect(page).toHaveURL(/kanji\/n5\/gt-1\/$/);
  await expect(page.locator("h1")).toContainText("Kanji N5 · Bài 1");
  await expect(page.locator(".word-list .word-card")).toHaveCount(chars);
  await expect(page.locator("[data-lesson-quiz]")).toHaveAttribute("href", /kanji\/quiz\/\?cap=n5&xep=gt&tu=1&den=1$/);
});

test("Lưới → click thẻ: Từng thẻ, lật xem Hán-Việt + On/Kun, Trước/Sau quay vòng", async ({ page }) => {
  await page.goto("kanji/n5/gt-1/");
  const total = await page.locator(".word-list .word-card").count();
  await page.locator(".word-list .word-card").first().locator(".card-front").click();
  await expect(page.locator("#view-single")).toBeChecked();
  await expect(page.locator(current)).toHaveAttribute("id", "k-一");
  await expect(page.locator(current).locator(".card-front .kanji-char")).toHaveText("一");
  await expect(page.locator(current).locator(".card-back")).toBeHidden();

  await page.locator(current).locator(".card-front").click(); // lật
  const back = page.locator(current).locator(".card-back");
  await expect(back).toBeVisible();
  await expect(back.locator(".kanji-hv")).toHaveText("NHẤT");
  await expect(back.locator(".kanji-readings")).toContainText("On");
  await expect(back.locator(".kanji-detail")).toHaveAttribute("href", /kanji\/%E4%B8%80\/\?ds=gt-n5\.1$|kanji\/一\/\?ds=gt-n5\.1$/);

  await page.locator(current).getByRole("link", { name: /Trước/ }).click(); // thẻ đầu → thẻ cuối
  await expect(page.locator(current).locator(".card-pos")).toHaveText(`${total} / ${total}`);
  await expect(page.locator(current).locator(".card-back")).toBeHidden(); // sang thẻ mới luôn ở mặt trước
  await page.locator(current).getByRole("link", { name: /Sau/ }).click();
  await expect(page.locator(current)).toHaveAttribute("id", "k-一");
});

test("Đã thuộc → Chưa thuộc (N) giảm; học Chưa thuộc bỏ chữ đã thuộc", async ({ page }) => {
  await page.goto("kanji/n5/gt-1/");
  const total = await page.locator(".word-list .word-card").count();
  await page.locator("label:has(#view-single)").click();
  await page.locator(`${current} [data-known]`).click();
  await expect(page.locator("label:has(#part-unknown)")).toHaveText(`Chưa thuộc (${total - 1})`);
  await page.locator("label:has(#part-unknown)").click();
  await expect(page.locator(current)).not.toHaveAttribute("id", "k-一");
  await expect(page.locator(current).locator(".card-pos")).toHaveText(`1 / ${total - 1}`);
  // Kanji quiz không lọc theo phần → nút quiz giữ nguyên
  await expect(page.locator("[data-lesson-quiz]")).toHaveText("Luyện tập bài này →");
});

test("bài dài chia phần; header chuyển bài và về danh sách", async ({ page }) => {
  await page.goto("kanji/n5/tv-1/"); // bài từ vựng 1: > 35 chữ → 3 phần
  await expect(page.locator("label:has(#part-3)")).toBeVisible();
  await page.locator("label:has(#part-2)").click();
  await expect(page).toHaveURL(/\?phan=2/);
  await expect(page.locator("[data-lesson-quiz]")).toHaveText("Luyện tập bài này →");
  await expect(page.locator("[data-lesson-quiz]")).not.toHaveAttribute("href", /phan=/);

  await page.locator("header").getByRole("link", { name: /Bài 2 →/ }).click();
  await expect(page).toHaveURL(/kanji\/n5\/tv-2\/$/);
  await page.locator("header").getByRole("link", { name: "Danh sách" }).click();
  await expect(page).toHaveURL(/kanji\/n5\/#tv-n5-2$/);
  await expect(page.locator("#kview-vocab")).toBeChecked();
});

test("mobile/desktop: không cuộn ngang ở Lưới và Từng thẻ", async ({ page }) => {
  await page.goto("kanji/n3/gt-1/");
  const noScroll = async (): Promise<void> =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await noScroll();
  await page.locator("label:has(#view-single)").click();
  await page.locator(current).locator(".card-front").click();
  await noScroll();
});
