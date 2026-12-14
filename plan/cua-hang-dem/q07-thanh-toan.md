# Q7: (Tùy chọn) Quầy thu ngân, đếm tiền 円

Phần chung: [README.md](README.md).

Chỉ làm khi user duyệt sau Q6. Cần thêm **giá món** → phải chốt nguồn giá (ghi tay trong `shop-items.json`, đánh dấu là giá giả lập của game).

## Ý tưởng

- Sau khi giao hàng, khách hỏi 「全部でいくらですか」; người chơi chọn cách đọc tổng tiền (vd 380円 さんびゃくはちじゅうえん) hoặc xếp đồng xu / tờ tiền 3D đúng số.
- Cách đọc số lớn lấy từ dữ liệu số đếm đã có (`numbers`, `c-en`); số không có sẵn trong bảng ô `readings` → dùng hàm đọc số của quiz số đếm (`n-num`), không tự viết luật mới.
- Biến âm hay sai: さんびゃく, ろっぴゃく, はっぴゃく, さんぜん, はっせん.

## Sai khác so với spec

Làm 2026-12-14 (user duyệt Q2–Q8). Giá **không** đưa vào dữ liệu: bảng `MODEL_PRICE` trong `lib/game/shop/data.ts` là giá giả lập của game (bội số của 10; xe, tivi, thú cưng không bán ở quầy), trang ghi chú rõ. Mẫu câu 「{全部|ぜんぶ}でいくらですか。」 thêm vào `shop-items.json` (mode `pay`, schema `ShopMode` thêm `pay`). Chỉ chọn cách đọc tổng tiền, chưa có xếp đồng xu 3D.
