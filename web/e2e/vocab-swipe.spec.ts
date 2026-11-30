// E2E trang bài từ vựng trên mobile (LessonView):
// - bảng "Hiển thị" thu gọn: mặc định chỉ hiện 3 ô bật/tắt + nút tóm tắt; PC luôn mở, không có nút;
// - vuốt ngang ở chế độ Từng thẻ: trái → thẻ sau, phải → thẻ trước (quay vòng), vuốt dọc không đổi thẻ.
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const current = ".word-list .word-card.is-current";

async function touch(page: Page, type: "touchstart" | "touchmove" | "touchend", x: number, y: number): Promise<void> {
  await page.locator(".word-list").evaluate(
    (el, [t, cx, cy]) => {
      const pt = new Touch({ identifier: 1, target: el, clientX: cx, clientY: cy });
      el.dispatchEvent(
        new TouchEvent(t, { bubbles: true, cancelable: true, touches: t === "touchend" ? [] : [pt], changedTouches: [pt] }),
      );
    },
    [type, x, y] as const,
  );
}

/** Giả lập kéo trên thẻ đang xem. fast: hất nhanh (không dừng); mặc định kéo chậm, dừng tay rồi mới thả. */
async function drag(page: Page, dx: number, dy = 0, opts: { fast?: boolean; release?: boolean } = {}): Promise<void> {
  const box = await page.locator(current).boundingBox();
  if (!box) throw new Error("không thấy thẻ đang xem");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await touch(page, "touchstart", x, y);
  const n = opts.fast ? 3 : 6;
  for (let i = 1; i <= n; i++) {
    await touch(page, "touchmove", x + (dx * i) / n, y + (dy * i) / n);
    if (!opts.fast) await page.waitForTimeout(30);
  }
  if (opts.release === false) return;
  if (!opts.fast) await page.waitForTimeout(150);
  await touch(page, "touchend", x + dx, y + dy);
}

/** Thẻ rộng (px) — ngưỡng chuyển thẻ là 1/3. */
const cardWidth = async (page: Page): Promise<number> => (await page.locator(current).boundingBox())?.width ?? 0;

test("mobile: bảng Hiển thị thu gọn, nút ghi tóm tắt lựa chọn", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "chỉ mobile");
  await page.goto("vocabulary/1/");
  const btn = page.locator(".display-opts-btn");
  const summary = page.locator("[data-display-summary]");
  await expect(btn).toBeVisible();
  await expect(page.locator("#display-opts")).toBeHidden();
  await expect(page.locator("label:has(#toggle-furigana)")).toBeVisible();
  await expect(page.locator("label:has(#toggle-vi)")).toBeVisible();
  await expect(summary).toHaveText("Lưới · Tuần tự · Kanji");

  await btn.click();
  await expect(page.locator("#display-opts")).toBeVisible();
  await page.locator("label:has(#view-single)").click();
  await page.locator("label:has(#part-2)").click();
  await expect(summary).toHaveText("Từng thẻ · Tuần tự · Kanji · Phần 2");

  await btn.click();
  await expect(page.locator("#display-opts")).toBeHidden();
});

test("PC: bảng Hiển thị luôn mở, không có nút thu gọn", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "chỉ desktop");
  await page.goto("vocabulary/1/");
  await expect(page.locator(".display-opts-btn")).toBeHidden();
  await expect(page.locator("#display-opts")).toBeVisible();
});

test("mobile: kéo theo tay — ≥ 1/3 thẻ thì chuyển, chưa đủ thì giữ; hất nhanh; kéo dọc bỏ qua", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "chỉ mobile");
  await page.goto("vocabulary/1/");
  await page.locator(".display-opts-btn").click();
  await page.locator("label:has(#view-single)").click();
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-001");
  const w = await cardWidth(page);
  const ghost = page.locator(".swipe-ghost");

  // Đang kéo: có bản sao (không id), thẻ sau lộ sẵn bên dưới
  await drag(page, -w / 4, 0, { release: false });
  await expect(ghost).toHaveCount(1);
  await expect(ghost).not.toHaveAttribute("id");
  await expect(ghost.locator("[id]")).toHaveCount(0);
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-002");
  // ...thả khi chưa đủ 1/3 → trả về thẻ cũ, không ghi URL
  const box = await page.locator(".swipe-ghost").boundingBox();
  await touch(page, "touchend", (box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2);
  await expect(ghost).toHaveCount(0);
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-001");
  await expect(page.locator(current).locator(".card-pos")).toHaveText("1 / 45");
  await expect(page).not.toHaveURL(/#mn-01-002/);

  // Kéo chậm quá 1/3 sang trái → thẻ sau
  await drag(page, -(w / 3 + 20));
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-002");
  await expect(page.locator(current).locator(".card-pos")).toHaveText("2 / 45");
  await expect(page).toHaveURL(/#mn-01-002$/);
  await expect(ghost).toHaveCount(0);
  await expect(page.locator("#flip-mn-01-002")).not.toBeChecked(); // vuốt không lật thẻ

  // Kéo phải quá 1/3 → thẻ trước; ở thẻ đầu → quay vòng về thẻ cuối
  await drag(page, w / 3 + 20);
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-001");
  await expect(ghost).toHaveCount(0);
  await drag(page, w / 3 + 20);
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-045");
  await expect(ghost).toHaveCount(0);

  // Hất nhanh dù chưa tới 1/3 → vẫn chuyển
  expect(90).toBeLessThan(w / 3);
  await drag(page, -90, 0, { fast: true });
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-001");
  await expect(ghost).toHaveCount(0);

  // Kéo chủ yếu theo chiều dọc → không tạo bản sao, không đổi thẻ
  await drag(page, -40, 160);
  await expect(ghost).toHaveCount(0);
  await expect(page.locator(current)).toHaveAttribute("id", "mn-01-001");
});
