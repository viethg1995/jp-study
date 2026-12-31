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
  "conflict",
  "client_outdated",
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
export const isReservedName = (username: string): boolean => RESERVED.has(username.replace(/^_+|_+$/g, ""));

/** NFC, bỏ ký tự điều khiển / tàng hình / đảo chiều chữ, gộp khoảng trắng. */
const cleanText = (raw: string): string =>
  raw
    .normalize("NFC")
    .replace(/\s/gu, " ")
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u115f\u1160\u3164\uffa0]/gu, "")
    .replace(/ +/g, " ")
    .trim();
const lengthOf = (s: string): number => [...s].length;

// So theo từng từ trọn vẹn, có dấu: "lon", "Yoshita", "Quân Trí" không bị chặn nhầm. Không chặn hết được → có lệnh ẩn (npm run admin).
const STAFF = ["admin", "administrator", "moderator", "lujp", "lu jp", "quantri", "quản trị", "quan tri"];
const RUDE = [
  "địt", "đụ", "đéo", "lồn", "cặc", "buồi", "đĩ", "dit me", "djt", "dcm", "đcm", "dmm", "đmm", "vcl", "vkl", "clgt",
  "fuck", "fucking", "fucker", "shit", "bitch", "cunt", "dick", "pussy", "nigger", "nigga", "porn", "whore", "slut", "ちんこ", "まんこ", "死ね",
];
/** Tên dễ nhầm với người quản lý trang, hoặc có từ tục. */
function isBadNickname(s: string): boolean {
  const words = ` ${s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  return RESERVED.has(words.trim().replaceAll(" ", "_")) || [...STAFF, ...RUDE].some((w) => words.includes(` ${w} `));
}

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 20;
/** Biệt danh đã chuẩn hóa; không hợp lệ → null. */
export function cleanNickname(raw: string): string | null {
  const s = cleanText(raw);
  const length = lengthOf(s);
  return length >= NICKNAME_MIN && length <= NICKNAME_MAX && !isBadNickname(s) ? s : null;
}

/** Tên, tên tiếng Nhật: không bắt buộc, chỉ chủ tài khoản thấy. */
export const NAME_MAX = 50;
/** Đã chuẩn hóa; để trống → null, quá dài → undefined. */
export function cleanName(raw: string): string | null | undefined {
  const s = cleanText(raw);
  return lengthOf(s) > NAME_MAX ? undefined : s || null;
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

/** Hình avatar có sẵn: a01 … a24, hình vẽ ở web/public/avatars.svg. Mã đã phát hành thì không đổi nghĩa, không bỏ. */
export const AVATAR_COUNT = 24;
export const AVATARS: readonly string[] = Array.from({ length: AVATAR_COUNT }, (_, i) => `a${String(i + 1).padStart(2, "0")}`);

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
/** PATCH /me (cần token) → MeResponse; chỉ gửi trường muốn đổi, ít nhất một */
export interface ProfileBody {
  nickname?: string | undefined;
  /** null hoặc để trống = xóa */
  fullName?: string | null | undefined;
  nameJa?: string | null | undefined;
  avatar?: string | undefined;
  isPublic?: boolean | undefined;
}
/** DELETE /me (cần token): xóa hẳn tài khoản và mọi dữ liệu ở BE */
export interface DeleteBody {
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

// ---------------------------------------------------------------- Đồng bộ tiến độ (plan/tai-khoan Q4)

/** Gói tiến độ đã nén (web/src/lib/sync/code.ts), dài nhất bấy nhiêu ký tự. */
export const MAX_STATE = 100_000;
export const STATE_RE = /^1[gj]\.[A-Za-z0-9_-]+$/;

/** GET /sync?have=<rev đang có> (cần token). Chưa có gì → rev 0. `data` null = chưa có, hoặc máy đã có đúng bản này. */
export interface SyncState {
  rev: number;
  /** Mã của lần ghi cuối; trùng mã máy này đã gửi → bản trên BE là của chính nó. */
  writeId: string | null;
  schema: number;
  data: string | null;
}
/** PUT /sync (cần token) → SyncSaved; `baseRev` lệch → conflict; `schema` thấp hơn bản đang lưu → client_outdated */
export interface SyncBody {
  baseRev: number;
  writeId: string;
  schema: number;
  data: string;
}
export interface SyncSaved {
  rev: number;
}
