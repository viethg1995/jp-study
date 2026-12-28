# Q2: Soạn và duyệt cặp

Phần chung: [README.md](README.md). Phụ thuộc: [Q1](q01-schema-build.md).

## File nguồn

`pipeline/enrichment/word-pairs/`: `counterpart.txt`, `antonym.txt`, `transitivity.txt`. Mỗi dòng một cặp, dòng `# by: ai` / `# by: user` áp cho các dòng bên dưới (như `accent/overrides.txt`).

## Cách làm

1. Thêm lệnh chỉ đọc `suggest-word-pairs`: tìm ứng viên từ JMdict (thẻ trái nghĩa, thẻ tự / tha động từ), chỉ in cặp có đủ hai vế trong từ vựng. Index JMdict hiện chưa giữ thẻ trái nghĩa → thêm trường và dựng lại cache. Thêm lệnh vào danh sách chỉ đọc của `approval-gate.mjs`.
2. AI chọn từ ứng viên và danh sách dưới, viết `gloss_vi` và câu が / を.
3. Đối chiếu tự / tha với JMdict; lệch → bỏ hoặc ghi chú để user quyết.
4. User duyệt theo từng loại (3 lượt), đổi header thành `# by: user`.

## Danh sách khởi đầu (chưa duyệt)

**Tự / tha, đủ hai vế trong Minna**

| Tự | Tha | Tự | Tha |
|---|---|---|---|
| 開きます mn-29-001 | 開けます mn-14-003 | 閉まります mn-29-002 | 閉めます mn-14-004 |
| つきます mn-29-003 | 点けます mn-14-001 | 消えます mn-29-004 | 消します mn-14-002 |
| 止まります mn-29-012 | 止めます mn-14-013 | 入ります mn-14-018 | 入れます mn-16-005 |
| 出ます mn-14-019 | 出します mn-16-006 | 始まります mn-33-006 | 始めます mn-16-012 |
| 集まります mn-47-004 | 集めます mn-18-005 | 変わります mn-35-002 | 変えます mn-23-004 |
| 壊れます mn-29-005 | 壊します mn-37-009 | 折れます mn-29-007 | 折ります mn-34-003 |
| 汚れます mn-29-009 | 汚します mn-37-010 | 付きます mn-29-010 | 付けます mn-34-005 |
| 外れます mn-29-011 | 外します mn-33-010 | 落ちます mn-43-007 | 落とします mn-29-014 |
| 掛かります mn-29-015 | 掛けます mn-38-008 | 並びます mn-42-005 | 並べます mn-30-004 |
| 戻ります mn-33-011 | 戻します mn-30-006 | 続きます mn-32-008 | 続けます mn-31-001 |
| 見つかります mn-34-006 | 見つけます mn-31-002 | 上がります mn-43-003 | 上げます mn-41-004 |
| 下がります mn-43-004 | 下げます mn-41-005 | 切れます mn-43-005 | 切ります mn-07-001 |
| 取れます mn-43-006 | 取ります mn-14-008 | 届きます mn-46-004 | 届けます mn-48-002 |
| 焼けます mn-46-008 | 焼きます mn-46-007 | 渡ります mn-23-008 | 渡します mn-46-001 |
| 降ります mn-16-002 | 降ろします mn-48-001 | 無くなります mn-43-008 | なくします mn-17-003 |

**Tự / tha, có vế N3**

直る n3-128 / 直す n3-129 · 治る n3-130 / 治す n3-131 · 亡くなる n3-132 / 亡くす n3-133 · 生まれる n3-134 / 産む n3-135 · 掛かる n3-145 / 掛ける n3-146 · 離れる n3-148 / 離す n3-149 · ぶつかる n3-150 / ぶつける n3-151 · こぼれる n3-152 / こぼす n3-153 · 片付く n3-155 / 片付ける n3-156 · むける n3-163 / むく n3-164 · 空く n3-168 / 空ける n3-169 · 冷える n3-172 / 冷やす n3-173 · 冷める n3-174 / 冷ます n3-175 · 動きます mn-21-007 / 動かす n3-147 · 沸く n3-178 / 沸かします mn-42-002

下がる n3-170 / 下げる n3-171 trùng từ với cặp Minna: gộp bằng `also` hoặc tách nếu nghĩa khác (下げる ở N3 là "thu dọn").

**Cần user quyết:** 売れます / 売ります, 過ぎます / 過ごします (nghĩa lệch nhau); 見えます / 見ます, 聞こえます / 聞きます (không phải cặp tự / tha thông thường, dễ nhầm với thể khả năng). Đề xuất: không đưa vào.

**Đối ứng**

- Đại từ: 私 mn-01-001 – 貴方 mn-01-002 (ghi chú: người Nhật thường gọi tên + さん thay cho あなた); 彼 mn-05-018 – 彼女 mn-05-019.
- Gia đình mình: 夫 mn-09-033 – 妻 mn-09-035; 父 mn-07-032 – 母 mn-07-033; 兄 mn-11-032 – 姉 mn-11-034; 弟 mn-11-036 – 妹 mn-11-038; 息子 mn-28-033 – 娘 mn-28-035; 祖父 mn-41-029 – 祖母 mn-41-030.
- Gia đình người khác: ご主人 mn-09-032 – 奥さん mn-09-034; お父さん mn-07-034 – お母さん mn-07-035; お兄さん mn-11-033 – お姉さん mn-11-035; 弟さん mn-11-037 – 妹さん mn-11-039; 息子さん mn-28-034 – 娘さん mn-28-036.
- Người: 男の人 mn-10-004 – 女の人 mn-10-005; 男の子 mn-10-006 – 女の子 mn-10-007; 先生 mn-01-008 – 学生 mn-01-010; 先輩 n3-003 – 後輩 n3-004.

**Trái nghĩa**

- Vị trí, thời gian: 上 mn-10-032 – 下 mn-10-033; 前 mn-10-034 – 後ろ mn-10-035; 右 mn-10-036 – 左 mn-10-037; 中 mn-10-038 – 外 mn-10-039; 表 mn-40-020 – 裏 mn-40-021; 東 mn-32-027 – 西 mn-32-028; 南 mn-32-029 – 北 mn-32-030; 入口 mn-33-026 – 出口 mn-33-027; 午前 mn-04-018 – 午後 mn-04-019; 戦争 mn-42-017 – 平和 mn-42-018.
- Tính từ: 大きい – 小さい, 新しい – 古い, いい – 悪い, 暑い – 寒い, 難しい – 易しい, 高い – 安い (giá), 高い – 低い (độ cao), 白い – 黒い, 好き – 嫌い, 上手 – 下手, 近い – 遠い, 速い – 遅い, 多い – 少ない, 重い – 軽い, 広い – 狭い, 長い – 短い, 強い – 弱い, 便利 – 不便, 静か – 賑やか, 忙しい – 暇, 面白い – つまらない, 簡単 – 複雑, 硬い – 軟らかい, 安全 – 危険, 濃い – 薄い, 太い – 細い, 嬉しい – 悲しい.
- Động từ: 開けます – 閉めます, 開きます – 閉まります, 点けます – 消します, つきます – 消えます, 起きます – 寝ます, 行きます – 来ます, 貸します – 借ります, 教えます – 習います, 買います – 売ります, 覚えます – 忘れます, 着ます – 脱ぎます, 乗ります – 降ります, 入ります – 出ます, 入れます – 出します, 押します – 引きます, 勝ちます – 負けます, 上げます – 下げます, 上がります – 下がります, 増えます – 減ります, 晴れます – 曇ります, 泣きます – 笑います, 太ります – 痩せます, 成功します – 失敗します, 輸出します – 輸入します, 入院します – 退院します, 出発します – 到着します, 入学します – 卒業します, 結婚します – 離婚します.

Ở mục gộp nhiều cách viết (`暑い, 熱い`; `速い, 早い`), vế phải ghi rõ dùng từ nào.

## Câu が / を

- Hai câu của một cặp nói về **cùng một vật**: ドアが閉まります / ドアを閉めます.
- Chỉ dùng từ vựng đến bài của cặp; cú pháp ruby theo `.claude/rules/vocab-examples.md`.
- Tự động từ chỉ sự di chuyển đi với を hoặc に: 橋**を**渡ります, 電車**を**降ります, 部屋**を**出ます, 部屋**に**入ります. Ghi rõ ở `note_vi`, và Q5 không dùng các cặp này cho câu hỏi が / を.

## Xong khi

User duyệt đủ 3 loại, `build` pass, không còn cặp tự / tha lệch JMdict mà chưa có ghi chú.

## Kết quả (2026-12-24): soạn xong, chờ user duyệt

| File | Số cặp | N5 | N4 | N3 |
|---|---|---|---|---|
| `counterpart.txt` | 23 | 17 | 5 | 1 |
| `antonym.txt` | 113 | 57 | 44 | 12 |
| `transitivity.txt` | 87 (174 câu) | 2 | 29 | 56 |

Tất cả là `# by: ai`. Duyệt: sửa thẳng trong 3 file `.txt`, đổi dòng đầu thành `# by: user` (hoặc chèn `# by: user` phía trên nhóm dòng đã duyệt, `# by: ai` phía trên phần còn lại), rồi chạy `build-word-pairs`.

Kiểm tra máy: 0 lỗi, 6 cảnh báo (ボタン, ひげ chưa có trong từ vựng). Cả 87 cặp tự / tha khớp nhãn JMdict; 16 vế JMdict ghi cả tự lẫn tha.

## Sai khác so với spec

- Lệnh là `check-word-pairs` (kiểm câu + so tự / tha với JMdict), thêm `--suggest` để in cặp còn thiếu, thay cho `suggest-word-pairs`. Đã thêm vào danh sách chỉ đọc của `approval-gate.mjs`.
- Thẻ trái nghĩa JMdict nằm ở cache riêng `jmdict-antonyms-v1.json`, không phải dựng lại index cũ.
- Nhiều cặp N3 hơn danh sách khởi đầu, vì N3 có nhiều động từ đủ hai vế mà cột `transitivity` để trống.
- Chỉ hai cặp không hỏi được が / を: 渡る / 渡す, 降りる / 降ろす. 入る và 出る dùng câu có đồ vật (かばんに本が入っています, 水が出ます) nên vẫn hỏi được; ghi chú nêu cách dùng khi chỉ người.
- Bỏ: 売れる / 売る, 過ぎる / 過ごす, 見える / 見る, 聞こえる / 聞く, 積もる / 積む (hay được xếp thành cặp nhưng câu không nói về cùng một vật).
- Chữ của mỗi vế theo cách viết của giáo trình; riêng cặp tự / tha có 付けます, 取れます, 濡れます ghi kanji để hai vế thấy chung gốc.

## Rà soát `transitivity.txt` (2026-12-28)

Sửa 13 cặp, vẫn là `# by: ai`, chờ user duyệt:

- **Đổi câu:** 当たる / 当てる (thêm 窓に), 返る (返ってきました), 写す (カメラで), 延びる / 延ばす (会議 → 出発, chỉ còn nghĩa hoãn), 立つ / 立てる (本 → テント). Tạo lại 8 file mp3.
- **Chỉ sửa câu dịch:** 外れる, 取れる, 届く / 届ける, 付ける, 掛かる / 掛ける, 伝わる, 覚ます.
- **Ghi chú:** 溜まる / 溜める (tiền thường viết 貯), 覚める / 覚ます (đánh thức người khác dùng 起こす).

## Rà soát `antonym.txt`, `counterpart.txt` (2026-12-28)

Không có cặp ghép sai. Sửa nghĩa / ghi chú của 10 cặp, vẫn là `# by: ai`, chờ user duyệt:

- **Nghĩa:** 太い / 細い, 就職 / 退職 (thẻ từ N3 vẫn ghi "Xin việc" theo sách), 積極的 / 消極的, 寝ます, 覚えます, 苦手, 不満, おじいさん / おばあさん.
- **Ghi chú:** 太っている / やせている, 亡くなります, きれい nghĩa "đẹp", おじいさん / おばあさん dùng để gọi ông bà mình và người già.

## Duyệt (2026-12-28)

User đã duyệt cả ba file → `# by: user`; `data/word-pairs.json` có `source: user`, `review: user`.
