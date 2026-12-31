import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanName, cleanNickname, formatRecoveryCode, isReservedName, normalizeRecoveryCode, normalizeUsername, USERNAME_RE } from "../src/contract.ts";
import { randomRecoveryCode, signToken, verifyToken } from "../src/crypto.ts";

test("biệt danh: chuẩn hóa, bỏ ký tự tàng hình, đếm theo ký tự thật", () => {
  assert.equal(cleanNickname("  Mai \n\t Lan "), "Mai Lan");
  assert.equal(cleanNickname("Ma\u200bi \u200b \u202eLan\u0000"), "Mai Lan");
  assert.equal(cleanNickname("Tuấn"), "Tuấn"); // NFD → NFC
  assert.equal(cleanNickname("まい"), "まい");
  assert.equal(cleanNickname("😀".repeat(20)), "😀".repeat(20));
  assert.equal(cleanNickname("<b>x</b>"), "<b>x</b>"); // giữ nguyên như chữ, web hiện bằng textContent
  for (const bad of ["", "a", " a ", "\u200b\u200b\u200b", "ㅤㅤㅤ", "a".repeat(21), "Admin", "Quản trị", "quan tri", "LU-JP"])
    assert.equal(cleanNickname(bad), null, JSON.stringify(bad));
});

test("biệt danh: chặn từ tục và tên giống quản trị, không chặn nhầm tên thường", () => {
  for (const bad of ["Admin 1", "[ADMIN]", "Quản trị viên", "Lu-JP Team", "ａｄｍｉｎ", "địt mẹ", "Đồ LỒN", "fuck you", "d.m.m dmm", "vcl"]) assert.equal(cleanNickname(bad), null, bad);
  for (const good of ["Lon Ton", "Yoshita", "Shita", "Quân Trí", "Cúc", "Badmin", "Dương Đức", "Lưu JP", "Dick-son".replace("-", "")]) assert.equal(cleanNickname(good), good, good);
});

test("tên: để trống → null, quá 50 ký tự → undefined", () => {
  assert.equal(cleanName("  \u200b "), null);
  assert.equal(cleanName(" グエン　マイ "), "グエン マイ");
  assert.equal(cleanName("あ".repeat(50)), "あ".repeat(50));
  assert.equal(cleanName("あ".repeat(51)), undefined);
});

test("tên đăng nhập", () => {
  assert.equal(normalizeUsername(" Mai_01 "), "mai_01");
  for (const good of ["mai", "a_1", "x".repeat(20)]) assert.match(good, USERNAME_RE);
  for (const bad of ["ma", "x".repeat(21), "Mai", "mai lan", "mái", "mai\n", "mai-lan"]) assert.doesNotMatch(bad, USERNAME_RE);
  assert.ok(isReservedName("admin") && isReservedName("_admin_") && !isReservedName("mai"));
});

test("mã khôi phục: gõ kiểu nào cũng về một dạng, sai thì null", () => {
  assert.equal(normalizeRecoveryCode(" abcd-efgh jkmn-pqrs "), "ABCDEFGHJKMNPQRS");
  assert.equal(normalizeRecoveryCode("OOOO-IIII-LLLL-0000"), "0000111111110000");
  for (const bad of ["", "ABCD", "ABCDEFGHJKMNPQRSX", "ABCDEFGHJKMNPQR!", "UBCDEFGHJKMNPQRS"]) assert.equal(normalizeRecoveryCode(bad), null, bad);
  for (let i = 0; i < 200; i++) {
    const code = randomRecoveryCode();
    assert.equal(normalizeRecoveryCode(formatRecoveryCode(code)), code);
  }
  assert.equal(formatRecoveryCode("ABCDEFGHJKMNPQRS"), "ABCD-EFGH-JKMN-PQRS");
});

test("token: hết hạn, sửa nội dung, sai khóa, đổi thuật toán đều bị từ chối", async () => {
  const claims = { sub: 7, tv: 1, iat: 1000, exp: 2000 };
  const token = await signToken("k1", claims);
  assert.deepEqual(await verifyToken("k1", token, 1999), claims);
  assert.equal(await verifyToken("k1", token, 2000), null);
  assert.equal(await verifyToken("k2", token, 1500), null);
  const [h, p, s] = token.split(".") as [string, string, string];
  const b64 = (o: object): string => Buffer.from(JSON.stringify(o)).toString("base64url");
  const forged = b64({ sub: "8", tv: 1, iat: 1000, exp: 9e9 });
  for (const t of [`${h}.${forged}.${s}`, `${b64({ alg: "none", typ: "JWT" })}.${p}.`, `${b64({ alg: "none" })}.${forged}.${s}`, `${h}.${p}`, `${h}.${p}.`, `${token}.x`, `${h}.${p}.!!!`, "", "a.b.c"])
    assert.equal(await verifyToken("k1", t, 1500), null, t);
});
