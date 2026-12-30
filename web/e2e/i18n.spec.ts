// Bản tiếng Anh /en/… (plan/da-ngon-ngu Q9): nút đổi ngôn ngữ, quiz, luyện dịch, 4 game — không lẫn chữ tiếng Việt,
// không tràn ngang ở 375px. Luật chơi / chấm đã có spec riêng của từng trang (bản tiếng Việt), ở đây chỉ kiểm phần theo ngôn ngữ.
import type { Page } from "@playwright/test";
import { expect, expectNoHorizontalScroll, fakeGrader, startQuiz, test } from "./fixtures";

/** Chữ tiếng Việt có dấu, trừ é (tiếng Anh có "café"). */
const VI = /[ăâđêôơưàáảãạèẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ\u1ea0-\u1ef9]/i;
/** Mọi chữ + nhãn trong vùng nội dung, kể cả phần đang ẩn. */
const words = (page: Page, sel = "main"): Promise<string> =>
  page.locator(sel).first().evaluate((root) => {
    const c = root.cloneNode(true) as HTMLElement;
    c.querySelectorAll("script, style").forEach((x) => x.remove());
    const attrs = [c, ...c.querySelectorAll("*")].flatMap((e) => ["aria-label", "title", "placeholder"].map((a) => e.getAttribute(a) ?? ""));
    return [c.textContent, ...attrs].join("\n");
  });
async function expectEnglish(page: Page): Promise<void> {
  const text = await words(page);
  expect(text.split("\n").filter((l) => VI.test(l)), "còn chữ tiếng Việt").toEqual([]);
}
/** Bấm nút đổi ngôn ngữ: header trên máy tính, trong menu trượt trên điện thoại. */
async function switchLanguage(page: Page): Promise<void> {
  const inHeader = page.locator("header [data-lang-switch]").first();
  if (await inHeader.isVisible()) return inHeader.click();
  await page.locator(".nav-burger").click();
  await page.locator("[data-lang-switch]:visible").click();
}

test.describe("đổi ngôn ngữ", () => {
  test("cùng trang, giữ bộ lọc trên URL, đi và về", async ({ page }) => {
    await page.goto("kanji/quiz/?cap=n4&loai=nghia");
    await expect(page.locator('[data-q="start"]')).toBeVisible();
    await switchLanguage(page);
    await expect(page).toHaveURL(/\/en\/kanji\/quiz\/\?.*cap=n4.*loai=nghia/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator('[data-q="start"]')).toBeVisible();
    await switchLanguage(page);
    await expect(page).toHaveURL(/localhost:\d+\/(?!.*en\/kanji).*kanji\/quiz\/\?.*cap=n4/);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  });

  test("trang chỉ có tiếng Việt → trang chủ tiếng Anh", async ({ page }) => {
    await page.goto("sensei/");
    await expect(page.locator("[data-lang-switch]").first()).toHaveAttribute("data-lang-switch", "home");
    expect(await page.locator("[data-lang-switch]").first().getAttribute("href")).toMatch(/\/en\/$/);
  });
});

test.describe("trang học", () => {
  for (const path of ["", "vocabulary/14/", "vocabulary/n3/1/", "kanji/n5/gt-3/", "kanji/bo-thu/", "chia-the/", "dem-so/", "tu-noi/", "vocabulary/cap-tu/", "vocabulary/trong-am/", "luyen-tap/", "dich/doan/n5/"]) {
    test(`/en/${path}: tiếng Anh, không tràn ngang`, async ({ page }) => {
      const res = await page.goto(`en/${path}`);
      expect(res?.status()).toBe(200);
      await expectEnglish(page);
      await expectNoHorizontalScroll(page);
    });
  }
});

test("quiz Kanji: không có loại Hán-Việt, câu hỏi và phản hồi bằng tiếng Anh", async ({ page }) => {
  await page.goto("en/kanji/quiz/?cap=n5&loai=chu");
  await expect(page.locator('input[value="hv"]')).toHaveCount(0);
  await startQuiz(page);
  await expectEnglish(page);
  await page.keyboard.press("1");
  await expect(page.locator('[data-q="feedback"]')).toBeVisible();
  await expectEnglish(page);
  await expectNoHorizontalScroll(page);
});

test("luyện dịch: gửi lang=en, nhận xét và nhãn tiếng Anh", async ({ page }) => {
  const graded = await fakeGrader(page, 13);
  await page.goto("en/dich/doan/p-n5-001/");
  await expect(page.locator("#t-answer")).toHaveAttribute("lang", "en");
  await page.locator("#t-answer").fill("On Sunday I play tennis.");
  await page.locator("#t-submit").click();
  await expect(page.locator("#t-sentences > li")).toHaveCount(13);
  expect(graded.requests[0]).toMatchObject({ exerciseId: "p-n5-001", lang: "en" });
  await expect(page.locator("#t-summary")).toContainText("11");
  expect((await page.locator("#t-summary").innerText()).replace("Nhận xét giả.", "")).not.toMatch(VI);
  await expectNoHorizontalScroll(page);
});

test.describe("game", () => {
  test("Phi thuyền chữ: thiết lập → chơi → tổng kết", async ({ page }) => {
    await page.goto("en/vocabulary/phi-thuyen/?cap=n4&bai=26&che-do=nghia&tra-loi=chon&3d=0&seed=1");
    await expect(page.locator('[data-ship][data-ready="1"]')).toBeAttached();
    await expectEnglish(page);
    await expectNoHorizontalScroll(page);
    await page.locator('[data-act="start"]').click();
    await expect(page.locator("[data-option]").first()).toBeVisible();
    await expectEnglish(page);
    await page.locator("[data-option]").first().click();
    await page.locator('[data-act="quit"]').click();
    await expect(page.locator('[data-screen="summary"]')).toBeVisible();
    await expectEnglish(page);
    await expectNoHorizontalScroll(page);
  });

  test("Phi thuyền Kanji: không có Hán-Việt, ?che-do=hv → chế độ đầu tiên, chơi được", async ({ page }) => {
    await page.goto("en/kanji/phi-thuyen/?che-do=hv&tra-loi=chon&3d=0&seed=1");
    await expect(page.locator('[data-ship][data-ready="1"]')).toBeAttached();
    await expect(page.locator('input[name="ship-mode"]')).toHaveCount(3);
    await expect(page.locator('input[name="ship-mode"][value="doc"]')).toBeChecked();
    await expectEnglish(page);
    await page.locator('[data-act="start"]').click();
    await expect(page.locator("[data-option]").first()).toBeVisible();
    await expectEnglish(page);
    await expectNoHorizontalScroll(page);
  });

  test("Bẻ ghi đường ray: tên thể trên biển bằng tiếng Anh, trật bánh → tổng kết", async ({ page }) => {
    await page.goto("en/chia-the/duong-ray/?che-do=nhan&toc-do=nhanh&3d=0&seed=1");
    await expect(page.locator('[data-rail][data-ready="1"]')).toBeAttached();
    await expectEnglish(page);
    await expectNoHorizontalScroll(page);
    await page.locator('[data-act="start"]').click();
    await expect(page.locator('[data-signs][data-state="run"]')).toBeAttached();
    await expect(page.locator("[data-sign] [data-text]").first()).toHaveAttribute("lang", "en");
    await expectEnglish(page);
    await expect(page.locator('[data-signs][data-state="derail"]')).toBeAttached({ timeout: 25_000 }); // không trả lời
    await expectEnglish(page);
    await expectNoHorizontalScroll(page);
  });

  for (const mode of ["ban-hang", "kiem-kho", "tro-so-tu", "thu-ngan"]) {
    test(`Cửa hàng 数え — ${mode}: câu của khách bằng tiếng Anh`, async ({ page }) => {
      await page.goto(`en/dem-so/cua-hang/?che-do=${mode}&man=1&seed=7&3d=0`);
      await expect(page.locator('[data-shop][data-ready="1"]')).toBeAttached();
      await expectEnglish(page);
      await expectNoHorizontalScroll(page);
      await page.locator('[data-act="start"]').click();
      await expect(page.locator('[data-screen="play"]')).toBeVisible();
      if (mode === "ban-hang") {
        await page.locator("[data-add]").first().press("Enter");
        await page.locator('[data-act="submit"]').click();
      } else await page.locator("[data-option]").first().click();
      await expect(page.locator("[data-feedback]")).toBeVisible();
      await expectEnglish(page);
      await expectNoHorizontalScroll(page);
    });
  }
});
