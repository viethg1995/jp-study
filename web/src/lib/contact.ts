// Thông tin liên hệ + ủng hộ của chủ site — nguồn duy nhất cho /lien-he/ và /moi-ca-phe/.
// Giá trị null → trang hiện "Đang cập nhật" thay cho link/QR. Điền vào đây là xong, không cần sửa trang.
// Ảnh QR đặt trong web/public/, đường dẫn KHÔNG có "/" đầu.

export interface ContactLink {
  id: string;
  label: string;
  url: string | null;
  /** Tên tài khoản hiện trên bưu thiếp thay cho URL dài. */
  handle: string | null;
  /** Ảnh QR để quét bằng điện thoại. */
  qr: string | null;
}

export const CONTACT_LINKS: ContactLink[] = [
  { id: "facebook", label: "Facebook", url: "https://facebook.com/hgviet95", handle: "hgviet95", qr: null },
  {
    id: "linkedin",
    label: "LinkedIn",
    url: "https://www.linkedin.com/in/viethg1995/",
    handle: "viethg1995",
    qr: null,
  },
  // Chỉ QR, không đặt link wa.me: link chứa số điện thoại, không muốn lộ trong HTML
  { id: "whatsapp", label: "WhatsApp", url: null, handle: "Quét mã để nhắn", qr: "lien-he/whatsapp-qr.png" },
];

export interface DonateMethod {
  id: string;
  label: string;
  /** Ảnh QR (vd "moi-ca-phe/momo-qr.png"). */
  qr: string | null;
  /** Tên chủ tài khoản hiển thị dưới QR. */
  holder: string | null;
}

export const DONATE_METHODS: DonateMethod[] = [
  { id: "momo", label: "MoMo", qr: "moi-ca-phe/momo-qr.png", holder: "HOANG VIET" },
];

/** Ngày cập nhật chính sách quyền riêng tư (hiện cuối trang). `accounts`: bản có phần tài khoản, hiện khi build có PUBLIC_API_URL. */
export const PRIVACY_UPDATED = { closed: "30/12/2026", accounts: "31/12/2026" } as const;
