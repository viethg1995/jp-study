---
paths:
  - "web/**"
---

# Frontend (`web/`, Astro + TypeScript)

- Mặc định là HTML tĩnh. Phần tương tác (flashcard, quiz) dùng **script thường** (`<script>` + TS module trong `lib/`), không Preact — quyết định D1 ở `plan/quiz/README.md` (nhẹ hơn ~6KB gzip, không hydrate). Preact island chỉ cân nhắc khi state phức tạp (SRS).
- TypeScript strict, không dùng `any`.
- Font tiếng Nhật: `"Noto Sans JP"`. Mobile-first.
- `astro.config.mjs` phải có `site` và `base` đúng với đường dẫn GitHub Pages — lấy từ biến môi trường `SITE_URL`, `BASE_PATH` (mặc định localhost, `/`). Link nội bộ luôn ghép `import.meta.env.BASE_URL`.
- **Astro ghim 7.3.8** (bản 7.4+ đòi Node ≥ 22.23.4, máy đang Node 22.21). Nâng Node rồi mới nâng Astro.
- Schema zod ở `web/src/lib/schemas.ts` (chỉ import `astro/zod`, để Node chạy được gate) phải khớp `schemas.py` — `npm run check:schema` so với `data/_schema/`; gate **không** so ràng buộc (min/max/regex) và danh sách `POS_CODES`, phần đó vẫn phải tự giữ khớp. `content.config.ts` chỉ khai báo collection. Parser ruby ở `web/src/lib/ruby.ts` phải khớp `transform/examples.py`.
- **SEO:** mỗi trang truyền `description` cho `Base` (trang động tự soạn từ dữ liệu, cắt bằng `clip()` ở `lib/seo.ts`); `Base` tự sinh canonical (bỏ query), Open Graph, favicon. Mỗi trang đúng một `<h1>`. `sitemap.xml` do integration trong `astro.config.mjs` ghi lúc build (bỏ 404 và endpoint `.json`); `robots.txt` ở `pages/robots.txt.ts`. Trang không cần index → `noindex`.
- **Cỡ chữ** (plan/co-chu): kích thước chữ / khung viết bằng `rem` / `em`, px chỉ cho viền, outline, bóng (đổi `font-size` của `<html>` thì cả trang to theo). `clamp(a, Nvw, b)` → `clamp(a-rem, calc(Nvw * var(--fs)), b-rem)`. Media query viết bằng `rem` (luôn tính theo 16px, không theo cỡ chữ chọn). Khối nhiều cột cần gập khi chữ to → container query (`@container` + `@xs:`…). CSS chỉ riêng cho cỡ lớn → `html[data-fs] …`. CornerDock (nút nổi + popup cỡ chữ) giữ cỡ gốc ở mọi thiết bị, header giữ cỡ gốc trên điện thoại (`zoom: calc(1 / var(--fs))`). `<fieldset>` chứa hàng flex → thêm `min-w-0`.
- Công tắc hiển thị (ẩn furigana, che bản dịch, lọc chờ duyệt) làm bằng CSS `:has()` + checkbox — không cần JS.
- Stack: script thường (tương tác), Tailwind CSS, Pagefind (tìm kiếm), `@vite-pwa/astro` (offline), `localStorage` (trạng thái).

## localStorage

Mọi truy cập `localStorage`/`sessionStorage` đi qua `src/lib/storage.ts`. Mọi key phải có prefix `jp:` và được liệt kê trong bảng dưới (gate `npm run check:storage` đọc bảng này — giữ đúng định dạng: key trong backtick ở cột đầu, phần biến viết `{id}`, vd `` `jp:srs:{id}` ``).

| Key | Nội dung |
|-----|----------|
| `jp:quiz:wrong` | Câu quiz hay sai (Q10): `{"v":1,"items":{"<id câu>":{"w":số lần sai,"s":số lần đúng liên tiếp,"t":giây}}}` — mọi trang quiz dùng chung; đúng 3 lần liên tiếp → xóa; tối đa 1.000 câu (`lib/quiz/wrong.ts`) |
| `jp:known` | **sessionStorage** — từ / chữ đã thuộc của bài flashcard đang mở (nút "Đã thuộc" ở chế độ Từng thẻ, từ vựng và Kanji, script `components/ui/card-deck.ts`): `{"v":1,"lesson":"vocabulary/n3/1","items":["n3-001",…]}` (Kanji: `"lesson":"kanji/n5/gt-3","items":["k-日",…]`). Chỉ giữ khi tải lại trang (F5); mọi cách vào trang khác (link, Back, bài khác) → reset rỗng (`lib/known.ts`) |
| `jp:font-scale` | Cỡ chữ toàn site ([plan/co-chu](../../plan/co-chu/README.md)): `"s"` Tiểu · `"m"` Trung · `"l"` Đại; thiếu/lạ → Tiểu. Script đầu trang `FONT_SCALE_BOOT` (trong `lib/storage.ts`, nhúng inline ở `Base.astro`) gắn `<html data-fs>` trước khi vẽ; đọc/ghi qua `lib/font-scale.ts`, nút "Aa" trong CornerDock |
| `jp:theme` | Giao diện ([plan/che-do-toi](../../plan/che-do-toi/README.md)): `"system"` Theo hệ thống (mặc định) · `"light"` Sáng · `"dark"` Tối; thiếu/lạ → system. Script đầu trang `THEME_BOOT` (trong `lib/storage.ts`, nhúng inline ở `Base.astro`) gắn `<html data-theme="dark">` trước khi vẽ (system → theo `prefers-color-scheme`); đọc/ghi qua `lib/theme.ts`, dòng "Giao diện" trong popover "Aa" (DisplayPicker). Trang `Base forceLight` (`<html data-theme-lock="light">`) luôn sáng |
| `jp:audio:auto` | "Tự đọc khi sang thẻ" ở flashcard từ vựng ([plan/audio-tu-vung](../../plan/audio-tu-vung/README.md) Q4): `"1"` bật · `"0"` tắt; thiếu/lạ → tắt. Công tắc `#toggle-autoplay` (LessonView), đọc/ghi qua `lib/audio-auto.ts`; chỉ đọc ở chế độ Từng thẻ, sau khi người dùng đã tương tác (sự kiện `deck:show` từ `card-deck.ts`) |
| `jp:probe` | Khóa tạm để thử localStorage có dùng được không (`storageAvailable`, ghi rồi xóa ngay) |

## Lệnh

```bash
cd web
npm run dev                        # http://localhost:4321
npm run build                      # check:gates + test + astro check + build — phải pass trước khi push
npm run check:gates                # chỉ chạy gate schema + localStorage (nhanh)
npm run test                       # unit test (node --test, không thư viện ngoài)
npm run test:e2e                   # e2e Playwright trên dist/ (chạy sau build)
```

## Test

- File `src/**/*.test.ts`, chạy bằng `node:test` + `node:assert/strict`; `npm run build` đã gồm `npm run test`.
- `scripts/register-ts.mjs` thêm đuôi `.ts` cho import tương đối (Vite cho phép bỏ đuôi, Node thì không). Module được test chỉ `import type` từ `content.config`/`astro:*` — import giá trị từ `astro:content` sẽ không chạy được dưới Node.
- Đọc `data/` trong test qua `src/test/data.ts` (parse bằng zod ở `lib/schemas.ts`, như content collection). Test chạy trên **dữ liệu thật**: kiểm bất biến (vd đáp án đúng không lọt vào đáp án nhiễu), không chụp snapshot cả file.
- **E2E** (`e2e/*.spec.ts`, Playwright ghim **1.64.1**): chạy trên bản build tĩnh `dist/` qua `scripts/serve-dist.mjs` (server tĩnh nhỏ, hỗ trợ `BASE_PATH`; không dùng `astro preview` vì bản này chạy nền và từ chối khi đã có server khác). Hai project: `desktop` 1280px, `mobile` 375px. Fixture `e2e/fixtures.ts`: chặn mạng ngoài (Google Fonts trả CSS rỗng) và tự fail khi trang có lỗi JS/console.
  - Máy mới: `npx playwright install --only-shell chromium` (tải vào `~/.cache/ms-playwright`, ngoài repo).
  - Thử với đường dẫn GitHub Pages: `BASE_PATH=/jp-study/ npx astro build && BASE_PATH=/jp-study/ npm run test:e2e`, xong build lại bản thường.
  - Mỗi trang quiz mới (Q4–Q8) phải có file spec e2e; checklist kiểm tay ở `plan/quiz/README.md` (mục Checklist) làm tự động hết mức có thể.

## Hệ thống thiết kế (chi tiết: `plan/design-system.md`)

- Màu chỉ qua token ở `src/styles/tokens.css` (class `text-ink`, `bg-surface`, `border-line`, `text-primary`…). Gate `npm run check:tokens` chặn màu thô Tailwind (`text-red-500`), mã hex ngoài `tokens.css`, và (E3) `text-surface` trên nền đặc. **Chữ / icon trên nền đặc** dùng `text-on-primary` (trên `bg-primary`…) / `text-on-ink` (trên `bg-ink`), không dùng `text-surface` — chuẩn bị chế độ tối ([plan/che-do-toi](../../plan/che-do-toi/README.md)), nơi `surface` là xám đậm.
- **Chế độ tối** ([plan/che-do-toi](../../plan/che-do-toi/README.md)): chỉ đổi token — khối `html[data-theme="dark"]` cuối `tokens.css` đặt lại semantic token, component **không** dùng biến thể `dark:`. Thêm token màu / bóng mới → phải có giá trị tối (test `src/test/theme-tokens.test.ts` bắt thiếu + kiểm tương phản WCAG cả hai chế độ). Bóng đổ dùng token `--shadow-*` (không `color-mix` với `ink` — ở chế độ tối ink là màu sáng). Trang có bảng màu riêng không có bản tối → `<Base forceLight>`. e2e ghim `colorScheme: "light"` (playwright.config); spec cần tối dùng `presetTheme` / `emulateMedia`. Đổi giao diện bằng tay có animation mặt trời / mặt trăng 2s khóa toàn trang (`lib/theme-anim.ts`, `THEME_ANIM_MS`; bỏ qua khi `prefers-reduced-motion`) → spec bấm Sáng/Tối dùng `test.use({ reducedMotion: "reduce" })`.
- Xanh dương = hành động/nhấn mạnh; **đỏ chỉ cho lỗi + logo** (không dùng để đánh dấu nội dung học); nhãn meta (loại từ, Hán-Việt) dạng chữ xám, không tô màu.
- Thư mục component: `ui/` (cơ bản, không biết tiếng Nhật) → `jp/` (Furigana…) → feature (`vocab/`, `kanji/`…); `layout/` cho khung trang (Sidebar). Menu cấu hình ở `lib/nav.ts` — thêm phần học mới: thêm mục ở đây (href null = Sắp có). Phụ thuộc một chiều `pages → feature → jp → ui`; chỉ `pages/` gọi `getCollection`.
- **Trang quiz** (`components/quiz/QuizRunner.astro`): luồng thiết lập → "Bắt đầu" → làm bài (tùy chọn khóa, khung thu thành 1 dòng tóm tắt; Furigana đổi bằng chip "✓ Furigana" trong thẻ — bật/tắt chính radio dòng `[data-q-keep]`) → tổng kết → "Đổi tùy chọn"; `setFilter` chỉ ghi nhận bộ lọc, tải deck khi bấm Bắt đầu (riêng Số câu "Tự nhập": tải sẵn để đếm, hiện "/ N câu" + nút "Tất cả" bám theo N). **Số câu một lượt (10/20/100/Tự nhập) không vượt số câu thật của bộ lọc** (N = tổng mọi loại câu đang chọn; `start()` hạ về N, `parseRoundSize` ở `core.ts`) → một lượt không hỏi lại câu đã hỏi (e2e: helper `startQuiz` / `finishRound` (tự xác nhận "Kết thúc") / `backToSetup` ở `e2e/fixtures.ts`). Tùy chọn mới đặt trong slot sẽ tự bị khóa (runner disable mọi input/select/button trong `.quiz-options`). bộ lọc đặt trong slot `filters`, mỗi dòng một phần tử, nhãn dòng có class `seg-label` (Segmented có sẵn) để thẳng cột trong khung "Tùy chọn luyện tập". **Chọn một** = Segmented nền đặc; **chọn nhiều** = nút bo tròn nền nhạt + ✓ (`has-checked:bg-primary-soft`) kèm dòng giải thích. Nhiều loại câu → truyền `kindLabels` (nhãn loại ở góc thẻ) và `balanceKinds` (chia đều số câu mỗi loại); trộn nhiều phần (trang tổng `/luyen-tap/`) → `balanceParts` (chia đều theo phần = tiền tố kind `v-`/`k-`/`c-`/`n-`, trong phần theo loại câu). Trang tổng dùng lại đúng file deck của trang từng phần (`lib/quiz/mix.ts`). **Deck chia chunk theo nhóm bài** (Q12, `lib/quiz/chunks.ts`: Minna 5 bài, N3 3 bài/file, `n5-dien-01.json`; bảng chia theo sách `dong-tu-minna.json`) — endpoint, trang từng phần và `mixFiles` cùng gọi `chunkPaths` / `conjPath`, đổi cách chia chỉ sửa `chunks.ts`; câu gắn nhiều bài nằm ở mọi chunk chứa bài đó → gộp phải `uniqueById`. Đề có `[[…]]` (vd `[[大]]学`) → runner tô xanh + gạch chân phần đó. Deck quá lớn để đóng gói sẵn (chia thể) → tải dữ liệu gọn rồi sinh câu trên trình duyệt: `setFilter(filter, urls, toItems)`; unit test phải chạy hàm sinh trên toàn bộ dữ liệu + `checkDeck`. Câu ít hơn 4 lựa chọn: khai báo ở `MIN_POOL_BY_KIND` (validate.ts). Ẩn/hiện dòng lọc bằng thuộc tính `hidden` (không dùng class `hidden` trên phần tử có `flex` — hai class xung đột). Câu hỏi: `hint` chỉ cho gợi ý **cần để trả lời** (câu dịch của câu điền từ, "nghĩa: …" của từ nhiều cách đọc) — luôn hiện dưới đề; thông tin phụ (bài, loại từ, nghĩa ở chia thể, số nét…) ghi vào `info` (mỗi ý một dòng bằng `\n`) → icon ⓘ (màu `primary`) sau nhãn loại câu: hover trên máy có chuột (click chuột không ghim — runner bỏ qua `pointerType === "mouse"`), chạm/Enter để bật tắt. **Gõ kana** (Q9, **đang tạm ẩn**: công tắc `TYPING_ENABLED = false` ở `lib/quiz/typing.ts` thắng prop `typing`): prop `typing` thêm dòng "Trả lời: Chọn đáp án · Gõ kana" (URL `?tra-loi=go`, runner tự gắn); câu thuộc `TYPABLE_KINDS` (`lib/quiz/typing.ts`) có phần đọc toàn kana → ô nhập (romaji → kana ngay khi gõ, `lib/quiz/romaji.ts`), chấm `Session.answerTyped`; loại câu mới có đáp án là cách đọc → thêm vào `TYPABLE_KINDS`. **Câu hay sai** (Q10): runner tự ghi mọi câu trả lời vào `jp:quiz:wrong` (`lib/quiz/wrong.ts`) và thêm dòng "Câu hỏi: Tất cả · Câu hay sai (N)" + Xóa (URL `?on=sai`, runner tự gắn sau `setFilter` — trang phải ghi URL **trước** khi gọi `setFilter`); phạm vi = `wrongKinds` (mặc định khóa `kindLabels`) — trang không có `kindLabels` phải truyền `wrongKinds`. ID câu là khóa lưu → đổi ID phải kèm migration. Câu hỏi có furigana → truyền `furiganaToggle` (dòng Hiện/Ẩn; chỉ ẩn ở câu hỏi + lựa chọn, phản hồi vẫn hiện).
- **Không hiển thị thông tin biên tập** (provenance `ai-draft`/`user`, `review`, trạng thái duyệt) trên web — người học chỉ thấy nội dung học. Theo dõi duyệt bằng pipeline (`build`, `check-examples`).
