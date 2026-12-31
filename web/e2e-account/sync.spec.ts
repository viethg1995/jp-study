// Đồng bộ giữa hai máy = hai BrowserContext (localStorage riêng), BE thật.
import type { BrowserContext, Page } from "@playwright/test";
import { API, attach, expect, login, newName, PASSWORD, register, test } from "./fixtures";

const HOME = "http://localhost:4410/";
const PAIRS = "jp:pairs:learned";
const WRONG = "jp:quiz:wrong";
const RAIL = "jp:game:rail";
const pairs = (...items: string[]): string => JSON.stringify({ v: 1, items });
const wrong = (...ids: string[]): string => JSON.stringify({ v: 1, items: Object.fromEntries(ids.map((id) => [id, { w: 1, s: 0, t: 1_800_000_000 }])) });
const get = (page: Page, key: string): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), key);
const set = (page: Page, key: string, value: string): Promise<void> => page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [key, value]);
/** Lần đồng bộ trước đã lâu → trang mở sau đồng bộ ngay, không phải chờ 30–300 giây. */
const longAgo = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("jp:sync")!);
    localStorage.setItem("jp:sync", JSON.stringify({ ...s, sent: 0, checked: 0 }));
  });
const linked = (page: Page): Promise<unknown> => expect.poll(() => get(page, "jp:sync")).not.toBeNull();
const syncNow = async (page: Page): Promise<void> => {
  await page.goto(`${HOME}account/`);
  const button = page.getByRole("button", { name: "Đồng bộ ngay" });
  await button.click();
  await expect(button).toBeEnabled(); // tắt trong lúc đang gửi
  await expect(page.locator("[data-sync-status]")).toHaveText(/^Đồng bộ lần cuối: [^.]+\.$/);
};

let others: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(others.map((c) => c.close()));
  others = [];
});
/** Máy thứ hai, đã đăng nhập, đang ở trang chủ. */
async function secondDevice(page: Page, name: string): Promise<Page> {
  const context = await page.context().browser()!.newContext({ viewport: page.viewportSize(), baseURL: HOME });
  others.push(context);
  const b = await context.newPage();
  await attach(b, API);
  await login(b, name, PASSWORD);
  await expect(b).toHaveURL(HOME);
  return b;
}

test("học ở A → mở B thấy ngay ở trang chủ; quên ở B thì A cũng hết", async ({ page: a }) => {
  const name = newName();
  await register(a, name);
  await linked(a);
  await set(a, WRONG, wrong("v-mean:mn-01-001", "v-mean:mn-01-002"));
  await set(a, "jp:last-lesson", "vocabulary/12");
  await longAgo(a);
  await a.goto(HOME);
  await expect.poll(() => a.evaluate(() => JSON.parse(localStorage.getItem("jp:sync")!).rev)).toBe(1);

  const b = await secondDevice(a, name);
  await expect(b.locator("[data-continue]")).toHaveText("Học tiếp Bài 12"); // không phải tải lại trang
  await expect(b.locator("[data-wrong]")).toBeVisible();
  await set(b, WRONG, wrong("v-mean:mn-01-002"));
  await syncNow(b);
  await longAgo(a);
  await a.goto(HOME);
  await expect.poll(() => get(a, WRONG)).toBe(wrong("v-mean:mn-01-002"));
});

test("hai máy cùng học khi mất mạng → có mạng lại thì gộp đủ, giống nhau", async ({ page: a }) => {
  const name = newName();
  await register(a, name);
  await linked(a);
  const b = await secondDevice(a, name);
  await linked(b);
  for (const p of [a, b]) await p.goto(`${HOME}account/`);
  for (const [p, id] of [[a, "wp-a"], [b, "wp-b"]] as const) {
    await p.context().setOffline(true);
    await set(p, PAIRS, pairs(id));
    await p.getByRole("button", { name: "Đồng bộ ngay" }).click();
    await expect(p.locator("[data-sync-status]")).toContainText("Chưa kết nối được");
    await longAgo(p);
  }
  await a.context().setOffline(false);
  await expect.poll(() => a.evaluate(() => JSON.parse(localStorage.getItem("jp:sync")!).rev)).toBe(1); // tự gửi khi có mạng
  await b.context().setOffline(false);
  await expect.poll(() => get(b, PAIRS)).toBe(pairs("wp-a", "wp-b"));
  await expect.poll(() => b.evaluate(() => JSON.parse(localStorage.getItem("jp:sync")!).rev)).toBe(2);
  await syncNow(a);
  expect(await get(a, PAIRS)).toBe(pairs("wp-a", "wp-b"));
});

test("rời trang thì gửi nốt; trả lời không về cũng không tự gộp với chính mình", async ({ page }) => {
  await register(page, newName());
  await linked(page);
  await longAgo(page);
  await page.goto(`${HOME}vocabulary/cap-tu/`);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("jp:sync")!).checked)).toBeGreaterThan(0);
  // BE nhận nhưng trang không thấy trả lời
  await page.route(`${API}/v1/sync`, async (r) => {
    if (r.request().method() === "PUT") {
      await r.fetch().catch(() => null);
      return r.abort();
    }
    return r.continue();
  });
  await page.locator("[data-wp-learned]").first().click();
  const id = JSON.parse((await get(page, PAIRS))!).items[0] as string;
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("jp:sync")!).pending.length)).toBe(1);
  await page.waitForTimeout(500);
  await page.unroute(`${API}/v1/sync`);
  await set(page, PAIRS, pairs()); // bỏ dấu
  await syncNow(page);
  expect(await get(page, PAIRS)).toBe(pairs());
  expect(id).toMatch(/^wp-/);
});

for (const [button, left] of [["Gộp", ["wp-mine", "wp-old"]], ["Bỏ qua", ["wp-old"]]] as const)
  test(`máy có sẵn tiến độ → hỏi → ${button}`, async ({ page: a }, info) => {
    const name = newName();
    await register(a, name);
    await linked(a);
    await set(a, PAIRS, pairs("wp-old"));
    await syncNow(a);
    const context = await a.context().browser()!.newContext({ viewport: a.viewportSize(), baseURL: HOME });
    others.push(context);
    const b = await context.newPage();
    await attach(b, API);
    await b.goto(HOME);
    await set(b, PAIRS, pairs("wp-mine"));
    await login(b, name, PASSWORD);
    const box = b.locator("dialog[data-sync]");
    await expect(box).toContainText("Trên máy này: 1 cặp từ đã nhớ.");
    await b.screenshot({ path: info.outputPath("dialog.png") });
    // Esc = để sau: chưa đụng gì, trang sau hỏi lại
    await b.keyboard.press("Escape");
    await expect(box).toHaveCount(0);
    expect(await get(b, PAIRS)).toBe(pairs("wp-mine"));
    await b.reload();
    await box.getByRole("button", { name: button }).click();
    await expect.poll(() => get(b, PAIRS)).toBe(pairs(...left));
    await syncNow(a);
    expect(await get(a, PAIRS)).toBe(pairs(...left));
  });

test("tiến độ chưa gửi của tài khoản khác → cảnh báo trước khi thay", async ({ page }) => {
  await register(page, newName());
  await linked(page);
  await set(page, PAIRS, pairs("wp-cua-nguoi-truoc"));
  await page.evaluate(() => localStorage.removeItem("jp:auth")); // hết phiên
  await register(page, newName());
  const box = page.locator("dialog[data-sync=ask-replace]");
  await expect(box).toBeVisible();
  await box.getByRole("button", { name: "Thay bằng tiến độ của tôi" }).click();
  await expect.poll(() => get(page, PAIRS)).toBeNull();
});

test("đăng xuất: gửi nốt rồi xóa tiến độ, giữ giao diện; đăng nhập lại thì có lại", async ({ page }) => {
  const name = newName();
  await register(page, name);
  await linked(page);
  await page.goto(`${HOME}account/`);
  await set(page, PAIRS, pairs("wp-x"));
  await set(page, "jp:theme", "dark");
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(`${HOME}login/`);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(["jp:theme"]);
  await login(page, name, PASSWORD);
  await expect.poll(() => get(page, PAIRS)).toBe(pairs("wp-x"));
});

test("đăng xuất khi mất mạng: cảnh báo, ở lại thì không mất gì, vẫn đăng xuất thì xóa", async ({ page }, info) => {
  await register(page, newName());
  await linked(page);
  await page.goto(`${HOME}account/`);
  await set(page, PAIRS, pairs("wp-x"));
  await page.route(`${API}/**`, (r) => r.abort());
  const logout = page.getByRole("button", { name: "Đăng xuất", exact: true });
  await logout.click();
  await expect(page.locator("[data-logout-error]")).toContainText("chưa gửi được");
  await page.screenshot({ path: info.outputPath("logout.png") });
  await page.getByRole("button", { name: "Ở lại" }).click();
  expect(await get(page, PAIRS)).toBe(pairs("wp-x"));
  await logout.click();
  await page.getByRole("button", { name: "Vẫn đăng xuất" }).click();
  await expect(page).toHaveURL(`${HOME}login/`);
  expect(await get(page, PAIRS)).toBeNull();
});

test("tab game đang mở: nhận sao của máy khác, ghi tiếp không đè; đăng xuất ở tab khác thì không ghi lại", async ({ page: a }) => {
  const name = newName();
  await register(a, name);
  await linked(a);
  const rail = (stars: Record<string, number>): string => JSON.stringify({ v: 1, stars, best: {}, music: true, sfx: true, speakHit: true, unlockAll: false, speed: "vua" });
  const starsOf = async (p: Page): Promise<unknown> => JSON.parse((await get(p, RAIL)) ?? "{}").stars;
  const game = await a.context().newPage();
  await attach(game, API);
  await game.goto(`${HOME}chia-the/duong-ray/?3d=0`);
  await expect(game.locator('[data-screen="setup"]')).toBeVisible();

  const b = await secondDevice(a, name);
  await linked(b);
  await set(b, RAIL, rail({ "dong-tu-te-chia": 3 }));
  await syncNow(b);
  await syncNow(a); // tab kia của máy A tải về
  await expect.poll(() => starsOf(game)).toEqual({ "dong-tu-te-chia": 3 });
  await game.locator('input[name="rail-speed"][value="cham"]').check({ force: true });
  expect(JSON.parse((await get(game, RAIL))!)).toMatchObject({ speed: "cham", stars: { "dong-tu-te-chia": 3 } });

  await a.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(a).toHaveURL(`${HOME}login/`);
  await expect(game.locator("[data-account-label]")).toHaveText("Đăng nhập");
  await expect(game.locator('[data-screen="setup"]')).toBeVisible();
  expect(await starsOf(game)).toBeUndefined();
});

test("bản web cũ hơn dữ liệu trên BE → báo tải lại, không ghi gì", async ({ page }) => {
  await register(page, newName());
  await linked(page);
  await set(page, PAIRS, pairs("wp-x"));
  await longAgo(page);
  let puts = 0;
  await page.route(`${API}/v1/sync**`, (r) => {
    if (r.request().method() === "PUT") puts++;
    return r.fulfill({ status: 200, headers: { "access-control-allow-origin": HOME.slice(0, -1) }, json: { ok: true, rev: 9, writeId: "x", schema: 999, data: "1j.e30" } });
  });
  await page.goto(HOME);
  await expect(page.locator("[data-sync-outdated]")).toContainText("Trang có bản mới");
  expect(await get(page, PAIRS)).toBe(pairs("wp-x"));
  expect(puts).toBe(0);
});

test("hai tab cùng mở không gửi vòng lặp; không đổi gì thì chỉ hỏi, không gửi", async ({ page }) => {
  await register(page, newName());
  await linked(page);
  const second = await page.context().newPage();
  await attach(second, API);
  let puts = 0;
  for (const p of [page, second]) p.on("request", (r) => void (r.method() === "PUT" && puts++));
  await set(page, PAIRS, pairs("wp-x"));
  await longAgo(page);
  await Promise.all([page.goto(HOME), second.goto(HOME)]);
  await expect.poll(() => puts).toBe(1);
  for (let i = 0; i < 3; i++) {
    await longAgo(page);
    await Promise.all([page.goto(HOME), second.goto(HOME)]);
  }
  await page.waitForTimeout(1000);
  expect(puts).toBe(1);
});
