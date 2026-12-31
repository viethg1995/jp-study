import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Env } from "../src/env.ts";
import { openDb } from "./db.ts";

let env: Env;
let close: () => Promise<void>;
before(async () => ({ env, close } = await openDb()));
after(() => close());

const add = (username: string, isPublic: unknown = 0) =>
  env.DB.prepare(
    "INSERT INTO users (username, pw_salt, pw_hash, recovery_hash, nickname, avatar, is_public, created_at) VALUES (?, 's', 'h', 'r', 'n', 'a01', ?, 0) RETURNING id",
  ).bind(username, isPublic).first<{ id: number }>();

test("users: tên đăng nhập không trùng, cờ chỉ nhận 0/1", async () => {
  await add("mai");
  await assert.rejects(add("mai"), /UNIQUE/);
  await assert.rejects(add("hung", 2), /CHECK/);
});

test("users: id của tài khoản đã xóa không cấp lại", async () => {
  const a = await add("tam");
  await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(a!.id).run();
  const b = await add("tam");
  assert.ok(b!.id > a!.id);
});
