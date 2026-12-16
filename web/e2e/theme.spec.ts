// E2E giao diện Sáng / Tối / Theo hệ thống (plan/che-do-toi Q6): dòng "Giao diện" trong popover "Aa", lưu jp:theme,
// script đầu trang gắn <html data-theme="dark"> trước khi vẽ, theo hệ điều hành khi đang mở, trang vui luôn sáng.
// playwright.config ghim colorScheme "light"; test cần hệ điều hành tối tự đổi bằng test.use / emulateMedia.
import { expect, openDock, expectNoHorizontalScroll, presetFontScale, presetTheme, test } from "./fixtures";

// Mặc định giảm chuyển động → đổi giao diện áp ngay, không chờ animation 2s (Q7). Test animation tự bật lại ở cuối file.
test.use({ reducedMotion: "reduce" });

const DARK_CANVAS = "rgb(12, 12, 15)"; // --p-dark-canvas #0c0c0f
const LIGHT_CANVAS = "rgb(248, 248, 251)"; // --p-gray-25 #f8f8fb
const html = (page: import("@playwright/test").Page) => page.locator("html");
const bodyBg = (page: import("@playwright/test").Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
async function openPicker(page: import("@playwright/test").Page) {
  await openDock(page);
  await page.locator("[data-fs-toggle]").click();
  const pop = page.locator("[data-fs-pop]");
  await expect(pop).toBeVisible();
  return pop;
}

test.describe("hệ điều hành tối", () => {
  test.use({ colorScheme: "dark" });

  test("lần đầu vào: theo hệ thống → tối, radio Hệ thống được chọn", async ({ page }) => {
    await page.goto("");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await bodyBg(page)).toBe(DARK_CANVAS);
    const pop = await openPicker(page);
    await expect(pop.locator('input[value="system"]')).toBeChecked();
  });

  test("chọn Sáng thắng hệ điều hành, tải lại vẫn sáng", async ({ page }) => {
    await page.goto("");
    const pop = await openPicker(page);
    await pop.getByText("Sáng", { exact: true }).click();
    await expect(html(page)).not.toHaveAttribute("data-theme", /./);
    await page.reload();
    await expect(html(page)).not.toHaveAttribute("data-theme", /./);
    expect(await bodyBg(page)).toBe(LIGHT_CANVAS);
  });

  test("bộ nhớ trình duyệt bị chặn: vẫn theo hệ thống, chọn tay vẫn áp trong trang, không lỗi JS", async ({ page }) => {
    await page.addInitScript(() => {
      const deny = (): never => {
        throw new DOMException("blocked", "SecurityError");
      };
      Storage.prototype.getItem = deny;
      Storage.prototype.setItem = deny;
    });
    await page.goto("");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    const pop = await openPicker(page);
    await pop.getByText("Sáng", { exact: true }).click();
    await expect(html(page)).not.toHaveAttribute("data-theme", /./);
  });
});

test("lần đầu vào, hệ điều hành sáng → sáng", async ({ page }) => {
  await page.goto("");
  await expect(html(page)).not.toHaveAttribute("data-theme", /./);
  expect(await bodyBg(page)).toBe(LIGHT_CANVAS);
});

test("chọn Tối → áp ngay, lưu jp:theme, tải lại vẫn tối; theme-color theo header", async ({ page }) => {
  await page.goto("vocabulary/1/");
  const pop = await openPicker(page);
  await pop.getByText("Tối", { exact: true }).click();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(pop).toBeVisible(); // chọn xong vẫn mở
  expect(await page.evaluate(() => localStorage.getItem("jp:theme"))).toBe("dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1f1f25");
  await page.reload();
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect((await openPicker(page)).locator('input[value="dark"]')).toBeChecked();
});

test("Theo hệ thống: hệ điều hành đổi sáng/tối khi đang mở → trang đổi theo, không cần tải lại", async ({ page }) => {
  await page.goto("kanji/");
  await expect(html(page)).not.toHaveAttribute("data-theme", /./);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html(page)).not.toHaveAttribute("data-theme", /./);
  // đã chọn Sáng → hệ điều hành tối không ảnh hưởng
  await (await openPicker(page)).getByText("Sáng", { exact: true }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(100);
  await expect(html(page)).not.toHaveAttribute("data-theme", /./);
});

test("không nháy trắng: data-theme và nền tối có ngay khi HTML vừa phân tích xong", async ({ page }) => {
  await presetTheme(page, "dark");
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      (window as unknown as { __dcl: string[] }).__dcl = [
        document.documentElement.dataset.theme ?? "",
        getComputedStyle(document.body).backgroundColor,
      ];
    });
  });
  await page.goto("vocabulary/1/");
  const [theme, bg] = await page.evaluate(() => (window as unknown as { __dcl: string[] }).__dcl);
  expect(theme).toBe("dark");
  expect(bg).toBe(DARK_CANVAS);
});

test("giá trị lưu lạ → theo hệ thống", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jp:theme", "xx"));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
});

for (const path of ["sensei/", "moi-ca-phe/", "lien-he/"]) {
  test(`trang luôn sáng: /${path} bỏ qua lựa chọn Tối, dòng Giao diện bị khóa`, async ({ page }) => {
    await presetTheme(page, "dark");
    await page.goto(path);
    await expect(html(page)).toHaveAttribute("data-theme-lock", "light");
    await expect(html(page)).not.toHaveAttribute("data-theme", /./);
    const pop = await openPicker(page);
    await expect(pop.locator("[data-theme-option]").first()).toBeDisabled();
    await expect(pop.getByText("Trang này luôn hiển thị sáng.")).toBeVisible();
    // sang trang thường → vẫn tối như đã chọn
    await page.goto("kanji/");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });
}

test("đổi giao diện ở tab này → tab khác đổi theo", async ({ page, context }) => {
  await page.goto("");
  const other = await context.newPage();
  await other.goto("kanji/");
  await (await openPicker(page)).getByText("Tối", { exact: true }).click();
  await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
  await other.close();
});

test("Tối × cỡ Đại: popover Hiển thị nằm trọn trong màn hình, trang không cuộn ngang", async ({ page }) => {
  await presetTheme(page, "dark");
  await presetFontScale(page, "l");
  await page.goto("");
  const pop = await openPicker(page);
  const box = await pop.boundingBox();
  const vw = page.viewportSize()!.width;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vw);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  await expectNoHorizontalScroll(page);
});

// Trang tiêu biểu ở chế độ Tối: tải được, không lỗi JS/console (fixture tự kiểm), nền tối thật.
const PAGES = ["", "vocabulary/1/", "vocabulary/n3/1/", "kanji/n5/gt-1/", "kanji/bo-thu/", "vocabulary/quiz/", "luyen-tap/", "chia-the/dong-tu/", "dem-so/", "tu-noi/", "dich/t-01-01/", "chinh-sach-quyen-rieng-tu/"];
for (const path of PAGES) {
  test(`chế độ Tối: /${path}`, async ({ page }) => {
    await presetTheme(page, "dark");
    await page.goto(path);
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await bodyBg(page)).toBe(DARK_CANVAS);
    await expectNoHorizontalScroll(page, path);
  });
}

// ---------------------------------------------------------------- Q7: animation mặt trời / mặt trăng
test.describe("animation đổi giao diện (Q7)", () => {
  test.use({ reducedMotion: "no-preference" });
  const layer = (page: import("@playwright/test").Page) => page.locator(".theme-anim-layer");

  test("bấm Tối: mặt trăng chạy ~2s, khóa tương tác, xong thì tối và mở khóa", async ({ page }) => {
    await page.goto("vocabulary/1/");
    const pop = await openPicker(page);
    const t0 = Date.now();
    await pop.getByText("Tối", { exact: true }).click();
    await expect(layer(page)).toHaveAttribute("data-theme-anim", "moon");
    await expect(pop).toBeHidden(); // popover đóng để không che đường chạy
    expect(await page.locator("main").evaluate((e) => e.closest("[inert]") !== null)).toBe(true);
    // trong lúc chạy: bấm "Aa" / gõ phím không có tác dụng
    const box = (await page.locator("[data-fs-toggle]").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // trúng lớp phủ, không tới nút
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement === null)).toBe(true);
    await expect(pop).toBeHidden();
    await page.waitForTimeout(500);
    await expect(layer(page)).toHaveCount(1); // vẫn đang chạy
    await expect(layer(page)).toHaveCount(0, { timeout: 4000 });
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeGreaterThanOrEqual(1800);
    expect(elapsed).toBeLessThan(3600); // 2s chạy + 0,35s mờ rèm (+ máy bận); chạm mốc dự phòng (3,85s) nghĩa là animation bị treo
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await bodyBg(page)).toBe(DARK_CANVAS);
    expect(await page.evaluate(() => document.querySelectorAll("[inert]").length)).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem("jp:theme"))).toBe("dark");
    // mở khóa: popover mở lại được
    await expect((await openPicker(page)).locator('input[value="dark"]')).toBeChecked();
  });

  test("bấm Sáng khi đang tối: mặt trời chạy, xong thì sáng", async ({ page }) => {
    await presetTheme(page, "dark");
    await page.goto("kanji/");
    await (await openPicker(page)).getByText("Sáng", { exact: true }).click();
    await expect(layer(page)).toHaveAttribute("data-theme-anim", "sun");
    await expect(layer(page)).toHaveCount(0, { timeout: 4000 });
    await expect(html(page)).not.toHaveAttribute("data-theme", /./);
    expect(await bodyBg(page)).toBe(LIGHT_CANVAS);
  });

  test("Hệ thống khi đang Tối, hệ điều hành sáng → mặt trời chạy", async ({ page }) => {
    await presetTheme(page, "dark");
    await page.goto("");
    await (await openPicker(page)).getByText("Hệ thống", { exact: true }).click();
    await expect(layer(page)).toHaveAttribute("data-theme-anim", "sun");
    await expect(layer(page)).toHaveCount(0, { timeout: 4000 });
    await expect(html(page)).not.toHaveAttribute("data-theme", /./);
  });

  // Rèm bám đúng hình mọi lúc, kể cả khi luồng chính bị chiếm (extension, DevTools…). User báo 2026-12-10: bản
  // clip-path cũ để rèm tụt sau mặt trăng. Đọc vị trí rèm + hình trong cùng một lần evaluate → cùng thời điểm animation.
  for (const [label, kind] of [
    ["Tối", "moon"],
    ["Sáng", "sun"],
  ] as const) {
    test(`rèm có khung cảnh và luôn bám ${kind === "moon" ? "mặt trăng" : "mặt trời"}, kể cả khi trang bận`, async ({ page }) => {
      if (kind === "sun") await presetTheme(page, "dark");
      await page.goto("vocabulary/1/");
      const pop = await openPicker(page);
      // giả lập trang bận: từ lúc bấm, cứ 120ms chiếm luồng chính 90ms, trong 1,2s
      await page.evaluate(() => {
        document.addEventListener(
          "change",
          (e) => {
            if (!(e.target as Element).matches("[data-theme-option]")) return;
            const iv = setInterval(() => {
              const t = performance.now();
              while (performance.now() - t < 90);
            }, 120);
            setTimeout(() => clearInterval(iv), 1200);
          },
          true,
        );
      });
      const t0 = Date.now();
      await pop.getByText(label, { exact: true }).click();
      await expect(layer(page)).toHaveAttribute("data-theme-anim", kind);
      // rèm có khung cảnh (phương án B): sao / mây + núi Phú Sĩ + sóng 青海波 + quầng sáng mép rèm
      const scene = page.locator(".theme-curtain");
      await expect(scene.locator(kind === "moon" ? ".theme-star" : ".theme-cloud")).toHaveCount(kind === "moon" ? 40 : 6);
      await expect(scene.locator(".theme-waves")).toHaveCount(1);
      await expect(scene.locator(".theme-fuji svg")).toHaveCount(1);
      await expect(scene.locator(".theme-edge-glow")).toHaveCount(1);
      const samples: number[] = [];
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(220);
        const d = await page.evaluate((k) => {
          const veil = document.querySelector(".theme-curtain")?.getBoundingClientRect();
          const orb = document.querySelector(".theme-orb")?.getBoundingClientRect();
          if (!veil || !orb) return null;
          // moon: mép phải rèm = mép trước (phải) của trăng; sun: mép trái rèm = tâm mặt trời
          return k === "moon" ? veil.right - orb.right : veil.left - (orb.left + orb.width / 2);
        }, kind);
        if (d !== null) samples.push(Math.abs(d));
      }
      expect(samples.length).toBeGreaterThan(3);
      for (const d of samples) expect(d).toBeLessThan(2);
      await expect(layer(page)).toHaveCount(0, { timeout: 5000 });
      expect(Date.now() - t0).toBeGreaterThanOrEqual(1800);
      if (kind === "moon") await expect(html(page)).toHaveAttribute("data-theme", "dark");
      else await expect(html(page)).not.toHaveAttribute("data-theme", /./);
      expect(await page.evaluate(() => document.querySelectorAll("[inert]").length)).toBe(0);
    });
  }

  test("chế độ không đổi (Sáng khi đang sáng) → không chạy, chỉ lưu lựa chọn", async ({ page }) => {
    await page.goto("");
    await (await openPicker(page)).getByText("Sáng", { exact: true }).click();
    await page.waitForTimeout(300);
    await expect(layer(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("jp:theme"))).toBe("light");
  });

  test("hệ điều hành tự đổi khi đang mở → đổi ngay, không chạy animation", async ({ page }) => {
    await page.goto("");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expect(layer(page)).toHaveCount(0);
  });
});
