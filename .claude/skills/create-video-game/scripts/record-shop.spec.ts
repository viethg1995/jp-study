// Quay game "Cửa hàng 数え" từng khung hình (xem record-common.ts). Chạy qua make-video.sh --game shop.
// Kịch bản: mặt tiền cửa hàng → đổi thử quầy → Mở cửa hàng → cảnh 3D; quầy Bán hàng: đọc câu khách gọi, lấy đúng
// số món rồi Giao hàng; cố ý giao sai ở khách WRONG_AT để thấy phản hồi sai (game này không có meme); thắng màn.
// Đáp án tính từ dữ liệu thật (data/game/shop.json + data/counters.json), như e2e/shop.spec.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "../../../../web/node_modules/@playwright/test/index.mjs";
import { hoverClick, MAX_FRAMES, openRecorder, PREVIEW, TAIL, URL_PATH } from "./record-common";

interface Reading {
  n: number;
  kana: string;
}
// Playwright nạp file này dạng CommonJS: dùng __dirname, không dùng import.meta.url
const json = <T,>(rel: string): T => JSON.parse(readFileSync(join(__dirname, "../../../../data", rel), "utf-8")) as T;
const counters = json<{ counters: { id: string; readings: Reading[] }[] }>("counters.json").counters;
const shop = json<{ items: { id: string; counter: string }[] }>("game/shop.json");
const counterOfItem = (id: string) => counters.find((c) => c.id === shop.items.find((i) => i.id === id)!.counter)!;

/** Khách (số trên HUD) cố ý giao sai. Sai 1/8 → vẫn qua màn. */
const WRONG_AT = "Khách 3/8";

test("record", async ({ browser }) => {
  test.setTimeout(3 * 60 * 60_000);
  const rec = await openRecorder(browser);
  const { page, step } = rec;
  const root = page.locator("[data-shop]");

  await page.goto(URL_PATH);
  await expect(page.locator('[data-shop][data-ready="1"]')).toBeAttached();
  await page.clock.pauseAt(new Date(Date.now() + 2000));
  await step(12); // màn mở cửa đứng yên: giữ ngắn, gate "khung khác nhau" tính cả đoạn này
  await rec.scrollTo(page.locator('[data-screen="setup"]'));
  await step(12); // giữ 0 hoặc ≥ 10 khung: 2–9 khung đứng yên bị gate tính là khựng

  // Rê qua một quầy khác rồi quay lại quầy trong URL
  const current = await page.locator('input[name="shop-mode"]:checked').getAttribute("value");
  const values = await page.locator('input[name="shop-mode"]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  const other = values.find((v) => v !== current);
  for (const v of other ? [other, current] : []) await hoverClick(rec, page.locator(`[data-mode-pick]:has(input[value="${v}"])`), 12, 12);

  const start = page.locator('[data-act="start"]');
  await start.evaluate((e) => {
    const r = e.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) scrollBy({ top: r.bottom - innerHeight + 24, behavior: "instant" as ScrollBehavior });
  });
  await start.hover();
  await step(12);
  await start.click();
  await rec.advanceUntil(() => page.locator('[data-screen="play"]').isVisible(), "màn chơi");
  await expect(page.locator("[data-shop].is-3d"), "cảnh 3D không hiện").toBeAttached({ timeout: 60_000 });
  await step(30);

  const summary = page.locator('[data-screen="summary"]');
  const progress = page.locator('[data-hud="progress"]');
  let wrongShown = 0;
  let wrongDone = false;
  while (!(await summary.isVisible()) && rec.frames() < MAX_FRAMES - (PREVIEW ? 0 : TAIL)) {
    const itemId = (await root.getAttribute("data-item")) ?? "";
    const say = page.locator("[data-say]");
    if (!itemId || (await root.getAttribute("data-mode")) !== "sell" || !(await say.isVisible())) {
      await step(1);
      continue;
    }
    const before = await progress.textContent();
    await step(30); // người xem kịp đọc câu khách gọi
    if (before === WRONG_AT && !wrongDone) {
      wrongDone = true;
      await page.locator(`[data-add]:not([data-add="${itemId}"])`).first().press("Enter");
      await step(12);
      await page.locator('[data-act="submit"]').click();
      await expect(page.locator("[data-feedback]")).toBeVisible();
      wrongShown++;
      await step(60); // đọc phản hồi sai
      await hoverClick(rec, page.locator('[data-act="next"]'), 10, 6);
      continue;
    }
    // số khách gọi: cách đọc dài nhất có trong câu (≤ 10)
    const text = await say.evaluate((el) => [...el.childNodes].map((n) => (n.nodeName === "RUBY" ? (n.firstChild?.textContent ?? "") : n.textContent)).join(""));
    const r = counterOfItem(itemId)
      .readings.filter((x) => x.n <= 10 && text!.includes(x.kana))
      .sort((a, b) => b.kana.length - a.kana.length)[0];
    expect(r, `không đọc được số lượng: ${text}`).toBeDefined();
    for (let i = 0; i < r!.n; i++) {
      await page.locator(`[data-add="${itemId}"]`).press("Enter");
      await step(6);
    }
    await step(8);
    await page.locator('[data-act="submit"]').click();
    // đúng → tự sang khách kế
    for (let i = 0; i < 300; i++) {
      if ((await summary.isVisible()) || (await progress.textContent()) !== before) break;
      await step(1);
    }
  }

  if (!PREVIEW) {
    await expect(summary, `hết ${MAX_FRAMES} khung mà chưa tới màn tổng kết`).toBeVisible();
    await expect(page.locator("[data-sum-stars]"), "ca làm thất bại, video không có cảnh thắng").not.toHaveText("☆☆☆");
    expect(wrongShown, "video phải có cảnh giao sai").toBeGreaterThan(0);
    await step(TAIL);
  }
  expect(rec.errors, "trang có lỗi JS khi quay").toEqual([]);
  rec.done();
  await rec.ctx.close();
});
