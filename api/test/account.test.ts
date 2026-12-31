import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import { ACCOUNT_ROUTES } from "../src/account.ts";
import { handle } from "../src/app.ts";
import { MAX_BODY, type ProfileBody, type RecoveryCode, type RegisterBody, type Session } from "../src/contract.ts";
import { signToken } from "../src/crypto.ts";
import type { Env } from "../src/env.ts";
import { countAttempt, LOCK_SECONDS, MAX_FAILS, purgeAttempts } from "../src/session.ts";
import { openDb } from "./db.ts";

let env: Env;
let close: () => Promise<void>;
before(async () => ({ env, close } = await openDb()));
after(() => close());
beforeEach(() => env.DB.batch([env.DB.prepare("DELETE FROM user_state"), env.DB.prepare("DELETE FROM users"), env.DB.prepare("DELETE FROM login_fails")]));

/** `proof` giả: 43 ký tự, khác nhau theo mật khẩu. */
const P = (s: string): string => s.padEnd(43, "x");
type Reply = { status: number; ok: boolean; error?: string } & Partial<Session & RecoveryCode>;
async function call(path: string, body?: object, { token, method = body ? "POST" : "GET", e = env }: { token?: string | undefined; method?: string; e?: Env } = {}): Promise<Reply> {
  const res = await handle(
    new Request(`https://api.test/v1${path}`, {
      method,
      headers: { origin: "https://lu-jp.pages.dev", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }),
    e,
    ACCOUNT_ROUTES,
  );
  return { status: res.status, ...((await res.json()) as Omit<Reply, "status">) };
}
const register = (username = "mai", pw = "pw1", extra: Partial<RegisterBody> = {}, e = env): Promise<Reply> =>
  call("/register", { username, nickname: "Mai", isPublic: false, pwVer: 1, proof: P(pw), ...extra }, { e });
const login = (username: string, pw: string): Promise<Reply> => call("/login", { username, pwVer: 1, proof: P(pw) });
const recover = (username: string, code: string, pw: string): Promise<Reply> => call("/recover", { username, code, pwVer: 1, proof: P(pw) });
const expect = (r: Reply, status: number, error: string): void => assert.deepEqual([r.status, r.error], [status, error]);

test("đăng ký → dùng được token ngay, đăng nhập lại được", async () => {
  const r = await register("mai", "pw1", { nickname: "  Mai  Lan ", isPublic: true });
  assert.equal(r.status, 200);
  assert.deepEqual({ ...r.me, avatar: "" }, { username: "mai", nickname: "Mai Lan", fullName: null, nameJa: null, avatar: "", isPublic: true });
  assert.match(r.me!.avatar, /^a(0[1-9]|1\d|2[0-4])$/);
  assert.match(r.recoveryCode!, /^[0-9A-Z]{16}$/);
  assert.equal((await call("/me", undefined, { token: r.token })).me!.username, "mai");
  assert.equal((await login("mai", "pw1")).status, 200);
});

test("database không giữ proof hay mã khôi phục dạng đọc được", async () => {
  const r = await register();
  const dump = JSON.stringify(await env.DB.prepare("SELECT * FROM users").all());
  assert.ok(!dump.includes(P("pw1")) && !dump.includes(r.recoveryCode!));
});

test("cùng mật khẩu, hai người có băm khác nhau", async () => {
  await register("mai");
  await register("hung");
  const { results } = await env.DB.prepare("SELECT DISTINCT pw_hash FROM users").all();
  assert.equal(results.length, 2);
});

test("trùng tên: báo lỗi, không đè; đăng ký cùng lúc chỉ một người được", async () => {
  await register("mai", "pw1");
  expect(await register("mai", "pw2"), 409, "username_taken");
  assert.equal((await login("mai", "pw1")).status, 200);
  const rs = await Promise.all(Array.from({ length: 5 }, (_, i) => register("tam", `p${i}`)));
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409, 409, 409, 409]);
});

test("dữ liệu đăng ký sai → 400", async () => {
  const bad: [string, Partial<RegisterBody>][] = [
    ["Mai", {}], ["ma", {}], ["admin", {}], ["mai", { nickname: "x" }], ["mai", { nickname: "admin" }], ["mai", { pwVer: 2 }],
    ["mai", { proof: "ngắn" }], ["mai", { isPublic: 1 as unknown as boolean }], ["mai", { nickname: "x".repeat(MAX_BODY / 20) }],
  ];
  for (const [name, extra] of bad) expect(await register(name, "pw1", extra), 400, "bad_request");
});

test("sai mật khẩu và sai tên trả lời giống nhau", async () => {
  await register();
  const a = await login("mai", "sai");
  assert.deepEqual(a, await login("khong_co", "sai"));
  expect(a, 401, "bad_credentials");
});

test(`sai ${MAX_FAILS} lần → khóa, kể cả khi sau đó nhập đúng; máy đang đăng nhập không ảnh hưởng`, async () => {
  const { token } = await register();
  for (let i = 0; i < MAX_FAILS; i++) expect(await login("mai", "sai"), 401, "bad_credentials");
  expect(await login("mai", "pw1"), 429, "locked");
  assert.equal((await call("/me", undefined, { token })).status, 200);
  await register("hung");
  assert.equal((await login("hung", "pw1")).status, 200);
});

test("lần thứ 10 nhập đúng vẫn vào được; đúng thì xóa bộ đếm", async () => {
  await register();
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < MAX_FAILS - 1; i++) await login("mai", "sai");
    assert.equal((await login("mai", "pw1")).status, 200);
  }
});

test("gửi nhiều lần thử cùng lúc không lách được giới hạn", async () => {
  await register();
  const rs = await Promise.all(Array.from({ length: 25 }, () => login("mai", "sai")));
  assert.equal(rs.filter((r) => r.error === "bad_credentials").length, MAX_FAILS);
  assert.equal(rs.filter((r) => r.error === "locked").length, 25 - MAX_FAILS);
});

test("khóa hết sau 15 phút, thử khi đang khóa không kéo dài; bộ đếm cũ tự hết", async () => {
  const t = 1_000_000;
  for (let i = 0; i < MAX_FAILS; i++) await countAttempt(env, "x", "login", t);
  await assert.rejects(countAttempt(env, "x", "login", t + LOCK_SECONDS - 1), /locked/);
  await countAttempt(env, "x", "login", t + LOCK_SECONDS);
  for (let i = 0; i < MAX_FAILS - 2; i++) await countAttempt(env, "x", "login", t + LOCK_SECONDS);
  await countAttempt(env, "x", "login", t + 2 * LOCK_SECONDS); // im lặng đủ lâu → đếm lại từ 1
  const row = await env.DB.prepare("SELECT fails, locked_until FROM login_fails").first();
  assert.deepEqual(row, { fails: 1, locked_until: 0 });
});

test("token: thiếu, hỏng, hết hạn, tài khoản đã xóa → 401", async () => {
  const { token } = await register();
  const id = (await env.DB.prepare("SELECT id FROM users").first<{ id: number }>())!.id;
  const expired = await signToken(env.JWT_KEY!, { sub: id, tv: 1, iat: 0, exp: 1 });
  for (const t of [undefined, "a.b.c", expired]) expect(await call("/me", undefined, { token: t }), 401, "unauthorized");
  await env.DB.prepare("DELETE FROM users").run();
  expect(await call("/me", undefined, { token }), 401, "unauthorized");
});

test("/me: chỉ cấp token mới khi còn dưới 15 ngày", async () => {
  const { token } = await register();
  assert.equal((await call("/me", undefined, { token })).token, undefined);
  const id = (await env.DB.prepare("SELECT id FROM users").first<{ id: number }>())!.id;
  const now = Math.floor(Date.now() / 1000);
  const old = await signToken(env.JWT_KEY!, { sub: id, tv: 1, iat: now - 20 * 86400, exp: now + 10 * 86400 });
  const renewed = (await call("/me", undefined, { token: old })).token;
  assert.equal((await call("/me", undefined, { token: renewed })).status, 200);
});

test("đổi mật khẩu: token cũ hết hiệu lực, token mới dùng được, mật khẩu cũ không vào được", async () => {
  const { token } = await register();
  const change = (oldPw: string, pw: string, t = token): Promise<Reply> => call("/password", { pwVer: 1, oldProof: P(oldPw), proof: P(pw) }, { token: t });
  expect(await change("sai", "pw2"), 401, "bad_credentials");
  expect(await change("pw1", "pw2", "a.b.c"), 401, "unauthorized");
  const r = await change("pw1", "pw2");
  expect(await call("/me", undefined, { token }), 401, "unauthorized");
  assert.equal((await call("/me", undefined, { token: r.token })).status, 200);
  expect(await login("mai", "pw1"), 401, "bad_credentials");
  assert.equal((await login("mai", "pw2")).status, 200);
});

test("đăng xuất mọi máy", async () => {
  const { token } = await register();
  assert.equal((await call("/logout-all", undefined, { token, method: "POST" })).status, 200);
  expect(await call("/me", undefined, { token }), 401, "unauthorized");
});

test("khôi phục: đổi được mật khẩu, thu hồi token, mã chỉ dùng một lần, có mã mới", async () => {
  const { token, recoveryCode } = await register();
  const r = await recover("mai", recoveryCode!.toLowerCase().replace(/(.{4})/g, "$1-"), "pw2");
  assert.equal(r.status, 200);
  assert.notEqual(r.recoveryCode, recoveryCode);
  expect(await call("/me", undefined, { token }), 401, "unauthorized");
  assert.equal((await login("mai", "pw2")).status, 200);
  expect(await recover("mai", recoveryCode!, "pw3"), 401, "bad_credentials");
  assert.equal((await recover("mai", r.recoveryCode!, "pw3")).status, 200);
});

test("khôi phục cùng lúc bằng một mã → chỉ một lần thành công", async () => {
  const { recoveryCode } = await register();
  const rs = await Promise.all(["a", "b", "c"].map((p) => recover("mai", recoveryCode!, p)));
  assert.equal(rs.filter((r) => r.status === 200).length, 1);
});

test("mã khôi phục của người khác không dùng được; sai nhiều lần thì khóa, tách với đăng nhập", async () => {
  await register("mai");
  const other = await register("hung");
  expect(await recover("mai", other.recoveryCode!, "x"), 401, "bad_credentials");
  for (let i = 1; i < MAX_FAILS; i++) await recover("mai", "sai", "x");
  expect(await recover("mai", "sai", "x"), 429, "locked");
  assert.equal((await login("mai", "pw1")).status, 200);
});

test("khôi phục mở luôn khóa đăng nhập", async () => {
  const { recoveryCode } = await register();
  for (let i = 0; i <= MAX_FAILS; i++) await login("mai", "sai");
  await recover("mai", recoveryCode!, "pw2");
  assert.equal((await login("mai", "pw2")).status, 200);
});

test("tạo lại mã khôi phục: cần mật khẩu, mã cũ hết dùng", async () => {
  const { token, recoveryCode } = await register();
  expect(await call("/recovery-code", { pwVer: 1, proof: P("sai") }, { token }), 401, "bad_credentials");
  const next = (await call("/recovery-code", { pwVer: 1, proof: P("pw1") }, { token })).recoveryCode!;
  expect(await recover("mai", recoveryCode!, "x"), 401, "bad_credentials");
  assert.equal((await recover("mai", next, "x")).status, 200);
});

test("thiếu secret hoặc quá ngắn → 503, không tạo tài khoản", async () => {
  const log = mock.method(console, "error", () => {});
  try {
    for (const patch of [{ PASSWORD_KEY: undefined }, { PASSWORD_KEY: "ngắn" }, { JWT_KEY: undefined }]) expect(await register("mai", "pw1", {}, { ...env, ...patch } as Env), 503, "unavailable");
    // Không phải máy phát triển mà thiếu secret Turnstile → không mở cửa
    expect(await register("mai", "pw1", {}, { ...env, ENVIRONMENT: "production" }), 503, "unavailable");
    assert.equal((await env.DB.prepare("SELECT count(*) AS n FROM users").first<{ n: number }>())!.n, 0);
  } finally {
    log.mock.restore();
  }
});

test("Turnstile: thiếu token, bị từ chối → 403; không gọi được → 503; đạt → đăng ký được", async () => {
  const e: Env = { ...env, ENVIRONMENT: "production", TURNSTILE_SECRET: "s" };
  expect(await register("mai", "pw1", {}, e), 403, "captcha");
  let reply: () => Promise<Response> = async () => Response.json({ success: false });
  const f = mock.method(globalThis, "fetch", () => reply());
  try {
    expect(await register("mai", "pw1", { captcha: "t" }, e), 403, "captcha");
    reply = async () => { throw new Error("mạng"); };
    expect(await register("mai", "pw1", { captcha: "t" }, e), 503, "unavailable");
    reply = async () => Response.json({ success: true });
    assert.equal((await register("mai", "pw1", { captcha: "t" }, e)).status, 200);
  } finally {
    f.mock.restore();
  }
});

test("quá tần suất riêng của đăng nhập → 429", async () => {
  const e: Env = { ...env, AUTH_LIMITER: { limit: async () => ({ success: false }) } as RateLimit };
  expect(await call("/login", { username: "mai", pwVer: 1, proof: P("x") }, { e }), 429, "rate_limited");
});

test("hồ sơ: chỉ đổi trường gửi lên, chuẩn hóa, xóa được tên", async () => {
  const { token } = await register("mai", "pw1", { nickname: "Mai" });
  const patch = (body: ProfileBody): Promise<Reply> => call("/me", body, { token, method: "PATCH" });
  const a = await patch({ fullName: "  Nguyễn   Mai ", nameJa: "グエン・マイ", avatar: "a07", isPublic: true });
  assert.deepEqual(a.me, { username: "mai", nickname: "Mai", fullName: "Nguyễn Mai", nameJa: "グエン・マイ", avatar: "a07", isPublic: true });
  const b = await patch({ nickname: "<b>M</b>", fullName: "", nameJa: null });
  assert.deepEqual(b.me, { username: "mai", nickname: "<b>M</b>", fullName: null, nameJa: null, avatar: "a07", isPublic: true });
  assert.deepEqual((await call("/me", undefined, { token })).me, b.me);
});

test("hồ sơ: dữ liệu sai → 400, không đổi gì; cần đăng nhập", async () => {
  const { token, me } = await register();
  const bad: object[] = [{}, { username: "khac" }, { is_hidden: 0 }, { nickname: "x" }, { nickname: null }, { nickname: "Admin" }, { fullName: "x".repeat(51) }, { avatar: "a25" }, { avatar: "a00" }, { avatar: "../x" }, { isPublic: 1 }];
  for (const b of bad) expect(await call("/me", b, { token, method: "PATCH" }), 400, "bad_request");
  assert.deepEqual((await call("/me", undefined, { token })).me, me);
  expect(await call("/me", { nickname: "Khác" }, { method: "PATCH" }), 401, "unauthorized");
});

test("người bị ẩn đổi hồ sơ vẫn bị ẩn", async () => {
  const { token } = await register();
  await env.DB.prepare("UPDATE users SET is_hidden = 1").run();
  await call("/me", { isPublic: true }, { token, method: "PATCH" });
  assert.equal(await env.DB.prepare("SELECT is_hidden FROM users").first("is_hidden"), 1);
});

test("xóa tài khoản: sai mật khẩu thì giữ nguyên; đúng thì không còn dòng nào ở mọi bảng", async () => {
  const { token, recoveryCode } = await register();
  await recover("mai", "0".repeat(16), "x"); // để lại một dòng ở login_fails
  await env.DB.prepare("INSERT INTO user_state (user_id, rev, write_id, schema, data, updated_at) SELECT id, 1, 'x', 1, 'x', 0 FROM users").run();
  const del = (pw: string): Promise<Reply> => call("/me", { pwVer: 1, proof: P(pw) }, { token, method: "DELETE" });
  expect(await del("sai"), 401, "bad_credentials");
  assert.equal((await call("/me", undefined, { token })).status, 200);
  assert.equal((await del("pw1")).status, 200);
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%'").all<{ name: string }>();
  assert.ok(results.length >= 3);
  for (const { name } of results) assert.equal(await env.DB.prepare(`SELECT count(*) AS n FROM "${name}"`).first("n"), 0, name);
  expect(await call("/me", undefined, { token }), 401, "unauthorized");
  expect(await login("mai", "pw1"), 401, "bad_credentials");
  expect(await recover("mai", recoveryCode!, "pw2"), 401, "bad_credentials");
  assert.equal((await register("mai", "pw9")).status, 200);
  expect(await call("/me", undefined, { token }), 401, "unauthorized"); // token cũ không trỏ sang người mới cùng tên
});

test("xóa tài khoản không đụng người khác", async () => {
  const a = await register("mai");
  const b = await register("hung");
  await call("/me", { pwVer: 1, proof: P("pw1") }, { token: a.token, method: "DELETE" });
  assert.equal((await call("/me", undefined, { token: b.token })).status, 200);
});

test("dọn bộ đếm nhập sai: chỉ xóa cái đã cũ hơn một ngày", async () => {
  const t = 1_800_000_000;
  await countAttempt(env, "cu", "login", t - 86_401);
  await countAttempt(env, "moi", "login", t - 86_399);
  await purgeAttempts(env, t);
  assert.deepEqual((await env.DB.prepare("SELECT username FROM login_fails").all()).results, [{ username: "moi" }]);
});
