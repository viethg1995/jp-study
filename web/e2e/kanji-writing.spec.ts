// E2E luyện viết (plan/luyen-viet): trang chữ /kanji/字/ — nút "✍ Luyện viết" ở khối Cách viết mở modal thẻ 2 mặt
// (mặt viết không lộ chữ, mặt sau = cách viết), vẽ từng nét bằng chuột (pointer events), chấm đúng / sai thứ tự /
// ngược chiều, gợi ý, viết lại, đóng modal (✕ / Esc / bấm ngoài) giữ tiến độ; ảnh nhắc (gợi ý ≥ 4 lần hoặc sai ≥ 3 lần);
// in giấy luyện (window.print bị thay bằng hàm rỗng); link ghi công ở chân trang;
// luyện viết cả bài /kanji/<cấp>/<gt|tv>-<bài>/luyen-viet/ (Q4–Q5, Q7).
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Toạ độ màn hình dọc theo nét thứ `i` của chữ đang luyện (path chuẩn ẩn trong .wp-ghost, đo bằng path tạm). */
async function strokePoints(card: Locator, i: number, reverse = false): Promise<[number, number][]> {
  const pts = await card.locator("[data-wp-pad]").evaluate(
    (svg, idx) => {
      const pad = svg as SVGSVGElement;
      const src = pad.querySelectorAll<SVGPathElement>(".wp-ghost path")[idx]!;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", src.getAttribute("d")!);
      path.setAttribute("visibility", "hidden");
      pad.append(path);
      const m = pad.getScreenCTM()!;
      const len = path.getTotalLength();
      const out: [number, number][] = [];
      for (let k = 0; k <= 20; k++) {
        const p = path.getPointAtLength((len * k) / 20);
        const s = new DOMPoint(p.x, p.y).matrixTransform(m);
        out.push([s.x, s.y]);
      }
      path.remove();
      return out;
    },
    i,
  );
  return reverse ? pts.reverse() : pts;
}

async function draw(page: Page, pts: [number, number][]): Promise<void> {
  await page.mouse.move(pts[0]![0], pts[0]![1]);
  await page.mouse.down();
  for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y, { steps: 2 });
  await page.mouse.up();
}

/** Mở modal luyện viết trên trang chữ, trả về thẻ [data-wf]. */
async function openModal(page: Page, char: string): Promise<Locator> {
  await page.goto(`kanji/${char}/`);
  await page.getByRole("button", { name: "✍ Luyện viết" }).click();
  const dialog = page.locator("dialog[data-wm]");
  await expect(dialog).toBeVisible();
  return dialog.locator("[data-wf]");
}

test.describe("/kanji/字/: modal luyện viết", () => {
  test("trang chữ không còn khối luyện viết; mặt viết không lộ chữ, chỉ có Hán-Việt · nghĩa · số nét", async ({ page }) => {
    await page.goto("kanji/日/");
    await expect(page.locator("[data-wf]")).toHaveCount(1); // chỉ thẻ trong modal
    await expect(page.locator("dialog[data-wm] [data-wf]")).toHaveCount(1);
    await expect(page.locator("dialog[data-wm]")).toBeHidden();
    const card = await openModal(page, "日");
    await expect(card.locator("[data-wf-prompt]")).toHaveText(/NHẬT · .+ · 4 nét/);
    await expect(card.locator(".wf-front")).not.toContainText("日");
    await expect(card.locator(".wp-ghost")).toBeHidden();
    await expect(card.getByText("Chữ mờ")).toHaveCount(0);
    await expect(card.locator(".wf-back")).toHaveAttribute("aria-hidden", "true");
  });

  test("口: viết đủ 3 nét → hoàn thành; đóng (Esc) mở lại giữ tiến độ; Viết lại → về nét 1", async ({ page }) => {
    const card = await openModal(page, "口");
    for (let i = 0; i < 3; i++) {
      await draw(page, await strokePoints(card, i));
      await expect(card).toHaveAttribute("data-wp-index", String(i + 1));
    }
    await expect(card).toHaveAttribute("data-wp-state", "done");
    await expect(card).toHaveAttribute("data-wp-mistakes", "0");
    await expect(card.locator("[data-wp-status]")).toContainText("Hoàn thành");

    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[data-wm]")).toBeHidden();
    await page.getByRole("button", { name: "✍ Luyện viết" }).click();
    await expect(card).toHaveAttribute("data-wp-state", "done");
    await expect(card.locator(".wp-done path")).toHaveCount(3);

    await card.getByRole("button", { name: "↻ Viết lại" }).click();
    await expect(card).toHaveAttribute("data-wp-index", "0");
    await expect(card.locator(".wp-done path")).toHaveCount(0);
  });

  test("三: viết nét 3 trước → sai thứ tự; ngược chiều → báo; sai 3 lần → tự gợi ý", async ({ page }) => {
    const card = await openModal(page, "三");
    const status = card.locator("[data-wp-status]");
    await draw(page, await strokePoints(card, 2));
    await expect(status).toContainText("Sai thứ tự nét");
    await expect(card).toHaveAttribute("data-wp-mistakes", "1");
    await draw(page, await strokePoints(card, 0, true));
    await expect(status).toContainText("ngược chiều");
    await expect(card.locator(".wp-hint")).not.toHaveClass(/is-on/);
    await draw(page, await strokePoints(card, 2));
    await expect(card.locator(".wp-hint")).toHaveClass(/is-on/);
    await expect(card.locator("[data-wp-nag]")).toBeVisible(); // sai đủ 3 lần trong chữ
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[data-wm]")).toBeVisible();
    await draw(page, await strokePoints(card, 0));
    await expect(card).toHaveAttribute("data-wp-index", "1");
  });

  test("lật sang mặt cách viết (hình động + từng nét màu) rồi quay lại; ✕ và bấm ngoài đóng modal", async ({ page }) => {
    const card = await openModal(page, "日");
    await card.getByRole("button", { name: "⇄ Xem cách viết" }).click();
    await expect(card).toHaveAttribute("data-wf-face", "ref");
    await expect(card.locator("[data-wf-anim] .wf-anim-ink path")).toHaveCount(4);
    await expect(card.locator("[data-wf-color] text")).toHaveText(["1", "2", "3", "4"]);
    await card.getByRole("button", { name: "⇄ Quay lại viết" }).click();
    await expect(card).toHaveAttribute("data-wf-face", "write");

    await page.getByRole("button", { name: "Đóng" }).click();
    await expect(page.locator("dialog[data-wm]")).toBeHidden();
    if (page.viewportSize()!.width > 640) {
      // Modal toàn màn hình trên điện thoại → không có vùng ngoài để bấm
      await page.getByRole("button", { name: "✍ Luyện viết" }).click();
      await page.mouse.click(5, 5);
      await expect(page.locator("dialog[data-wm]")).toBeHidden();
    }
  });
});

test.describe("ảnh nhắc: gợi ý ≥ 4 lần, viết sai ≥ 3 lần, Xem cách viết ≥ 4 lần / chữ (Q6–Q9)", () => {
  test("gợi ý: lần 1–3 chưa hiện, lần 4 hiện rồi mờ hẳn, lần 5 vẫn hiện; Viết lại → đếm lại", async ({ page }) => {
    const card = await openModal(page, "日");
    const nag = card.locator("[data-wp-nag]");
    const hint = card.getByRole("button", { name: "Gợi ý nét" });
    for (let k = 0; k < 3; k++) await hint.click();
    await expect(nag).toBeHidden();
    await hint.click();
    await expect(nag).toHaveClass(/is-on/);
    // Toàn màn hình: phủ kín viewport, đè lên modal
    const vp = page.viewportSize()!;
    const box = (await nag.boundingBox())!;
    expect(Math.round(box.width)).toBe(vp.width);
    expect(Math.round(box.height)).toBe(vp.height);
    await expect(nag).toBeVisible();
    await expect(nag).toContainText("Nhớ người yêu cũ thì giỏi lắm! Chữ thì không nhớ");
    await expect(nag.locator("img")).toHaveJSProperty("complete", true);
    await expect(nag).not.toHaveClass(/is-on/, { timeout: 9_000 }); // hiện 5,5 giây
    await expect(nag).toBeHidden();
    await hint.click();
    await expect(nag).toHaveClass(/is-on/);
    await page.keyboard.press("Escape");
    await card.getByRole("button", { name: "↻ Viết lại" }).click();
    await hint.click();
    await expect(nag).not.toHaveClass(/is-on/);
  });

  test("viết sai: tổng 3 lần sai trong chữ (khác nét cũng cộng) → hiện ảnh; lần sai sau vẫn hiện", async ({ page }) => {
    const card = await openModal(page, "三");
    const nag = card.locator("[data-wp-nag]");
    await draw(page, await strokePoints(card, 2)); // sai 1: sai thứ tự
    await draw(page, await strokePoints(card, 0)); // đúng nét 1
    await draw(page, await strokePoints(card, 1, true)); // sai 2: ngược chiều
    await expect(card).toHaveAttribute("data-wp-mistakes", "2");
    await expect(nag).not.toHaveClass(/is-on/);
    await draw(page, await strokePoints(card, 2)); // sai 3
    await expect(card).toHaveAttribute("data-wp-mistakes", "3");
    await expect(nag).toHaveClass(/is-on/);
    await page.keyboard.press("Escape"); // Esc chỉ tắt ảnh, không đóng modal
    await expect(nag).toBeHidden();
    await expect(page.locator("dialog[data-wm]")).toBeVisible();
    await card.getByRole("button", { name: "↻ Viết lại" }).click();
    await expect(nag).not.toHaveClass(/is-on/);
    await draw(page, await strokePoints(card, 2));
    await expect(nag).not.toHaveClass(/is-on/);
  });

  test("Xem cách viết: lần 1–3 lật thẻ; từ lần 4 không lật mà hiện ảnh; Viết lại → đếm lại", async ({ page }) => {
    const card = await openModal(page, "日");
    const nag = card.locator("[data-wp-nag]");
    const peek = card.getByRole("button", { name: "⇄ Xem cách viết" });
    for (let k = 1; k <= 3; k++) {
      await peek.click();
      await expect(card).toHaveAttribute("data-wf-face", "ref");
      await card.getByRole("button", { name: "⇄ Quay lại viết" }).click();
      await expect(card).toHaveAttribute("data-wf-face", "write");
    }
    await expect(nag).not.toHaveClass(/is-on/);
    await peek.click();
    await expect(card).toHaveAttribute("data-wf-face", "write");
    await expect(nag).toHaveClass(/is-on/);
    await expect(nag).toBeVisible();
    await nag.click(); // chạm để tắt
    await expect(nag).toBeHidden();

    await card.getByRole("button", { name: "↻ Viết lại" }).click();
    await peek.click();
    await expect(card).toHaveAttribute("data-wf-face", "ref");
  });

  test("Xem cách viết: viết xong cả chữ thì lật thoải mái", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // lật tức thì → đo toạ độ nét không dính lúc thẻ đang xoay
    const card = await openModal(page, "口");
    const peek = card.getByRole("button", { name: "⇄ Xem cách viết" });
    for (let k = 1; k <= 3; k++) {
      await peek.click();
      await card.getByRole("button", { name: "⇄ Quay lại viết" }).click();
    }
    for (let i = 0; i < 3; i++) await draw(page, await strokePoints(card, i));
    await expect(card).toHaveAttribute("data-wp-state", "done");
    for (let k = 0; k < 2; k++) {
      await peek.click();
      await expect(card).toHaveAttribute("data-wf-face", "ref");
      await card.getByRole("button", { name: "⇄ Quay lại viết" }).click();
    }
    await expect(card.locator("[data-wp-nag]")).not.toHaveClass(/is-on/);
  });
});

test("modal vừa một màn hình (không thanh cuộn) ở màn hình thấp 1843×700", async ({ page }) => {
  await page.setViewportSize({ width: 1843, height: 700 });
  await openModal(page, "日");
  const [sh, ch] = await page.locator("dialog[data-wm]").evaluate((d) => [d.scrollHeight, d.clientHeight]);
  expect(sh).toBeLessThanOrEqual(ch);
});

test.describe("in giấy luyện + ghi công", () => {
  test("In giấy luyện (nút ở khối Cách viết): lưới 10×10, chữ mẫu / chữ mờ đúng số ô", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { printed: number }).printed = 0;
      window.print = () => {
        (window as unknown as { printed: number }).printed++;
      };
    });
    await page.goto("kanji/日/");
    await page.getByRole("button", { name: "🖨 In giấy luyện" }).click();
    expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
    await expect(page.locator("html")).toHaveClass(/ws-printing/);
    const sheet = page.locator("body > .ws-sheet");
    await expect(sheet.locator(".ws-cell")).toHaveCount(100);
    await expect(sheet.locator(".ws-model")).toHaveCount(10);
    await expect(sheet.locator(".ws-faint")).toHaveCount(36);
    await expect(sheet.locator(".ws-step")).toHaveCount(4);
    await page.emulateMedia({ media: "print" });
    await expect(sheet).toBeVisible();
    await expect(page.locator("main")).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await expect(sheet).toBeHidden();
  });

  test("link Nguồn dữ liệu ở chân trang dẫn tới ghi công JMdict / KANJIDIC2 / KanjiVG / Unihan", async ({ page }) => {
    await page.goto("");
    await page.locator("footer [data-credits]").click();
    await expect(page).toHaveURL(/chinh-sach-quyen-rieng-tu\/#giay-phep$/);
    const credits = page.locator("article");
    for (const name of ["JMdict", "KANJIDIC2", "KanjiVG", "Unihan", "CC BY-SA 4.0", "CC BY-SA 3.0"]) {
      await expect(credits).toContainText(name);
    }
  });
});

test.describe("/kanji/<cấp>/<bài>/luyen-viet/: luyện viết cả bài", () => {
  test("link Luyện viết trên trang cấp + trang flashcard mở đúng bài; dãy chữ là số, không lộ chữ", async ({ page }) => {
    await page.goto("kanji/n5/");
    const lesson = page.locator("#gt-n5-1");
    const chars = await lesson.locator("li").allTextContents();
    await lesson.locator("[data-lesson-writing]").click();
    await expect(page).toHaveURL(/kanji\/n5\/gt-1\/luyen-viet\/$/);
    await expect(page.locator("h1")).toContainText("Luyện viết Kanji N5 · Bài 1");
    const chips = page.locator("[data-wl-chip]");
    await expect(chips).toHaveCount(chars.length);
    await expect(chips).toHaveText(chars.map((_, i) => String(i + 1)));
    const card = page.locator("[data-wl] [data-wf]");
    await expect(card.locator("[data-wf-prompt]")).toHaveText(/NHẤT · .+ · 1 nét/);
    await expect(card.locator(".wf-front")).not.toContainText("一");
    await expect(page.locator("[data-lesson-flashcard]")).toHaveAttribute("href", /kanji\/n5\/gt-1\/$/);

    await page.goto("kanji/n5/gt-1/");
    await expect(page.locator("[data-lesson-writing]")).toHaveAttribute("href", /kanji\/n5\/gt-1\/luyen-viet\/$/);
  });

  test("viết hết bài (chữ đầu sai 1 lần) → tổng kết; Viết lại chữ sai → chỉ chữ đó chờ viết", async ({ page }) => {
    test.setTimeout(90_000); // vẽ 16 nét bằng chuột + chờ tự sang chữ kế: ~30 giây khi máy bận
    await page.goto("kanji/n5/gt-1/luyen-viet/");
    const wl = page.locator("[data-wl]");
    const card = wl.locator("[data-wf]");
    const chips = page.locator("[data-wl-chip]");
    const total = await chips.count();
    await card.locator("[data-wp-pad]").scrollIntoViewIfNeeded();
    for (let c = 0; c < total; c++) {
      await expect(wl).toHaveAttribute("data-wl-current", String(c));
      await expect(card).toHaveAttribute("data-wp-index", "0");
      const n = await card.locator(".wp-ghost path").count();
      if (c === 0) {
        await draw(page, await strokePoints(card, 0, true)); // ngược chiều → sai 1 lần
        await expect(card).toHaveAttribute("data-wp-mistakes", "1");
      }
      for (let i = 0; i < n; i++) await draw(page, await strokePoints(card, i));
      await expect(card).toHaveAttribute("data-wp-state", "done");
    }
    const summary = page.locator("[data-wl-summary]");
    await expect(summary).toBeVisible();
    await expect(summary).toContainText(`${total - 1}/${total} chữ không sai nét nào`);
    await expect(chips.first()).toHaveClass(/has-miss/);
    await expect(chips.first()).toContainText("一");
    await expect(chips.nth(1)).toHaveClass(/is-done/);

    await summary.getByRole("button", { name: "Viết lại chữ sai" }).click();
    await expect(summary).toBeHidden();
    await expect(wl).toHaveAttribute("data-wl-current", "0");
    await expect(chips.first()).not.toHaveClass(/has-miss|is-done/);
    await expect(chips.first()).toHaveText("1");
    await expect(chips.nth(1)).toHaveClass(/is-done/);
  });

  test("dãy số / Trước / Sau đổi chữ; gợi ý đếm riêng từng chữ", async ({ page }) => {
    await page.goto("kanji/n5/gt-1/luyen-viet/");
    const wl = page.locator("[data-wl]");
    const card = wl.locator("[data-wf]");
    const chips = page.locator("[data-wl-chip]");
    await chips.nth(2).click();
    await expect(wl).toHaveAttribute("data-wl-current", "2");
    await wl.getByRole("button", { name: "Chữ sau →" }).click();
    await expect(wl).toHaveAttribute("data-wl-current", "3");
    await chips.first().click();
    await wl.getByRole("button", { name: "← Chữ trước" }).click();
    await expect(wl).toHaveAttribute("data-wl-current", String((await chips.count()) - 1));

    const nag = card.locator("[data-wp-nag]");
    const hint = card.getByRole("button", { name: "Gợi ý nét" });
    for (let k = 0; k < 3; k++) await hint.click();
    await wl.getByRole("button", { name: "Chữ sau →" }).click();
    for (let k = 0; k < 3; k++) await hint.click();
    await expect(nag).not.toHaveClass(/is-on/);
    await hint.click();
    await expect(nag).toHaveClass(/is-on/);
  });

  test("In cả bài: mỗi chữ 2 hàng (chữ mẫu + 9 chữ mờ; chữ mẫu + ô trống)", async ({ page }) => {
    await page.addInitScript(() => {
      window.print = () => {};
    });
    await page.goto("kanji/n5/gt-1/luyen-viet/");
    const total = await page.locator("[data-wl-chip]").count();
    await page.getByRole("button", { name: "🖨 In cả bài" }).click();
    const sheet = page.locator("body > .ws-sheet");
    await expect(sheet.locator(".ws-block")).toHaveCount(total);
    await expect(sheet.locator(".ws-cell")).toHaveCount(total * 20);
    await expect(sheet.locator(".ws-model")).toHaveCount(total * 2);
    await expect(sheet.locator(".ws-faint")).toHaveCount(total * 9);
    await page.emulateMedia({ media: "print" });
    await expect(sheet).toBeVisible();
    await expect(page.locator("main")).toBeHidden();
  });
});
