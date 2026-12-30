// Chữ giao diện của trang /backup/ (plan/sao-luu-tien-do Q2), gom một chỗ để chuyển sang i18n/ khi có đa ngôn ngữ (PR #40).
import type { BackupError, Summary } from "./backup.ts";

export const BACKUP_TEXT = {
  locale: "vi-VN",
  title: "Sao lưu tiến độ",
  pageTitle: "Sao lưu và chuyển tiến độ học sang máy khác",
  description:
    "Tải tiến độ học tiếng Nhật thành file hoặc sao chép thành mã, rồi nhập ở điện thoại, máy tính hay trình duyệt khác. Không cần tài khoản, dữ liệu không gửi lên máy chủ.",
  intro: "Tiến độ học chỉ lưu trên trình duyệt này. Tạo bản sao lưu để chuyển sang máy khác, hoặc để phòng khi xóa dữ liệu trình duyệt.",
  exportHeading: "Tiến độ trên máy này",
  noProgress: "Chưa có tiến độ trên máy này. Học một bài hoặc làm vài câu quiz rồi quay lại nhé.",
  download: "Tải file",
  copy: "Sao chép mã",
  exportHint: "Không tải được file? Hãy sao chép mã rồi gửi cho chính bạn qua tin nhắn hoặc email.",
  copied: "Đã sao chép mã. Mở trang này ở máy kia rồi dán vào ô “Dán mã”.",
  copyManual: "Trình duyệt không cho sao chép tự động. Hãy sao chép toàn bộ mã dưới đây:",
  codeLabel: "Mã sao lưu",
  importHeading: "Nhập tiến độ",
  chooseFile: "Chọn file sao lưu",
  pasteLabel: "Hoặc dán mã:",
  readCode: "Xem bản sao lưu",
  previewHeading: "Bản sao lưu",
  previewDate: "Bản sao lưu ngày {date}",
  mergeNote: "Tiến độ sẽ được gộp vào máy này, không xóa gì đang có.",
  skipped: "Bỏ qua {n} mục không đọc được.",
  settingsOnly: "Chỉ có cài đặt hiển thị và âm thanh",
  confirm: "Nhập",
  cancel: "Hủy",
  done: "Đã nhập xong. Cỡ chữ và giao diện sáng / tối (nếu có) đổi khi bạn mở trang khác.",
  nothingNew: "Máy này đã có đủ mọi thứ trong bản sao lưu, không có gì thay đổi.",
  goHome: "Về trang chủ học tiếp →",
  writeFailed: "Không lưu được vì trình duyệt hết chỗ hoặc chặn lưu. Tiến độ cũ vẫn giữ nguyên.",
  noStorage: "Trình duyệt đang chặn lưu dữ liệu (có thể do chế độ riêng tư), nên không sao lưu hay nhập được ở đây.",
  noScript: "Trang này cần bật JavaScript.",
  noData: "Bản sao lưu này không có tiến độ nào.",
  homeLink: "Sao lưu tiến độ",
} as const;

export const BACKUP_ERRORS: Readonly<Record<BackupError, string>> = {
  empty: "Chưa có mã hoặc file để nhập.",
  "not-json": "Mã hoặc file bị thiếu hay bị hỏng. Hãy sao chép lại toàn bộ mã.",
  "not-ours": "Đây không phải bản sao lưu của Lu-JP. Hãy kiểm tra lại file hoặc mã.",
  newer: "Bản sao lưu được tạo từ phiên bản mới hơn. Hãy tải lại trang rồi thử lại.",
  "too-big": "File quá lớn, không phải bản sao lưu của Lu-JP.",
  unsupported: "Trình duyệt này không đọc được mã. Hãy dùng file sao lưu.",
};

export const fillText = (text: string, vars: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m));

/** Các dòng tóm tắt, bỏ mục bằng 0; rỗng = chưa có tiến độ. */
export function summaryLines(s: Summary): string[] {
  const n = (x: number) => x.toLocaleString(BACKUP_TEXT.locale);
  const stars = Object.values(s.stars).reduce((a, b) => a + b, 0);
  return [
    s.lastLesson && `Đang học: ${s.lastLesson}`,
    s.wrong > 0 && `${n(s.wrong)} câu hay sai`,
    s.pairs > 0 && `${n(s.pairs)} cặp từ đã nhớ`,
    stars > 0 && `${n(stars)} sao trong các game`,
  ].filter((x): x is string => typeof x === "string");
}

/** lu-jp-backup-2027-01-05.json — ngày theo giờ của máy. */
export function backupFileName(d: Date): string {
  const p = (x: number) => String(x).padStart(2, "0");
  return `lu-jp-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}
