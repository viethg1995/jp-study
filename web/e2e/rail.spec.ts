// E2E game Bẻ ghi đường ray /chia-the/duong-ray/ (plan/be-ghi-duong-ray Q6).
// Chơi ở cảnh 2D (?3d=0) với seed cố định và đồng hồ giả: thời gian chỉ trôi khi test gọi runFor. Đáp án không lấy từ
// game mà tra lại từ bảng chia (đề + thể đang hỏi), nên test bắt được cả trường hợp game chấm sai.
import type { Page } from "@playwright/test";
import { conjPath } from "../src/lib/quiz/chunks";
import { CONJ_GROUP_SLUG, type ConjGroupId, type ConjKindSlug, conjItems, type ConjTable } from "../src/lib/quiz/conjugation";
import { parseRuby } from "../src/lib/ruby";
import { expect, expectNoHorizontalScroll, presetFontScale, test } from "./fixtures";

const PAGE = "chia-the/duong-ray/";
const T0 = new Date("2026-12-17T08:00:00");

/** Chữ hiển thị (bỏ cách đọc) và khóa có cả cách đọc, để không lẫn từ viết giống nhau. */
const shown = (ruby: string): string => parseRuby(ruby).map((s) => s.text).join("");
const keyOf = (ruby: string): string => `${shown(ruby)}|${parseRuby(ruby).map((s) => s.reading ?? "").join("")}`;

/** Đề + câu hỏi → các đáp án đúng (chữ hiển thị). */
type Answers = Map<string, Set<string>>;
async function loadAnswers(page: Page, group: ConjGroupId, kind: ConjKindSlug): Promise<Answers> {
  const out: Answers = new Map();
  for (const book of ["minna", "n3"] as const) {
    const res = await page.request.get(conjPath(CONJ_GROUP_SLUG[group], book));
    expect(res.ok()).toBe(true);
    const table = (await res.json()) as ConjTable;
    for (const it of conjItems(table, { book, ...(book === "minna" ? { upTo: 50 } : {}), kinds: [kind] })) {
      const ask = it.kind === "c-to" ? `→ ${table.forms.find((f) => f.id === it.tags.form)!.name}` : it.question;
      const k = `${keyOf(it.prompt)} ${ask}`;
      out.set(k, (out.get(k) ?? new Set()).add(shown(it.answer)));
    }
  }
  return out;
}

interface View {
  state: string;
  over: boolean;
  key: string;
  signs: string[];
  junction: string;
}
/** Trạng thái màn chơi đọc từ DOM. */
const view = (page: Page): Promise<View> =>
  page.evaluate(() => {
    const q = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;
    const base = (e: HTMLElement): string => {
      const c = e.cloneNode(true) as HTMLElement;
      c.querySelectorAll("rt, rp").forEach((x) => x.remove());
      return c.textContent!.trim();
    };
    const prompt = q("[data-prompt]");
    return {
      state: q("[data-signs]").dataset.state ?? "",
      over: !q('[data-screen="summary"]').hidden,
      key: `${base(prompt)}|${[...prompt.querySelectorAll("rt")].map((x) => x.textContent).join("")} ${q("[data-ask]").textContent}`,
      signs: [...document.querySelectorAll<HTMLElement>("[data-sign] [data-text]")].map(base),
      junction: q('[data-hud="junction"]').textContent!,
    };
  });

/** Vị trí (0–2) của nhánh đúng; phải có đúng một nhánh đúng. */
function rightOf(v: View, answers: Answers): number {
  const ok = answers.get(v.key);
  expect(ok, `đề lạ: ${v.key}`).toBeDefined();
  const hits = v.signs.flatMap((s, i) => (ok!.has(s) ? [i] : []));
  expect(hits, `${v.key} → ${v.signs.join(" / ")}`).toHaveLength(1);
  return hits[0]!;
}
const wrongOf = (v: View, answers: Answers): number => (rightOf(v, answers) + 1) % 3;

/** Mở trang; đồng hồ dừng sẵn ở màn thiết lập. */
async function open(page: Page, query: string): Promise<void> {
  await page.clock.install({ time: T0 });
  // 60 khung/giây với đồng hồ giả = vẽ canvas hàng nghìn lần mỗi màn → vẽ 10 khung/giây (game nhận bước tới 100 ms)
  await page.addInitScript(() => {
    window.requestAnimationFrame = (cb) => window.setTimeout(() => cb(performance.now()), 96);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
  await page.goto(`${PAGE}?${query}`);
  await expect(page.locator('[data-rail][data-ready="1"]')).toBeAttached();
  await page.clock.pauseAt(new Date(T0.getTime() + 3_600_000));
}

async function waitPlay(page: Page): Promise<void> {
  await expect(async () => {
    await page.clock.runFor(20);
    await expect(page.locator('[data-screen="play"]')).toBeVisible({ timeout: 200 });
  }).toPass();
  expect((await view(page)).state).toBe("run");
}
async function start(page: Page, act = "start"): Promise<void> {
  await page.locator(`[data-act="${act}"]`).click();
  await waitPlay(page);
}

/** Cho thời gian trôi tới khi màn chơi vào trạng thái `state`. */
async function until(page: Page, state: "run" | "derail"): Promise<View> {
  for (let i = 0; i < 80; i++) {
    const v = await view(page);
    if (v.state === state) return v;
    await page.clock.runFor(200);
  }
  throw new Error(`không tới trạng thái ${state}`);
}

const key = (i: number) => (page: Page) => page.keyboard.press(String(i + 1));
/** Chọn nhánh `i` bằng phím rồi chốt. */
async function answer(page: Page, i: number): Promise<void> {
  await key(i)(page);
  await page.keyboard.press("Enter");
}
async function resume(page: Page): Promise<void> {
  await page.clock.runFor(450); // "Tiếp tục" chỉ nhận sau 400 ms
  await page.locator('[data-act="resume"]').click();
}

/** Chơi tới màn tổng kết. `act` trả lời từng ngã rẽ (n = thứ tự ngã rẽ đã gặp, gồm cả câu quay lại). */
async function playRound(page: Page, act: (v: View, n: number) => Promise<void>): Promise<number> {
  let n = 0;
  for (let i = 0; i < 600; i++) {
    const v = await view(page);
    if (v.over) return n;
    if (v.state === "run") {
      await act(v, n++);
      await expect.poll(async () => (await view(page)).state).not.toBe("run");
    } else if (v.state === "derail") await resume(page);
    else await page.clock.runFor(200);
  }
  throw new Error("màn chơi không kết thúc");
}

const saved = (page: Page, k: string): Promise<Record<string, unknown>> =>
  page.evaluate((x) => JSON.parse(localStorage.getItem(x) ?? "{}") as Record<string, unknown>, k);
const stars = (page: Page) => page.locator("[data-sum-stars]");

test.describe("Bẻ ghi đường ray", () => {
  test.beforeEach(() => test.setTimeout(90_000));

  test("trọn màn bằng bàn phím: vào ga, 3★, lưu tiến độ, mở màn kế", async ({ page }) => {
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=1&3d=0");
    await expect(page.locator('input[name="rail-stage"][value="nai"]')).toBeDisabled();
    await start(page);
    await expect(page.locator('[data-hud="junction"]')).toHaveText("1/15");
    const n = await playRound(page, (v) => answer(page, rightOf(v, ans)));
    expect(n).toBe(15);
    await expect(stars(page)).toHaveText("★★★");
    await expect(page.locator("[data-sum-text]")).toContainText("đúng 15/15");
    expect((await saved(page, "jp:game:rail")).stars).toEqual({ "dong-tu-te-chia": 3 });
    // có "Màn tiếp" → đó là nút chính, "Chơi lại" là nút viền
    await expect(page.locator('[data-act="again"]')).toHaveClass(/rail-btn/);
    await page.locator('[data-act="next"]').click();
    await waitPlay(page);
    await expect(page).toHaveURL(/man=nai/);
  });

  test("trọn màn bằng chạm: chạm chọn, chạm lại để chốt", async ({ page, hasTouch }) => {
    test.skip(!hasTouch, "chỉ chạy trên màn hình cảm ứng");
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=2&toc-do=nhanh&3d=0");
    await page.locator('[data-act="start"]').tap();
    await waitPlay(page);
    await playRound(page, async (v) => {
      const sign = page.locator(`[data-sign="${rightOf(v, ans)}"]`);
      await sign.tap();
      await expect(sign).toHaveAttribute("aria-pressed", "true");
      expect((await view(page)).state).toBe("run");
      await sign.tap();
    });
    await expect(stars(page)).toHaveText("★★★");
  });

  test("đổi ý trước điểm chốt: lấy lựa chọn cuối", async ({ page }) => {
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=3&3d=0");
    await start(page);
    const v = await view(page);
    await key(wrongOf(v, ans))(page);
    await page.clock.runFor(3000);
    await key(rightOf(v, ans))(page);
    await page.clock.runFor(7200); // 10 giây tới ghi, không chốt sớm
    expect((await view(page)).state).toBe("pass");
    await expect(page.locator('[data-hud="score"]')).toHaveText("10");
  });

  test("chọn sai: mất mạng, hiện đáp án, dừng tới khi bấm Tiếp tục; câu quay lại sau 3 ngã rẽ", async ({ page }) => {
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=4&toc-do=nhanh&3d=0");
    await start(page);
    const first = await view(page);
    const right = first.signs[rightOf(first, ans)]!;
    await answer(page, wrongOf(first, ans));
    await until(page, "derail");
    await expect(page.locator("[data-derail-title]")).toHaveText("Vào đường cụt!");
    // biển đã chọn (sai) đổi dấu ✓ thành ✗
    const mark = await page
      .locator(`[data-sign="${wrongOf(first, ans)}"]`)
      .evaluate((e) => getComputedStyle(e, "::after").content);
    expect(mark).toBe('"✗"');
    // meme giữa khung 2,5 giây rồi mờ dần 1 giây (until() có thể đã chạy quá derail tới 200 ms)
    const meme = page.locator("[data-meme]");
    await expect(meme).toBeVisible();
    await expect(meme).toContainText("Đường cụt chứ phải đường vào tim crush đâu mà đâm vào");
    await page.clock.runFor(2200);
    await expect(meme).not.toHaveClass(/is-fading/);
    await page.clock.runFor(400);
    await expect(meme).toHaveClass(/is-fading/);
    await page.clock.runFor(1000);
    await expect(meme).toBeHidden();
    await expect(page.locator('[data-hud="lives"]')).toHaveAttribute("aria-label", "Còn 4/5 mạng");
    const shownAnswer = await page.locator("[data-derail-answer]").evaluate((e) => {
      const c = e.cloneNode(true) as HTMLElement;
      c.querySelectorAll("rt, rp").forEach((x) => x.remove());
      return c.textContent;
    });
    expect(shownAnswer).toBe(right);
    await expect(page.locator("[data-derail-explain]")).not.toBeEmpty();
    await page.clock.runFor(30_000);
    expect((await view(page)).state).toBe("derail");
    await resume(page);
    for (const n of ["2/15", "3/15", "4/15"]) {
      const v = await until(page, "run");
      expect(v.junction).toBe(n);
      await answer(page, rightOf(v, ans));
      await page.clock.runFor(200);
    }
    const again = await until(page, "run");
    expect(again.junction).toBe("Ôn lại");
    expect(again.key).toBe(first.key);
  });

  test("không chọn: tính sai; sai 5 lần: thua, 0★, không mở màn kế", async ({ page }) => {
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=5&toc-do=nhanh&3d=0");
    await start(page);
    await page.keyboard.press("Enter"); // chưa chọn nhánh → Enter không chốt
    expect((await view(page)).state).toBe("run");
    await until(page, "derail");
    await expect(page.locator("[data-derail-title]")).toHaveText("Chưa bẻ ghi!");
    await expect(page.locator("[data-derail-chosen-box]")).toBeHidden();
    await expect(page.locator("[data-meme]")).toBeHidden(); // chưa bẻ ghi → không có meme "đâm vào"
    const more = await playRound(page, (v) => answer(page, wrongOf(v, ans)));
    expect(more).toBe(4);
    await expect(stars(page)).toHaveText("☆☆☆");
    await expect(page.locator("[data-sum-title]")).toHaveText("Tàu dừng giữa đường");
    await expect(page.locator('[data-act="next"]')).toBeHidden();
    await expect(page.locator('[data-act="again"]')).toHaveClass(/rail-go/); // không có Màn tiếp → Chơi lại nền đặc
  });

  test("sai 4 câu mà vẫn vào ga: 1★; câu sai hiện ở Câu hay sai của quiz và của game", async ({ page }) => {
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=6&toc-do=nhanh&3d=0");
    await start(page);
    const missed = new Set<string>();
    await playRound(page, async (v) => {
      const miss = missed.size < 4 && v.junction !== "Ôn lại";
      if (miss) missed.add(v.key);
      await answer(page, miss ? wrongOf(v, ans) : rightOf(v, ans));
    });
    await expect(stars(page)).toHaveText("★☆☆");
    await expect(page.locator("[data-sum-text]")).toContainText("đúng 11/15");
    await expect(page.locator("[data-sum-wrong] li")).toHaveCount(4);
    const ids = Object.keys((await saved(page, "jp:quiz:wrong")).items as object);
    expect(ids).toHaveLength(4);
    for (const id of ids) expect(id).toMatch(/^c-to:mn-\d\d-\d{3}:te$/);

    await page.clock.resume();
    await page.locator("[data-sum-quiz]").click();
    await expect(page.locator("label:has(#q-review-wrong)")).toHaveText("Câu hay sai (4)");
    await expect(page.locator("#q-review-wrong")).toBeChecked();

    await page.goto(`${PAGE}?man=hay-sai&seed=1&3d=0`);
    await expect(page.locator('[data-act="wrong"]')).toHaveText("Câu hay sai (4)");
    await page.locator('[data-act="wrong"]').click();
    await expect(page.locator('[data-hud="junction"]')).toHaveText("1/4");
    expect(missed).toContain((await view(page)).key);
  });

  test("tiêu điểm ở biển + Enter chỉ chọn; chạm biển trái rồi → và Enter chốt biển giữa", async ({ page }) => {
    await open(page, "man=te&seed=7&3d=0");
    await start(page);
    const sign = (i: number) => page.locator(`[data-sign="${i}"]`);
    await sign(2).focus();
    await page.keyboard.press("Enter");
    await expect(sign(2)).toHaveAttribute("aria-pressed", "true");
    expect((await view(page)).state).toBe("run");
    await sign(0).click();
    await expect(sign(0)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ArrowRight");
    await expect(sign(1)).toBeFocused();
    await page.keyboard.press("Enter");
    expect((await view(page)).state).toBe("locked");
    await expect(sign(1)).toHaveAttribute("aria-pressed", "true");
  });

  test("màn ngang thấp: bảng lời giải thành cột phải, không che biển; meme không tràn khung", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=4&toc-do=nhanh&3d=0");
    await start(page);
    await answer(page, wrongOf(await view(page), ans));
    await until(page, "derail");
    const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
    const field = await box("[data-field]");
    const sheet = await box("[data-derail]");
    const signs = await box("[data-signs]");
    expect(sheet.y).toBeLessThanOrEqual(field.y + 1); // cao hết khung, không chồng lên hàng biển
    expect(signs.x + signs.width).toBeLessThanOrEqual(sheet.x + 1);
    for (const b of [await box("[data-meme] img"), await box("[data-meme] p")]) {
      expect(b.y).toBeGreaterThanOrEqual(field.y - 1);
      expect(b.y + b.height).toBeLessThanOrEqual(field.y + field.height + 1);
    }
  });

  test("giữ Enter lúc trật ray: lời giải thích không tắt; thả ra bấm lại mới chạy tiếp", async ({ page }) => {
    const ans = await loadAnswers(page, "verb", "chia");
    await open(page, "man=te&seed=8&toc-do=nhanh&3d=0");
    await start(page);
    await key(wrongOf(await view(page), ans))(page);
    await page.keyboard.down("Enter");
    await until(page, "derail");
    for (let i = 0; i < 8; i++) {
      await page.keyboard.down("Enter");
      await page.clock.runFor(150);
    }
    await expect(page.locator("[data-derail]")).toBeVisible();
    await page.keyboard.up("Enter");
    await expect(page.locator("[data-derail]")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-derail]")).toBeHidden();
  });

  test("cảnh 3D: dựng được (hoặc tự về 2D) và chơi được", async ({ page }) => {
    const ans = await loadAnswers(page, "verb", "chia");
    await page.goto(`${PAGE}?man=te&seed=9&toc-do=nhanh`);
    await expect(page.locator("#rail-3d")).toBeChecked();
    await page.locator('[data-act="start"]').click();
    await expect(page.locator('[data-screen="play"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("[data-stage-view] canvas")).toHaveCount(1);
    // có WebGL thì phải là cảnh 3D thật, không được âm thầm rơi về 2D
    const gl = await page.evaluate(() => document.createElement("canvas").getContext("webgl2") !== null);
    if (gl) await expect(page.locator('[data-screen="play"]')).toHaveClass(/is-3d/);
    await answer(page, rightOf(await view(page), ans));
    await expect(page.locator('[data-hud="junction"]')).toHaveText("2/15", { timeout: 45_000 });
  });

  test("giảm chuyển động → cảnh 2D, không tải three.js", async ({ page }) => {
    const three: string[] = [];
    page.on("request", (r) => void (/scene3d|three/.test(r.url()) && three.push(r.url())));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "man=te&seed=1");
    await expect(page.locator("#rail-3d")).not.toBeChecked();
    await start(page);
    await expect(page.locator("[data-stage-view] canvas")).toHaveCount(1);
    await expect(page.locator('[data-screen="play"]')).not.toHaveClass(/is-3d/);
    expect(three).toEqual([]);
  });

  test("Nhận thể và Phân nhóm chơi trọn màn; tính từ không có Phân nhóm", async ({ page }) => {
    const which = await loadAnswers(page, "verb", "the");
    const groups = await loadAnswers(page, "verb", "nhom");
    await open(page, "che-do=nhan&man=te&seed=1&toc-do=nhanh&3d=0");
    await start(page);
    await playRound(page, (v) => answer(page, rightOf(v, which)));
    await expect(stars(page)).toHaveText("★★★");
    await page.locator('[data-screen="summary"] [data-act="setup"]').click();

    const nhom = page.locator('label:has(input[name="rail-mode"][value="nhom"])');
    await nhom.click();
    await expect(page.locator("[data-words]")).toBeHidden();
    await start(page);
    expect((await view(page)).signs).toEqual(["Nhóm I", "Nhóm II", "Nhóm III"]);
    await playRound(page, (v) => answer(page, rightOf(v, groups)));
    await expect(stars(page)).toHaveText("★★★");
    expect((await saved(page, "jp:game:rail")).stars).toEqual({ "dong-tu-te-nhan": 3, "dong-tu-nhom-14-nhom": 3 });
    await page.locator('[data-screen="summary"] [data-act="setup"]').click();

    await page.locator('label:has(input[name="rail-group"][value="adj-i"])').click();
    await expect(nhom).toBeHidden();
    await expect(page.locator('input[name="rail-mode"][value="chia"]')).toBeChecked();
  });

  test("URL: màn đang khóa vẫn mở; giá trị lạ về mặc định; bài thấp hơn màn → nâng lên", async ({ page }) => {
    const at = (name: string) => page.locator(`input[name="${name}"]:checked`);
    await open(page, "nhom=tinh-tu-na&che-do=nhan&man=noi&seed=1&3d=0");
    await expect(at("rail-group")).toHaveValue("adj-na");
    await expect(at("rail-mode")).toHaveValue("nhan");
    await expect(at("rail-stage")).toHaveValue("noi");
    await start(page);
    await expect(page.locator('[data-hud="junction"]')).toHaveText("1/15");

    await page.goto(`${PAGE}?nhom=abc&che-do=xyz&man=khong-co&bai=abc&toc-do=sieu-toc&seed=x`);
    await expect(at("rail-group")).toHaveValue("verb");
    await expect(at("rail-mode")).toHaveValue("chia");
    await expect(at("rail-stage")).toHaveValue("lich-su");
    await expect(at("rail-speed")).toHaveValue("vua");

    await page.goto(`${PAGE}?man=te&bai=5`);
    await expect(page.locator("#rail-lesson")).toHaveValue("14");
    await page.goto(`${PAGE}?man=te&bai=30`);
    await expect(page.locator("#rail-lesson")).toHaveValue("30");
  });

  test("ẩn tab → tạm dừng, thời gian đứng yên; Esc chạy tiếp; nút Back về thiết lập", async ({ page }) => {
    await open(page, "man=te&seed=1&3d=0");
    await start(page);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.locator("[data-paused]")).toBeVisible();
    await page.clock.runFor(30_000);
    expect((await view(page)).state).toBe("run");
    await page.evaluate(() => Object.defineProperty(document, "hidden", { value: false, configurable: true }));
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-paused]")).toBeHidden();
    await until(page, "derail");
    await page.goBack();
    await expect(page.locator('[data-screen="setup"]')).toBeVisible();
    await expect(page).toHaveURL(/duong-ray/);
    expect(await saved(page, "jp:quiz:wrong")).toEqual({}); // bỏ dở không tính
  });

  for (const fs of ["s", "l"] as const) {
    test(`biển chữ không tràn, không đè nhau (cỡ chữ ${fs})`, async ({ page }) => {
      const ans = await loadAnswers(page, "adj-na", "chia");
      await presetFontScale(page, fs);
      await open(page, "nhom=tinh-tu-na&man=lich-su&seed=1&toc-do=nhanh&3d=0");
      await expectNoHorizontalScroll(page, "thiết lập");
      await start(page);
      await playRound(page, async (v) => {
        const bad = await page.evaluate(() => {
          const signs = [...document.querySelectorAll<HTMLElement>("[data-sign]")];
          const r = signs.map((s) => s.getBoundingClientRect());
          const out: string[] = [];
          signs.forEach((s, i) => {
            const t = s.querySelector<HTMLElement>("[data-text]")!.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(s.querySelector("[data-text]")!);
            const c = range.getBoundingClientRect();
            if (c.left < r[i]!.left - 1 || c.right > r[i]!.right + 1 || c.bottom > r[i]!.bottom + 1 || t.bottom > r[i]!.bottom + 1) out.push(`tràn biển ${i + 1}`);
            if (r[i]!.left < 0 || r[i]!.right > innerWidth) out.push(`biển ${i + 1} ra ngoài màn hình`);
            if (i > 0 && r[i]!.left < r[i - 1]!.right) out.push(`biển ${i} đè biển ${i + 1}`);
          });
          return out;
        });
        expect(bad, v.signs.join(" / ")).toEqual([]);
        await answer(page, rightOf(v, ans));
      });
      await expectNoHorizontalScroll(page, "tổng kết");
    });
  }

  test("lối vào: các trang chia thể, luyện tập; trang từng thể mở đúng màn", async ({ page }) => {
    for (const from of ["chia-the/", "chia-the/quiz/", "luyen-tap/"]) {
      await page.goto(from);
      await page.locator("[data-rail-entry]").first().click();
      await expect(page).toHaveURL(/chia-the\/duong-ray\/$/);
    }
    await page.goto("chia-the/");
    await page.goto((await page.locator('a[href*="/chia-the/the/"][href*="nai"]').first().getAttribute("href"))!);
    await page.locator("[data-rail-link]").click();
    await expect(page.locator('input[name="rail-stage"]:checked')).toHaveValue("nai");
  });
});
