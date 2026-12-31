import { API, expect, login, newName, PASSWORD, register, storedAuth, test } from "./fixtures";

const HOME = "http://localhost:4410/";
const PAGES = ["register/", "login/", "recover/"];

test("đăng ký → gộp tiến độ có sẵn → đăng xuất → đăng nhập: tiến độ trở lại", async ({ page }) => {
  const name = newName();
  await page.goto("");
  await page.evaluate(() => localStorage.setItem("jp:pairs:learned", '{"v":1,"items":["wp-otto-tsuma"]}'));
  await register(page, name);
  await page.getByRole("button", { name: "Gộp", exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("jp:sync"))).not.toBeNull();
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
  await expect.poll(() => page.evaluate(() => localStorage.getItem("jp:pairs:learned"))).toContain("wp-otto-tsuma");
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

test("hồ sơ: sửa, lưu, tải lại còn nguyên, menu đổi theo; chỉ gửi ô đã sửa", async ({ page }) => {
  await register(page, newName());
  await page.goto("account/");
  await expect(page.locator("#a-nickname")).toHaveValue("Mèo Mun");
  await expect(page.locator('[name="avatar"]:checked')).toHaveCount(1);
  const patches: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "PATCH") patches.push(r.postData() ?? "");
  });
  const save = page.getByRole("button", { name: "Lưu hồ sơ" });
  await page.locator("#a-nickname").fill("Quản trị viên");
  await save.click();
  await expect(page.locator("#a-nickname-error")).toBeVisible();
  await page.locator("#a-nickname").fill("  <i>Mun</i> ");
  await page.locator("#a-ja").fill("グエン・マイ");
  await page.locator('label:has([name="avatar"][value="a04"])').click();
  await page.keyboard.press("ArrowRight"); // bàn phím: Thỏ → Gấu trúc
  await page.locator('[data-form="profile"] [name="isPublic"]').check();
  await save.click();
  await expect(page.locator("[data-profile-done]")).toHaveText("Đã lưu.");
  await save.click();
  await expect(page.locator("[data-profile-done]")).toHaveText("Đã lưu.");
  expect(patches.map((p) => Object.keys(JSON.parse(p)).sort())).toEqual([["avatar", "isPublic", "nameJa", "nickname"]]);

  await page.reload();
  await expect(page.locator("#a-nickname")).toHaveValue("<i>Mun</i>");
  await expect(page.locator("#a-full")).toHaveValue("");
  await expect(page.locator("#a-ja")).toHaveValue("グエン・マイ");
  await expect(page.getByRole("radio", { name: "Gấu trúc" })).toBeChecked();
  await expect(page.locator('[data-form="profile"] [name="isPublic"]')).toBeChecked();
  await expect(page.locator("[data-account-label]")).toHaveText("<i>Mun</i>");
  await expect(page.locator("[data-account-glyph] use")).toHaveAttribute("href", "/avatars.svg#a05");
});

test("hồ sơ đổi ở máy khác: trang mở sau thấy ngay, không đè ô đang sửa", async ({ page, request }) => {
  await register(page, newName());
  const { token } = JSON.parse((await storedAuth(page))!) as { token: string };
  const res = await request.patch(`${API}/v1/me`, { headers: { origin: HOME.slice(0, -1), authorization: `Bearer ${token}` }, data: { nickname: "Máy Khác", fullName: "Mai" } });
  expect(res.ok()).toBe(true);
  await page.route(`${API}/v1/me`, async (r) => {
    if (r.request().method() === "GET") await new Promise((done) => setTimeout(done, 800));
    await r.continue();
  });
  await page.goto("account/");
  await page.locator("#a-nickname").fill("Đang sửa");
  await expect(page.locator("#a-full")).toHaveValue("Mai");
  await expect(page.locator("#a-nickname")).toHaveValue("Đang sửa");
});

test("xóa tài khoản: phải xác nhận và đúng mật khẩu; tiến độ trên máy còn; không đăng nhập lại được", async ({ page }) => {
  const name = newName();
  await register(page, name);
  await page.evaluate(() => localStorage.setItem("jp:last-lesson", "vocabulary/3"));
  await page.goto("account/");
  await page.locator("summary", { hasText: "Xóa tài khoản" }).click();
  const button = page.getByRole("button", { name: "Xóa vĩnh viễn" });
  await page.locator("#a-del-pw").fill("sai mật khẩu 1");
  await button.click();
  await expect(page.locator("#a-confirm-error")).toBeVisible();
  await page.locator('[name="confirm"]').check();
  await button.click();
  await expect(page.locator('[data-form="remove"] [data-form-error]')).toHaveText("Mật khẩu hiện tại chưa đúng.");
  await page.locator("#a-del-pw").fill(PASSWORD);
  await button.click();
  await expect(page.getByText("Đã xóa tài khoản.")).toBeVisible();
  await expect(page.locator("[data-open]")).toBeHidden();
  await expect(page).toHaveURL(`${HOME}account/`);
  expect(await storedAuth(page)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("jp:last-lesson"))).toBe("vocabulary/3");
  await login(page, name, PASSWORD);
  await expect(page.locator("[data-form-error]")).toHaveText("Tên đăng nhập hoặc mật khẩu chưa đúng.");
});

test("con mắt trong ô mật khẩu: mặc định ẩn, bấm để hiện, bấm lại để ẩn", async ({ page }) => {
  await page.goto("login/");
  const input = page.locator("#l-password");
  const slash = page.locator("[data-reveal] path").last();
  await expect(input).toHaveAttribute("type", "password");
  await expect(slash).toBeVisible();
  await page.getByRole("button", { name: "Hiện mật khẩu" }).click();
  await expect(input).toHaveAttribute("type", "text");
  await expect(slash).toBeHidden();
  await page.getByRole("button", { name: "Ẩn mật khẩu" }).click();
  await expect(input).toHaveAttribute("type", "password");
  await expect(slash).toBeVisible();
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
    await page.locator("summary", { hasText: "Xóa tài khoản" }).click();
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
