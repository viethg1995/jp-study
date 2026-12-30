# Q1: Lõi sao lưu

Phần chung: [README.md](README.md).

## File

| File | Việc |
|---|---|
| `web/src/lib/backup.ts` | Mới. Hàm thuần: đóng gói, đọc, gộp, tóm tắt |
| `web/src/lib/backup-code.ts` | Mới. JSON ↔ mã (gzip + base64url), bất đồng bộ |
| `web/src/lib/backup.test.ts`, `backup-code.test.ts` | Mới |
| `web/src/lib/storage.ts` | Thêm `tryWriteString(key, value): boolean` và `removeKey(key)` |
| `web/src/lib/quiz/wrong.ts` | Export `prune` để dùng lại giới hạn 1.000 câu |

Cần `tryWriteString` vì `writeString` hiện nuốt lỗi: nhập xong mà bộ nhớ đầy thì người dùng tưởng đã thành công.

## Hàm chính

```ts
type Merge = (current: string | null, incoming: string) => string | null; // null = không có gì để ghi

/** Mọi key trong KEYS phải nằm ở đúng một trong hai bảng. */
export const BACKUP: Record<string, Merge>;
export const NOT_BACKED_UP: readonly string[]; // jp:known

export function buildBackup(read: (key: string) => string | null, now: Date): Backup;
export function parseBackup(text: string): { ok: true; backup: Backup; skipped: number } | { ok: false; error: BackupError };
export function planImport(backup: Backup, read: (key: string) => string | null): { writes: [string, string][]; summary: Summary };
```

- `BackupError`: `empty` · `not-json` · `not-ours` · `newer` · `too-big`.
- `Summary`: số câu hay sai, số sao từng game, số cặp đã nhớ, bài đang học. Dùng cho cả màn xuất và màn xác nhận nhập.
- Hàm nhận `read` từ ngoài nên test không cần trình duyệt.

## Ghi an toàn

Chụp giá trị cũ của các key sắp ghi → ghi lần lượt → một key lỗi thì trả lại toàn bộ giá trị cũ và báo lỗi. Không để tiến độ dở dang.

## Test

- Xuất rồi nhập vào máy trống → mọi key có dữ liệu tương đương.
- Nhập hai lần = nhập một lần, cho từng key.
- Từng luật gộp ở bảng README, gồm xu không bị cộng đôi.
- Máy nhận có dữ liệu tốt hơn → không bị kéo lùi.
- JSON hỏng, sai `app`, `v` mới hơn, key lạ, `data` sai kiểu, id `__proto__`, file quá 1 MB, mã giải nén vượt 1 MB.
- Mã: có và không có `CompressionStream`; mã bị dính khoảng trắng, xuống dòng khi sao chép.
- Mọi key trong `KEYS` thuộc `BACKUP` hoặc `NOT_BACKED_UP`.
- Ghi lỗi giữa chừng → giá trị cũ được trả lại.

## Xong khi

`npm run test`, `npm run check:storage` pass. Chưa có giao diện.

## Sai khác so với spec

- `planImport` chỉ trả về các key cần ghi. Tóm tắt tách thành `summarize(read)`, dùng chung cho máy này (`readString`) và bản sao lưu (`readerOf(backup)`).
- Q2 phải gọi `planImport` **lúc bấm Nhập**, không phải lúc xem trước: tab khác có thể vừa ghi tiến độ.
- `BACKUP[key]` gồm hai hàm `valid` và `merge`. Mục sai phiên bản hoặc sai giá trị bị bỏ ngay khi đọc và tính vào `skipped`; khi xuất cũng không lấy mục hỏng.
- Thêm lỗi `unsupported`: mã đã nén nhưng trình duyệt không có `DecompressionStream`. Câu báo đề xuất cho Q2: "Trình duyệt này không đọc được mã. Hãy dùng file sao lưu."
- Ô dán mã nhận cả nội dung file JSON.
- Khi trả lại giá trị cũ, xóa các key vừa ghi trước rồi mới ghi lại, để có chỗ khi bộ nhớ đầy.
- Thêm `hasProgress(summary)` cho lời nhắc ở Q3 (D3); chỉ có cài đặt thì chưa tính là có tiến độ.
