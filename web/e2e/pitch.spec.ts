// E2E trọng âm (plan/trong-am Q6): thẻ từ, công tắc, trang /vocabulary/trong-am/, quiz v-pitch và v-pair, credit.
import { expect, expectNoHorizontalScroll, finishRound, presetFontScale, presetTheme, startQuiz, test } from "./fixtures";

const hana = "#mn-07-025 .headword .pitch"; // 花 [2]

test("thẻ từ: 花 [2] có が mờ; động từ có dòng thể từ điển; từ không có nguồn hiện kana thường", async ({ page }) => {
  await page.goto("vocabulary/7/");
  await expect(page.locator(hana)).toHaveText("はな"); // が và [n] là ::after, không lẫn vào chữ
  await expect(page.locator(`${hana} .pn`)).toHaveAttribute("data-n", "[2]");
  await expect(page.locator(`${hana} .pg`)).toHaveAttribute("data-g", "が");
  await expect(page.locator(`${hana} .pm.drop`)).toHaveText("な");
  const kiru = page.locator("#mn-07-001"); // 切ります
  await expect(kiru.locator(".pitch-dict .pitch")).toHaveText("きる");
  await expect(kiru.locator(".headword .pg")).toHaveCount(0);

  await page.goto("vocabulary/1/");
  const plain = page.locator(".word-card:not(:has(.pitch))").first();
  await expect(plain.locator(".headword")).not.toHaveText("");
});

test("công tắc Trọng âm: tắt ẩn nét và số, chữ không xê dịch, tải lại vẫn nhớ", async ({ page }) => {
  await page.goto("vocabulary/7/");
  const box = page.locator("#toggle-pitch");
  const num = page.locator(`${hana} .pn`);
  await expect(box).toBeChecked();
  await expect(num).toBeVisible();
  const before = await page.locator(hana).boundingBox();
  await page.locator("label:has(#toggle-pitch)").click();
  await expect(box).not.toBeChecked();
  await expect(num).toBeHidden();
  await expect(page.locator(`${hana} .pm`).first()).toBeVisible();
  const after = await page.locator(hana).boundingBox();
  expect([after!.width, after!.height]).toEqual([before!.width, before!.height]);
  await page.reload();
  await expect(box).not.toBeChecked();
  await expect(num).toBeHidden();
});

test("trang giải thích: mở từ /vocabulary/ và từ trang bài, 4 kiểu nhấn, nút nghe, giấy phép", async ({ page }) => {
  await page.goto("vocabulary/");
  await page.locator('main a[href$="vocabulary/trong-am/"]').click();
  await expect(page.locator("h1")).toHaveText("Trọng âm");
  await expect(page.locator("[data-pitch-types] > li")).toHaveCount(4);
  const speak = page.locator("[data-pitch-pairs] .speak-btn");
  expect(await speak.count()).toBeGreaterThanOrEqual(16);
  await Promise.all([page.waitForRequest((r) => /\/audio\/vocab\/[\w-]+-p\.mp3$/.test(r.url())), speak.first().click()]);
  await expectNoHorizontalScroll(page, "/vocabulary/trong-am/");

  // giấy phép nằm ở trang chính sách; link cuối trang và chữ "BSD" ở chân trang đều trỏ tới
  await expect(page.locator("footer a", { hasText: "BSD" })).toHaveAttribute("href", /chinh-sach-quyen-rieng-tu\/#giay-phep$/);
  await page.locator('main a[href$="#giay-phep"]', { hasText: "Nguồn dữ liệu" }).click();
  await expect(page.locator("#giay-phep")).toBeInViewport();
  const policy = page.locator("article");
  await expect(policy).toContainText("Kanjium");
  await policy.locator("summary").click();
  await expect(policy.getByText("Copyright (c) 2011-2017, The UniDic Consortium")).toBeVisible();
  await expectNoHorizontalScroll(page, "/chinh-sach-quyen-rieng-tu/");

  await page.goto("vocabulary/7/");
  await expect(page.locator("[data-pitch-help]")).toHaveAttribute("href", /vocabulary\/trong-am\/$/);
});

test("quiz v-pair: nghe cặp từ, 2 lựa chọn, hiện lời giải, tổng kết, lưu câu sai", async ({ page }) => {
  await page.goto("vocabulary/trong-am/");
  const [req] = await Promise.all([page.waitForRequest((r) => /-p\.mp3$/.test(r.url())), startQuiz(page)]);
  await expect(page.locator(".q-opt")).toHaveCount(2);
  await expect(page.locator('[data-q="prompt"]')).toBeHidden();
  const id = /([\w-]+)-p\.mp3$/.exec(req.url())![1]!;
  const items = JSON.parse((await page.locator("script[data-quiz-items]").textContent())!) as { id: string; answer: string }[];
  const answer = items.find((x) => x.id === `v-pair:${id}`)!.answer;
  await page.locator(".q-opt").filter({ hasNotText: answer }).click(); // cố ý sai
  await expect(page.locator('[data-q="prompt"]')).toBeVisible();
  await expect(page.locator('[data-q="explain"]')).toContainText("Trọng âm [");
  expect(await page.evaluate(() => localStorage.getItem("jp:quiz:wrong"))).toContain(`v-pair:${id}`);
  await finishRound(page);
});

test("quiz v-pitch: lựa chọn là hình trọng âm, chấm và hiện lời giải", async ({ page }) => {
  await page.goto("vocabulary/quiz/?cap=n5&tu=7&den=7&loai=nhan");
  await expect(page.locator("#loai-nhan")).toBeChecked();
  await startQuiz(page);
  await expect(page.locator('[data-q="question"]')).toHaveText("Nhấn giọng thế nào?");
  const opts = page.locator(".q-opt");
  expect(await opts.count()).toBeGreaterThanOrEqual(2);
  await expect(opts.first().locator(".pitch .pn")).toHaveAttribute("data-n", /^\[\d+\]$/);
  await page.keyboard.press("1");
  await expect(page.locator('[data-q="explain"]')).toContainText("Trọng âm [");
  await expectNoHorizontalScroll(page, "quiz v-pitch");
});

test("không tràn ngang với cỡ chữ lớn, chế độ tối; chân trang có credit", async ({ page }) => {
  await presetFontScale(page, "l");
  await presetTheme(page, "dark");
  for (const url of ["vocabulary/1/", "vocabulary/33/", "vocabulary/35/", "vocabulary/n3/7/", "vocabulary/trong-am/"]) {
    await page.goto(url);
    await expectNoHorizontalScroll(page, url);
    // từ dài (nowrap) không được lòi khỏi thẻ
    const out = await page.locator(".word-card .pitch").evaluateAll((els) =>
      els.filter((e) => e.getBoundingClientRect().right > e.closest(".word-card")!.getBoundingClientRect().right).map((e) => e.textContent),
    );
    expect(out, url).toEqual([]);
  }
  await expect(page.locator("footer")).toContainText("UniDic");
  await expect(page.locator("footer")).toContainText("Kanjium");
});

for (const theme of ["light", "dark"] as const) {
  test(`dễ nhìn (${theme}): đường kẻ ≥ 2px và ≥ 3:1, kana / [n] ≥ 4,5:1, が mờ ≥ 3:1 so với nền thẻ`, async ({ page }) => {
    await presetTheme(page, theme);
    await page.goto("vocabulary/7/");
    const m = await page.locator("#mn-07-025").evaluate((card) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const bg = getComputedStyle(card).backgroundColor;
      const rgb = (color: string, alpha = 1): number[] => {
        ctx.globalAlpha = 1;
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1, 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const lum = (c: number[]): number => {
        const [r, g, b] = c.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const contrast = (color: string, alpha = 1): number => {
        const [hi, lo] = [lum(rgb(color, alpha)), lum(rgb(bg))].sort((a, b) => b - a);
        return (hi! + 0.05) / (lo! + 0.05);
      };
      const css = (sel: string, pseudo?: string): CSSStyleDeclaration => getComputedStyle(card.querySelector(sel)!, pseudo);
      const line = css(".headword .drop", "::before"), ghost = css(".headword .pg", "::after");
      return {
        width: Math.min(parseFloat(line.borderTopWidth), parseFloat(line.borderRightWidth)),
        line: contrast(line.borderTopColor),
        kana: contrast(css(".headword .pitch").color),
        num: contrast(css(".headword .pn", "::after").color),
        ghost: contrast(ghost.color, Number(ghost.opacity)),
      };
    });
    expect(m.width).toBeGreaterThanOrEqual(2);
    expect(m.line).toBeGreaterThanOrEqual(3);
    expect(m.kana).toBeGreaterThanOrEqual(4.5);
    expect(m.num).toBeGreaterThanOrEqual(4.5);
    expect(m.ghost).toBeGreaterThanOrEqual(3);
  });
}
