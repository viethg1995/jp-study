// E2E cặp từ (plan/cap-tu): trang /vocabulary/cap-tu/ — lọc, che / mở, neo #wp-…, audio, bố cục.
import { expect, expectNoHorizontalScroll, presetFontScale, presetTheme, test } from "./fixtures";

const URL = "vocabulary/cap-tu/";
const shown = ".wp-card:visible";

test("mở từ /vocabulary/; đổi loại và cấp chỉ còn cặp khớp", async ({ page }) => {
  await page.goto("vocabulary/");
  await page.locator('main a[href$="vocabulary/cap-tu/"]').click();
  await expect(page.locator("h1")).toHaveText("Cặp từ");
  await expect(page.locator("#wp-otto-tsuma")).toBeVisible();
  await expect(page.locator(`${shown}:not([data-kind="counterpart"])`)).toHaveCount(0);
  await expect(page.locator(".wp-intro")).toBeHidden();

  await page.locator("label:has(#wp-k-transitivity)").click();
  await expect(page.locator(".wp-intro")).toBeVisible();
  await expect(page.locator("#wp-otto-tsuma")).toBeHidden();
  await page.locator("label:has(#wp-l-n4)").click();
  await expect(page.locator("#wp-shimaru-shimeru")).toBeVisible();
  await expect(page.locator(`${shown}:not([data-kind="transitivity"][data-level="n4"])`)).toHaveCount(0);
  await expect(page.locator(".wp-group:visible h2")).toHaveCount(1);
});

test("che vế phải: chạm mở riêng thẻ đó, Che lại đóng hết", async ({ page }) => {
  await page.goto(URL);
  const card = page.locator("#wp-otto-tsuma");
  const right = card.locator('[data-side="b"] .wp-body');
  const other = page.locator('#wp-chichi-haha [data-side="b"] .wp-body');
  await expect(page.locator("[data-wp-again]")).toBeHidden();
  const before = await card.boundingBox();
  await page.locator("label:has(#wp-m-b)").click();
  await expect(right).toBeHidden();
  await expect(card.locator('[data-side="a"] .wp-body')).toBeVisible();
  await card.locator(".wp-cover-b").click();
  await expect(right).toBeVisible();
  await expect(other).toBeHidden();
  await expect(card.locator(".wp-note")).toBeVisible();
  await expect(page.locator("#wp-boku-kimi .wp-note")).toBeHidden(); // ghi chú nhắc tới 君 → không lộ khi đang che
  expect((await card.boundingBox())!.height).toBe(before!.height);
  await page.locator("[data-wp-again]").click();
  await expect(right).toBeHidden();
  await page.locator("label:has(#wp-m-none)").click();
  await expect(right).toBeVisible();
});

test("che nghĩa: hai vế vẫn hiện chữ, mở bằng bàn phím", async ({ page }) => {
  await page.goto(URL);
  await page.locator("label:has(#wp-m-vi)").click();
  const left = page.locator('#wp-otto-tsuma [data-side="a"]');
  await expect(left.locator(".wp-vi-text")).toBeHidden();
  await expect(left.locator(".jp").first()).toBeVisible();
  await left.locator(".wp-reveal").focus();
  await page.keyboard.press("Space");
  await expect(left.locator(".wp-gloss")).toBeVisible();
  await expect(page.locator('#wp-otto-tsuma [data-side="b"] .wp-vi-text')).toBeHidden();
});

test("neo #wp-… của loại khác: tự chọn loại, bỏ lọc cấp, cuộn tới thẻ", async ({ page }) => {
  await page.goto(`${URL}#wp-yabureru-yaburu`);
  const card = page.locator("#wp-yabureru-yaburu");
  await expect(page.locator("#wp-k-transitivity")).toBeChecked();
  await expect(card).toBeInViewport();
  await page.locator("label:has(#wp-l-n5)").click();
  await expect(card).toBeHidden();
  await page.evaluate(() => (location.hash = "#wp-sekkyokuteki-shoukyokuteki"));
  await expect(page.locator("#wp-k-antonym")).toBeChecked();
  await expect(page.locator("#wp-l-all")).toBeChecked();
  await expect(page.locator("#wp-sekkyokuteki-shoukyokuteki")).toBeInViewport();
});

test("nút nghe phát đúng file; link mở thẻ từ", async ({ page }) => {
  await page.goto(`${URL}#wp-ugoku-ugokasu`);
  const card = page.locator("#wp-ugoku-ugokasu");
  const speak = card.locator('[data-side="b"] .speak-btn');
  await expect(speak).toHaveAttribute("aria-label", "Nghe 動かす");
  await Promise.all([page.waitForRequest((r) => r.url().endsWith("/audio/vocab/n3-147.mp3")), speak.click()]);
  await card.locator('[data-side="a"] a').click();
  await expect(page).toHaveURL(/vocabulary\/21\/#mn-21-007$/);
  await expect(page.locator("#mn-21-007")).toBeVisible();
});

test("bố cục: không cuộn ngang ở mọi loại; chữ Đại trên điện thoại xếp dọc", async ({ page }, info) => {
  await presetFontScale(page, "l");
  await presetTheme(page, "dark");
  await page.goto(URL);
  for (const k of ["counterpart", "antonym", "transitivity"]) {
    await page.locator(`label:has(#wp-k-${k})`).click();
    await expectNoHorizontalScroll(page, k);
  }
  if (info.project.name === "mobile") {
    const [a, b] = await Promise.all(["a", "b"].map((s) => page.locator(`#wp-shimaru-shimeru [data-side="${s}"]`).boundingBox()));
    expect(b!.y).toBeGreaterThanOrEqual(a!.y + a!.height - 1);
  }
});
