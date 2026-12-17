// E2E game Phi thuyền chữ /vocabulary/phi-thuyen/ (plan/phi-thuyen-chu Q3–Q7).
// Chơi bằng giao diện DOM 2D (?3d=0) với seed cố định; đáp án tra trong chính file deck quiz từ vựng trang đã tải.
import type { Page } from "@playwright/test";
import { typingKeys } from "../src/lib/game/ship/deck";
import type { Deck, QuizItem } from "../src/lib/quiz/types";
import { expect, expectNoHorizontalScroll, test } from "./fixtures";

const PAGE = "vocabulary/phi-thuyen/";
const root = "[data-ship]";
const plain = (s: string): string => s.replace(/\{([^|}]*)\|[^}]*\}/g, "$1");

/** Câu quiz theo ID (tải các chunk deck mà game dùng). */
const items = new Map<string, QuizItem>();
async function loadDecks(page: Page, files: string[]): Promise<void> {
  for (const f of files) {
    const res = await page.request.get(`vocabulary/quiz/${f}`);
    expect(res.ok()).toBe(true);
    for (const it of ((await res.json()) as Deck).items) items.set(it.id, it);
  }
}

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`${PAGE}?${query}`);
  await expect(page.locator(`${root}[data-ready="1"]`)).toBeAttached();
}

async function start(page: Page): Promise<void> {
  await page.locator('[data-act="start"]').click();
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
}

/** Gõ đúng cách đọc của thiên thạch đầu tiên đang bay (kana — toKana giữ nguyên). */
async function shootFirst(page: Page): Promise<string> {
  const rock = page.locator(".ship-rock[data-uid]").first();
  await rock.waitFor();
  const id = (await rock.getAttribute("data-q"))!;
  const keys = typingKeys(items.get(id)!);
  await page.locator("#ship-input").fill(keys[0]!);
  return id;
}

/** Chế độ chọn / trùm: bấm lựa chọn đúng của câu đang hỏi. */
async function pickRight(page: Page): Promise<void> {
  await expect(page.locator("[data-options]")).toBeVisible();
  const id = (await page.locator("[data-options]").getAttribute("data-q"))!;
  const it = items.get(id)!;
  const ok = [it.answer, ...it.accepted].map(plain);
  const buttons = page.locator("[data-option]:not([disabled])");
  await buttons.first().waitFor();
  for (const b of await buttons.all()) {
    const label = ((await b.getAttribute("aria-label")) ?? "").replace(/^\d+: /, "");
    if (ok.includes(label)) return b.click();
  }
  throw new Error(`không có lựa chọn đúng cho ${id}`);
}

async function pickWrong(page: Page): Promise<string> {
  const id = (await page.locator("[data-options]").getAttribute("data-q"))!;
  const it = items.get(id)!;
  const ok = [it.answer, ...it.accepted].map(plain);
  for (const b of await page.locator("[data-option]").all()) {
    const label = ((await b.getAttribute("aria-label")) ?? "").replace(/^\d+: /, "");
    if (!ok.includes(label)) {
      await b.click();
      return id;
    }
  }
  throw new Error("không có lựa chọn sai");
}

test.beforeEach(() => items.clear());

test("trang tải, chọn bài + chế độ; URL mở sẵn bài", async ({ page }) => {
  await open(page, "cap=n4&bai=26&che-do=nghia&3d=0");
  await expect(page.locator('input[name="ship-level"][value="n4"]')).toBeChecked();
  await expect(page.locator('input[name="ship-lesson"][value="26"]')).toBeChecked();
  await expect(page.locator('input[name="ship-lesson"][value="27"]')).toBeDisabled();
  await expect(page.locator('input[name="ship-mode"][value="nghia"]')).toBeChecked();
  // Nghe: chỉ chọn
  await page.locator('label:has(input[name="ship-mode"][value="nghe"])').click();
  await expect(page.locator('input[name="ship-answer"][value="type"]')).toBeDisabled();
});

test.describe("gõ (2D)", () => {
  test("gõ đúng → bắn trúng, combo + điểm; gõ sai → rung, không mất mạng", async ({ page }) => {
    await loadDecks(page, ["n5-doc-01.json"]);
    await open(page, "cap=n5&bai=1&che-do=doc&tra-loi=go&seed=1&3d=0");
    await start(page);
    await expect(page.locator("#ship-input")).toBeFocused();
    const id = await shootFirst(page);
    await expect(page.locator(`.ship-rock[data-uid][data-q="${id}"]`)).toHaveCount(0);
    await expect(page.locator('[data-log] [data-kind="ok"]').first()).toBeVisible();
    await expect(page.locator('[data-hud="score"]')).not.toHaveText("0");
    await page.locator("#ship-input").fill("zzz");
    await page.locator("#ship-input").press("Enter");
    await expect(page.locator('[data-hud="lives"]')).toHaveAttribute("aria-label", "Còn 3 mạng");
    await expect(page.locator("#ship-input")).toHaveValue("");
  });

  test("romaji → kana khi gõ", async ({ page }) => {
    await open(page, "cap=n5&bai=1&che-do=doc&tra-loi=go&seed=1&3d=0");
    await start(page);
    await page.locator("#ship-input").pressSequentially("gakuse");
    await expect(page.locator("#ship-input")).toHaveValue("がくせ");
  });

  test("bắn hết từ + trùm → qua màn, lưu sao, mở bài 2, ghi Câu hay sai", async ({ page }) => {
    test.setTimeout(120_000);
    await loadDecks(page, ["n5-doc-01.json"]);
    await page.clock.install();
    await open(page, "cap=n5&bai=1&che-do=doc&tra-loi=go&seed=3&3d=0");
    await start(page);
    const summary = page.locator('[data-screen="summary"]');
    while (!(await summary.isVisible())) {
      if (await page.locator("[data-boss]").isVisible()) {
        const id = (await page.locator("[data-boss-label]").getAttribute("data-q"))!;
        await page.locator("#ship-input").fill(typingKeys(items.get(id)!)[0]!);
        continue;
      }
      if ((await page.locator(".ship-rock[data-uid]").count()) > 0) await shootFirst(page);
      else await page.clock.runFor(300);
    }
    await expect(page.locator("[data-sum-stars]")).toHaveAttribute("aria-label", "3 sao");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("jp:game:ship") ?? "{}") as { stars: Record<string, number> });
    expect(saved.stars["n5-1-doc"]).toBe(3);
    const wrong = await page.evaluate(() => Object.keys((JSON.parse(localStorage.getItem("jp:quiz:wrong") ?? "{}") as { items?: object }).items ?? {}));
    expect(wrong).toEqual([]);
    await expect(page.locator('[data-act="next-level"]')).toBeVisible();
    await page.locator('[data-screen="summary"] [data-act="setup"]').click();
    await expect(page.locator('input[name="ship-lesson"][value="2"]')).toBeEnabled();
  });

  test("hạ trùm → đoạn kết trùm nổ tung (banner, khóa ô gõ) ~2 s rồi mới tổng kết", async ({ page }) => {
    test.setTimeout(120_000);
    await loadDecks(page, ["n5-doc-01.json"]);
    // Dừng hẳn đồng hồ (install để nó chạy theo giờ thật): đoạn kết dài 2 s giờ game, máy bận thì giờ thật trôi hết
    // 2 s trước khi kịp kiểm "chưa tổng kết" → test chập chờn. Dừng ở màn thiết lập, lúc chưa có hẹn giờ nào của game.
    const t0 = new Date("2026-12-17T08:00:00");
    await page.clock.install({ time: t0 });
    await open(page, "cap=n5&bai=1&che-do=doc&tra-loi=go&seed=3&3d=0");
    await page.clock.pauseAt(new Date(t0.getTime() + 3_600_000));
    await start(page);
    const finale = page.locator(`${root}[data-finale="win"]`);
    while (!(await finale.count())) {
      if (await page.locator("[data-boss]").isVisible()) {
        const id = (await page.locator("[data-boss-label]").getAttribute("data-q"))!;
        await page.locator("#ship-input").fill(typingKeys(items.get(id)!)[0]!);
        continue;
      }
      if ((await page.locator(".ship-rock[data-uid]").count()) > 0) await shootFirst(page);
      else await page.clock.runFor(300);
    }
    await expect(page.locator("[data-banner]")).toHaveText("TRÙM BỊ HẠ!");
    await expect(page.locator("[data-boss]")).toBeHidden();
    await expect(page.locator("#ship-input")).toBeDisabled();
    await expect(page.locator('[data-screen="summary"]')).toBeHidden();
    await page.clock.runFor(1500);
    await expect(page.locator('[data-screen="summary"]')).toBeHidden();
    await page.clock.runFor(600);
    await expect(page.locator('[data-screen="summary"]')).toBeVisible();
    await expect(page.locator(root)).not.toHaveAttribute("data-finale");
    await expect(page.locator("[data-sum-stars]")).toHaveAttribute("aria-label", "3 sao");
  });
});

test.describe("chọn (2D)", () => {
  test("1 câu + 4 lựa chọn; chọn sai → ghi câu sai, chọn đúng → bắn; phím 1–4", async ({ page }) => {
    await loadDecks(page, ["n5-tu-01.json"]);
    await open(page, "cap=n5&bai=2&che-do=nghia&tra-loi=chon&seed=2&3d=0");
    await start(page);
    await expect(page.locator("[data-option]")).toHaveCount(4);
    const id = await pickWrong(page);
    await expect(page.locator('[data-option][data-state="bad"]')).toHaveCount(1);
    await pickRight(page);
    await expect(page.locator(`.ship-rock[data-uid][data-q="${id}"]`)).toHaveCount(0);
    // phím số cho câu kế
    await expect(page.locator("[data-option]")).toHaveCount(4);
    await page.locator("body").press("1");
    await page.locator('[data-act="quit"]').click();
    await expect(page.locator('[data-screen="summary"]')).toBeVisible();
    await expect(page.locator("[data-sum-wrong] li").first()).toBeVisible();
    const wrong = await page.evaluate(() => (JSON.parse(localStorage.getItem("jp:quiz:wrong") ?? "{}") as { items: Record<string, { w: number }> }).items);
    expect(wrong[id]?.w).toBe(1);
    // màn "Từ hay sai" đếm được câu vừa sai; link sang quiz
    await expect(page.locator("[data-sum-quiz]")).toHaveAttribute("href", /vocabulary\/quiz\/\?cap=n5&on=sai$/);
    await page.locator('[data-screen="summary"] [data-act="setup"]').click();
    await expect(page.locator('[data-act="wrong"]')).toBeEnabled();
  });

  test("Nghe: phát đúng file mp3 của từ, đề ẩn chữ", async ({ page }) => {
    await loadDecks(page, ["n5-nghe-01.json"]);
    const mp3: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith(".mp3")) mp3.push(r.url());
    });
    await open(page, "cap=n5&bai=1&che-do=nghe&seed=5&3d=0");
    await expect(page.locator('input[name="ship-answer"][value="pick"]')).toBeChecked();
    await start(page);
    await expect(page.locator('[data-act="speak"]')).toBeVisible();
    await expect(page.locator("[data-options]")).toBeVisible();
    const id = (await page.locator("[data-options]").getAttribute("data-q"))!;
    await expect.poll(() => mp3.some((u) => u.endsWith(items.get(id)!.audio!.src))).toBe(true);
    await expect(page.locator(".ship-rock[data-uid] .ship-rock-label")).toHaveText("🔊");
    await pickRight(page);
  });
});

test("HUD: giáp 3 ô, tiến độ sóng, banner, điểm tăng; nút ≥ 44px", async ({ page }) => {
  await loadDecks(page, ["n5-tu-01.json"]);
  await open(page, "cap=n5&bai=2&che-do=nghia&tra-loi=chon&seed=2&3d=0");
  await start(page);
  await expect(page.locator("[data-banner]")).toHaveText("SÓNG 1");
  await expect(page.locator(".ship-cells > i")).toHaveCount(3);
  await expect(page.locator(".ship-cells > i.is-empty")).toHaveCount(0);
  await expect(page.locator('[data-hud="progress"]')).toHaveText(/^Sóng 1 · 0\/\d+$/);
  for (const b of await page.locator(".ship-hud .ship-hud-btn").all()) {
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await pickRight(page);
  await expect(page.locator('[data-hud="progress"]')).toHaveText(/^Sóng 1 · 1\/\d+$/);
  await expect(page.locator("[data-seg] > b").first()).not.toHaveAttribute("style", /width: 0%/);
  await expect(page.locator('[data-hud="score"]')).not.toHaveText("0");
  await expectNoHorizontalScroll(page, "HUD");
});

test.describe("thời gian", () => {
  test("để thiên thạch chạm tàu → mất mạng; hết mạng → thua 0 sao; tạm dừng thì đứng yên", async ({ page }) => {
    // tua ~70 giây giờ giả, mỗi khung rAF vẽ lại cảnh → máy không GPU mất 20–30 giây thật
    test.slow();
    await page.clock.install();
    await open(page, "cap=n5&bai=3&che-do=doc&tra-loi=chon&seed=7&3d=0");
    await start(page);
    await page.clock.runFor(500);
    await page.locator('[data-act="pause"]').first().click();
    await expect(page.locator("[data-paused]")).toBeVisible();
    await page.clock.runFor(30_000);
    await expect(page.locator('[data-hud="lives"]')).toHaveAttribute("aria-label", "Còn 3 mạng");
    await page.locator('[data-paused] [data-act="pause"]').click();
    await page.clock.runFor(10_000);
    await expect(page.locator('[data-hud="lives"]')).toHaveAttribute("aria-label", "Còn 2 mạng");
    await expect(page.locator(".ship-cells > i.is-empty")).toHaveCount(1);
    await page.clock.runFor(30_000);
    await expect(page.locator('[data-screen="summary"]')).toBeVisible();
    await expect(page.locator("[data-sum-stars]")).toHaveAttribute("aria-label", "0 sao");
  });
});

test("tốc độ: URL ?toc-do= chọn sẵn, lưu vào tiến độ; đổi mức → lưu; thiên thạch bay chậm hơn", async ({ page }) => {
  await page.clock.install();
  await open(page, "cap=n5&bai=1&che-do=nghia&tra-loi=chon&seed=1&3d=0&toc-do=rat-cham");
  await expect(page.locator('input[name="ship-speed"][value="rat-cham"]')).toBeChecked();
  await start(page);
  await expect(page).toHaveURL(/toc-do=rat-cham/);
  // Rất chậm: chọn 9 s × 2 = 18 s mới chạm tàu — sau 12 s vẫn còn đủ mạng
  await page.clock.runFor(12_000);
  await expect(page.locator('[data-hud="lives"]')).toHaveAttribute("aria-label", "Còn 3 mạng");
  await page.locator('[data-act="quit"]').click();
  await expect(page.locator("[data-sum-text]")).toContainText("tốc độ rất chậm (tối đa 2★)");
  await page.locator('[data-screen="summary"] [data-act="setup"]').click();
  await page.locator('label:has(input[name="ship-speed"][value="nhanh"])').click();
  const saved = await page.evaluate(() => (JSON.parse(localStorage.getItem("jp:game:ship") ?? "{}") as { speed?: string }).speed);
  expect(saved).toBe("nhanh");
});

test("mobile / màn hẹp: không tràn ngang", async ({ page }) => {
  await open(page, "cap=n5&bai=1&che-do=nghia&tra-loi=chon&seed=1&3d=0");
  await expectNoHorizontalScroll(page, "thiết lập");
  await start(page);
  await expect(page.locator("[data-option]")).toHaveCount(4);
  await expectNoHorizontalScroll(page, "màn chơi");
});

test("toàn trang: vào chơi ẩn header + menu, khung game phủ màn hình; Thoát / Back → bố cục cũ", async ({ page }) => {
  await open(page, "cap=n5&bai=1&che-do=nghia&tra-loi=chon&seed=1&3d=0");
  const html = page.locator("html");
  const header = page.locator("body > header");
  await expect(header).toBeInViewport();
  await start(page);
  await expect(html).toHaveClass(/\bship-full\b/);
  await expect(header).not.toBeInViewport();
  // menu: máy tính thu bề rộng về 0, điện thoại vốn nằm ngoài màn hình
  await expect
    .poll(async () => {
      const box = (await page.locator("#sidebar").boundingBox())!;
      return box.width < 1 || box.x + box.width <= 0;
    })
    .toBe(true);
  await expect(page.locator("h1")).toBeHidden();
  await expect(page.locator(".corner-dock")).toBeHidden();
  const vp = page.viewportSize()!;
  await expect
    .poll(async () => {
      const box = (await page.locator('[data-screen="play"]').boundingBox())!;
      return Math.round(box.y) === 0 && Math.abs(box.height - vp.height) <= 2 && Math.abs(box.width - vp.width) <= 2;
    })
    .toBe(true);
  // tạm dừng → Thoát: về thiết lập, bố cục thường
  await page.locator('[data-act="pause"]').first().click();
  await page.locator('[data-paused] [data-act="setup"]').click();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  await expect(html).not.toHaveClass(/\bship-full\b/);
  await expect(header).toBeInViewport();
  await expect(page.locator("h1")).toBeVisible();
  // nút Back của trình duyệt cũng thoát (bỏ lượt đang chơi)
  await start(page);
  await expect(html).toHaveClass(/\bship-full\b/);
  await page.goBack();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  await expect(html).not.toHaveClass(/\bship-full\b/);
  await expect(page).toHaveURL(new RegExp(PAGE.replace(/\//g, "\\/")));
});

test.describe("3D", () => {
  test("bật 3D: có canvas (hoặc tự về 2D nếu máy không có WebGL), chơi được", async ({ page }) => {
    await loadDecks(page, ["n5-doc-01.json"]);
    await open(page, "cap=n5&bai=1&che-do=doc&tra-loi=go&seed=4");
    await start(page);
    const canvas = page.locator("[data-stage] canvas");
    await expect(async () => {
      expect((await canvas.count()) > 0 || ((await page.locator("[data-note]").textContent()) ?? "").includes("2D")).toBe(true);
    }).toPass();
    if ((await canvas.count()) > 0) await expect(page.locator(root)).toHaveClass(/is-3d/);
    const id = await shootFirst(page);
    await expect(page.locator(`.ship-rock[data-uid][data-q="${id}"]`)).toHaveCount(0);
  });

  test.describe("giảm chuyển động", () => {
    test.use({ reducedMotion: "reduce" });
    test("prefers-reduced-motion → mặc định 2D, không tải cảnh 3D", async ({ page }) => {
      const loaded: string[] = [];
      page.on("request", (r) => {
        if (/scene3d|three-host/.test(r.url())) loaded.push(r.url());
      });
      await open(page, "cap=n5&bai=1&che-do=doc&seed=1");
      await expect(page.locator("#ship-3d")).not.toBeChecked();
      await start(page);
      expect(loaded).toEqual([]);
    });
  });

  test("trang khác không tải three", async ({ page }) => {
    const loaded: string[] = [];
    page.on("request", (r) => {
      if (/scene3d|three-host/.test(r.url())) loaded.push(r.url());
    });
    await page.goto("vocabulary/");
    await page.goto("vocabulary/1/");
    await open(page, "3d=0");
    expect(loaded).toEqual([]);
  });
});

test("lối vào: /vocabulary/, trang bài, quiz, /luyen-tap/", async ({ page }) => {
  await page.goto("vocabulary/");
  await expect(page.locator("[data-ship-entry]")).toHaveAttribute("href", /\/vocabulary\/phi-thuyen\/$/);
  await page.goto("vocabulary/30/");
  await expect(page.locator("[data-ship-link]")).toHaveAttribute("href", /phi-thuyen\/\?cap=n4&bai=30$/);
  await page.goto("vocabulary/n3/2/");
  await expect(page.locator("[data-ship-link]")).toHaveAttribute("href", /phi-thuyen\/\?cap=n3&bai=2$/);
  await page.goto("vocabulary/quiz/");
  await expect(page.locator("[data-ship-entry]")).toBeVisible();
  await page.goto("luyen-tap/");
  await expect(page.locator("[data-ship-entry]")).toBeVisible();
});

test.describe("âm thanh + phi thuyền (user 2026-12-15)", () => {
  const saved = (page: Page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem("jp:game:ship") ?? "{}") as { music?: boolean; sfx?: boolean; speakHit?: boolean; ship?: string });

  test("3 công tắc âm thanh riêng, lưu lại; nút 🔊 trên HUD tạm dừng + mở bảng âm thanh đồng bộ", async ({ page }) => {
    await loadDecks(page, ["n5-tu-01.json"]);
    await open(page, "cap=n5&bai=1&che-do=nghia&tra-loi=chon&seed=1&3d=0");
    for (const id of ["#ship-music", "#ship-sfx", "#ship-speak"]) await expect(page.locator(id)).toBeChecked();
    await page.locator("#ship-music").uncheck();
    expect(await saved(page)).toMatchObject({ music: false, sfx: true, speakHit: true });
    await page.reload();
    await expect(page.locator("#ship-music")).not.toBeChecked();
    await expect(page.locator("#ship-sfx")).toBeChecked();

    await start(page);
    const btn = page.locator('.ship-hud [data-act="sound"]');
    const box = (await btn.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    await btn.click();
    await expect(page.locator("[data-paused]")).toBeVisible();
    const panel = page.locator("[data-sound-panel]");
    await expect(panel.locator('[data-audio="music"]')).not.toBeChecked();
    await expect(panel.locator('[data-audio="music"]')).toBeFocused();
    await panel.locator('[data-audio="sfx"]').uncheck();
    await panel.locator('[data-audio="speak"]').uncheck();
    expect(await saved(page)).toMatchObject({ music: false, sfx: false, speakHit: false });
    await expect(btn).toHaveClass(/is-muted/);
    await expect(page.locator("#ship-sfx")).not.toBeChecked();
    await page.locator('[data-paused] [data-act="pause"]').click();
    await expect(page.locator("[data-paused]")).toBeHidden();
    await pickRight(page);
    await expect(page.locator('[data-hud="progress"]')).toHaveText(/^Sóng 1 · 1\/\d+$/);
    await expectNoHorizontalScroll(page, "HUD có nút âm thanh");
  });

  test("dữ liệu cũ `sound: false` → tắt Hiệu ứng, Nhạc + Đọc từ vẫn bật", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("jp:game:ship", JSON.stringify({ v: 1, stars: {}, best: {}, sound: false })));
    await open(page, "cap=n5&bai=1");
    await expect(page.locator("#ship-sfx")).not.toBeChecked();
    await expect(page.locator("#ship-music")).toBeChecked();
    await expect(page.locator("#ship-speak")).toBeChecked();
  });

  test("chọn phi thuyền: tàu khóa theo tổng sao; đủ sao → chọn được, lưu lại, chơi được", async ({ page }) => {
    await loadDecks(page, ["n5-tu-01.json"]);
    await open(page, "cap=n5&bai=1&che-do=nghia&tra-loi=chon&seed=1&3d=0");
    await expect(page.locator("canvas[data-ship-preview]")).toHaveCount(4);
    await expect(page.locator('input[name="ship-model"][value="tien-phong"]')).toBeChecked();
    for (const id of ["chim-ung", "tuan-duong", "tinh-van"]) await expect(page.locator(`input[name="ship-model"][value="${id}"]`)).toBeDisabled();
    await expect(page.locator('[data-ship-model="chim-ung"] [data-ship-req]')).toHaveText("🔒 10★");
    await expectNoHorizontalScroll(page, "chọn tàu");

    // 33★ (11 bài × 3) → mở Chim ưng + Tuần dương
    await page.evaluate(() => {
      const stars: Record<string, number> = {};
      for (let i = 1; i <= 11; i++) stars[`n5-${i}-doc`] = 3;
      localStorage.setItem("jp:game:ship", JSON.stringify({ v: 1, stars, best: {} }));
    });
    await page.reload();
    await expect(page.locator('input[name="ship-model"][value="tuan-duong"]')).toBeEnabled();
    await expect(page.locator('input[name="ship-model"][value="tinh-van"]')).toBeDisabled();
    await expect(page.locator("[data-ship-total]")).toContainText("33★");
    await page.locator('[data-ship-model="tuan-duong"]').click();
    expect((await saved(page)).ship).toBe("tuan-duong");
    await page.reload();
    await expect(page.locator('input[name="ship-model"][value="tuan-duong"]')).toBeChecked();
    await start(page);
    await pickRight(page);
    await expect(page.locator('[data-hud="progress"]')).toHaveText(/^Sóng 1 · 1\/\d+$/);
  });

  test("tàu đã lưu nhưng chưa đủ sao (dữ liệu lạ) → về Tiên phong", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("jp:game:ship", JSON.stringify({ v: 1, stars: {}, best: {}, ship: "tinh-van" })));
    await open(page, "cap=n5&bai=1");
    await expect(page.locator('input[name="ship-model"][value="tien-phong"]')).toBeChecked();
  });

  test("3D: mọi mẫu tàu dựng được + bắn (không lỗi)", async ({ page }) => {
    await loadDecks(page, ["n5-doc-01.json"]);
    await page.addInitScript(() => localStorage.setItem("jp:game:ship", JSON.stringify({ v: 1, stars: {}, best: {}, unlockAll: true })));
    await open(page, "cap=n5&bai=1&che-do=doc&tra-loi=go&seed=4");
    for (const id of ["chim-ung", "tuan-duong", "tinh-van"]) {
      await page.locator(`[data-ship-model="${id}"]`).click();
      await start(page);
      const rid = await shootFirst(page);
      await expect(page.locator(`.ship-rock[data-uid][data-q="${rid}"]`)).toHaveCount(0);
      await page.locator('.ship-hud [data-act="pause"]').click();
      await page.locator('[data-paused] [data-act="setup"]').click();
      await expect(page.locator('[data-screen="setup"]')).toBeVisible();
    }
  });
});
