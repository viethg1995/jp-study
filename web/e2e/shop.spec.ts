// E2E game Cửa hàng 数え /dem-so/cua-hang/ (plan/cua-hang-dem Q3–Q8, cua-hang-dem-v2).
// Chơi bằng giao diện DOM 2D (?3d=0) với seed cố định; đáp án tính từ dữ liệu thật (data/game/shop.json + counters.json).
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { numberKana } from "../src/lib/counters";
import { expect, test } from "./fixtures";

interface Reading {
  n: number;
  kana: string;
  alt: string[];
}
const counters = (JSON.parse(readFileSync(new URL("../../data/counters.json", import.meta.url), "utf-8")) as { counters: { id: string; char: string; readings: Reading[] }[] }).counters;
const shop = JSON.parse(readFileSync(new URL("../../data/game/shop.json", import.meta.url), "utf-8")) as { items: { id: string; counter: string; also: string[] }[] };
const itemOf = (id: string) => shop.items.find((i) => i.id === id)!;
const counterOf = (id: string) => counters.find((c) => c.id === id)!;

const PAGE = "dem-so/cua-hang/";
const shopRoot = "[data-shop]";

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`${PAGE}?${query}`);
  await expect(page.locator(`${shopRoot}[data-ready="1"]`)).toBeAttached();
}

async function start(page: Page): Promise<void> {
  await page.locator('[data-act="start"]').click();
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
}

/** Trả lời đúng câu hiện tại (mọi chế độ). */
async function answerRight(page: Page): Promise<void> {
  const mode = await page.locator(shopRoot).getAttribute("data-mode");
  const itemId = (await page.locator(shopRoot).getAttribute("data-item")) ?? "";
  if (mode === "counter") {
    const valid = [itemOf(itemId).counter, ...itemOf(itemId).also];
    await page.locator("[data-option]").first().waitFor();
    for (const v of valid) {
      const b = page.locator(`[data-option="${v}"]`);
      if ((await b.count()) > 0) return b.click();
    }
    throw new Error(`không có lựa chọn đúng cho ${itemId}`);
  }
  if (mode === "stock") {
    const n = Number((await page.locator("[data-count]").getAttribute("aria-label"))!.split(" ")[0]);
    const r = counterOf(itemOf(itemId).counter).readings.find((x) => x.n === n)!;
    for (const k of [r.kana, ...r.alt]) {
      const b = page.locator(`[data-option="${k}"]`);
      if ((await b.count()) > 0) return b.click();
    }
    throw new Error(`không có cách đọc đúng ${n} ${itemId}`);
  }
  if (mode === "pay") {
    const total = Number((await page.locator("[data-total]").textContent())!.replace(/[^\d]/g, ""));
    return page.locator(`[data-option="${numberKana(total)}えん"]`).click();
  }
  // sell: tìm số khách gọi từ cách đọc trong câu (khớp chuỗi dài nhất)
  const text = (await page.locator("[data-say]").evaluate((el) => [...el.childNodes].map((n) => (n.nodeName === "RUBY" ? (n.firstChild?.textContent ?? "") : n.textContent)).join("")))!;
  const r = counterOf(itemOf(itemId).counter)
    .readings.filter((x) => x.n <= 10 && text.includes(x.kana))
    .sort((a, b) => b.kana.length - a.kana.length)[0]!;
  // Enter trên nút kệ (không click): khi bật 3D hàng nút kệ chỉ hiện lúc có tiêu điểm
  for (let i = 0; i < r.n; i++) await page.locator(`[data-add="${itemId}"]`).press("Enter");
  await page.locator('[data-act="submit"]').click();
}

async function answerWrong(page: Page): Promise<void> {
  const mode = await page.locator(shopRoot).getAttribute("data-mode");
  const itemId = (await page.locator(shopRoot).getAttribute("data-item")) ?? "";
  if (mode === "sell") {
    // lấy món khác khách gọi
    await page.locator(`[data-add]:not([data-add="${itemId}"])`).first().press("Enter");
    return page.locator('[data-act="submit"]').click();
  }
  const opts = page.locator("[data-option]");
  const accepted = new Set<string>();
  if (mode === "counter") for (const c of [itemOf(itemId).counter, ...itemOf(itemId).also]) accepted.add(c);
  if (mode === "stock") {
    const n = Number((await page.locator("[data-count]").getAttribute("aria-label"))!.split(" ")[0]);
    const r = counterOf(itemOf(itemId).counter).readings.find((x) => x.n === n)!;
    for (const k of [r.kana, ...r.alt]) accepted.add(k);
  }
  if (mode === "pay") accepted.add(`${numberKana(Number((await page.locator("[data-total]").textContent())!.replace(/[^\d]/g, "")))}えん`);
  for (let i = 0; i < 4; i++) {
    const v = await opts.nth(i).getAttribute("data-option");
    if (v && !accepted.has(v)) return opts.nth(i).click();
  }
  throw new Error("không tìm được lựa chọn sai");
}

const summaryShown = (page: Page) => page.locator('[data-screen="summary"]').isVisible();
const progressText = (page: Page) => page.locator('[data-hud="progress"]').textContent();

/** Một ca: đúng → tự sang khách (v2 Q2, không bấm); sai → bấm "Khách tiếp". */
async function playRound(page: Page, right: boolean): Promise<void> {
  for (let i = 0; i < 20; i++) {
    if (await summaryShown(page)) return;
    const before = await progressText(page);
    await (right ? answerRight(page) : answerWrong(page));
    if (right) {
      await expect.poll(async () => (await summaryShown(page)) || (await progressText(page)) !== before, { timeout: 5000 }).toBe(true);
    } else {
      await expect(page.locator("[data-feedback]")).toBeVisible();
      await page.locator('[data-act="next"]').click();
    }
  }
}

test.describe("giao diện 2D", () => {
  for (const mode of ["tro-so-tu", "kiem-kho", "ban-hang", "thu-ngan"]) {
    test(`${mode}: trả lời đúng hết → 3 sao, lưu tiến độ, mở màn 2`, async ({ page }) => {
      await open(page, `che-do=${mode}&man=1&seed=11&3d=0`);
      await expect(page.locator('input[name="shop-level"][value="2"]')).toBeDisabled();
      await start(page);
      await expect(page.locator("[data-stage]")).toBeHidden();
      await expect(page.locator('[data-hud="progress"]')).toHaveText("Khách 1/8");
      await playRound(page, true);
      await expect(page.locator("[data-sum-stars]")).toHaveText("★★★");
      await expect(page.locator("[data-sum-wrong-box]")).toBeHidden();
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("jp:game:shop") ?? "{}") as { stars: Record<string, number>; coins: number });
      expect(Object.values(saved.stars)).toEqual([3]);
      expect(saved.coins).toBeGreaterThan(0);
      await page.locator('[data-act="setup"]').click();
      await expect(page.locator('input[name="shop-level"][value="2"]')).toBeEnabled();
    });
  }

  test("sai 3 lần → hết mạng, 0 sao, câu sai ghi vào Câu hay sai của quiz đếm số", async ({ page }) => {
    await open(page, "che-do=kiem-kho&man=1&seed=5&3d=0");
    await start(page);
    await playRound(page, false);
    await expect(page.locator("[data-sum-title]")).toContainText("Hết mạng");
    await expect(page.locator("[data-sum-stars]")).toHaveText("☆☆☆");
    await expect(page.locator("[data-sum-wrong] li")).toHaveCount(3);
    const wrong = await page.evaluate(() => Object.keys((JSON.parse(localStorage.getItem("jp:quiz:wrong") ?? "{}") as { items?: object }).items ?? {}));
    expect(wrong).toHaveLength(3);
    expect(wrong.every((id) => /^n-ctr:c-[a-z-]+-\d+$/.test(id))).toBe(true);
    // link ôn lại trỏ về trang trợ số từ
    await expect(page.locator("[data-sum-wrong] a").first()).toHaveAttribute("href", /\/dem-so\/[a-z-]+\/$/);
  });

  test("bán hàng: giỏ cộng / bớt, phím Enter giao hàng, phím 1–4 ở chế độ lựa chọn", async ({ page }) => {
    await open(page, "che-do=ban-hang&man=1&seed=3&3d=0");
    await start(page);
    const first = page.locator("[data-add]").first();
    await expect(page.locator('[data-act="submit"]')).toBeDisabled();
    await first.click();
    await first.click();
    await expect(first.locator("[data-n]")).toHaveText("×2");
    await page.locator("[data-remove]").click();
    await expect(first.locator("[data-n]")).toHaveText("×1");
    await page.locator('[data-act="clear"]').click();
    await expect(page.locator("[data-basket]")).toHaveText("(trống)");
    await first.click();
    await page.locator('[data-act="submit"]').focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-feedback]")).toBeVisible();

    await open(page, "che-do=tro-so-tu&man=1&seed=3&3d=0");
    await start(page);
    await page.keyboard.press("2");
    await expect(page.locator("[data-feedback]")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-hud="progress"]')).toHaveText("Khách 2/8");
  });

  test("Furigana tắt → ẩn rt; Dừng giữa ca → tổng kết", async ({ page }) => {
    await open(page, "che-do=tro-so-tu&man=3&seed=2&3d=0");
    await page.locator('[data-act="unlock"]').click();
    await page.locator('input[name="shop-level"][value="3"]').check({ force: true });
    await page.locator("[data-opts] summary").click();
    await page.locator("#shop-furi").uncheck();
    await start(page);
    const rt = page.locator("[data-say] rt");
    if ((await rt.count()) > 0) await expect(rt.first()).toHaveCSS("visibility", "hidden");
    await page.locator('[data-act="quit"]').click();
    await expect(page.locator("[data-sum-title]")).toHaveText("Đã dừng ca làm");
  });

  test("không tràn ngang (mobile 375px)", async ({ page }) => {
    await open(page, "che-do=thu-ngan&man=1&seed=1&3d=0");
    await start(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("khung chơi một màn hình (cua-hang-dem-v2 Q1)", () => {
  test("vào ca → toàn trang, nút Giao hàng / lựa chọn trong khung nhìn không cần cuộn; Back → màn thiết lập", async ({ page }) => {
    await open(page, "che-do=ban-hang&man=1&seed=3&3d=0");
    await start(page);
    await expect(page.locator("html")).toHaveClass(/game-full/);
    await expect(page.locator('[data-act="submit"]')).toBeInViewport({ ratio: 1 });
    await expect(page.locator("[data-add]").last()).toBeInViewport({ ratio: 1 });
    await page.goBack();
    await expect(page.locator('[data-screen="setup"]')).toBeVisible();
    await expect(page.locator("html")).not.toHaveClass(/game-full/);

    await open(page, "che-do=thu-ngan&man=1&seed=1&3d=0");
    await start(page);
    await expect(page.locator("[data-option]").last()).toBeInViewport({ ratio: 1 });
    await answerWrong(page);
    await expect(page.locator('[data-act="next"]')).toBeInViewport({ ratio: 1 });
  });

  test("tạm dừng: đồng hồ đứng, Esc bật / tắt, Thoát về màn thiết lập", async ({ page }) => {
    await open(page, "che-do=kiem-kho&man=1&seed=2&3d=0");
    await start(page);
    const bar = page.locator('[data-hud="patience"]');
    await page.locator('[data-act="pause"]').click();
    await expect(page.locator("[data-paused]")).toBeVisible();
    const w1 = await bar.evaluate((e) => (e as HTMLElement).style.width);
    await page.waitForTimeout(1000);
    expect(await bar.evaluate((e) => (e as HTMLElement).style.width)).toBe(w1);
    await page.locator('[data-act="resume"]').click();
    await expect(page.locator("[data-paused]")).toBeHidden();
    await expect.poll(() => bar.evaluate((e) => (e as HTMLElement).style.width)).not.toBe(w1);
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-paused]")).toBeVisible();
    // cài đặt trong màn tạm dừng đổi ô gốc
    await page.locator('[data-paused] input[data-mirror="shop-furi"]').uncheck();
    await expect(page.locator("#shop-furi")).not.toBeChecked();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-paused]")).toBeHidden();
    await page.keyboard.press("Escape");
    await page.locator('[data-act="exit"]').click();
    await expect(page.locator('[data-screen="setup"]')).toBeVisible();
    await expect(page.locator("html")).not.toHaveClass(/game-full/);
  });

  test("bán hàng: phím 1–6 lấy hàng, ⌫ bỏ món vừa lấy", async ({ page }) => {
    await open(page, "che-do=ban-hang&man=1&seed=3&3d=0");
    await start(page);
    await page.keyboard.press("1");
    await page.keyboard.press("1");
    const first = page.locator("[data-add]").first();
    await expect(first.locator("[data-n]")).toHaveText("×2");
    await page.keyboard.press("Backspace");
    await expect(first.locator("[data-n]")).toHaveText("×1");
    await page.keyboard.press("Backspace");
    await expect(page.locator("[data-basket]")).toHaveText("(trống)");
  });
});

test.describe("nhịp chơi (cua-hang-dem-v2 Q2–Q6)", () => {
  test("Q2: đúng → tự sang khách; sai → dừng chờ bấm; tạm dừng chặn tự chuyển", async ({ page }) => {
    await open(page, "che-do=tro-so-tu&man=1&seed=11&3d=0");
    await start(page);
    await answerRight(page);
    await expect(page.locator("[data-feedback]")).toBeVisible();
    await expect(page.locator('[data-hud="progress"]')).toHaveText("Khách 2/8", { timeout: 3000 });
    await answerWrong(page);
    await page.waitForTimeout(2000);
    await expect(page.locator('[data-hud="progress"]')).toHaveText("Khách 2/8");
    await page.locator('[data-act="next"]').click();
    await expect(page.locator('[data-hud="progress"]')).toHaveText("Khách 3/8");
    await answerRight(page);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(2000);
    await expect(page.locator('[data-hud="progress"]')).toHaveText("Khách 3/8");
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-hud="progress"]')).toHaveText("Khách 4/8", { timeout: 3000 });
  });

  test("Q3: màn 1 đếm to khi bỏ vào giỏ (khớp cách đọc trong dữ liệu); màn 3 không đếm khi chơi", async ({ page }) => {
    await open(page, "che-do=ban-hang&man=1&seed=3&3d=0");
    await start(page);
    const itemId = (await page.locator(shopRoot).getAttribute("data-item"))!;
    for (let i = 0; i < 3; i++) await page.locator(`[data-add="${itemId}"]`).click();
    const want = counterOf(itemOf(itemId).counter).readings.find((r) => r.n === 3)!.kana;
    await expect(page.locator(shopRoot)).toHaveAttribute("data-count-last", want);
    await page.locator("[data-remove]").first().click();
    const two = counterOf(itemOf(itemId).counter).readings.find((r) => r.n === 2)!.kana;
    await expect(page.locator(shopRoot)).toHaveAttribute("data-count-last", two);

    await open(page, "che-do=ban-hang&man=3&seed=3&3d=0");
    await page.locator('[data-act="unlock"]').click();
    await page.locator('input[name="shop-level"][value="3"]').check({ force: true });
    await start(page);
    await page.locator("[data-add]").first().click();
    await expect(page.locator(shopRoot)).not.toHaveAttribute("data-count-last", /.+/);
  });

  test("Q4: khách sắp hết kiên nhẫn → mặt bực", async ({ page }) => {
    await page.clock.install();
    await open(page, "che-do=kiem-kho&man=1&seed=2&3d=0");
    await start(page);
    await expect(page.locator("[data-bubble]")).toHaveAttribute("data-mood", "happy");
    await page.clock.runFor(10_000);
    await expect(page.locator("[data-bubble]")).toHaveAttribute("data-mood", "neutral");
    await page.clock.runFor(6_500);
    await expect(page.locator("[data-bubble]")).toHaveAttribute("data-mood", "angry");
    await expect(page.locator("[data-avatar]")).toHaveText("😠");
  });

  test("Q5: đúng 5 khách liền → giờ cao điểm (banner, combo nhấn, xu ×2)", async ({ page }) => {
    await open(page, "che-do=tro-so-tu&man=1&seed=11&3d=0");
    await start(page);
    for (let i = 1; i <= 5; i++) {
      const before = await progressText(page);
      await answerRight(page);
      if (i < 5) await expect.poll(() => progressText(page)).not.toBe(before);
    }
    await expect(page.locator("[data-hud-combo]")).toHaveAttribute("data-rush", "1");
    await expect(page.locator("[data-banner]")).toContainText("cao điểm");
    await expect(page.locator("[data-fb-title]")).toContainText("×2");
  });

  test("Q6: mặt tiền — chọn quầy / màn bằng URL và bàn phím; màn khóa; nút mở cửa trong khung nhìn đầu", async ({ page }) => {
    await open(page, "che-do=kiem-kho&man=1");
    await expect(page.locator('input[name="shop-mode"][value="stock"]')).toBeChecked();
    await expect(page.locator('[data-act="start"]')).toBeInViewport();
    await expect(page.locator('input[name="shop-level"][value="2"]')).toBeDisabled();
    await page.locator('input[name="shop-mode"][value="stock"]').focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('input[name="shop-mode"][value="counter"]')).toBeChecked();
    // tùy chọn nằm trong ⚙ (đóng sẵn)
    await expect(page.locator("#shop-timer")).toBeHidden();
    await page.locator("[data-opts] summary").click();
    await expect(page.locator("#shop-timer")).toBeVisible();
  });
});

test.describe("3D", () => {
  test("bật 3D: có canvas (hoặc tự về 2D nếu máy không có WebGL), chơi được, không lỗi JS", async ({ page }) => {
    await open(page, "che-do=ban-hang&man=1&seed=4");
    await start(page);
    const canvas = page.locator("[data-stage] canvas");
    const note = page.locator("[data-note-3d]");
    await expect(async () => {
      expect((await canvas.count()) > 0 || ((await note.textContent()) ?? "").includes("2D")).toBe(true);
    }).toPass();
    if ((await canvas.count()) > 0) {
      await expect(page.locator(shopRoot)).toHaveClass(/is-3d/);
      await expect(page.locator(".shop-label")).toHaveCount(6);
      // kệ chỉ bấm trên cảnh: hàng nút DOM không chiếm chỗ (chỉ còn cho trình đọc màn hình / Tab)
      expect((await page.locator("[data-shelf]").boundingBox())!.height).toBeLessThanOrEqual(1);
      await expect(page.locator('[data-act="submit"]')).toBeInViewport({ ratio: 1 });
    }
    await answerRight(page);
    await expect(page.locator("[data-feedback]")).toBeVisible();
  });

  test.describe("giảm chuyển động", () => {
    test.use({ reducedMotion: "reduce" });
    test("prefers-reduced-motion → mặc định 2D, không tải cảnh 3D", async ({ page }) => {
      const loaded: string[] = [];
      page.on("request", (r) => {
        if (/scene3d/.test(r.url())) loaded.push(r.url());
      });
      await open(page, "che-do=kiem-kho&man=1&seed=1");
      await expect(page.locator("#shop-3d")).not.toBeChecked();
      await start(page);
      await expect(page.locator("[data-stage]")).toBeHidden();
      expect(loaded).toEqual([]);
    });
  });

  test("trang khác không tải three", async ({ page }) => {
    const loaded: string[] = [];
    page.on("request", (r) => {
      if (/scene3d/.test(r.url())) loaded.push(r.url());
    });
    await page.goto("dem-so/");
    await page.goto(`${PAGE}?3d=0`);
    await expect(page.locator(`${shopRoot}[data-ready="1"]`)).toBeAttached();
    expect(loaded).toEqual([]);
  });
});

test("lối vào: /dem-so/, /luyen-tap/, trang trợ số từ trỏ đúng màn", async ({ page }) => {
  await page.goto("dem-so/");
  await expect(page.locator("[data-shop-entry]")).toHaveAttribute("href", /\/dem-so\/cua-hang\/$/);
  await page.goto("luyen-tap/");
  await expect(page.locator("[data-shop-entry]")).toBeVisible();
  await page.goto("dem-so/hon/");
  await expect(page.locator("[data-shop-link]")).toHaveAttribute("href", /che-do=ban-hang&man=2$/);
  await page.goto("dem-so/en/");
  await expect(page.locator("[data-shop-link]")).toHaveAttribute("href", /che-do=thu-ngan&man=1$/);
  await page.goto("dem-so/ji/");
  await expect(page.locator("[data-shop-link]")).toHaveCount(0);
});
