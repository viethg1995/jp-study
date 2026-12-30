// Trang /backup/ (plan/sao-luu-tien-do Q2): xuất file / mã → nhập ở "máy khác" (xóa sạch storage) → gộp đúng.
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, expectNoHorizontalScroll, presetFontScale, presetTheme, test } from "./fixtures";

const WRONG = { v: 1, items: { "v-read:mn-01-001": { w: 2, s: 1, t: 100 }, "v-read:mn-01-002": { w: 1, s: 0, t: 90 } } };
const DATA: Record<string, string> = {
  "jp:quiz:wrong": JSON.stringify(WRONG),
  "jp:last-lesson": "vocabulary/12",
  "jp:pairs:learned": JSON.stringify({ v: 1, items: ["wp-otto-tsuma"] }),
  "jp:game:shop": JSON.stringify({ v: 1, stars: { "1-sell": 3 }, best: { "1-sell": 500 }, coins: 900, sound: true, music: true, unlockAll: false }),
};
const FILE = (data: Record<string, string>) => ({
  name: "b.json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify({ app: "lu-jp", v: 1, exportedAt: "2027-01-05T08:00:00.000Z", data })),
});
const b = (page: Page, name: string) => page.locator(`[data-b="${name}"]`);

/** Đặt lại storage rồi mở trang (không dùng addInitScript: script đó chạy lại ở mỗi lần tải trang). */
async function openWith(page: Page, data: Record<string, string>): Promise<void> {
  await page.goto("backup/");
  await page.evaluate((d) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v);
  }, data);
  await page.reload();
  await expect(b(page, "app")).toBeVisible();
}
const stored = (page: Page) => page.evaluate(() => ({ ...localStorage }) as Record<string, string>);

test("tải file → nhập ở máy trống → trang chủ có 'Học tiếp' và 'Câu hay sai'", async ({ page }) => {
  await openWith(page, DATA);
  await expect(b(page, "mine").locator("li")).toHaveText(["Đang học: Bài 12", "2 câu hay sai", "1 cặp từ đã nhớ", "3 sao trong các game"]);
  const [download] = await Promise.all([page.waitForEvent("download"), b(page, "download").click()]);
  expect(download.suggestedFilename()).toMatch(/^lu-jp-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const buffer = await readFile((await download.path())!);

  await openWith(page, {});
  await expect(b(page, "none")).toBeVisible();
  await expect(b(page, "download")).toBeHidden();
  await b(page, "file").setInputFiles({ name: "b.json", mimeType: "application/json", buffer });
  await expect(b(page, "preview-title")).toBeFocused();
  await expect(b(page, "theirs").locator("li")).toHaveCount(4);
  expect(Object.keys(await stored(page)), "xem trước chưa ghi gì").toEqual([]);

  await b(page, "confirm").click();
  await expect(b(page, "done")).toContainText("Đã nhập xong");
  await expect(b(page, "mine").locator("li")).toHaveCount(4);
  await b(page, "home").locator("a").click();
  await expect(page.locator("[data-continue]")).toHaveText("Học tiếp Bài 12");
  await expect(page.locator("[data-wrong]")).toBeVisible();
  await page.locator("[data-wrong]").getByRole("link", { name: "Sao lưu tiến độ" }).click();
  await expect(page).toHaveURL(/\/backup\/$/);
});

test("sao chép mã → dán ở máy khác → gộp, không kéo lùi; nhập lại không đổi gì", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openWith(page, DATA);
  await b(page, "copy").click();
  await expect(b(page, "copied")).toContainText("Đã sao chép mã");
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toMatch(/^1g\.[\w-]+$/);

  await openWith(page, {
    "jp:last-lesson": "vocabulary/30",
    "jp:game:shop": JSON.stringify({ v: 1, stars: { "1-sell": 1, "2-sell": 2 }, best: {}, coins: 100 }),
  });
  for (const expected of ["Đã nhập xong", "không có gì thay đổi"]) {
    await b(page, "code").fill(`  ${code.slice(0, 30)}\n${code.slice(30)}\n`);
    await b(page, "paste").getByRole("button").click();
    await b(page, "confirm").click();
    await expect(b(page, "done")).toContainText(expected);
    const s = await stored(page);
    expect(s["jp:last-lesson"]).toBe("vocabulary/30");
    expect(JSON.parse(s["jp:quiz:wrong"]!)).toEqual(WRONG);
    expect(JSON.parse(s["jp:game:shop"]!)).toMatchObject({ stars: { "1-sell": 3, "2-sell": 2 }, coins: 900 });
  }
});

test("clipboard bị chặn → hiện ô mã đã chọn sẵn", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("chặn")) } }));
  await openWith(page, DATA);
  // mã tạo bất đồng bộ lúc mở trang
  await expect(async () => {
    await b(page, "copy").click();
    await expect(b(page, "manual-code")).toHaveValue(/^1g\./, { timeout: 500 });
  }).toPass();
  await expect(b(page, "manual-code")).toBeFocused();
});

test("mã / file sai → báo lỗi, tiến độ giữ nguyên; hủy → quay lại", async ({ page }) => {
  await openWith(page, DATA);
  const before = await stored(page);
  const paste = async (text: string) => {
    await b(page, "code").fill(text);
    await b(page, "paste").getByRole("button").click();
  };
  await paste("");
  await expect(b(page, "error")).toHaveText("Chưa có mã hoặc file để nhập.");
  await paste("1g.AAAA");
  await expect(b(page, "error")).toContainText("bị hỏng");
  await paste("2g.AAAA");
  await expect(b(page, "error")).toContainText("phiên bản mới hơn");
  await b(page, "file").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"a":1}') });
  await expect(b(page, "error")).toContainText("không phải bản sao lưu");
  await b(page, "file").setInputFiles(FILE({}));
  await expect(b(page, "error")).toContainText("không có tiến độ nào");

  await b(page, "file").setInputFiles(FILE({ "jp:theme": "dark", "jp:la": "<img src=x onerror=alert(1)>" }));
  await expect(b(page, "error")).toBeEmpty();
  await expect(b(page, "theirs")).toHaveText("Chỉ có cài đặt hiển thị và âm thanh");
  await expect(b(page, "skipped")).toHaveText("Bỏ qua 1 mục không đọc được.");
  await b(page, "cancel").click();
  await expect(b(page, "preview")).toBeHidden();
  await expect(b(page, "code")).toBeVisible();
  expect(await stored(page)).toEqual(before);
});

test("bộ nhớ đầy → báo lỗi, tiến độ cũ giữ nguyên", async ({ page }) => {
  await openWith(page, { "jp:last-lesson": "vocabulary/3", "jp:pairs:learned": JSON.stringify({ v: 1, items: ["wp-a"] }) });
  const before = await stored(page);
  await b(page, "file").setInputFiles(FILE(DATA));
  await expect(b(page, "preview")).toBeVisible();
  await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    let left = 1; // ghi được một key rồi hết chỗ; lúc trả lại giá trị cũ thì ghi được
    Storage.prototype.setItem = function (k: string, v: string) {
      if (left-- === 0) throw new DOMException("đầy", "QuotaExceededError");
      real.call(this, k, v);
    };
  });
  await b(page, "confirm").click();
  await expect(b(page, "error")).toContainText("Tiến độ cũ vẫn giữ nguyên");
  expect(await stored(page)).toEqual(before);
});

for (const theme of ["light", "dark"] as const)
  test(`cỡ chữ Đại, ${theme}: không cuộn ngang ở mọi trạng thái`, async ({ page }, info) => {
    await openWith(page, DATA);
    await presetFontScale(page, "l");
    await presetTheme(page, theme);
    await page.reload();
    await expect(b(page, "mine").locator("li")).toHaveCount(4);
    await expectNoHorizontalScroll(page, "xuất");
    await page.screenshot({ path: info.outputPath(`backup-${theme}.png`), fullPage: true });
    await b(page, "file").setInputFiles(FILE(DATA));
    await expect(b(page, "preview")).toBeVisible();
    await expectNoHorizontalScroll(page, "xem trước");
    await page.screenshot({ path: info.outputPath(`preview-${theme}.png`), fullPage: true });
  });
