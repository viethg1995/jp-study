// Dòng mời tạo tài khoản (plan/tai-khoan Q5): trang chủ và tổng kết quiz; câu đồng ý ở trang đăng ký.
import { finishRound, startQuiz } from "../e2e/fixtures";
import { expect, newName, register, test } from "./fixtures";

const BOX = "[data-account-invite]";

test("trang chủ: hiện khi chưa đăng nhập, dẫn tới đăng ký; đăng nhập rồi thì ẩn", async ({ page }) => {
  await page.goto("");
  await page.locator(BOX).getByRole("link", { name: "Tạo tài khoản để giữ tiến độ trên mọi máy" }).click();
  await expect(page.locator("h1")).toHaveText("Đăng ký");
  await expect(page.locator("form a[href$='/chinh-sach-quyen-rieng-tu/#tai-khoan']")).toBeVisible();
  await register(page, newName());
  await expect(page.locator("[data-account-link]")).toBeVisible();
  await expect(page.locator(BOX)).toBeHidden();
});

test("tổng kết quiz: hiện sau khi làm xong; đóng thì không hiện lại ở đâu nữa", async ({ page }) => {
  await page.goto("dem-so/quiz/");
  await startQuiz(page);
  await expect(page.locator(BOX)).toBeHidden();
  await finishRound(page);
  await expect(page.locator(BOX)).toBeVisible();
  await page.getByRole("button", { name: "Đóng lời mời tạo tài khoản" }).click();
  await expect(page.locator(BOX)).toBeHidden();
  await page.goto("");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(BOX)).toBeHidden();
});

test.describe("site chưa mở tài khoản", () => {
  test.use({ api: null });
  test("không mời", async ({ page }) => {
    await page.goto("");
    await expect(page.locator("[data-greeting]")).toBeVisible();
    await expect(page.locator(BOX)).toBeHidden();
  });
});
