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

test("PC Từng thẻ: mặt sau 2 cột 2 : 3, ví dụ nhóm theo âm thẳng cột, không tràn; màn hẹp giữ 1 cột", async ({ page }, info) => {
  await page.goto("kanji/n5/gt-1/");
  await page.locator("label:has(#view-single)").click();
  await page.locator(current).locator(".card-front").click(); // 一: đủ 3 nhóm On / Kun / đặc biệt
  const back = page.locator(current).locator(".card-back");
  const right = back.locator(".kanji-right");
  if (info.project.name !== "desktop") {
    await expect(right).toBeHidden();
    await expect(back.locator(".kanji-examples")).toBeVisible();
    return;
  }
  await expect(right).toBeVisible();
  await expect(back.locator(".kanji-examples")).toBeHidden();
  // offset* (không tính transform) — đo ngay khi thẻ còn đang xoay lúc lật vẫn đúng
  const [l, r] = await Promise.all([back.locator(".kanji-left"), right].map((x) => x.evaluate((e: HTMLElement) => ({ x: e.offsetLeft, w: e.offsetWidth }))));
  expect(r!.x).toBeGreaterThanOrEqual(l!.x + l!.w - 1); // cột phải nằm bên phải
  expect(r!.w / l!.w).toBeCloseTo(1.5, 1); // 3 : 2
  await expect(right.locator(".kanji-group-title")).toHaveText([/^Âm On/, /^Âm Kun/, /^Cách đọc đặc biệt/]);
  const rows = right.locator(".kanji-group-rows > span:first-child");
  expect(await rows.count()).toBeLessThanOrEqual(8);
  // cột cách đọc thẳng hàng giữa các nhóm
  const kanaX = await right.locator(".kanji-group-rows > span:nth-child(2)").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().x)));
  expect(new Set(kanaX).size).toBe(1);
  expect(await right.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true); // không phải cuộn
  // Hình động cách viết thay chữ tĩnh; lật sang mặt sau → keyframes so-draw-b (chạy lại); ↻ không lật thẻ
  await expect(back.locator(".kanji-anim svg")).toBeVisible();
  await expect(back.locator(".kanji-back-char")).toBeHidden();
  await expect(back.locator(".kanji-anim-count")).toHaveText("1 nét");
  const anim = back.locator(".kanji-anim svg path[pathLength]").first();
  expect(await anim.evaluate((e) => getComputedStyle(e).animationName)).toBe("so-draw-b");
  await back.locator("[data-so-replay]").click();
  await expect(page.locator(current).locator(".flip-toggle")).toBeChecked();
  // Bảng On/Kun + ví dụ: mỗi dòng kẻ dưới, dòng cuối nhóm không kẻ
  const bottoms = await back.locator(".kanji-readings > *").evaluateAll((els) => els.map((e) => getComputedStyle(e).borderBottomStyle));
  expect(bottoms).toEqual(["solid", "solid", "none", "none"]);
  const onRows = await right.locator(".kanji-group").first().locator(".kanji-group-rows > span").evaluateAll((els) => els.map((e) => getComputedStyle(e).borderBottomStyle));
  expect(onRows.slice(0, -3).every((x) => x === "solid") && onRows.slice(-3).every((x) => x === "none")).toBe(true);
  // 3 khung có viền; "Chi tiết →" ở góc phải trên, phía trên các khung
  for (const sel of [".kanji-head", ".kanji-info", ".kanji-right"]) {
    expect(await back.locator(sel).evaluate((e) => getComputedStyle(e).borderTopStyle), sel).toBe("solid");
  }
  const pos = await back.evaluate((b: HTMLElement) => {
    const d = b.querySelector<HTMLElement>(".kanji-detail")!;
    const tops = [".kanji-head", ".kanji-right"].map((s) => b.querySelector<HTMLElement>(s)!.offsetTop);
    return { right: b.offsetWidth - d.offsetLeft - d.offsetWidth, bottom: d.offsetTop + d.offsetHeight, top: Math.min(...tops) };
  });
  expect(pos.right).toBeLessThanOrEqual(1);
  expect(pos.bottom).toBeLessThanOrEqual(pos.top);
});
