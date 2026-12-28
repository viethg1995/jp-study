// E2E quiz cặp từ (plan/cap-tu Q5): /vocabulary/cap-tu/quiz/ — bộ lọc + URL, 4 loại câu, câu sai, bố cục.
import type { Page } from "@playwright/test";
import { backToSetup, expect, expectNoHorizontalScroll, finishRound, optionHeights, presetFontScale, presetTheme, startQuiz, test } from "./fixtures";

const URL = "vocabulary/cap-tu/quiz/";
const q = (name: string): string => `[data-q="${name}"]`;
interface Item {
  id: string;
  kind: string;
  prompt: string;
  hint: string | null;
  answer: string;
  pin?: string;
  tags: { level: string; lesson: number };
}
const deck = async (page: Page): Promise<Item[]> => ((await (await page.request.get("vocabulary/cap-tu/quiz.json")).json()) as { items: Item[] }).items;
const wrongStore = (page: Page): Promise<string> => page.evaluate(() => localStorage.getItem("jp:quiz:wrong") ?? "");

test("mở thẳng: mặc định mọi cấp, đủ 4 loại; bấm Bắt đầu mới tải; trộn đều", async ({ page }) => {
  const loaded: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".json")) loaded.push(r.url());
  });
  await page.goto(URL);
  await expect(page.locator("h1")).toHaveText("Luyện tập cặp từ");
  await expect(page).toHaveURL(/cap-tu\/quiz\/$/);
  await expect(page.locator("#q-from")).toBeHidden();
  expect(loaded).toEqual([]);
  await page.locator("label:has(#q-size-20)").click();
  await startQuiz(page);
  expect(loaded).toHaveLength(1);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 20; i++) {
    const k = (await page.locator(q("kind")).textContent()) ?? "";
    counts[k] = (counts[k] ?? 0) + 1;
    await expect(page.locator(".q-opt")).toHaveCount(k === "が / を" ? 2 : 4);
    await page.keyboard.press("1");
    await page.keyboard.press("Enter");
  }
  expect(counts).toEqual({ "Trái nghĩa": 5, "Đi cặp": 5, "が / を": 5, "Tự / tha": 5 });
  await expect(page.locator(q("summary"))).toBeVisible();
});

test("mở từ trang Cặp từ: quiz nhận đúng loại và cấp đang xem", async ({ page }) => {
  await page.goto("vocabulary/cap-tu/");
  const kinds = page.locator('input[name="q-kind"]:checked');
  await page.locator("[data-pair-quiz]").click();
  await expect(page.locator("h1")).toHaveText("Luyện tập cặp từ");
  await expect(kinds).toHaveCount(1);
  await expect(page.locator("#loai-di-cap")).toBeChecked();
  await expect(page.locator("#cap-all")).toBeChecked();

  await page.goto("vocabulary/cap-tu/?loai=tu-tha&cap=n4");
  await page.locator("[data-pair-quiz]").click();
  await expect(kinds).toHaveCount(2);
  await expect(page.locator("#loai-tro-tu")).toBeChecked();
  await expect(page.locator("#loai-dong-tu")).toBeChecked();
  await expect(page.locator("#cap-n4")).toBeChecked();
});

test("chọn cấp → hiện khoảng bài; URL ghi bộ lọc và mở lại đúng", async ({ page }) => {
  await page.goto(URL);
  await page.locator("label:has(#cap-n4)").click();
  await expect(page.locator("#q-from")).toHaveValue("26");
  await page.locator("#q-to").selectOption("29");
  await page.locator("#q-from").selectOption("29");
  for (const s of ["di-cap", "tro-tu", "dong-tu"]) await page.locator(`label:has(#loai-${s})`).click();
  await expect(page).toHaveURL(/\?cap=n4&tu=29&den=29&loai=trai-nghia$/);
  await page.reload();
  await expect(page.locator("#q-from")).toHaveValue("29");
  await expect(page.locator("#loai-tro-tu")).not.toBeChecked();
  await startQuiz(page);
  // bài 29: 開きます – 閉まります, つきます – 消えます → 4 câu
  await expect(page.locator(q("of"))).toHaveText(" / 4");
  await expect(page.locator(q("info"))).toContainText("Bài 29");
  await backToSetup(page);
  await page.locator("label:has(#cap-all)").click();
  await expect(page.locator("#q-from")).toBeHidden();
  await expect(page).toHaveURL(/\?loai=trai-nghia$/);
});

test("bỏ hết loại câu → báo rỗng", async ({ page }) => {
  await page.goto(`${URL}?loai=tro-tu`);
  await page.locator("label:has(#loai-tro-tu)").click();
  await page.locator(q("start")).click();
  await expect(page.locator(q("empty"))).toBeVisible();
});

test("tự / tha: có câu dịch, vế kia luôn trong lựa chọn; trả lời sai → lời giải, link cặp, lưu câu sai", async ({ page }) => {
  await page.goto(`${URL}?cap=n4&tu=29&den=29&loai=dong-tu`);
  await startQuiz(page);
  await expect(page.locator(q("hint"))).toBeVisible();
  // bài 29 có 5 cặp; chọn đúng vế kia (nhiễu ghim) của câu đang hiện → chắc chắn sai
  const plain = (ruby: string): string => ruby.replace(/\{([^|]+)\|[^}]+\}/g, "$1");
  const visible = (sel: string): Promise<string[]> =>
    page.locator(sel).evaluateAll((els) =>
      els.map((e) => {
        const c = e.cloneNode(true) as HTMLElement;
        for (const x of c.querySelectorAll("rt, rp")) x.remove();
        return (c.textContent ?? "").replace(/^\s*\d/, "").trim();
      }),
    );
  const [prompt] = await visible(q("prompt"));
  const [hint] = await visible(q("hint")); // cùng đề 電気が＿＿＿ có hai câu, chỉ khác câu dịch
  const item = (await deck(page)).find((x) => x.kind === "v-trans-verb" && x.tags.lesson === 29 && plain(x.prompt) === prompt && x.hint && hint!.includes(x.hint))!;
  const options = await visible(".q-opt");
  expect(options).toContain(plain(item.answer));
  await page.locator(".q-opt").nth(options.indexOf(plain(item.pin!))).click();
  await expect(page.locator(q("explain"))).toContainText("tự động từ, đi với が");
  await expect(page.locator(q("explain"))).toContainText("tha động từ, đi với を");
  await expect(page.locator(`${q("card")} a[href*="vocabulary/cap-tu/#wp-"]`)).toBeVisible();
  expect(await wrongStore(page)).toContain("v-trans-verb:wp-");
});

test("câu sai: trang chủ có lối vào 'Cặp từ', mở đúng loại câu ở chế độ ôn", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jp:quiz:wrong", JSON.stringify({ v: 1, items: { "v-trans:wp-shimaru-shimeru:a": { w: 1, s: 0, t: 1 } } })));
  await page.goto("");
  await page.locator('a[href*="cap-tu/quiz/?loai=tro-tu&on=sai"]').click();
  await expect(page.locator("#loai-tro-tu")).toBeChecked();
  await expect(page.locator("#loai-trai-nghia")).not.toBeChecked();
  await startQuiz(page);
  await expect(page.locator(q("of"))).toHaveText(" / 1");
  await expect(page.locator(q("prompt"))).toContainText("ドア＿＿＿");
  await page.locator(".q-opt", { hasText: "を" }).click();
  await expect(page.locator(q("explain"))).toContainText("Cửa đóng lại.");
  await finishRound(page);
});

test("bố cục: không cuộn ngang ở cỡ chữ Đại + chế độ tối, điều khiển cao bằng nhau", async ({ page }) => {
  await page.goto(`${URL}?cap=n5`);
  expect(new Set(await optionHeights(page))).toEqual(new Set([32]));
  await presetFontScale(page, "l");
  await presetTheme(page, "dark");
  await page.goto(URL);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectNoHorizontalScroll(page, "tùy chọn");
  await startQuiz(page);
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("1");
    await expectNoHorizontalScroll(page, `câu ${i + 1}`);
    await page.keyboard.press("Enter");
  }
});
