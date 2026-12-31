import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { handle } from "../src/app.ts";
import { MAX_STATE, type SyncBody, type SyncState } from "../src/contract.ts";
import type { Env } from "../src/env.ts";
import { issueToken } from "../src/session.ts";
import { SYNC_ROUTES } from "../src/sync.ts";
// @ts-expect-error script .mjs không có khai báo kiểu
import { plan } from "../scripts/admin.mjs";
import { openDb } from "./db.ts";

let env: Env;
let close: () => Promise<void>;
let token: string;
before(async () => ({ env, close } = await openDb()));
after(() => close());
const addUser = async (name: string): Promise<string> => {
  const user = await env.DB.prepare("INSERT INTO users (username, pw_salt, pw_hash, recovery_hash, nickname, avatar, created_at) VALUES (?, 'x', 'x', 'x', 'x', 'a01', 0) RETURNING *").bind(name).first<{ id: number; token_version: number }>();
  return issueToken(env, user!);
};
beforeEach(async () => {
  await env.DB.batch([env.DB.prepare("DELETE FROM user_state"), env.DB.prepare("DELETE FROM users")]);
  token = await addUser("mai");
});

type Reply = { status: number; ok: boolean; error?: string } & Partial<SyncState>;
async function call(method: string, path: string, body?: object, t = token): Promise<Reply> {
  const res = await handle(
    new Request(`https://api.test/v1${path}`, { method, headers: { origin: "https://lu-jp.pages.dev", authorization: `Bearer ${t}` }, ...(body ? { body: JSON.stringify(body) } : {}) }),
    env,
    SYNC_ROUTES,
  );
  return { status: res.status, ...((await res.json()) as Omit<Reply, "status">) };
}
const pull = (query = "", t = token): Promise<Reply> => call("GET", `/sync${query}`, undefined, t);
const push = (baseRev: number, data: string, extra: Partial<SyncBody> = {}, t = token): Promise<Reply> => call("PUT", "/sync", { baseRev, writeId: `write-${data}`, schema: 1, data: `1g.${data}`, ...extra }, t);
const expect = (r: Reply, status: number, error: string): void => assert.deepEqual([r.status, r.error], [status, error]);

test("chưa có gì → rev 0; ghi rồi đọc lại đúng; đã có bản này thì không gửi lại dữ liệu", async () => {
  assert.deepEqual(await pull(), { status: 200, ok: true, rev: 0, writeId: null, schema: 0, data: null });
  assert.equal((await push(0, "aaa")).rev, 1);
  assert.deepEqual(await pull("?have=0"), { status: 200, ok: true, rev: 1, writeId: "write-aaa", schema: 1, data: "1g.aaa" });
  assert.equal((await pull("?have=1")).data, null);
  assert.equal((await push(1, "bbb")).rev, 2);
});

test("rev lệch → 409, không ghi; gửi lại đúng lần đã ghi thì coi như xong", async () => {
  await push(0, "aaa");
  expect(await push(0, "bbb"), 409, "conflict");
  expect(await push(5, "bbb"), 409, "conflict");
  assert.equal((await push(0, "aaa")).rev, 1);
  assert.equal((await pull()).data, "1g.aaa");
  await env.DB.prepare("DELETE FROM user_state").run();
  expect(await push(1, "ccc"), 409, "conflict");
});

test("nhiều máy gửi cùng lúc: chỉ một máy được", async () => {
  for (const base of [0, 1]) {
    const rs = await Promise.all(["a", "b", "c", "d"].map((x) => push(base, x.repeat(4 + base))));
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409, 409, 409]);
  }
});

test("bản web cũ không đè được dữ liệu của bản mới", async () => {
  await push(0, "aaa", { schema: 2 });
  expect(await push(1, "bbb", { schema: 1 }), 409, "client_outdated");
  assert.equal((await pull()).data, "1g.aaa");
  assert.equal((await push(1, "ccc", { schema: 3 })).rev, 2);
});

test("dữ liệu sai → 400, quá lớn → 413, sát trần vẫn nhận", async () => {
  for (const bad of [{ data: "xin chào" }, { data: "" }, { data: "1x.aaa" }, { writeId: "a" }, { schema: 0 }, { baseRev: -1 }, { baseRev: 1.5 }]) expect(await push(0, "aaaa", bad), 400, "bad_request");
  expect(await push(0, "aaaa", { data: `1g.${"a".repeat(MAX_STATE * 2)}` }), 413, "too_big");
  assert.equal((await push(0, "aaaa", { data: `1g.${"a".repeat(MAX_STATE - 3)}` })).status, 200);
});

test("mỗi người một bản, token sai thì không đọc ghi được", async () => {
  const other = await addUser("hung");
  await push(0, "aaa");
  assert.equal((await pull("", other)).rev, 0);
  assert.equal((await push(0, "hhh", {}, other)).rev, 1);
  assert.equal((await pull()).data, "1g.aaa");
  expect(await pull("", "a.b.c"), 401, "unauthorized");
  expect(await push(1, "xxx", {}, "a.b.c"), 401, "unauthorized");
});

test("bản dự phòng: chỉ thay khi đã cũ hơn 24 giờ; lệnh admin lấy lại được và tăng rev", async () => {
  const prev = (): Promise<string | null> => env.DB.prepare("SELECT prev_data FROM user_state").first<string>("prev_data");
  await push(0, "aaa");
  assert.equal(await prev(), null);
  await push(1, "bbb");
  await push(2, "ccc");
  assert.equal(await prev(), "1g.aaa");
  await env.DB.prepare("UPDATE user_state SET prev_at = prev_at - 86400").run();
  await push(3, "ddd");
  assert.equal(await prev(), "1g.ccc");

  const sql = (plan(["restore-state", "mai"]) as string[]).at(-1)!;
  assert.equal((await env.DB.prepare(sql).first<{ rev: number }>())!.rev, 5);
  const r = await pull("?have=4");
  assert.deepEqual([r.rev, r.data], [5, "1g.ccc"]);
  assert.ok(!["write-ccc", "write-ddd"].includes(r.writeId!));
  assert.equal(await prev(), "1g.ddd");
  assert.equal(await env.DB.prepare((plan(["restore-state", "khong_co"]) as string[]).at(-1)!).first(), null);
});
