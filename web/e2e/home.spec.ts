// Trang chủ: nút học thấy ngay ở màn hình đầu, "Học tiếp" theo bài mở gần nhất, link con của thẻ phần học.
import { expect, expectNoHorizontalScroll, presetFontScale, test } from "./fixtures";

test("lần đầu vào: 'Bắt đầu từ Bài 1' nằm trong màn hình đầu", async ({ page }) => {
  await page.goto("");
  const cta = page.locator("[data-continue]");
  await expect(cta).toHaveText("Bắt đầu từ Bài 1");
  await expect(cta).toHaveAttribute("href", /\/vocabulary\/1\/$/);
  const box = await cta.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(640);
  await expect(page.locator("h1")).toHaveCount(1);
  await expectNoHorizontalScroll(page);
});

for (const [path, label] of [
  ["vocabulary/12/", "Học tiếp Bài 12"],
  ["vocabulary/n3/3/", "Học tiếp N3 · Bài 3"],
] as const) {
  test(`mở ${path} rồi về trang chủ → "${label}"`, async ({ page }) => {
    await page.goto(path);
    await page.goto("");
    const cta = page.locator("[data-continue]");
    await expect(cta).toHaveText(label);
    await cta.click();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
  });
}

test("giá trị lưu bị hỏng → vẫn là Bài 1", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jp:last-lesson", "vocabulary/999"));
  await page.goto("");
  await expect(page.locator("[data-continue]")).toHaveText("Bắt đầu từ Bài 1");
});

test("thẻ Từ vựng dẫn thẳng tới cấp và game", async ({ page }) => {
  await page.goto("");
  const card = page.locator('[data-section="vocabulary"]');
  await expect(card.getByRole("link", { name: "Phi thuyền chữ (game)" })).toBeVisible();
  await card.getByRole("link", { name: "N4 · Bài 26–50" }).click();
  await expect(page).toHaveURL(/\/vocabulary\/n4\/$/);
});

test("cỡ chữ Đại: không cuộn ngang", async ({ page }) => {
  await presetFontScale(page, "l");
  await page.goto("");
  await expectNoHorizontalScroll(page);
});

test("câu chào: đúng một câu hiện, nằm giữa nút học và 'Nội dung học'", async ({ page }) => {
  await page.goto("");
  const quote = page.locator("[data-quote]:visible");
  await expect(quote).toHaveCount(1);
  const y = async (l: typeof quote): Promise<number> => (await l.boundingBox())!.y;
  const q = await y(quote);
  expect(q).toBeGreaterThan(await y(page.locator("[data-continue]")));
  expect(q).toBeLessThan(await y(page.getByRole("heading", { name: "Nội dung học" })));
});

test("mọi câu chào đều không gây cuộn ngang", async ({ page }) => {
  await page.goto("");
  await page.locator("[data-quote]").evaluateAll((els) => els.forEach((e) => ((e as HTMLElement).hidden = false)));
  await expectNoHorizontalScroll(page);
});
