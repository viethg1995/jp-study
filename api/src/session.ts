// Phiên đăng nhập: cấp token, xác thực yêu cầu, đếm lần nhập sai.
import type { Me } from "./contract.ts";
import { type Claims, signToken, verifyToken } from "./crypto.ts";
import type { Env } from "./env.ts";
import { ApiError } from "./http.ts";

export const TOKEN_DAYS = 30;
const DAY = 86_400;
/** Sai liên tiếp bấy nhiêu lần → khóa. */
export const MAX_FAILS = 10;
export const LOCK_SECONDS = 15 * 60;

export const nowSeconds = (): number => Math.floor(Date.now() / 1000);

/** Secret bắt buộc: thiếu hoặc quá ngắn → 503, không bao giờ chạy với khóa yếu. */
export function secret(env: Env, name: "PASSWORD_KEY" | "JWT_KEY"): string {
  const value = env[name];
  if (!value || value.length < 32) {
    console.error(`[api] thiếu secret ${name} (cần ≥ 32 ký tự)`);
    throw new ApiError("unavailable");
  }
  return value;
}

export interface UserRow {
  id: number;
  username: string;
  pw_ver: number;
  pw_salt: string;
  pw_hash: string;
  recovery_hash: string;
  token_version: number;
  nickname: string;
  full_name: string | null;
  name_ja: string | null;
  avatar: string;
  is_public: number;
}

export const toMe = (u: UserRow): Me => ({
  username: u.username,
  nickname: u.nickname,
  fullName: u.full_name,
  nameJa: u.name_ja,
  avatar: u.avatar,
  isPublic: u.is_public === 1,
});

export const findUser = (env: Env, username: string): Promise<UserRow | null> =>
  env.DB.prepare("SELECT * FROM users WHERE username = ?").bind(username).first<UserRow>();

export function issueToken(env: Env, user: Pick<UserRow, "id" | "token_version">, now = nowSeconds()): Promise<string> {
  return signToken(secret(env, "JWT_KEY"), { sub: user.id, tv: user.token_version, iat: now, exp: now + TOKEN_DAYS * DAY });
}

/** Token sắp hết hạn (đã dùng quá nửa thời gian) → nên cấp token mới. */
export const isAging = (claims: Claims, now = nowSeconds()): boolean => claims.exp - now < (TOKEN_DAYS * DAY) / 2;

/** Người dùng của yêu cầu; thiếu token, token sai / hết hạn / đã bị thu hồi, tài khoản đã xóa → unauthorized. */
export async function authenticate(request: Request, env: Env): Promise<{ user: UserRow; claims: Claims }> {
  const token = /^Bearer ([\w.-]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const claims = token ? await verifyToken(secret(env, "JWT_KEY"), token, nowSeconds()) : null;
  const user = claims && (await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(claims.sub).first<UserRow>());
  if (!claims || !user || user.token_version !== claims.tv) throw new ApiError("unauthorized");
  return { user, claims };
}

export type FailKind = "login" | "recover";

/**
 * Ghi một lần thử TRƯỚC khi kiểm tra mật khẩu, đúng thì `clearAttempts`. Ghi trước để nhiều yêu cầu gửi cùng lúc
 * không lách được giới hạn. Đếm cả tên không tồn tại: trả lời giống nhau, không lộ tên nào có thật.
 * Lần sai thứ MAX_FAILS đặt khóa LOCK_SECONDS; thử tiếp khi đang khóa không kéo dài thêm. Quá LOCK_SECONDS
 * không thử lần nào → đếm lại từ đầu.
 */
export async function countAttempt(env: Env, username: string, kind: FailKind, now = nowSeconds()): Promise<void> {
  const row = await env.DB.prepare(
    `INSERT INTO login_fails (username, kind, fails, locked_until, updated_at) VALUES (?1, ?2, 1, 0, ?3)
     ON CONFLICT (username, kind) DO UPDATE SET
       fails = CASE WHEN locked_until > ?3 THEN fails + 1
                    WHEN locked_until > 0 OR updated_at <= ?3 - ?4 THEN 1
                    ELSE fails + 1 END,
       locked_until = CASE WHEN locked_until > ?3 THEN locked_until
                           WHEN locked_until > 0 OR updated_at <= ?3 - ?4 THEN 0
                           WHEN fails + 1 >= ?5 THEN ?3 + ?4
                           ELSE 0 END,
       updated_at = ?3
     RETURNING fails`,
  )
    .bind(username, kind, now, LOCK_SECONDS, MAX_FAILS)
    .first<{ fails: number }>();
  if (!row || row.fails > MAX_FAILS) throw new ApiError("locked");
}

export async function clearAttempts(env: Env, username: string, kind: FailKind): Promise<void> {
  await env.DB.prepare("DELETE FROM login_fails WHERE username = ? AND kind = ?").bind(username, kind).run();
}

/** Bộ đếm hết tác dụng sau LOCK_SECONDS; dọn mỗi ngày để không giữ tên người ta gõ và không phình database. */
export async function purgeAttempts(env: Env, now = nowSeconds()): Promise<void> {
  await env.DB.prepare("DELETE FROM login_fails WHERE updated_at < ? AND locked_until < ?").bind(now - DAY, now).run();
}
