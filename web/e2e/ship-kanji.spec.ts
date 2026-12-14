// E2E game Phi thuyền Kanji /kanji/phi-thuyen/ (plan/phi-thuyen-kanji Q5) — engine chung với Phi thuyền chữ.
// Chơi bằng cảnh 2D (?3d=0) với seed cố định; đáp án tra trong chính file deck quiz Kanji trang đã tải.
import type { Page } from "@playwright/test";
import { hvKeys, typingKeys } from "../src/lib/game/ship/deck";
import type { Deck, QuizItem } from "../src/lib/quiz/types";
import { expect, expectNoHorizontalScroll, test } from "./fixtures";

const PAGE = "kanji/phi-thuyen/";
const root = "[data-ship]";
const plain = (s: string): string => s.replace(/\{([^|}]*)\|[^}]*\}/g, "$1");

const items = new Map<string, QuizItem>();
async function loadDecks(page: Page, files: string[]): Promise<void> {
  for (const f of files) {
    const res = await page.request.get(`kanji/quiz/${f}`);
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

/** Khóa gõ của câu theo chế độ: Hán-Việt không dấu / kana. */
const keyOf = (id: string): string => {
  const it = items.get(id)!;
  return (it.kind === "k-hv" ? hvKeys(it) : typingKeys(it))[0]!;
};

/** Gõ đáp án của câu `id`; khóa là tiền tố khóa khác đang bay (tu / tuc) thì không tự bắn → Enter. */
async function typeAnswer(page: Page, id: string): Promise<void> {
  const input = page.locator("#ship-input");
  await input.fill(keyOf(id));
  if ((await input.inputValue()) !== "") await input.press("Enter");
}

async function shootFirst(page: Page): Promise<string> {
  const rock = page.locator(".ship-rock[data-uid]").first();
  await rock.waitFor();
  const id = (await rock.getAttribute("data-q"))!;
  await typeAnswer(page, id);
  return id;
}

async function choose(page: Page, right: boolean): Promise<string> {
  await expect(page.locator("[data-options]")).toBeVisible();
  const id = (await page.locator("[data-options]").getAttribute("data-q"))!;
  const it = items.get(id)!;
  const ok = [it.answer, ...it.accepted].map(plain);
  const buttons = page.locator("[data-option]:not([disabled])");
  await buttons.first().waitFor();
  for (const b of await buttons.all()) {
    const label = ((await b.getAttribute("aria-label")) ?? "").replace(/^\d+: /, "");
    if (ok.includes(label) === right) {
      await b.click();
      return id;
    }
  }
  throw new Error(`không có lựa chọn ${right ? "đúng" : "sai"} cho ${id}`);
}

const store = (page: Page, key: string): Promise<Record<string, unknown>> =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}") as Record<string, unknown>, key);

test.beforeEach(() => items.clear());

test("URL mở sẵn cấp / cách xếp / bài / chế độ; đổi cách xếp → lưới bài đổi; Nghĩa, Chữ chỉ chọn", async ({ page }) => {
  await open(page, "cap=n5&xep=tv&bai=1&che-do=doc&3d=0");
  await expect(page.locator('input[name="ship-level"][value="n5"]')).toBeChecked();
  await expect(page.locator('input[name="ship-view"][value="tv"]')).toBeChecked();
  await expect(page.locator('input[name="ship-mode"][value="doc"]')).toBeChecked();
  await expect(page.locator('input[name="ship-lesson"]')).toHaveCount(25);
  await page.locator('label:has(input[name="ship-view"][value="gt"])').click();
  await expect(page.locator('input[name="ship-lesson"]')).toHaveCount(26);
  await expect(page.locator('input[name="ship-lesson"][value="2"]')).toBeDisabled();
  for (const m of ["nghia", "chu"]) {
    await page.locator(`label:has(input[name="ship-mode"][value="${m}"])`).click();
    await expect(page.locator('input[name="ship-answer"][value="type"]')).toBeDisabled();
    await expect(page.locator('input[name="ship-answer"][value="pick"]')).toBeChecked();
  }
  await page.locator('label:has(input[name="ship-mode"][value="hv"])').click();
  await expect(page.locator('input[name="ship-answer"][value="type"]')).toBeEnabled();
  await expect(page.locator('[data-type-hint="hv"]')).toBeVisible();
});

test.describe("gõ (2D)", () => {
  test("Hán-Việt không dấu: gõ đúng → bắn, điểm tăng; ô gõ không đổi sang kana; gõ sai → không mất mạng", async ({ page }) => {
    await loadDecks(page, ["gt-n5-hv-01.json", "gt-n5-hv-06.json"]);
    await open(page, "cap=n5&xep=gt&bai=2&che-do=hv&tra-loi=go&seed=1&3d=0");
    await start(page);
    await expect(page.locator("#ship-input")).toBeFocused();
    await expect(page.locator("#ship-input")).toHaveAttribute("placeholder", /Hán-Việt/);
    const id = await shootFirst(page);
    expect(id).toMatch(/^k-hv:k-/);
    await expect(page.locator(`.ship-rock[data-uid][data-q="${id}"]`)).toHaveCount(0);
    await expect(page.locator('[data-hud="score"]')).not.toHaveText("0");
    await page.locator("#ship-input").fill("ka");
    await expect(page.locator("#ship-input")).toHaveValue("ka");
    await page.locator("#ship-input").fill("zzz");
    await page.locator("#ship-input").press("Enter");
    await expect(page.locator('[data-hud="lives"]')).toHaveAttribute("aria-label", "Còn 3 mạng");
  });

  test("Cách đọc: gõ kana → bắn; đề tô sáng chữ đang học", async ({ page }) => {
    await loadDecks(page, ["gt-n5-doc-01.json", "gt-n5-doc-06.json"]);
    await open(page, "cap=n5&xep=gt&bai=3&che-do=doc&tra-loi=go&seed=2&3d=0");
    await start(page);
    await expect(page.locator(".ship-rock .ship-hl").first()).toBeVisible();
    const id = await shootFirst(page);
    expect(id).toMatch(/^k-read:/);
    await expect(page.locator(`.ship-rock[data-uid][data-q="${id}"]`)).toHaveCount(0);
  });

  test("bắn hết chữ + trùm → qua màn 3 sao, lưu jp:game:ship-kanji, mở bài 2", async ({ page }) => {
    test.setTimeout(120_000);
    await loadDecks(page, ["gt-n5-hv-01.json", "gt-n5-hv-06.json"]);
    await page.clock.install();
    await open(page, "cap=n5&xep=gt&bai=1&che-do=hv&tra-loi=go&seed=3&3d=0");
    await start(page);
    const summary = page.locator('[data-screen="summary"]');
    while (!(await summary.isVisible())) {
      if (await page.locator("[data-boss]").isVisible()) {
        await typeAnswer(page, (await page.locator("[data-boss-label]").getAttribute("data-q"))!);
        continue;
      }
      if ((await page.locator(".ship-rock[data-uid]").count()) > 0) await shootFirst(page);
      else await page.clock.runFor(300);
    }
    await expect(page.locator("[data-sum-stars]")).toHaveAttribute("aria-label", "3 sao");
    const saved = (await store(page, "jp:game:ship-kanji")) as { stars: Record<string, number> };
    expect(saved.stars).toEqual({ "gt-n5-1-hv": 3 });
    expect(await page.evaluate(() => localStorage.getItem("jp:game:ship"))).toBeNull();
    await expect(page.locator("[data-sum-quiz]")).toHaveAttribute("href", /kanji\/quiz\/\?cap=n5&xep=gt&on=sai$/);
    await page.locator('[data-screen="summary"] [data-act="setup"]').click();
    await expect(page.locator('input[name="ship-lesson"][value="2"]')).toBeEnabled();
    // sao cách xếp gt không mở bài của cách xếp tv
    await page.locator('label:has(input[name="ship-view"][value="tv"])').click();
    await expect(page.locator('input[name="ship-lesson"][value="2"]')).toBeDisabled();
  });
});

test.describe("chọn (2D)", () => {
  for (const [mode, file, kind] of [
    ["nghia", "tv-n4-nghia-26.json", "k-mean"],
    ["chu", "tv-n4-chu-26.json", "k-char"],
  ] as const) {
    test(`${mode}: chọn sai → ghi Câu hay sai (${kind}), chọn đúng → bắn`, async ({ page }) => {
      await loadDecks(page, [file]);
      await open(page, `cap=n4&xep=tv&bai=26&che-do=${mode}&seed=5&3d=0`);
      await expect(page.locator('input[name="ship-answer"][value="pick"]')).toBeChecked();
      await start(page);
      await expect(page.locator("[data-option]")).toHaveCount(4);
      const id = await choose(page, false);
      expect(id.startsWith(`${kind}:`)).toBe(true);
      await expect(page.locator('[data-option][data-state="bad"]')).toHaveCount(1);
      await choose(page, true);
      await expect(page.locator(`.ship-rock[data-uid][data-q="${id}"]`)).toHaveCount(0);
      // kết quả ghi khi hết lượt
      await page.locator('[data-act="quit"]').click();
      await expect(page.locator('[data-screen="summary"]')).toBeVisible();
      await expect(page.locator("[data-sum-wrong] li").first()).toBeVisible();
      const wrong = (await store(page, "jp:quiz:wrong")) as { items: Record<string, { w: number }> };
      expect(wrong.items[id]?.w).toBe(1);
    });
  }
});

test("toàn trang: vào chơi ẩn header; Back → màn thiết lập", async ({ page }) => {
  await open(page, "cap=n5&xep=gt&bai=1&che-do=nghia&seed=1&3d=0");
  await start(page);
  await expect(page.locator("html")).toHaveClass(/\bship-full\b/);
  await expect(page.locator("body > header")).not.toBeInViewport();
  await page.goBack();
  await expect(page.locator('[data-screen="setup"]')).toBeVisible();
  await expect(page.locator("html")).not.toHaveClass(/\bship-full\b/);
});

test("màn hẹp: không tràn ngang (nghĩa dài N3)", async ({ page }) => {
  await open(page, "cap=n3&xep=tv&bai=1&che-do=nghia&seed=1&3d=0");
  await expectNoHorizontalScroll(page, "thiết lập");
  await start(page);
  await expect(page.locator("[data-option]")).toHaveCount(4);
  await expectNoHorizontalScroll(page, "màn chơi");
});

test("3D: có canvas (hoặc tự về 2D nếu máy không có WebGL)", async ({ page }) => {
  await open(page, "cap=n5&xep=gt&bai=1&che-do=chu&seed=4");
  await start(page);
  await expect(async () => {
    const n = await page.locator("[data-stage] canvas").count();
    expect(n > 0 || ((await page.locator("[data-note]").textContent()) ?? "").includes("2D")).toBe(true);
  }).toPass();
});

test("lối vào: /kanji/, quiz Kanji, flashcard bài, /luyen-tap/, menu", async ({ page }) => {
  await page.goto("kanji/");
  await expect(page.locator("[data-ship-kanji-entry]")).toHaveAttribute("href", /\/kanji\/phi-thuyen\/$/);
  await page.goto("kanji/quiz/");
  await expect(page.locator("[data-ship-kanji-entry]")).toBeVisible();
  await page.goto("kanji/n5/gt-3/");
  await expect(page.locator("[data-ship-link]")).toHaveAttribute("href", /kanji\/phi-thuyen\/\?cap=n5&xep=gt&bai=3$/);
  await page.goto("kanji/n3/tv-2/");
  await expect(page.locator("[data-ship-link]")).toHaveAttribute("href", /kanji\/phi-thuyen\/\?cap=n3&xep=tv&bai=2$/);
  await page.goto("luyen-tap/");
  await expect(page.locator("[data-ship-kanji-entry]")).toBeVisible();
  await expect(page.locator('#sidebar a[href$="/kanji/phi-thuyen/"]')).toHaveCount(1);
  // link flashcard mở đúng bài
  await page.goto("kanji/phi-thuyen/?cap=n4&xep=tv&bai=27");
  await expect(page.locator(`${root}[data-ready="1"]`)).toBeAttached();
  await expect(page.locator('input[name="ship-level"][value="n4"]')).toBeChecked();
});
