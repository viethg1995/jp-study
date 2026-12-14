// E2E nút nghe 🔊 ở trang bài từ vựng (plan/audio-tu-vung Q3, ui/SpeakButton.astro):
// - Lưới: bấm nút tải đúng file mp3, KHÔNG chuyển sang Từng thẻ; câu ví dụ có nút riêng;
// - Từng thẻ: bấm nút không lật thẻ; phím P đọc thẻ đang mở;
// - N3 có file riêng; file lỗi → Web Speech (máy không có giọng ja thì im lặng), không lỗi JS; 375px không cuộn ngang.
import { expect, expectNoHorizontalScroll, openDisplayOptions, startQuiz, test } from "./fixtures";

const card = (id: string) => `.word-list #${id}`;

test("Lưới: nút từ + câu ví dụ tải đúng mp3, không chuyển chế độ", async ({ page }) => {
  await page.goto("vocabulary/1/");
  const btn = page.locator(`${card("mn-01-001")} .speak-word`);
  await expect(btn).toBeVisible();
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/audio/vocab/mn-01-001.mp3")),
    btn.click(),
  ]);
  expect(res.status()).toBe(200);
  await expect(page.locator("#view-single")).not.toBeChecked();

  const exBtn = page.locator(`${card("mn-01-001")} .example .speak-btn`);
  await expect(exBtn).toBeVisible();
  const [exRes] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/audio/vocab/mn-01-001-e1.mp3")),
    exBtn.click(),
  ]);
  expect(exRes.status()).toBe(200);
  await expect(page.locator("#view-single")).not.toBeChecked();
});

test("Từng thẻ: bấm nút không lật thẻ; phím P đọc thẻ đang mở", async ({ page }) => {
  await page.goto("vocabulary/1/");
  await openDisplayOptions(page);
  await page.locator("label:has(#view-single)").click();
  const current = page.locator(".word-list .word-card.is-current");
  await expect(current).toHaveAttribute("id", "mn-01-001");

  await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/audio/vocab/mn-01-001.mp3")),
    current.locator(".speak-word").click(),
  ]);
  await expect(page.locator("#flip-mn-01-001")).not.toBeChecked();

  await current.getByRole("link", { name: /Sau/ }).click();
  await expect(current).toHaveAttribute("id", "mn-01-002");
  await page.locator("body").click({ position: { x: 1, y: 1 } }); // bỏ focus khỏi link
  await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/audio/vocab/mn-01-002.mp3")),
    page.keyboard.press("p"),
  ]);
  await expect(page.locator("#flip-mn-01-002")).not.toBeChecked();
});

test("N3: nút tải mp3 của N3; file lỗi → chuyển Web Speech, không lỗi JS, nút hết trạng thái đang phát", async ({ page }) => {
  await page.goto("vocabulary/n3/1/");
  const btn = page.locator(`${card("n3-001")} .speak-word`);
  await expect(btn).toBeVisible();
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/audio/vocab/n3-001.mp3")),
    btn.click(),
  ]);
  expect(res.status()).toBe(200);

  // file hỏng (trả 404 thì trình duyệt tự ghi lỗi console → fixture fail)
  await page.route("**/audio/vocab/n3-002.mp3", (r) => r.fulfill({ status: 200, contentType: "audio/mpeg", body: "không phải mp3" }));
  const btn2 = page.locator(`${card("n3-002")} .speak-word`);
  await btn2.click();
  await expect(btn2).not.toHaveClass(/is-playing/); // máy test không có giọng ja → Web Speech bỏ qua
});

test("trang bài có nút nghe không cuộn ngang", async ({ page }) => {
  await page.goto("vocabulary/1/");
  await expect(page.locator(".speak-word").first()).toBeVisible();
  await expectNoHorizontalScroll(page, "vocabulary/1 (Lưới)");
  await openDisplayOptions(page);
  await page.locator("label:has(#view-single)").click();
  await expectNoHorizontalScroll(page, "vocabulary/1 (Từng thẻ)");
});

// ---- Q4: tự đọc khi sang thẻ + quiz nghe

test("Tự đọc khi sang thẻ: nhớ sau tải lại; bật thì sang thẻ sau tự tải mp3 của thẻ đó", async ({ page }) => {
  await page.goto("vocabulary/1/");
  await openDisplayOptions(page);
  const auto = page.locator("#toggle-autoplay");
  await expect(auto).not.toBeChecked();
  await page.locator("label:has(#toggle-autoplay)").click();
  await expect(auto).toBeChecked();
  await page.reload();
  await openDisplayOptions(page);
  await expect(page.locator("#toggle-autoplay")).toBeChecked();

  await page.locator("label:has(#view-single)").click();
  const current = page.locator(".word-list .word-card.is-current");
  await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/audio/vocab/mn-01-002.mp3")),
    current.getByRole("link", { name: /Sau/ }).click(),
  ]);
  await expect(current).toHaveAttribute("id", "mn-01-002");
});

test("Quiz Nghe: đề là nút 🔊 (tự phát), từ chỉ hiện sau khi trả lời; phím P nghe lại", async ({ page }) => {
  await page.goto("vocabulary/quiz/?cap=n5&tu=1&den=1&loai=nghe");
  await expect(page.locator("#loai-nghe")).toBeChecked();
  const listen = page.locator('[data-q="listen"]');
  const prompt = page.locator('[data-q="prompt"]');
  const [req] = await Promise.all([
    page.waitForRequest((r) => /\/audio\/vocab\/mn-01-\d{3}\.mp3$/.test(r.url())),
    startQuiz(page),
  ]);
  await expect(listen).toBeVisible();
  await expect(prompt).toBeHidden();
  await expect(page.locator('[data-q="question"]')).toHaveText("Nghe và chọn nghĩa đúng");
  await expect(page.locator(".q-opt")).toHaveCount(4);
  await Promise.all([page.waitForRequest((r) => r.url() === req.url()), page.keyboard.press("p")]);
  await page.keyboard.press("1");
  await expect(prompt).toBeVisible();
  await expect(prompt).not.toHaveText("");
  await page.keyboard.press("Enter");
  await expect(prompt).toBeHidden();
});

test("credit giọng đọc VOICEVOX:No.7 ở trang bài và trang quiz từ vựng", async ({ page }) => {
  for (const url of ["vocabulary/1/", "vocabulary/n3/1/", "vocabulary/quiz/"]) {
    await page.goto(url);
    await expect(page.locator(".audio-credit")).toHaveText(/VOICEVOX:No\.7/);
  }
});
