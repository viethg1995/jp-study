# Chiến lược phát triển Lu-JP: SEO + Google AdSense

Cập nhật: 2026-12-31 (bản 3: thêm [tài khoản người dùng](../tai-khoan/README.md), hoãn mua domain).

**Định hướng:** Lu-JP là trang học tiếng Nhật miễn phí cho người Việt. SEO kéo người học đến, công cụ luyện tập giữ họ lại, AdSense là khoản thu phụ.

**Ba nút thắt, theo thứ tự:**

1. Chưa có trang ngữ pháp nào, trong khi đây là nhóm nội dung được kỳ vọng kéo nhiều traffic nhất.
2. Chưa có domain riêng (user chốt 2026-12-31: mua sau khi đánh giá hiệu quả hệ thống).
3. Chỉ có một người biên tập và duyệt nội dung.

Phần kỹ thuật SEO không còn là nút thắt: phần lớn đã xong (mục 1).

Đây là **kế hoạch tổng thể**. Phần tách ra kế hoạch riêng: [tài khoản, đồng bộ tiến độ, bảng xếp hạng](../tai-khoan/README.md) (ACC-01, ACC-02).

---

## 1. Hiện trạng (2026-12-30)

| Hạng mục | Trạng thái |
|---|---|
| Kiến trúc | Astro, xuất HTML tĩnh, chạy trên Cloudflare Pages (bản GitHub Pages gắn `noindex`) |
| Sitemap, robots, canonical, title, description, breadcrumb | Xong, có gate `check:seo` chặn lỗi khi build |
| Sitemap trên trang thật | HTTP 200, `application/xml`, 2.506 URL |
| Search Console | Đã gắn mã xác minh; chưa xem số trang được index |
| Thống kê | Cloudflare Web Analytics, có số liệu từ 2026-12-09; báo cáo hằng tháng đã chạy đúng (PR #42) |
| Nguồn truy cập | Chủ yếu Facebook và truy cập trực tiếp; **Google gần như chưa có**. Lượt xem giảm nhanh sau đỉnh giữa tháng 12 |
| Kanji, từ vựng, chia thể, đếm số, từ nối, luyện dịch | Đã có trang |
| Quiz, flashcard, luyện viết, audio, game | Đã có |
| Ngữ pháp | **Chưa có trang**; `data/grammar/` trống, mới có 50 file nguồn (bài 1–50) |
| N2–N1 | Chưa có dữ liệu |
| Trang chính sách, liên hệ | Đã có; chính sách sửa ở PR #41 |
| Trang giới thiệu, điều khoản | Chưa có |

Số URL theo nhóm: Kanji 1.575, chia thể 776, từ vựng 73, luyện dịch 44, đếm số 31, còn lại 7.

---

## 2. Định vị và phạm vi

- **Người học:** người Việt học N5–N3, nhất là người theo giáo trình みんなの日本語.
- **Điểm khác biệt:** đọc xong luyện được ngay (quiz, luyện viết, chia thể, game), không chỉ có bài viết.
- **Làm trong 6 tháng này:** ngữ pháp N5, một phần N4, bài so sánh các điểm dễ nhầm.
- **Hoãn:** N2–N1, đề thi thử JLPT, cộng đồng (diễn đàn, bình luận).
- **Làm song song:** [tài khoản, đồng bộ tiến độ, bảng xếp hạng](../tai-khoan/README.md) để giữ người học quay lại. Không thay được việc viết ngữ pháp.
- **Bản tiếng Anh** (nhánh `feat/da-ngon-ngu`): để `noindex` đến khi duyệt xong, vì nội dung còn là AI nháp và sẽ làm tăng mạnh số trang chưa kiểm.

---

## 3. URL

**Giữ nguyên mọi URL đang chạy.** Đổi cấu trúc sẽ tốn redirect mà không có lợi rõ ràng. Chỉ thêm route mới:

```text
/ngu-phap/                 Danh sách theo cấp
/ngu-phap/n5/, /n4/        Danh sách bài theo cấp
/ngu-phap/<bài>/           Ngữ pháp của một bài
/bai-viet/<slug>/          Bài so sánh, hướng dẫn
/gioi-thieu/, /dieu-khoan/
```

Tên route là đề xuất, chốt khi lập kế hoạch kỹ thuật. ID ngữ pháp theo quy ước sẵn có (`g-01-2`).

---

## 4. Nội dung

### 4.1. Mục tiêu: 40–50 trang mới trong 6 tháng

Giả định duyệt được **2 trang/tuần**, bắt đầu từ tuần 3. Nếu sức duyệt thực tế khác, sửa số lượng chứ không hạ chuẩn duyệt.

| Nhóm | Số trang | Ghi chú |
|---|---:|---|
| Ngữ pháp N5 (bài 1–25) | 25 | Ưu tiên số 1 |
| Bài so sánh, dễ nhầm | 12 | Viết xen kẽ với N5 |
| Ngữ pháp N4 (từ bài 26) | khoảng 9 | Phần còn lại làm sau tháng 6 |
| **Tổng** | **khoảng 46** | |

Ứng viên cho bài so sánh: は / が, ている / てある, そうです / ようです, に / で, あげる / くれる / もらう, たら / ば / と / なら, tự / tha động từ, âm On / âm Kun, 214 bộ thủ, cách nhớ Kanji. Đây là danh sách hạt giống, chưa kiểm lượng tìm kiếm; chọn lại theo truy vấn trong Search Console và [Keyword Planner](https://ads.google.com/home/tools/keyword-planner/).

### 4.2. Khuôn một trang ngữ pháp

1. Ý nghĩa, nói gọn ngay đầu trang.
2. Cấu trúc.
3. Các trường hợp dùng.
4. Ví dụ Nhật – Việt, có furigana.
5. So sánh với mẫu dễ nhầm.
6. Lỗi thường gặp.
7. Bài tập có giải thích vì sao đúng, vì sao sai.
8. Link sang từ vựng của bài, chia thể, quiz.

Độ dài theo nhu cầu người đọc, không đặt số từ tối thiểu.

### 4.3. Quy trình

Chọn chủ đề → dàn ý → AI viết nháp (đánh dấu `ai-draft`) → **người duyệt** → build qua gate → xuất bản → theo dõi Search Console.

Không xuất bản hàng loạt nội dung chưa duyệt. Dữ liệu ngữ pháp đi qua pipeline như các phần khác, không viết thẳng vào `data/`.

### 4.4. Bản quyền (chặn, phải xong trước khi đăng ngữ pháp)

- **Chưa rõ nguồn gốc 50 file trong `sources/grammar/md/`.** Cần xác nhận là tự soạn hay trích từ sách, tài liệu.
- Nếu là trích: chỉ dùng để biết bài nào dạy điểm nào, còn giải thích và ví dụ phải tự viết lại.
- AdSense [không cho đặt quảng cáo trên nội dung sao chép hoặc có bản quyền của người khác](https://support.google.com/adsense/answer/10015918?hl=en).
- 38 câu ví dụ ở trang Từ nối đã trích từ các file này, cần rà cùng lúc.

---

## 5. Rủi ro trang mỏng

Site có 2.506 URL, phần lớn sinh từ dữ liệu. Google cảnh báo về [trang có ít hoặc không có nội dung](https://support.google.com/adsense/answer/10015918?hl=en) và việc [tạo nhiều trang mà không thêm giá trị cho người dùng](https://developers.google.com/search/docs/fundamentals/using-gen-ai-content).

| Nhóm | Đánh giá ban đầu | Hướng xử lý |
|---|---|---|
| Chia thể (776) | Rủi ro cao nhất: 2 trang xem thử có 1.100–1.500 ký tự, gần như cùng khuôn | Quyết theo dữ liệu, xem dưới |
| Trang chữ Kanji | Trang 日 khá dày: mẹo nhớ, nét, ví dụ, chữ cùng âm | Giữ; kiểm thêm vài chữ ít ví dụ |
| Flashcard, luyện viết theo bài | Chủ yếu là công cụ, ít chữ | Xem Search Console rồi quyết |

Cách quyết cho nhóm chia thể, trước khi nộp AdSense:

- Trang có impression: giữ và làm dày (câu ví dụ, lỗi hay gặp).
- Trang không có impression sau khoảng 3 tháng: gộp hoặc `noindex`. Trang vẫn dùng được từ trong site.

---

## 6. Việc phải sửa ngay

1. ✅ **Chính sách quyền riêng tư** (PR #41): đã nêu rõ Cloudflare Web Analytics.
2. ✅ **Báo cáo thống kê ghi 0** (PR #42): variable `CF_WEB_ANALYTICS_SITE_TAG` bị điền bằng chính tên biến. Đã sửa variable; script giờ chặn mã sai và cảnh báo khi cả tháng bằng 0.
3. **Ghi baseline Search Console:** số trang được index, impression, click, 20 truy vấn đầu.

Repo công khai nên **không ghi số liệu truy cập vào đây**. Xem ở phần Summary và Artifacts của workflow "Analytics report" (artifact giữ 90 ngày, tải về nếu muốn lưu lâu).

Chưa cần GA4: Cloudflare Web Analytics đủ cho giai đoạn này, còn GA4 thêm cookie và việc xin đồng ý.

---

## 7. Chuyển sang domain riêng

**Hoãn:** user sẽ mua sau khi đánh giá hiệu quả hệ thống. Chuyển càng muộn thì càng nhiều thứ hạng và người dùng phải chuyển theo, và AdSense (mục 8) phải chờ domain. `lu-jp.vn` chỉ là tên dự kiến; ngày 2026-12-30 chưa có DNS, nhưng cần tra ở nhà đăng ký mới biết còn mua được không.

**Rủi ro chính: mất tiến độ học.** `localStorage` gắn với từng domain. Nếu bật 301 ngay, người dùng cũ không còn cách lấy lại dữ liệu ở `lu-jp.pages.dev`. Vì vậy phải theo thứ tự:

1. Mua domain, gắn vào Cloudflare Pages.
2. Tài khoản và đồng bộ đã chạy trên domain cũ ([Q5](../tai-khoan/q05-mo-cho-nguoi-dung.md)); nhắc người có tiến độ mà chưa có tài khoản đăng ký.
3. Đổi `CF_PAGES_SITE_URL` để canonical và sitemap trỏ về domain mới; xác minh domain mới trong Search Console.
4. Chờ 2–4 tuần cho người dùng đăng ký và đồng bộ.
5. Bật 301 toàn bộ `lu-jp.pages.dev` sang URL tương ứng (Bulk Redirects của Cloudflare; file `_redirects` không chuyển hướng theo domain được).
6. Khai báo Change of Address trong Search Console nếu công cụ chấp nhận; cập nhật các nơi ghi domain cũ (Turnstile, CORS của hai Worker chấm bài và `api/`, chân trang in).

---

## 8. AdSense

### 8.1. Điều kiện

- Chủ tài khoản từ 18 tuổi, nội dung gốc và có chất lượng, truy cập được mã HTML ([điều kiện](https://support.google.com/adsense/answer/9724?hl=en)). Trang này không nêu mức traffic tối thiểu.
- Tiếng Việt [được hỗ trợ](https://support.google.com/adsense/answer/9727?hl=en).
- Không tìm thấy quy định chính thức nào cấm `pages.dev`; chỉ có [một lập trình viên kể](https://dev.to/morinaga/why-google-adsense-will-not-approve-a-vercelapp-site-110b) bị từ chối với `vercel.app`. Vẫn nộp bằng domain riêng để tránh rủi ro.
- Xét duyệt [thường mất vài ngày, có khi 2–4 tuần](https://support.google.com/adsense/answer/12169212?hl=en).

### 8.2. Checklist trước khi nộp

- [ ] Domain riêng chạy ổn, 301 đã bật.
- [ ] Đủ 25 trang ngữ pháp N5 đã duyệt, cùng ít nhất 5 bài so sánh.
- [ ] Đã rõ bản quyền nguồn ngữ pháp (mục 4.4).
- [ ] Đã xử lý nhóm trang mỏng (mục 5).
- [ ] Có trang Giới thiệu, Điều khoản; chính sách đã nói về cookie quảng cáo và tài khoản người dùng.
- [ ] Đã chọn cách xin đồng ý cookie cho khách từ châu Âu.
- [ ] BE ở cùng domain, token đăng nhập đã chuyển sang cookie `HttpOnly` (ACC-03). Script quảng cáo đọc được `localStorage`.

### 8.3. Đặt quảng cáo

- **Có:** trang ngữ pháp, bài viết, trang chữ Kanji. Bắt đầu với 1–2 vị trí, sau phần mở đầu và trước phần bài tập.
- **Không:** quiz, flashcard, game, luyện viết, luyện dịch, mời cà phê, trang chính sách, đăng ký, đăng nhập, tài khoản, xếp hạng, kiểm tra bài.
- Không đặt sát nút trả lời hay nút điều hướng. Chừa sẵn chiều cao để trang không bị giật.
- Thêm `ads.txt` sau khi được duyệt.

### 8.4. Doanh thu dự kiến

Công thức: `doanh thu = lượt xem / 1000 × RPM`. RPM dưới đây là giả định, không phải số đo.

| Lượt xem/tháng | RPM $0,5 | RPM $1 | RPM $2 |
|---:|---:|---:|---:|
| 9.000 (3.000 click × 3 trang) | $4,5 | $9 | $18 |
| 50.000 | $25 | $50 | $100 |
| 100.000 | $50 | $100 | $200 |

Ngưỡng thanh toán thường là $100. Ở mức 9.000 lượt xem, mất khoảng 6–22 tháng mới nhận lần đầu. Khoản này có thể đủ bù tiền domain, không bù được công sức. Vì vậy không đánh đổi trải nghiệm học lấy quảng cáo.

---

## 9. Lộ trình 6 tháng

| Thời gian | Việc | Xong khi |
|---|---|---|
| Tuần 1–2 | Mục 6; xác nhận nguồn ngữ pháp; bắt đầu tài khoản (Q1–Q2); Giới thiệu, Điều khoản | Chính sách đúng, có baseline |
| Tuần 3–6 | Schema và trang ngữ pháp; những bài N5 đầu tiên; mở tài khoản và đồng bộ (Q3–Q5) | Người dùng đăng ký và đồng bộ được |
| Tháng 2–4 | Ngữ pháp N5 và bài so sánh, 2 trang/tuần; xem Search Console hằng tuần; kiểm tra bài (Q6); XP, xếp hạng (Q7–Q8) nếu số liệu sau Q5 cho thấy đáng làm; **quyết định mua domain, chậm nhất tháng 3** nếu muốn nộp AdSense cuối tháng 4 | 25 trang N5, ít nhất 5 bài so sánh |
| Cuối tháng 4 | Quyết nhóm chia thể; rà checklist 8.2; nộp AdSense | Đã nộp |
| Tháng 5–6 | Bài so sánh còn lại, ngữ pháp N4; sửa trang có impression cao mà CTR thấp; bật quảng cáo nếu được duyệt | Khoảng 46 trang |

Nếu bị từ chối: sửa theo lý do Google nêu rồi nộp lại, không tăng số bài để đối phó.

---

## 10. KPI

Đây là mục tiêu quản trị, không phải dự báo. Hai tháng đầu chỉ đo baseline.

| Chỉ số | Hết tháng 2 | Hết tháng 4 | Hết tháng 6 |
|---|---:|---:|---:|
| Trang nội dung mới (tích lũy) | khoảng 12 | khoảng 30 | khoảng 46 |
| Click từ Google/tháng | Có baseline | Tăng so với baseline | Hướng tới 3.000 (rất tham vọng, đặt lại sau khi có baseline Search Console) |
| Tỷ lệ trang được index | Có baseline | Tăng | Tăng |
| AdSense | – | Đã nộp | Có kết quả |

Câu hỏi hằng tuần:

1. Trang mới nào đã được index?
2. Truy vấn nào bắt đầu có impression?
3. Trang nào impression cao mà CTR thấp?
4. Người đọc trang ngữ pháp có sang quiz, chia thể không?

---

## 11. Backlog

| ID | Việc | Ưu tiên | Phụ thuộc |
|---|---|---|---|
| FIX-01 | ✅ Sửa chính sách quyền riêng tư (PR #41) | P0 | – |
| FIX-02 | ✅ Báo cáo thống kê ghi 0 (PR #42) | P0 | – |
| SEO-01 | Ghi baseline Search Console | P0 | – |
| CON-01 | Xác nhận nguồn gốc 50 file ngữ pháp | P0 | – |
| DOM-01 | Mua domain, gắn vào Cloudflare Pages | P1 | User đánh giá hiệu quả |
| ACC-01 | Tài khoản, đồng bộ, mở cho người dùng ([Q1–Q5](../tai-khoan/README.md)) | P0 | – |
| ACC-02 | Kiểm tra bài, XP, bảng xếp hạng, trang chủ ([Q6–Q8](../tai-khoan/README.md)) | P1 | ACC-01; Q7–Q8 chờ số liệu sau Q5 |
| ACC-03 | BE sang `api.<domain>`, token sang cookie `HttpOnly` ([Q5](../tai-khoan/q05-mo-cho-nguoi-dung.md)) | P1 | DOM-01, ACC-01 |
| DOM-03 | Đổi canonical, chờ, bật 301 | P1 | DOM-01, ACC-01 |
| CON-02 | Schema và pipeline ngữ pháp | P0 | CON-01 |
| CON-03 | Trang ngữ pháp và danh sách | P0 | CON-02 |
| CON-04 | Nội dung ngữ pháp N5 (25 trang) | P0 | CON-03 |
| CON-05 | Khuôn bài viết và 12 bài so sánh | P1 | CON-01 |
| CON-06 | Ngữ pháp N4 | P1 | CON-04 |
| SEO-02 | Gộp, làm dày hoặc `noindex` nhóm chia thể | P1 | SEO-01 |
| SEO-03 | Schema `Article` cho bài viết | P1 | CON-05 |
| WEB-01 | Trang Giới thiệu, Điều khoản | P1 | – |
| ADS-01 | Rà checklist và nộp AdSense | P1 | DOM-03, ACC-03, CON-04, SEO-02, WEB-01 |
| ADS-02 | Đặt quảng cáo, `ads.txt`, xin đồng ý cookie | P2 | ADS-01 |

---

## 12. Cần chốt

| # | Câu hỏi | Ảnh hưởng |
|---|---|---|
| 1 | 50 file ngữ pháp là tự soạn hay trích từ sách, tài liệu? | Nếu trích thì phải viết lại, CON-04 lâu hơn |
| 2 | Duyệt được bao nhiêu trang mỗi tuần? | Đang giả định 2; quyết định mục 4.1, 9, 10 |
| 3 | Khi nào mua domain, chọn tên nào? | DOM-01; mua sau tháng 3 thì lùi việc nộp AdSense |
