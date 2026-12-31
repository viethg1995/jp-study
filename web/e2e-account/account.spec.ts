import { API, expect, login, newName, PASSWORD, register, storedAuth, test } from "./fixtures";

const HOME = "http://localhost:4410/";
const PAGES = ["register/", "login/", "recover/"];

test("đăng ký → đăng xuất → đăng nhập: không đụng tiến độ học", async ({ page }) => {
  const name = newName();
  await page.goto("");
  await page.evaluate(() => localStorage.setItem("jp:pairs:learned", '{"v":1,"items":["wp-otto-tsuma"]}'));
  await register(page, name);
  const link = page.locator("[data-account-link]");
  await expect(link).toHaveAttribute("href", "/account/");
  await expect(link.locator("[data-account-label]")).toHaveText("Mèo Mun");

  await page.goto("account/");
  await expect(page.locator("[data-username]")).toHaveText(name);
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(`${HOME}login/`);
  expect(await storedAuth(page)).toBeNull();
  await expect(link).toHaveAttribute("aria-current", "page");

  await login(page, ` ${name.toUpperCase()} `, PASSWORD);
  await expect(page).toHaveURL(HOME);
  expect(await storedAuth(page)).toContain(name);
  expect(await page.evaluate(() => localStorage.getItem("jp:pairs:learned"))).toContain("wp-otto-tsuma");
});

test("BE không nhận mật khẩu gốc, biệt danh hiện dạng chữ thường", async ({ page }) => {
  const bodies: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith(API) && r.method() === "POST") bodies.push(r.postData() ?? "");
  });
  await register(page, newName(), "<b>a</b>");
  expect(bodies.length).toBe(1);
  expect(bodies[0]).not.toContain(PASSWORD);
  await expect(page.locator("[data-account-label]")).toHaveText("<b>a</b>");
});

test("sai mật khẩu và tên không tồn tại báo giống nhau; bấm nhanh hai lần chỉ gửi một", async ({ page }) => {
  const name = newName();
  await register(page, name);
  await page.evaluate(() => localStorage.removeItem("jp:auth"));
  let posts = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/login") && r.method() === "POST") posts++;
  });
  await login(page, name, "sai mật khẩu 1");
  await page.locator("#l-password").press("Enter");
  const error = page.locator("[data-form-error]");
  await expect(error).toHaveText("Tên đăng nhập hoặc mật khẩu chưa đúng.");
  expect(posts).toBe(1);
  await login(page, newName(), PASSWORD);
  await expect(error).toHaveText("Tên đăng nhập hoặc mật khẩu chưa đúng.");
  await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeEnabled();
});

test("đăng ký: báo lỗi từng ô, con trỏ về ô sai đầu tiên, tên đã có người dùng", async ({ page }) => {
  const name = newName();
  await register(page, name);
  await page.evaluate(() => localStorage.removeItem("jp:auth"));
  await page.goto("register/");
  await page.locator("#r-username").fill("a b");
  await page.locator("#r-password").fill("12345678");
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.locator("#r-username")).toBeFocused();
  await expect(page.locator("#r-username")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#r-password-error")).toContainText("quá dễ đoán");
  await expect(page.locator("#r-nickname-error")).toBeVisible();

  await page.locator("#r-username").fill(name);
  await page.locator("#r-password").fill(PASSWORD);
  await page.locator("#r-nickname").fill("Khác");
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.locator("#r-username-error")).toContainText("đã có người dùng");
  await expect(page.locator("#r-password-error")).toBeHidden();
  await expect(page.locator("#r-nickname")).toHaveValue("Khác");
});

test("quên mật khẩu: mã đúng đổi được mật khẩu, mã cũ hết dùng, phiên cũ hết hạn", async ({ page }) => {
  const name = newName();
  const code = await register(page, name);
  const oldAuth = (await storedAuth(page))!;
  await page.evaluate(() => localStorage.removeItem("jp:auth"));
  const recover = async (): Promise<void> => {
    await page.goto("recover/");
    await page.locator("#c-username").fill(name);
    await page.locator("#c-code").fill(code.toLowerCase().replaceAll("-", " "));
    await page.locator("#c-password").fill("mật khẩu mới 77");
    await page.getByRole("button", { name: "Đặt mật khẩu mới" }).click();
  };
  await recover();
  await expect(page.locator("[data-code]")).toHaveText(/-/);
  expect(await page.locator("[data-code]").innerText()).not.toBe(code);
  await page.getByRole("button", { name: "Tôi đã lưu mã" }).click();
  await expect(page).toHaveURL(HOME);
  await page.evaluate(() => localStorage.removeItem("jp:auth"));
  await recover();
  await expect(page.locator("[data-form-error]")).toHaveText("Tên đăng nhập hoặc mã khôi phục chưa đúng.");

  // Máy khác còn token cũ, đã quá một ngày chưa hỏi lại BE → tự thoát khi mở trang
  await page.evaluate((a) => localStorage.setItem("jp:auth", JSON.stringify({ ...JSON.parse(a), checked: 0 })), oldAuth);
  await page.goto("");
  await expect(page.locator("[data-account-link]")).toHaveAttribute("href", "/login/");
  expect(await storedAuth(page)).toBeNull();
});

test("tài khoản: đổi mật khẩu, tạo mã mới, đăng xuất mọi máy", async ({ page }) => {
  const name = newName();
  await register(page, name);
  await page.goto("account/");
  await page.locator("#a-old").fill("sai mật khẩu 1");
  await page.locator("#a-new").fill("mật khẩu mới 77");
  const change = page.getByRole("button", { name: "Đổi mật khẩu" });
  await change.click();
  await expect(page.locator('[data-form="password"] [data-form-error]')).toHaveText("Mật khẩu hiện tại chưa đúng.");
  await page.locator("#a-old").fill(PASSWORD);
  await change.click();
  await expect(page.locator("[data-password-done]")).toHaveText("Đã đổi mật khẩu.");
  await expect(page.locator("#a-new")).toHaveValue("");

  await page.locator("#a-code-pw").fill("mật khẩu mới 77");
  await page.getByRole("button", { name: "Tạo mã khôi phục mới" }).click();
  await expect(page.locator("[data-code]")).toHaveText(/-/);
  await page.getByRole("button", { name: "Tôi đã lưu mã" }).click();
  await expect(page.locator("[data-code-panel]")).toBeHidden();

  await page.getByRole("button", { name: "Đăng xuất mọi máy" }).click();
  await expect(page).toHaveURL(`${HOME}login/`);
  await login(page, name, "mật khẩu mới 77");
  await expect(page).toHaveURL(HOME);
});

test("chuyển trang theo trạng thái: chưa đăng nhập, đã đăng nhập, thoát ở tab khác", async ({ page, context }) => {
  await page.goto("account/");
  await expect(page).toHaveURL(`${HOME}login/`);
  await register(page, newName());
  await page.goto("login/");
  await expect(page).toHaveURL(`${HOME}account/`);
  const other = await context.newPage();
  await other.goto(`${HOME}robots.txt`);
  await other.evaluate(() => localStorage.removeItem("jp:auth"));
  await expect(page).toHaveURL(`${HOME}login/`);
});

test("nút Hiện / Ẩn mật khẩu", async ({ page }) => {
  await page.goto("login/");
  const input = page.locator("#l-password");
  await page.getByRole("button", { name: "Hiện" }).click();
  await expect(input).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ẩn" }).click();
  await expect(input).toHaveAttribute("type", "password");
});

for (const scheme of ["light", "dark"] as const)
  test(`giao diện ${scheme}: không cuộn ngang, một h1, chụp ảnh`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: scheme });
    const shot = async (name: string): Promise<void> => {
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(sw, name).toBeLessThanOrEqual(cw!);
      await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
    };
    for (const p of PAGES) {
      await page.goto(p);
      await expect(page.locator("[data-open]")).toBeVisible();
      await expect(page.locator("h1")).toHaveCount(1);
      if (p === "register/") await page.getByRole("button", { name: "Tạo tài khoản" }).click();
      await shot(p.slice(0, -1));
    }
    await page.goto("register/");
    await page.locator("#r-username").fill(newName());
    await page.locator("#r-password").fill(PASSWORD);
    await page.locator("#r-nickname").fill("Mèo Mun");
    await page.getByRole("button", { name: "Tạo tài khoản" }).click();
    await expect(page.locator("[data-code]")).toHaveText(/-/);
    await shot("code");
    await page.goto("account/");
    await shot("account");
  });

test.describe("BE không kết nối được", () => {
  test.use({ api: "http://localhost:1" });
  test("báo lỗi mạng, giữ chữ đã nhập; trang học vẫn chạy", async ({ page }) => {
    await login(page, "mai", PASSWORD);
    await expect(page.locator("[data-form-error]")).toHaveText("Chưa kết nối được. Kiểm tra mạng rồi thử lại.");
    await expect(page.locator("#l-password")).toHaveValue(PASSWORD);
    await page.goto("vocabulary/1/");
    await expect(page.locator("h1")).toBeVisible();
  });
});

test.describe("site chưa mở tài khoản", () => {
  test.use({ api: null });
  test("không có mục tài khoản, trang báo chưa mở", async ({ page }) => {
    for (const p of [...PAGES, "account/"]) {
      await page.goto(p);
      await expect(page.locator("[data-closed]")).toBeVisible();
      await expect(page.locator("[data-open]")).toBeHidden();
      await expect(page.locator("[data-account-link]")).toBeHidden();
    }
  });
});

test.describe("tắt JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("form không gửi được, mật khẩu không lên URL", async ({ page }) => {
    await page.goto("login/");
    await expect(page.locator("noscript p")).toBeVisible(); // getByText bỏ qua noscript
    await expect(page.locator("form[data-form]")).toHaveAttribute("method", "post");
    await expect(page.locator("form[data-form] [type=submit]")).toBeDisabled();
  });
});
