// E2E cặp từ (plan/cap-tu): trang /vocabulary/cap-tu/ — lọc, che / mở, neo #wp-…, audio, bố cục.
import { expect, expectNoHorizontalScroll, openDisplayOptions, presetFontScale, presetTheme, test } from "./fixtures";

const URL = "vocabulary/cap-tu/";
const shown = ".wp-card:visible";

test("mở từ /vocabulary/; đổi loại và cấp chỉ còn cặp khớp", async ({ page }) => {
  await page.goto("vocabulary/");
  await page.locator('main a[href$="vocabulary/cap-tu/"]').click();
  await expect(page.locator("h1")).toHaveText("Cặp từ");
  await expect(page.locator("#wp-otto-tsuma")).toBeVisible();
  await expect(page.locator(`${shown}:not([data-kind="counterpart"])`)).toHaveCount(0);
  await expect(page.locator(".wp-intro")).toBeHidden();

  await page.locator("label:has(#wp-k-transitivity)").click();
  await expect(page.locator(".wp-intro")).toBeVisible();
  await expect(page.locator("#wp-otto-tsuma")).toBeHidden();
  await page.locator("label:has(#wp-l-n4)").click();
  await expect(page.locator("#wp-shimaru-shimeru")).toBeVisible();
  await expect(page.locator(`${shown}:not([data-kind="transitivity"][data-level="n4"])`)).toHaveCount(0);
  await expect(page.locator(".wp-group:visible h2").first()).toContainText("N4 bài");
});

test("che vế phải: chạm mở riêng thẻ đó, Che lại đóng hết", async ({ page }) => {
  await page.goto(URL);
  const card = page.locator("#wp-otto-tsuma");
  const right = card.locator('[data-side="b"] .wp-body');
  const other = page.locator('#wp-chichi-haha [data-side="b"] .wp-body');
  await expect(page.locator("[data-wp-again]")).toBeHidden();
  const before = await card.boundingBox();
  await page.locator("label:has(#wp-m-b)").click();
  await expect(right).toBeHidden();
  await expect(card.locator('[data-side="a"] .wp-body')).toBeVisible();
  await card.locator(".wp-cover-b").click();
  await expect(right).toBeVisible();
  await expect(other).toBeHidden();
  await expect(card.locator(".wp-note-text")).toBeVisible();
  await expect(page.locator("#wp-boku-kimi .wp-note-text")).toBeHidden(); // ghi chú nhắc tới 君 → không lộ khi đang che
  await expect(page.locator("#wp-boku-kimi .wp-note-hint")).toBeVisible();
  expect((await card.boundingBox())!.height).toBe(before!.height);
  await page.locator("[data-wp-again]").click();
  await expect(right).toBeHidden();
  await page.locator("label:has(#wp-m-none)").click();
  await expect(right).toBeVisible();
});

test("che nghĩa: hai vế vẫn hiện chữ, mở cả cặp bằng bàn phím", async ({ page }) => {
  await page.goto(URL);
  await page.locator("label:has(#wp-m-vi)").click();
  const left = page.locator('#wp-otto-tsuma [data-side="a"]');
  await expect(left.locator(".wp-vi-text")).toBeHidden();
  await expect(left.locator(".jp").first()).toBeVisible();
  await page.locator("#wp-otto-tsuma .wp-reveal").focus();
  await page.keyboard.press("Space");
  await expect(left.locator(".wp-gloss")).toBeVisible();
  await expect(page.locator('#wp-otto-tsuma [data-side="b"] .wp-vi-text')).toBeVisible();
  await expect(page.locator('#wp-chichi-haha [data-side="a"] .wp-vi-text')).toBeHidden();
  await page.keyboard.press("Space");
  await expect(left.locator(".wp-gloss")).toBeHidden();
});

test("che tiếng Nhật: chỉ còn nghĩa; chạm mở cả cặp, chạm lại che riêng cặp đó, nút nghe không che lại", async ({ page }) => {
  await page.goto(`${URL}?loai=tu-tha&che=nhat`);
  const card = page.locator("#wp-shimaru-shimeru");
  const other = page.locator("#wp-aku-akeru");
  await expect(card.locator(".wp-ja").first()).toBeHidden();
  await expect(card.locator(".wp-gloss").first()).toBeVisible();
  for (const c of [card, other]) await c.locator(".wp-cover-ja").first().click();
  for (const side of ["a", "b"]) await expect(card.locator(`[data-side="${side}"] .wp-ja`)).toBeVisible();
  await card.locator(".speak-btn").first().click();
  await expect(card.locator(".wp-ja").first()).toBeVisible();
  await card.locator(".wp-gloss").first().click();
  await expect(card.locator(".wp-ja").first()).toBeHidden();
  await expect(other.locator(".wp-ja").first()).toBeVisible();
});

test("mục lục nhóm: số cặp khớp thẻ đang hiện theo loại và cấp; bấm thì tới đúng nhóm", async ({ page }) => {
  await page.goto(URL);
  const chips = page.locator(".wp-chip:visible");
  // Trang nặng (223 thẻ) → chỉ mở một lần, so số liệu trong một lượt evaluate
  for (const [k, l] of [["antonym", "n4"], ["counterpart", "n3"], ["transitivity", "all"]] as const) {
    await page.locator(`label:has(#wp-k-${k})`).click();
    await page.locator(`label:has(#wp-l-${l})`).click();
    const [index, groups] = await page.evaluate(() => {
      const visible = (sel: string, root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>(sel)].filter((e) => e.offsetParent);
      return [
        visible(".wp-chip").map((c) => [c.getAttribute("href"), c.querySelector(".wp-n")!.textContent]),
        visible(".wp-group").map((g) => [`#${g.querySelector("h2")!.id}`, String(visible(".wp-card", g).length)]),
      ];
    });
    expect(index, `${k} ${l}`).toEqual(groups);
    expect(index.length).toBeGreaterThan(0);
  }
  await chips.last().click();
  const h2 = page.locator(".wp-group:visible h2").last();
  await expect(h2).toBeInViewport();
  const bar = (await page.locator(".wp-bar").boundingBox())!;
  await expect.poll(async () => (await h2.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
});

test("tab Loại: một dòng, tách khỏi Cấp / Che, có số cặp; đổi bằng phím mũi tên", async ({ page }) => {
  await page.goto(URL);
  const tabs = page.locator(".wp-tab");
  const count = (k: string) => page.locator(`.wp-tab-n[data-kind="${k}"]`);
  const boxes = await tabs.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
  expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
  expect((await page.locator("label:has(#wp-l-all)").boundingBox())!.y).toBeGreaterThanOrEqual(boxes[0]!.bottom);
  for (const [k, n] of [["counterpart", "23"], ["antonym", "113"], ["transitivity", "87"]] as const) await expect(count(k)).toHaveText(n);

  await page.locator("#wp-k-counterpart").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#wp-k-antonym")).toBeChecked();
  await expect(page).toHaveURL(/\?loai=trai-nghia$/);
});

test("số trên tab Loại đúng bằng số thẻ hiện khi chuyển sang tab đó, trừ cặp đã nhớ khi lọc Chưa nhớ", async ({ page }) => {
  await page.goto(`${URL}?cap=n4`);
  const count = (k: string) => page.locator(`.wp-tab-n[data-kind="${k}"]`);
  const before = await page.locator(".wp-tab-n").allTextContents();
  for (const [i, k] of ["counterpart", "antonym", "transitivity"].entries()) {
    await page.locator(`label:has(#wp-k-${k})`).click();
    await expect(page.locator(shown)).toHaveCount(Number(before[i]));
  }
  await page.locator("#wp-shimaru-shimeru [data-wp-learned]").click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator("label:has(#wp-todo)").click();
  await expect(count("transitivity")).toHaveText(String(Number(before[2]) - 1));
});

for (const [width, fs] of [[320, null], [360, null], [375, "l"], [768, "l"]] as const) {
  test(`tab Loại ở ${width}px${fs ? ", chữ Đại" : ""}: nằm một dòng, không tràn ngang`, async ({ page }) => {
    if (fs) await presetFontScale(page, fs);
    await page.setViewportSize({ width, height: 800 });
    await page.goto(URL);
    const [tops, clipped] = await page.locator(".wp-tab").evaluateAll((els) => [new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size, els.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth).length]);
    expect(tops).toBe(1);
    expect(clipped).toBe(0);
    await expectNoHorizontalScroll(page, `${width}px`);
  });
}

test("neo #wp-… của loại khác: tự chọn loại, bỏ lọc cấp, cuộn tới thẻ", async ({ page }) => {
  await page.goto(`${URL}#wp-yabureru-yaburu`);
  const card = page.locator("#wp-yabureru-yaburu");
  await expect(page.locator("#wp-k-transitivity")).toBeChecked();
  await expect(card).toBeInViewport();
  await page.evaluate(() => scrollTo(0, 0)); // điện thoại: dòng Cấp chỉ hiện ở đầu trang
  await page.locator("label:has(#wp-l-n5)").click();
  await expect(card).toBeHidden();
  await page.evaluate(() => (location.hash = "#wp-sekkyokuteki-shoukyokuteki"));
  await expect(page.locator("#wp-k-antonym")).toBeChecked();
  await expect(page.locator("#wp-l-all")).toBeChecked();
  await expect(page.locator("#wp-sekkyokuteki-shoukyokuteki")).toBeInViewport();
});

test("bộ lọc ghi lên URL, giữ sau khi tải lại; đổi lọc thì bỏ neo cũ", async ({ page }) => {
  await page.goto(`${URL}#wp-otto-tsuma`);
  await page.locator("label:has(#wp-k-transitivity)").click();
  await page.locator("label:has(#wp-l-n4)").click();
  await page.locator("label:has(#wp-m-b)").click();
  await expect(page).toHaveURL(/cap-tu\/\?loai=tu-tha&cap=n4&che=phai$/);
  await page.reload();
  for (const id of ["wp-k-transitivity", "wp-l-n4", "wp-m-b"]) await expect(page.locator(`#${id}`)).toBeChecked();
  await expect(page.locator('#wp-shimaru-shimeru [data-side="b"] .wp-body')).toBeHidden();
  await page.locator("label:has(#wp-k-counterpart)").click();
  await page.locator("label:has(#wp-l-all)").click();
  await page.locator("label:has(#wp-m-none)").click();
  await expect(page).toHaveURL(/cap-tu\/$/);
});

test("thanh lọc dính khi cuộn: không đè thẻ mở bằng neo; đổi che đứng yên, đổi cấp về đầu danh sách", async ({ page }, info) => {
  await page.goto(`${URL}#wp-yabureru-yaburu`);
  const bar = page.locator(".wp-bar");
  const card = page.locator("#wp-yabureru-yaburu");
  await expect(page.locator("label:has(#wp-m-b)")).toBeInViewport({ ratio: 1 });
  const barBox = (await bar.boundingBox())!;
  await expect.poll(async () => (await card.boundingBox())!.y).toBeGreaterThanOrEqual(barBox.y + barBox.height);
  const y = await page.evaluate(() => scrollY);
  await page.locator("label:has(#wp-m-vi)").click();
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(5);
  if (info.project.name === "mobile") return; // điện thoại: dòng Loại, Cấp nằm khuất trên header
  await page.locator("label:has(#wp-l-n4)").click();
  await expect(page.locator(".wp-intro")).toBeInViewport();
});

test("chữ Đại: thanh lọc không đè thẻ mở bằng neo", async ({ page }, info) => {
  await presetFontScale(page, "l");
  await page.goto(`${URL}#wp-yabureru-yaburu`);
  const bar = page.locator(".wp-bar");
  const card = page.locator("#wp-yabureru-yaburu");
  await expect(card).toBeInViewport();
  if (info.project.name === "mobile") await expect(bar).not.toBeInViewport();
  else {
    const box = (await bar.boundingBox())!;
    await expect.poll(async () => (await card.boundingBox())!.y).toBeGreaterThanOrEqual(box.y + box.height);
  }
});

test("câu tự / tha làm nổi trợ từ; cặp khác không có", async ({ page }) => {
  await page.goto(`${URL}?loai=tu-tha`);
  const card = page.locator("#wp-shimaru-shimeru");
  await expect(card.locator('[data-side="a"] .particle')).toHaveText("が");
  await expect(card.locator('[data-side="b"] .particle')).toHaveText("を");
  await expect(page.locator('.wp-card:not([data-kind="transitivity"]) .particle')).toHaveCount(0);
});

test("kiểu đuôi: chỉ còn cặp đúng kiểu, nhóm trống ẩn, ghi URL; đổi sang loại khác thì không ảnh hưởng", async ({ page }) => {
  await page.goto(`${URL}?loai=tu-tha`);
  await page.locator(".wp-endings summary").click();
  await page.locator("label:has(#wp-e-eru-u)").click();
  await expect(page).toHaveURL(/\?loai=tu-tha&duoi=eru-u$/);
  await expect(page.locator(shown)).toHaveCount(8);
  await expect(page.locator(`${shown}:not([data-ending="eru-u"])`)).toHaveCount(0);
  const n = (await page.locator(".wp-chip:visible .wp-n").allTextContents()).map(Number);
  expect(n.reduce((a, b) => a + b, 0)).toBe(8);
  expect(n).not.toContain(0);
  await page.reload();
  await expect(page.locator(shown)).toHaveCount(8);
  await expect(page.locator(".wp-endings")).toHaveAttribute("open", "");
  // cấp N5 không có kiểu này → báo trống, bấm để hiện lại
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator("label:has(#wp-l-n5)").click();
  await expect(page.locator(".wp-empty")).toBeVisible();
  await page.locator("[data-wp-reset]").click();
  await expect(page.locator(shown)).toHaveCount(2);
  // loại khác không có kiểu đuôi: lọc không ảnh hưởng, URL không ghi
  await page.locator("label:has(#wp-e-eru-u)").click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator("label:has(#wp-l-all)").click();
  await page.locator("label:has(#wp-k-counterpart)").click();
  await expect(page.locator(shown)).toHaveCount(23);
  await expect(page).toHaveURL(/cap-tu\/$/);
});

test("đã nhớ: lưu qua tải lại, số trên mục lục, lọc Chưa nhớ ẩn cặp; mở bằng neo thì vẫn thấy", async ({ page }) => {
  await page.goto(URL);
  const card = page.locator("#wp-kare-kanojo");
  const btn = card.locator("[data-wp-learned]");
  const chip = page.locator('.wp-chip[href="#wpg-pronoun"] .wp-n');
  await expect(chip).toHaveText("3");
  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await expect(chip).toHaveText("1/3");
  await page.reload();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  await page.locator("label:has(#wp-todo)").click();
  await expect(card).toBeHidden();
  await expect(chip).toHaveText("2");
  await expect(page).toHaveURL(/\?nho=chua$/);
  // bấm Đã nhớ khi đang lọc: thẻ ẩn, focus sang cặp kế
  await page.locator("#wp-watashi-anata [data-wp-learned]").click();
  await expect(page.locator("#wp-watashi-anata")).toBeHidden();
  await expect(page.locator("#wp-boku-kimi [data-wp-learned]")).toBeFocused();
  await page.evaluate(() => (location.hash = "#wp-kare-kanojo"));
  await expect(card).toBeInViewport();
  await btn.click();
  expect(await page.evaluate(() => localStorage.getItem("jp:pairs:learned"))).toBe('{"v":1,"items":["wp-watashi-anata"]}');
});

test("mục lục tô nhóm đang xem khi cuộn", async ({ page }) => {
  await page.goto(`${URL}?loai=tu-tha`);
  await expect(page.locator(".wp-chip[aria-current]")).toHaveCount(0);
  const chip = page.locator('.wp-chip[href="#wpg-verb-pair-n3-7"]');
  await chip.click();
  await expect(chip).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".wp-chip[aria-current]")).toHaveCount(1);
  await expect(chip).toBeInViewport();
});

test("nút nghe phát đúng file; link mở thẻ từ", async ({ page }) => {
  await page.goto(`${URL}#wp-ugoku-ugokasu`);
  const card = page.locator("#wp-ugoku-ugokasu");
  const speak = card.locator('[data-side="b"] .speak-btn').first();
  await expect(speak).toHaveAttribute("aria-label", "Nghe 動かす");
  await Promise.all([page.waitForRequest((r) => r.url().endsWith("/audio/vocab/n3-147.mp3")), speak.click()]);
  const sentence = card.locator('[data-side="b"] .wp-say');
  await Promise.all([page.waitForRequest((r) => r.url().endsWith("/audio/vocab/wp-ugoku-ugokasu-b.mp3")), sentence.click()]);
  await card.locator('[data-side="a"] a').click();
  await expect(page).toHaveURL(/vocabulary\/21\/#mn-21-007$/);
  await expect(page.locator("#mn-21-007")).toBeVisible();
});

test("bố cục: không cuộn ngang ở mọi loại; chữ Đại trên điện thoại xếp dọc", async ({ page }, info) => {
  await presetFontScale(page, "l");
  await presetTheme(page, "dark");
  await page.goto(URL);
  for (const k of ["counterpart", "antonym", "transitivity"]) {
    await page.locator(`label:has(#wp-k-${k})`).click();
    await expectNoHorizontalScroll(page, k);
  }
  if (info.project.name === "mobile") {
    const [a, b] = await Promise.all(["a", "b"].map((s) => page.locator(`#wp-shimaru-shimeru [data-side="${s}"]`).boundingBox()));
    expect(b!.y).toBeGreaterThanOrEqual(a!.y + a!.height - 1);
  }
});

test("thẻ từ: link cặp ở mặt sau mở đúng cặp, không lật thẻ", async ({ page }) => {
  await page.goto("vocabulary/14/#mn-14-004");
  await openDisplayOptions(page);
  await page.locator("label:has(#view-single)").click();
  const card = page.locator("#mn-14-004");
  const pairs = card.locator(".back-pairs");
  const flip = card.locator(".flip-toggle");
  await expect(pairs).toBeHidden();
  await card.locator("label.card-faces").click({ position: { x: 20, y: 20 } });
  await expect(pairs).toBeVisible();
  await expect(pairs.locator("li")).toHaveCount(2);
  // Chặn chuyển trang để xem riêng việc bấm link có lật thẻ không
  const link = pairs.locator('a[href$="vocabulary/cap-tu/#wp-shimaru-shimeru"]');
  await link.evaluate((a) => a.addEventListener("click", (e) => e.preventDefault(), { once: true }));
  await link.click();
  await expect(flip).toBeChecked();
  await link.click();
  await expect(page).toHaveURL(/vocabulary\/cap-tu\/#wp-shimaru-shimeru$/);
  await expect(page.locator("#wp-shimaru-shimeru")).toBeInViewport();
});

test("thẻ từ: bỏ dòng trái nghĩa của sách N3; từ có hai cặp hiện cả hai; không cuộn ngang", async ({ page }) => {
  await presetFontScale(page, "l");
  await page.goto("vocabulary/n3/1/");
  await expect(page.locator("#n3-002")).toBeVisible(); // 目上: thiếu vế kia
  await expect(page.locator("#n3-002 .back-pairs")).toHaveCount(0);
  await expect(page.locator("#n3-002")).not.toContainText("Trái nghĩa");
  await expectNoHorizontalScroll(page, "N3 bài 1");
  await page.goto("vocabulary/11/");
  await expect(page.locator("#mn-11-032 .back-pairs a")).toHaveCount(2);
  await expectNoHorizontalScroll(page, "bài 11");
});

test("thẻ từ ở chế độ Từng thẻ: nút Chia thể ôm chữ và canh giữa, dòng cặp canh giữa", async ({ page }) => {
  await page.goto("vocabulary/14/#mn-14-004");
  await openDisplayOptions(page);
  await page.locator("label:has(#view-single)").click();
  const card = page.locator("#mn-14-004");
  await card.locator("label.card-faces").click({ position: { x: 20, y: 20 } });
  await expect(card.locator(".back-pairs")).toBeVisible();
  await page.waitForTimeout(600); // hết hiệu ứng lật 0,45s mới đo được đúng
  const [btn, back] = await Promise.all([card.locator(".back-conj").boundingBox(), card.locator(".card-back").boundingBox()]);
  expect(btn!.width).toBeLessThan(back!.width / 2);
  expect(Math.abs(btn!.x + btn!.width / 2 - (back!.x + back!.width / 2))).toBeLessThan(2);
});

test("thẻ từ N3 có link cặp, mở đúng cặp", async ({ page }) => {
  await page.goto("vocabulary/n3/3/#n3-147");
  await page.locator('#n3-147 .back-pairs a[href$="vocabulary/cap-tu/#wp-ugoku-ugokasu"]').click();
  await expect(page.locator("#wp-ugoku-ugokasu")).toBeInViewport();
});
