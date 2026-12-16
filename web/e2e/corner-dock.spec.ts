// Cụm nút nổi góc phải dưới (layout/CornerDock.astro): điện thoại gộp sau nút "⋯", PC hiện đủ.
import { expect, test } from "./fixtures";

const phone = (page: import("@playwright/test").Page): boolean => (page.viewportSize()?.width ?? 1280) < 640;

test("PC: hiện đủ nút, không có nút gộp", async ({ page }) => {
  test.skip(phone(page), "chỉ PC");
  await page.goto("");
  await expect(page.locator("[data-dock-toggle]")).toBeHidden();
  for (const s of ["[data-fs-toggle]", '[data-dock-link="contact"]', '[data-dock-link="donate"]']) await expect(page.locator(s)).toBeVisible();
});

test("điện thoại: đóng sẵn; bấm mở, bấm ra ngoài / Esc đóng; link dùng được", async ({ page }) => {
  test.skip(!phone(page), "chỉ điện thoại");
  await page.goto("");
  const toggle = page.locator("[data-dock-toggle]");
  const aa = page.locator("[data-fs-toggle]");
  const contact = page.locator('[data-dock-link="contact"]');
  await expect(toggle).toBeVisible();
  await expect(aa).toBeHidden();
  await expect(contact).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(aa).toBeVisible();
  await expect(contact.locator("[data-dock-label]")).toHaveCSS("opacity", "1");
  await page.locator("h1").click();
  await expect(aa).toBeHidden();

  // Esc: đóng popover trước, lần nữa mới đóng cụm nút
  await toggle.click();
  await aa.click();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-fs-pop]")).toBeHidden();
  await expect(aa).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(aa).toBeHidden();
  await expect(toggle).toBeFocused();

  await toggle.click();
  await contact.click();
  await expect(page).toHaveURL(/\/lien-he\/$/);
});
