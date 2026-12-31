import assert from "node:assert/strict";
import { after, before, test } from "node:test";
// @ts-expect-error script .mjs không có khai báo kiểu
import { plan, STATS_SQL, statsText } from "../scripts/admin.mjs";
import type { Env } from "../src/env.ts";
import { openDb } from "./db.ts";

let env: Env;
let close: () => Promise<void>;
before(async () => ({ env, close } = await openDb()));
after(() => close());


test("admin: mặc định production, tham số sai hoặc tên lạ → không chạy", () => {
  assert.deepEqual(plan(["hide", "mai"]).slice(0, 6), ["d1", "execute", "DB", "--remote", "--env", "production"]);
  assert.ok(plan(["show", "mai", "--env", "local"]).includes("--local"));
  for (const bad of [[], ["hide"], ["xoa", "mai"], ["toString", "mai"], ["hide", "mai' OR 1=1"], ["hide", "Mai"], ["hide", "mai", "hung"], ["hide", "mai", "--env", "prod"], ["hide", "mai", "--env"], ["stats", "mai"], ["stats", "--env", "x"]]) assert.equal(plan(bad), null, String(bad));
});

test("stats: chỉ số tổng; tuần tính từ thứ Hai giờ Việt Nam", async () => {
  const [totals, weekly] = (STATS_SQL as string).split(";") as [string, string];
  const run = async (): Promise<string> => statsText((await env.DB.prepare(totals).all()).results[0], (await env.DB.prepare(weekly).all()).results);
  assert.match(await run(), /Tài khoản: 0\nCó dùng đồng bộ: chưa có\nQuay lại sau 7 ngày: chưa có/);

  const now = Math.floor(Date.now() / 1000);
  const day = 86_400;
  const monday = Date.UTC(2026, 10, 1, 17) / 1000; // 00:00 thứ Hai 2026-11-02 giờ Việt Nam
  const users: [string, number, number | null][] = [
    ["moi", now - day, now], // mới tạo, chưa tính vào tỷ lệ quay lại
    ["o_lai", monday, monday + 7 * day],
    ["bo_di", monday - 1, monday + day],
    ["khong_dung", monday, null],
  ];
  for (const [name, created, updated] of users) {
    const u = await env.DB.prepare("INSERT INTO users (username, pw_salt, pw_hash, recovery_hash, nickname, avatar, created_at) VALUES (?, '', '', '', 'x', 'a01', ?) RETURNING id").bind(name, created).first<{ id: number }>();
    if (updated !== null) await env.DB.prepare("INSERT INTO user_state (user_id, rev, write_id, schema, data, updated_at) VALUES (?, 1, 'w', 1, '', ?)").bind(u!.id, updated).run();
  }
  const text = await run();
  assert.match(text, /Tài khoản: 4\nCó dùng đồng bộ: 3\/4 \(75%\)\nQuay lại sau 7 ngày: 1\/3 \(33%\)/);
  assert.match(text, /2026-11-02: 2\n {2}2026-10-26: 1$/);
  for (const [name] of users) assert.ok(!text.includes(name));
});
