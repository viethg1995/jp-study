// Fixture e2e tài khoản: chặn mạng ngoài, fail khi trang có lỗi JS, bật tài khoản bằng cách chèn <html data-api>
// (bản build thường không có PUBLIC_API_URL). `test.use({ api: null })` = site chưa mở tài khoản.
import { test as base, expect, type Page } from "@playwright/test";

export const WEB_PORT = 4410; // phải nằm trong ALLOWED_ORIGINS của api/wrangler.jsonc
export const API_PORT = 8788;
export const API = `http://localhost:${API_PORT}`;

/** Chặn mạng ngoài, chèn địa chỉ BE vào HTML. Trang test tự mở thêm (máy thứ hai, tab thứ hai) phải gọi hàm này. */
export async function attach(page: Page, api: string | null): Promise<void> {
  await page.route(/^https?:\/\/(?!localhost[:/])/, (r) =>
    r.request().resourceType() === "stylesheet" ? r.fulfill({ status: 200, contentType: "text/css", body: "" }) : r.abort(),
  );
  await page.route(`http://localhost:${WEB_PORT}/**`, async (r) => {
    if (api === null || r.request().resourceType() !== "document") return r.continue();
    const res = await r.fetch();
    await r.fulfill({ response: res, body: (await res.text()).replace("<html ", `<html data-api="${api}" `) });
  });
}

export const test = base.extend<{ api: string | null; guard: void }>({
  api: [API, { option: true }],
  guard: [
    async ({ page, api }, use) => {
      await attach(page, api);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        // Chrome tự in dòng này khi BE trả 4xx (sai mật khẩu…) — đúng như mong đợi
        if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text());
      });
      await use();
      expect(errors, "lỗi JS/console trên trang").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const PASSWORD = "mèo ăn cá rán 9";
export const newName = (): string => `t_${Math.random().toString(36).slice(2, 12)}`;

/** Đăng ký qua giao diện, trả về mã khôi phục; xong đang ở trang chủ, đã đăng nhập. */
export async function register(page: Page, username: string, nickname = "Mèo Mun"): Promise<string> {
  await page.goto("register/");
  await page.locator("#r-username").fill(username);
  await page.locator("#r-password").fill(PASSWORD);
  await page.locator("#r-nickname").fill(nickname);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.locator("[data-code]")).toHaveText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
  const code = await page.locator("[data-code]").innerText();
  await page.getByRole("button", { name: "Tôi đã lưu mã" }).click();
  await expect(page).toHaveURL(`http://localhost:${WEB_PORT}/`);
  return code;
}

export async function login(page: Page, username: string, password: string): Promise<void> {
  await page.goto("login/");
  await page.locator("#l-username").fill(username);
  await page.locator("#l-password").fill(password);
  await page.locator("#l-password").press("Enter");
}

export const storedAuth = (page: Page): Promise<string | null> => page.evaluate(() => localStorage.getItem("jp:auth"));
