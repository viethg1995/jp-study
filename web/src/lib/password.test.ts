import assert from "node:assert/strict";
import { pbkdf2Sync } from "node:crypto";
import { test } from "node:test";
import { PROOF_RE } from "./api/contract.ts";
import { makeProof, passwordProblem } from "./password.ts";

test("băm mật khẩu: đúng PBKDF2-SHA256 600.000 vòng, muối theo tên", async () => {
  // Tính độc lập bằng node:crypto. Đổi số vòng / muối là mọi mật khẩu cũ hết dùng được → phải tăng PW_VER.
  const expected = pbkdf2Sync("mật khẩu của Mai", "lu-jp:v1:mai", 600_000, 32, "sha256").toString("base64url");
  const proof = await makeProof("mai", "mật khẩu của Mai");
  assert.equal(proof, expected);
  assert.match(proof, PROOF_RE);
});

test("băm mật khẩu: chữ có dấu dạng NFD và NFC cho cùng kết quả; khác tên thì khác", async () => {
  const [a, b, c] = await Promise.all([makeProof("mai", "tiếngnhật1".normalize("NFC")), makeProof("mai", "tiếngnhật1".normalize("NFD")), makeProof("hung", "tiếngnhật1")]);
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test("mật khẩu yếu bị chặn", () => {
  assert.equal(passwordProblem("abc1234", "mai"), "short");
  assert.equal(passwordProblem("x".repeat(129), "mai"), "long");
  assert.equal(passwordProblem("Mai_Lan_01", "mai_lan_01"), "same");
  for (const p of ["12345678", "1234567890", "87654321", "aaaaaaaa", "abababab", "Password123", "MatKhau123", "anhyeuem"]) assert.equal(passwordProblem(p, "mai"), "common", p);
  for (const p of ["mèo ăn cá rán", "x7Kq!m2p", "猫が好きですよね？"]) assert.equal(passwordProblem(p, "mai"), null, p);
});
