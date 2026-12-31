// Hợp đồng FE – BE (plan/tai-khoan Q1): đường dẫn, mã lỗi, kiểu dữ liệu. NGUỒN CHUẨN là api/src/contract.ts;
// bản ở web/src/lib/api/contract.ts do `npm run sync:contract` (trong api/) chép sang, không sửa tay.
// Chỉ kiểu, hằng số và luật nhập liệu thuần (hai bên phải tính giống hệt nhau), không import gì: web dùng được mà không phải tải thư viện kiểm tra dữ liệu.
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
  "captcha",
  "username_taken",
  "bad_credentials",
  "locked",
  "unauthorized",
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

// ---------------------------------------------------------------- Tài khoản (plan/tai-khoan Q2)

/** Tên đăng nhập (đã đổi sang chữ thường); nằm trong muối băm mật khẩu nên không đổi được sau khi tạo. */
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const normalizeUsername = (s: string): string => s.trim().toLowerCase();
const RESERVED = new Set(["admin", "administrator", "lujp", "lu_jp", "mod", "moderator", "root", "support", "system", "quantri", "quan_tri"]);
/** Bỏ dấu trước khi so: "Quản trị" cũng bị chặn. */
export const isReservedName = (s: string): boolean =>
  RESERVED.has(s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\s.-]+/g, "_").replace(/^_+|_+$/g, ""));

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 20;
/** Biệt danh: NFC, bỏ ký tự điều khiển / tàng hình / đảo chiều chữ, gộp khoảng trắng. Không hợp lệ → null. */
export function cleanNickname(raw: string): string | null {
  const s = raw
    .normalize("NFC")
    .replace(/\s/gu, " ")
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u115f\u1160\u3164\uffa0]/gu, "")
    .replace(/ +/g, " ")
    .trim();
  const length = [...s].length;
  return length >= NICKNAME_MIN && length <= NICKNAME_MAX && !isReservedName(s) ? s : null;
}

/** Phiên bản cách băm mật khẩu hiện hành (users.pw_ver): số vòng PBKDF2 ở trình duyệt + khóa băm ở BE. */
export const PW_VER = 1;
export const PBKDF2_ITERATIONS = 600_000;
export const passwordSalt = (username: string): string => `lu-jp:v${PW_VER}:${username}`;
/** Kết quả băm ở trình duyệt: 32 byte, base64url. Có giá trị như mật khẩu, không ghi log. */
export const PROOF_RE = /^[A-Za-z0-9_-]{43}$/;

/** Mã khôi phục: 16 ký tự Crockford base32 (80 bit), hiện theo nhóm 4. */
export const RECOVERY_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const RECOVERY_LENGTH = 16;
/** Mã người dùng gõ → dạng chuẩn: bỏ dấu cách và gạch, chữ dễ nhầm (O, I, L) về số. Sai dạng → null. */
export function normalizeRecoveryCode(raw: string): string | null {
  const s = raw.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return s.length === RECOVERY_LENGTH && [...s].every((c) => RECOVERY_ALPHABET.includes(c)) ? s : null;
}
export const formatRecoveryCode = (code: string): string => code.replace(/(.{4})(?=.)/g, "$1-");

/** Số hình avatar có sẵn: a01 … a24 (hình vẽ ở web, Q3). */
export const AVATAR_COUNT = 24;

export interface Me {
  username: string;
  nickname: string;
  fullName: string | null;
  nameJa: string | null;
  avatar: string;
  isPublic: boolean;
}

/** POST /register → Session & RecoveryCode */
export interface RegisterBody {
  username: string;
  nickname: string;
  isPublic: boolean;
  pwVer: number;
  proof: string;
  captcha?: string | undefined;
}
/** POST /login → Session */
export interface LoginBody {
  username: string;
  pwVer: number;
  proof: string;
}
/** POST /recover → Session & RecoveryCode (mã cũ hết hiệu lực) */
export interface RecoverBody {
  username: string;
  code: string;
  pwVer: number;
  proof: string;
  captcha?: string | undefined;
}
/** POST /password (cần token) → Session; mọi máy khác bị đăng xuất */
export interface PasswordBody {
  pwVer: number;
  oldProof: string;
  proof: string;
}
/** POST /recovery-code (cần token) → RecoveryCode */
export interface RecoveryCodeBody {
  pwVer: number;
  proof: string;
}
export interface Session {
  token: string;
  me: Me;
}
export interface RecoveryCode {
  recoveryCode: string;
}
/** GET /me (cần token); có `token` → thay token cũ sắp hết hạn */
export interface MeResponse {
  me: Me;
  token?: string;
}
