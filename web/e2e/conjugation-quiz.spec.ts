// E2E quiz chia thể /chia-the/quiz/ (Q6): sinh câu trên trình duyệt từ bảng chia gọn, bộ lọc + URL, câu 3 lựa chọn,
// khóa tùy chọn trong lúc làm bài (trừ Furigana).
import { backToSetup, expect, optionHeights, startQuiz, test } from "./fixtures";

const card = '[data-q="card"]';
const prompt = '[data-q="prompt"]';
const opt = ".q-opt";

test("mặc định: Động từ, Minna, đã học tới bài 50, loại Chia; bấm Bắt đầu mới tải 1 file bảng chia", async ({ page }) => {
  const loaded: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".json")) loaded.push(r.url().split("/").pop()!);
  });
  await page.goto("chia-the/quiz/");
  await expect(page).toHaveURL(/nhom=dong-tu&sach=minna&bai=50&loai=chia/);
  expect(loaded).toEqual([]);
  await expect(page.locator("#q-furi-on")).toBeChecked(); // có dòng Furigana
  await startQuiz(page);
  expect(loaded).toEqual(["dong-tu-minna.json"]); // bảng chia tách theo sách (Q12)
  await expect(page.locator('[data-q="question"]')).toHaveText(/^Chia sang /);
  await expect(page.locator(opt)).toHaveCount(4);
});

test("đã học tới bài 15: chỉ hiện 7 thể (ます…て), câu hỏi chỉ hỏi các thể đó", async ({ page }) => {
  await page.goto("chia-the/quiz/?bai=15");
  const visible = page.locator('label[data-form-group="verb"]:visible');
  await expect(visible).toHaveCount(7);
  const names = await visible.allTextContents();
  await startQuiz(page);
  for (let i = 0; i < 8; i++) {
    const q = ((await page.locator('[data-q="question"]').textContent()) ?? "").replace("Chia sang ", "");
    expect(names.some((n) => n.includes(q)), q).toBe(true);
    await expect(page.locator('[data-q="info"]')).toHaveText(/Bài (\d|1[0-5])$/);
    await page.keyboard.press("1");
    await page.keyboard.press("Enter");
  }
});

test("Nhóm động từ: 3 lựa chọn, phím 4 không chọn gì, phím 1–3 chấm", async ({ page }) => {
  await page.goto("chia-the/quiz/?loai=nhom");
  await startQuiz(page);
  await expect(page.locator(opt)).toHaveCount(3);
  await page.keyboard.press("4");
  await expect(page.locator('[data-q="total"]')).toHaveText("0");
  await page.keyboard.press("3");
  await expect(page.locator('[data-q="total"]')).toHaveText("1");
  await expect(page.locator('[data-q="explain"]')).toContainText("Nhóm");
});

test("Nhận thể: đáp án là tên thể; sau khi trả lời có giải thích", async ({ page }) => {
  await page.goto("chia-the/quiz/?loai=the");
  await startQuiz(page);
  await expect(page.locator('[data-q="question"]')).toHaveText("Đây là thể nào?");
  await page.keyboard.press("1");
  await expect(page.locator('[data-q="explain"]')).toContainText("→");
});

test("đổi nhóm từ → Tính từ い: ẩn dòng Nhóm, ẩn loại 'Nhóm động từ', tải bảng tính từ, URL cập nhật", async ({ page }) => {
  await page.goto("chia-the/quiz/?loai=chia,nhom");
  await page.locator("label:has(#nhom-tinh-tu-i)").click();
  await expect(page).toHaveURL(/nhom=tinh-tu-i/);
  await expect(page.locator('[role="group"][aria-label="Nhóm động từ"]')).toBeHidden();
  await expect(page.locator("label:has(#loai-nhom)")).toBeHidden();
  await startQuiz(page);
  await expect(page.locator('[data-q="kind"]')).toHaveText("Chia");
});

test("Sách N3: hiện ô Bài từ–đến, ẩn 'Đã học tới'; đề là thể từ điển", async ({ page }) => {
  await page.goto("chia-the/quiz/?sach=n3&tu=2&den=3");
  await expect(page.locator("#q-from")).toBeVisible();
  await expect(page.locator("#q-upto")).toBeHidden();
  await expect(page.locator("#q-from")).toHaveValue("2");
  await startQuiz(page);
  await expect(page.locator('[data-q="info"]')).toContainText(/N3 · Bài [23]$/);
  const reading = await page.locator(`${prompt} rt`).allTextContents();
  const text = ((await page.locator(prompt).textContent()) ?? "").replace(reading.join(""), "");
  expect(text).toMatch(/[うくぐすつぬぶむる]$/);
});

test("lọc thể từ URL (?the=te); Bỏ chọn → Bắt đầu báo rỗng; Chọn hết → chạy lại", async ({ page }) => {
  await page.goto("chia-the/quiz/?the=te");
  await startQuiz(page);
  await expect(page.locator('[data-q="question"]')).toHaveText("Chia sang Thể て");
  await backToSetup(page);
  await page.locator('button[data-forms="none"]').click();
  await page.locator('[data-q="start"]').click();
  await expect(page.locator('[data-q="empty"]')).toBeVisible();
  await page.locator('button[data-forms="all"]').click();
  await expect(page).not.toHaveURL(/the=/);
  await startQuiz(page);
});

test("đang làm bài: khóa nhóm từ, bài, thể, nút Chọn hết; Furigana vẫn đổi được", async ({ page }) => {
  await page.goto("chia-the/quiz/");
  await startQuiz(page);
  for (const sel of ["#nhom-tinh-tu-i", "#sach-n3", "#q-upto", "#dt-V1", "#the-verb-te", "#loai-the", 'button[data-forms="none"]']) {
    await expect(page.locator(sel)).toBeDisabled();
  }
  // khung thu gọn: chỉ 1 dòng tóm tắt; Furigana = nút trong thẻ
  await expect(page.locator('[data-q="locked-summary"]')).toHaveText(
    "Nhóm từ: Động từ · Sách: Minna · Đã học tới: Bài 50 · Nhóm: Tất cả · Thể: Tất cả · Loại câu: Chia · Số câu: 10",
  );
  await expect(page.locator(".quiz-options > *:visible")).toHaveCount(0);
  await expect(page.locator("#q-upto")).toBeHidden();
  await page.locator('[data-q="furi-btn"]').click();
  const rts = page.locator('[data-q="prompt"] rt, [data-q="options"] rt');
  if ((await rts.count()) > 0) {
    for (const v of await rts.evaluateAll((els) => els.map((e) => getComputedStyle(e).visibility))) expect(v).toBe("hidden");
  }
  await backToSetup(page);
  await expect(page.locator("#nhom-tinh-tu-i")).toBeEnabled();
});

test("nút Luyện tập ở trang thể và bảng chia", async ({ page }) => {
  await page.goto("chia-the/the/dong-tu/te/");
  await page.locator("[data-form-quiz]").click();
  await expect(page).toHaveURL(/chia-the\/quiz\/\?nhom=dong-tu&.*the=te/);
  await startQuiz(page);
  await expect(page.locator('[data-q="question"]')).toHaveText("Chia sang Thể て");
  await page.goto("chia-the/tinh-tu-na/");
  await page.locator("[data-group-quiz]").click();
  await expect(page).toHaveURL(/nhom=tinh-tu-na/);
  await startQuiz(page);
});

test("thể lịch sự: ません/ました/ませんでした nằm trong trang ます (bảng 2×2), nút Luyện tập hỏi 3 dạng đó", async ({ page }) => {
  await page.goto("chia-the/");
  await expect(page.locator(".cg-panel-verb .fm-trigger", { hasText: "Lịch sự · phủ định" })).toHaveCount(0);
  await expect(page.locator("[data-form-kids]")).toContainText("ませんでした");
  await page.goto("chia-the/the/dong-tu/masu/");
  const grid = page.locator("[data-form-grid]");
  for (const id of ["masu", "masen", "mashita", "masendeshita"]) await expect(grid.locator(`#dang-${id}`)).toBeVisible();
  await expect(grid.locator("#dang-masendeshita rt")).toHaveText("か");
  await expect(grid.locator("#dang-masendeshita")).toContainText("きませんでした");
  // đường dẫn cũ của dạng con → chuyển tới ô trong trang ます (Cloudflare: 301 ở public/_redirects; ở đây: meta refresh)
  await page.goto("chia-the/the/dong-tu/mashita/");
  await expect(page).toHaveURL(/\/chia-the\/the\/dong-tu\/masu\/#dang-mashita$/);
  await expect(page.locator("#dang-mashita")).toBeInViewport();
  // bảng chia của một từ: ô ません link về đúng ô trong trang ます
  await page.goto("chia-the/dong-tu/mn-06-007/");
  await expect(page.locator('a[href$="/chia-the/the/dong-tu/masu/#dang-masen"]')).toHaveText("Lịch sự · phủ định");
  await page.goto("chia-the/the/dong-tu/masu/");
  await page.locator("[data-form-quiz]").click();
  await expect(page).toHaveURL(/the=masen%2Cmashita%2Cmasendeshita|the=masen,mashita,masendeshita/);
  await startQuiz(page);
  await expect(page.locator('[data-q="question"]')).toHaveText(/^Chia sang Lịch sự · /);
});

test("không cuộn ngang; điều khiển 32px", async ({ page }) => {
  await page.goto("chia-the/quiz/?loai=chia,the,nhom");
  expect(new Set(await optionHeights(page))).toEqual(new Set([32]));
  await startQuiz(page);
  await page.keyboard.press("1");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.locator(card)).toBeVisible();
});

test("đề ngắn không xuống dòng giữa từ: một dòng, vừa bề ngang thẻ (thu chữ khi cần)", async ({ page }) => {
  await page.goto("chia-the/quiz/?loai=the");
  await startQuiz(page);
  let checked = 0;
  for (let i = 0; i < 20; i++) {
    const m = await page.locator('[data-q="prompt"]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      // ruby làm getClientRects trả nhiều hộp dù một dòng → so chiều cao: 2 dòng ≥ 2 × cỡ chữ
      return { w: r.width, box: el.parentElement!.clientWidth, ws: cs.whiteSpace, h: r.height, size: parseFloat(cs.fontSize) };
    });
    // đề dài (> 12 ký tự) cố ý cho xuống dòng ở cỡ 22px — chỉ kiểm đề ngắn
    if (m.ws === "nowrap") {
      checked++;
      expect(m.h).toBeLessThan(m.size * 1.9);
      expect(m.w).toBeLessThanOrEqual(m.box + 1);
    }
    await page.keyboard.press("1");
    await page.keyboard.press("Enter");
  }
  expect(checked).toBeGreaterThanOrEqual(5);
});
