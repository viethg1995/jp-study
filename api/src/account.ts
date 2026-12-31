// Đăng ký, đăng nhập, khôi phục, đổi mật khẩu (plan/tai-khoan Q2); hồ sơ, xóa tài khoản (Q3).
import { z } from "zod";
import type { Handler, Routes } from "./app.ts";
import {
  AVATARS,
  cleanName,
  cleanNickname,
  type DeleteBody,
  isReservedName,
  type LoginBody,
  type MeResponse,
  normalizeRecoveryCode,
  type PasswordBody,
  type ProfileBody,
  PROOF_RE,
  PW_VER,
  type RecoverBody,
  type RecoveryCode,
  type RecoveryCodeBody,
  type RegisterBody,
  type Session,
  USERNAME_RE,
} from "./contract.ts";
import { hashProof, hashRecovery, randomRecoveryCode, randomSalt, sameHash } from "./crypto.ts";
import type { Env } from "./env.ts";
import { ApiError, clientIp, ok, readJson } from "./http.ts";
import { authenticate, clearAttempts, countAttempt, findUser, isAging, issueToken, nowSeconds, secret, toMe, type UserRow } from "./session.ts";
import { checkCaptcha } from "./turnstile.ts";

const username = z.string().regex(USERNAME_RE);
const proof = z.string().regex(PROOF_RE);
const pwVer = z.literal(PW_VER);
const captcha = z.string().max(2048).optional();

const nickname = z.string().max(200).transform((s, ctx) => cleanNickname(s) ?? (ctx.addIssue("biệt danh không hợp lệ"), z.NEVER));
const name = z
  .string()
  .max(500)
  .nullable()
  .transform((s, ctx) => {
    const v = cleanName(s ?? "");
    return v === undefined ? (ctx.addIssue("tên quá dài"), z.NEVER) : v;
  });

const registerBody = z.object({
  username: username.refine((s) => !isReservedName(s)),
  nickname,
  isPublic: z.boolean(),
  pwVer,
  proof,
  captcha,
}) satisfies z.ZodType<RegisterBody>;
const loginBody = z.object({ username, pwVer, proof }) satisfies z.ZodType<LoginBody>;
const recoverBody = z.object({ username, code: z.string().max(100), pwVer, proof, captcha }) satisfies z.ZodType<RecoverBody>;
const passwordBody = z.object({ pwVer, oldProof: proof, proof }) satisfies z.ZodType<PasswordBody>;
const recoveryCodeBody = z.object({ pwVer, proof }) satisfies z.ZodType<RecoveryCodeBody>;
const deleteBody = z.object({ pwVer, proof }) satisfies z.ZodType<DeleteBody>;
const profileBody = z.object({
  nickname: nickname.optional(),
  fullName: name.optional(),
  nameJa: name.optional(),
  avatar: z.enum(AVATARS as [string, ...string[]]).optional(),
  isPublic: z.boolean().optional(),
}) satisfies z.ZodType<ProfileBody>;
/** Trường của hồ sơ → cột. Tên cột chỉ lấy từ đây, không từ dữ liệu gửi lên. */
const PROFILE_COLUMNS = { nickname: "nickname", fullName: "full_name", nameJa: "name_ja", avatar: "avatar", isPublic: "is_public" } as const satisfies Record<keyof ProfileBody, string>;

/** Việc đầu tiên của mọi API có mật khẩu: đủ khóa (không ghi database rồi mới phát hiện thiếu khóa JWT) và chưa quá tần suất. */
async function begin(request: Request, env: Env): Promise<void> {
  secret(env, "PASSWORD_KEY");
  secret(env, "JWT_KEY");
  if (env.AUTH_LIMITER && !(await env.AUTH_LIMITER.limit({ key: clientIp(request) })).success) throw new ApiError("rate_limited");
}

/** Bộ cột mật khẩu mới: muối mới mỗi lần. */
async function newPassword(env: Env, p: string): Promise<{ salt: string; hash: string }> {
  const salt = randomSalt();
  return { salt, hash: await hashProof(secret(env, "PASSWORD_KEY"), salt, p) };
}

async function newRecovery(env: Env, name: string): Promise<{ code: string; hash: string }> {
  const code = randomRecoveryCode();
  return { code, hash: await hashRecovery(secret(env, "PASSWORD_KEY"), name, code) };
}

/** Sai → bad_credentials (có đếm); đúng → xóa bộ đếm. Tên không tồn tại vẫn băm một lần để thời gian trả lời như nhau. */
async function checkPassword(env: Env, name: string, user: UserRow | null, p: string): Promise<UserRow> {
  await countAttempt(env, name, "login");
  const hash = await hashProof(secret(env, "PASSWORD_KEY"), user?.pw_salt ?? "", p);
  if (!user || !sameHash(hash, user.pw_hash)) throw new ApiError("bad_credentials");
  await clearAttempts(env, name, "login");
  return user;
}

async function session(env: Env, user: UserRow): Promise<Session> {
  return { token: await issueToken(env, user), me: toMe(user) };
}

const register: Handler = async (request, env) => {
  await begin(request, env);
  const body = await readJson(request, registerBody);
  await checkCaptcha(request, env, body.captcha);
  const pw = await newPassword(env, body.proof);
  const recovery = await newRecovery(env, body.username);
  const avatar = AVATARS[crypto.getRandomValues(new Uint8Array(1))[0]! % AVATARS.length]!;
  // Trùng tên → không chèn, không có dòng trả về: hai người đăng ký cùng lúc thì chỉ một người được.
  const user = await env.DB.prepare(
    `INSERT INTO users (username, pw_ver, pw_salt, pw_hash, recovery_hash, nickname, avatar, is_public, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (username) DO NOTHING RETURNING *`,
  )
    .bind(body.username, PW_VER, pw.salt, pw.hash, recovery.hash, body.nickname, avatar, body.isPublic ? 1 : 0, nowSeconds())
    .first<UserRow>();
  if (!user) throw new ApiError("username_taken");
  return ok({ ...(await session(env, user)), recoveryCode: recovery.code } satisfies Session & RecoveryCode);
};

const login: Handler = async (request, env) => {
  await begin(request, env);
  const body = await readJson(request, loginBody);
  const user = await checkPassword(env, body.username, await findUser(env, body.username), body.proof);
  return ok(await session(env, user));
};

const recover: Handler = async (request, env) => {
  await begin(request, env);
  const body = await readJson(request, recoverBody);
  await checkCaptcha(request, env, body.captcha);
  await countAttempt(env, body.username, "recover");
  const code = normalizeRecoveryCode(body.code);
  if (code === null) throw new ApiError("bad_credentials");
  const oldHash = await hashRecovery(secret(env, "PASSWORD_KEY"), body.username, code);
  const pw = await newPassword(env, body.proof);
  const recovery = await newRecovery(env, body.username);
  // Kiểm tra mã cũ ngay trong câu UPDATE: hai yêu cầu dùng cùng một mã thì chỉ một cái thành công.
  const user = await env.DB.prepare(
    `UPDATE users SET pw_ver = ?, pw_salt = ?, pw_hash = ?, recovery_hash = ?, recovery_ver = ?, token_version = token_version + 1
     WHERE username = ? AND recovery_hash = ? RETURNING *`,
  )
    .bind(PW_VER, pw.salt, pw.hash, recovery.hash, PW_VER, body.username, oldHash)
    .first<UserRow>();
  if (!user) throw new ApiError("bad_credentials");
  await clearAttempts(env, body.username, "recover");
  await clearAttempts(env, body.username, "login");
  return ok({ ...(await session(env, user)), recoveryCode: recovery.code } satisfies Session & RecoveryCode);
};

const changePassword: Handler = async (request, env) => {
  await begin(request, env);
  const { user } = await authenticate(request, env);
  const body = await readJson(request, passwordBody);
  await checkPassword(env, user.username, user, body.oldProof);
  const pw = await newPassword(env, body.proof);
  const updated = await env.DB.prepare(
    "UPDATE users SET pw_ver = ?, pw_salt = ?, pw_hash = ?, token_version = token_version + 1 WHERE id = ? AND pw_hash = ? RETURNING *",
  )
    .bind(PW_VER, pw.salt, pw.hash, user.id, user.pw_hash)
    .first<UserRow>();
  if (!updated) throw new ApiError("unauthorized"); // máy khác vừa đổi mật khẩu
  return ok(await session(env, updated));
};

const recoveryCode: Handler = async (request, env) => {
  await begin(request, env);
  const { user } = await authenticate(request, env);
  const body = await readJson(request, recoveryCodeBody);
  await checkPassword(env, user.username, user, body.proof);
  const recovery = await newRecovery(env, user.username);
  await env.DB.prepare("UPDATE users SET recovery_hash = ?, recovery_ver = ? WHERE id = ?").bind(recovery.hash, PW_VER, user.id).run();
  return ok({ recoveryCode: recovery.code } satisfies RecoveryCode);
};

const logoutAll: Handler = async (request, env) => {
  const { user } = await authenticate(request, env);
  await env.DB.prepare("UPDATE users SET token_version = token_version + 1 WHERE id = ?").bind(user.id).run();
  return ok();
};

const me: Handler = async (request, env) => {
  const { user, claims } = await authenticate(request, env);
  return ok({ me: toMe(user), ...(isAging(claims) ? { token: await issueToken(env, user) } : {}) } satisfies MeResponse);
};

const updateMe: Handler = async (request, env) => {
  const { user } = await authenticate(request, env);
  const body = await readJson(request, profileBody);
  const fields = (Object.keys(PROFILE_COLUMNS) as (keyof ProfileBody)[]).filter((k) => body[k] !== undefined);
  if (fields.length === 0) throw new ApiError("bad_request");
  const values = fields.map((k) => (k === "isPublic" ? Number(body[k]) : body[k]));
  const updated = await env.DB.prepare(`UPDATE users SET ${fields.map((k) => `${PROFILE_COLUMNS[k]} = ?`).join(", ")} WHERE id = ? AND token_version = ? RETURNING *`)
    .bind(...values, user.id, user.token_version)
    .first<UserRow>();
  if (!updated) throw new ApiError("unauthorized"); // vừa bị đăng xuất hoặc xóa ở máy khác
  return ok({ me: toMe(updated) } satisfies MeResponse);
};

/**
 * Xóa ngay, không giữ lại gì. THÊM BẢNG CÓ DỮ LIỆU NGƯỜI DÙNG → THÊM CÂU XÓA Ở ĐÂY
 * (test "xóa tài khoản" quét mọi bảng để bắt lỗi quên).
 */
const deleteMe: Handler = async (request, env) => {
  await begin(request, env);
  const { user } = await authenticate(request, env);
  const body = await readJson(request, deleteBody);
  await checkPassword(env, user.username, user, body.proof);
  // Một batch = một giao dịch: xóa hết hoặc không xóa gì
  await env.DB.batch([
    env.DB.prepare("DELETE FROM login_fails WHERE username = ?").bind(user.username),
    env.DB.prepare("DELETE FROM user_state WHERE user_id = ?").bind(user.id),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
  ]);
  return ok();
};

export const ACCOUNT_ROUTES: Routes = {
  "/register": { POST: register },
  "/login": { POST: login },
  "/recover": { POST: recover },
  "/password": { POST: changePassword },
  "/recovery-code": { POST: recoveryCode },
  "/logout-all": { POST: logoutAll },
  "/me": { GET: me, PATCH: updateMe, DELETE: deleteMe },
};
