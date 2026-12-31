// Hợp đồng FE – BE (plan/tai-khoan Q1): đường dẫn, mã lỗi, kiểu dữ liệu. NGUỒN CHUẨN là api/src/contract.ts;
// bản ở web/src/lib/api/contract.ts do `npm run sync:contract` (trong api/) chép sang, không sửa tay.
// Chỉ kiểu và hằng số, không import gì: web dùng được mà không phải tải thư viện kiểm tra dữ liệu.
// Thay đổi phá vỡ (đổi tên, bỏ trường, đổi nghĩa) → tiền tố mới "/v2", vì trang cũ có thể còn đang mở.

export const API_PREFIX = "/v1";

/** Dung lượng body tối đa (byte). */
export const MAX_BODY = 10_000;

/** Mã lỗi; câu hiển thị do web tự soạn. */
export const ERROR_CODES = [
  "bad_request",
  "origin",
  "not_found",
  "method",
  "too_big",
  "rate_limited",
  "unavailable",
  "internal",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiFailure {
  ok: false;
  error: ErrorCode;
}
export type ApiResult<T extends object> = ({ ok: true } & T) | ApiFailure;

/** GET /health — không cần origin, dùng để theo dõi. */
export interface Health {
  environment: string;
}
