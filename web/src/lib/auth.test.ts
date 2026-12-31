import assert from "node:assert/strict";
import { test } from "node:test";
import { type Auth, parseAuth } from "./auth.ts";

const good: Auth = { v: 1, token: "a.b.c", checked: 5, me: { username: "mai", nickname: "Mai", fullName: null, nameJa: "マイ", avatar: "a01", isPublic: false } };

test("jp:auth: đọc lại đúng, bỏ trường lạ", () => {
  assert.deepEqual(parseAuth(JSON.stringify({ ...good, x: 1, me: { ...good.me, y: 2 } })), good);
});

test("jp:auth: thiếu, hỏng, sai kiểu → chưa đăng nhập", () => {
  const bad: unknown[] = [null, 1, [], { ...good, v: 2 }, { ...good, token: "" }, { ...good, checked: "5" }, { ...good, me: null }, { ...good, me: { ...good.me, nickname: 1 } }, { ...good, me: { ...good.me, fullName: undefined } }];
  for (const b of bad) assert.equal(parseAuth(JSON.stringify(b)), null, JSON.stringify(b));
  assert.equal(parseAuth(null), null);
  assert.equal(parseAuth("{"), null);
});
