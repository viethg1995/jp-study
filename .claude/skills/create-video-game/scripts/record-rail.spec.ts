// Quay game "Bẻ ghi đường ray" từng khung hình (xem record-common.ts). Chạy qua make-video.sh --game rail.
// Kịch bản: màn thiết lập → đổi thử chế độ → Khởi hành → cảnh 3D; bẻ ghi đúng hầu hết ngã rẽ, cố ý chọn sai ở
// WRONG_AT để thấy tàu đâm đường cụt + meme + bảng lời giải; câu sai quay lại (Ôn lại) thì trả lời đúng; thắng màn.
// Đáp án tra lại từ bảng chia (như e2e/rail.spec.ts), không đọc từ game.
import { expect, test } from "../../../../web/node_modules/@playwright/test/index.mjs";
import { conjPath } from "../../../../web/src/lib/quiz/chunks";
import { CONJ_GROUP_SLUG, CONJ_KINDS, conjItems, type ConjKindSlug, type ConjTable } from "../../../../web/src/lib/quiz/conjugation";
import { parseRuby } from "../../../../web/src/lib/ruby";
import { hoverClick, MAX_FRAMES, openRecorder, PREVIEW, TAIL, URL_PATH } from "./record-common";

/** Ngã rẽ (lần đầu, theo số trên HUD) cố ý chọn sai. Sai 2/15 → 87 % → 2★, vẫn vào ga. */
const WRONG_AT = new Set(["3/15", "9/15"]);

const shown = (ruby: string): string => parseRuby(ruby).map((s) => s.text).join("");
const keyOf = (ruby: string): string => `${shown(ruby)}|${parseRuby(ruby).map((s) => s.reading ?? "").join("")}`;

test("record", async ({ browser }) => {
  test.setTimeout(3 * 60 * 60_000);
  const rec = await openRecorder(browser);
  const { page, step } = rec;

  // Đáp án: đề + câu hỏi → các dạng đúng, mọi kiểu câu, cả hai sách (URL có thể đổi màn / chế độ)
  const answers = new Map<string, Set<string>>();
  for (const book of ["minna", "n3"] as const) {
    const res = await page.request.get(conjPath(CONJ_GROUP_SLUG.verb, book));
    expect(res.ok(), "không tải được bảng chia").toBe(true);
    const table = (await res.json()) as ConjTable;
    for (const it of conjItems(table, { book, ...(book === "minna" ? { upTo: 50 } : {}), kinds: Object.keys(CONJ_KINDS) as ConjKindSlug[] })) {
      const ask = it.kind === "c-to" ? `→ ${table.forms.find((f) => f.id === it.tags.form)!.name}` : it.question;
      const k = `${keyOf(it.prompt)} ${ask}`;
      answers.set(k, (answers.get(k) ?? new Set()).add(shown(it.answer)));
    }
  }
  const view = () =>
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

  await page.goto(URL_PATH);
  await expect(page.locator('[data-rail][data-ready="1"]')).toBeAttached();
  await page.clock.pauseAt(new Date(Date.now() + 2000));
  await step(36);
  await rec.scrollTo(page.locator("[data-stages]"));
  await step(24);

  // Đổi thử sang Nhận thể rồi quay lại chế độ ban đầu: người xem thấy game có nhiều chế độ
  const current = await page.locator('input[name="rail-mode"]:checked').getAttribute("value");
  const other = current === "chia" ? "nhan" : "chia";
  for (const v of [other, current]) await hoverClick(rec, page.locator(`label:has(input[name="rail-mode"][value="${v}"])`));

  const start = page.locator('[data-act="start"]');
  await start.evaluate((e) => {
    const r = e.getBoundingClientRect();
    if (r.bottom > innerHeight - 8) scrollBy({ top: r.bottom - innerHeight + 24, behavior: "instant" as ScrollBehavior });
  });
  await start.hover();
  await step(24);
  await start.click();
  // start() chờ setTimeout + tải three.js: cho đồng hồ chạy mà không chụp, tránh đoạn "Đang chuẩn bị…" đứng hình
  const play = page.locator('[data-screen="play"]');
  await rec.advanceUntil(() => play.isVisible(), "màn chơi");
  await expect(page.locator('[data-screen="play"].is-3d'), "cảnh 3D không hiện").toBeAttached({ timeout: 5000 });
  await step(20);

  const summary = page.locator('[data-screen="summary"]');
  const seen = new Set<string>();
  let lastKey = "";
  let wrongShown = 0;
  while (!(await summary.isVisible()) && rec.frames() < MAX_FRAMES - (PREVIEW ? 0 : TAIL)) {
    const v = await view();
    if (v.state !== "run" || v.key === lastKey) {
      await step(1);
      continue;
    }
    lastKey = v.key;
    const ok = answers.get(v.key);
    expect(ok, `đề lạ: ${v.key}`).toBeDefined();
    const right = v.signs.findIndex((s) => ok!.has(s));
    expect(right, `${v.key} → ${v.signs.join(" / ")}`).toBeGreaterThanOrEqual(0);
    const wrong = WRONG_AT.has(v.junction) && !seen.has(v.junction);
    seen.add(v.junction);
    const pick = wrong ? (right + 1) % 3 : right;
    await step(20); // người xem kịp đọc đề + 3 biển
    await page.keyboard.press(String(pick + 1));
    await step(12);
    await page.keyboard.press("Enter"); // chốt sớm, tàu tăng tốc
    // chạy tới khi qua ghi (pass) hoặc vào đường cụt (derail)
    for (let i = 0; i < 600; i++) {
      const s = (await view()).state;
      if (s === "pass" || s === "derail" || (await summary.isVisible())) break;
      await step(1);
    }
    if ((await view()).state === "derail") {
      wrongShown++;
      const meme = page.locator("[data-meme]");
      // meme 2,5 s + mờ 1 s (bảng lời giải hiện suốt lúc đó), rồi bấm tiếp ngay:
      // sau khi meme tắt cảnh đứng yên, giữ lâu hơn ~1 s là gate "đứng hình" fail
      for (let i = 0; i < 200 && !(await meme.isHidden()); i++) await step(1);
      await step(12);
      await hoverClick(rec, page.locator('[data-act="resume"]'), 10, 6);
    }
  }

  if (!PREVIEW) {
    await expect(summary, `hết ${MAX_FRAMES} khung mà chưa tới màn tổng kết`).toBeVisible();
    await expect(page.locator("[data-sum-stars]"), "tàu không vào ga, video không có cảnh thắng").toHaveAttribute("aria-label", /^[1-3] sao$/);
    expect(wrongShown, "video phải có cảnh chọn sai + meme").toBeGreaterThan(0);
    await step(TAIL);
  }
  expect(rec.errors, "trang có lỗi JS khi quay").toEqual([]);
  rec.done();
  await rec.ctx.close();
});
