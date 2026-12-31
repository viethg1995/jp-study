import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import { z } from "zod";
import { handle, type Routes } from "../src/app.ts";
import { MAX_BODY } from "../src/contract.ts";
import type { Env } from "../src/env.ts";
import { ok, rateKey, readJson } from "../src/http.ts";
import { openDb } from "./db.ts";

const WEB = "https://lu-jp.pages.dev";
const ROUTES: Routes = {
  "/echo": { POST: async (req) => ok(await readJson(req, z.object({ text: z.string() }))) },
  "/boom": { GET: async () => { throw new Error("hỏng"); } },
};

let env: Env;
let close: () => Promise<void>;
before(async () => ({ env, close } = await openDb()));
after(() => close());

const call = (path: string, init: RequestInit = {}, origin: string | null = WEB, e: Env = env): Promise<Response> =>
  handle(new Request(`https://api.test${path}`, { ...init, headers: { ...(origin === null ? {} : { origin }), ...init.headers } }), e, ROUTES);
const post = (body: BodyInit, extra: RequestInit = {}): Promise<Response> => call("/v1/echo", { method: "POST", body, ...extra });
async function fails(res: Response, status: number, error: string): Promise<void> {
  assert.equal(res.status, status);
  assert.deepEqual(await res.json(), { ok: false, error });
}

test("/health: đọc được database, không cần origin", async () => {
  const res = await call("/health", {}, null);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, environment: "local" });
  assert.equal(res.headers.get("access-control-allow-origin"), null);
});

test("/health: chưa chạy migration → 503", async () => {
  const empty = await openDb({ migrate: false });
  try {
    await fails(await call("/health", {}, null, { ...env, DB: empty.env.DB }), 503, "unavailable");
  } finally {
    await empty.close();
  }
});

test("yêu cầu đúng: trả dữ liệu, header CORS, không cache", async () => {
  const res = await post('{"text":"日本語"}');
  assert.deepEqual(await res.json(), { ok: true, text: "日本語" });
  assert.equal(res.headers.get("access-control-allow-origin"), WEB);
  assert.equal(res.headers.get("vary"), "origin");
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("origin lạ hoặc thiếu origin → 403, không có allow-origin", async () => {
  for (const o of ["https://evil.com", null]) {
    const res = await call("/v1/echo", { method: "POST", body: '{"text":"a"}' }, o);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
    await fails(res, 403, "origin");
  }
});

test("OPTIONS: chỉ mở cho origin được phép", async () => {
  const good = await call("/v1/echo", { method: "OPTIONS" });
  assert.equal(good.status, 204);
  assert.match(good.headers.get("access-control-allow-headers") ?? "", /authorization/);
  assert.equal((await call("/v1/echo", { method: "OPTIONS" }, "https://evil.com")).headers.get("access-control-allow-origin"), null);
});

test("đường dẫn lạ → 404, kể cả tên thuộc tính có sẵn của object; sai phương thức → 405", async () => {
  for (const p of ["/", "/v1", "/v1/", "/v1/la", "/v2/echo", "/echo", "/v1/constructor", "/v1/__proto__", "/v1/echo/"]) await fails(await call(p), 404, "not_found");
  await fails(await call("/v1/echo"), 405, "method");
  await fails(await call("/health", { method: "POST" }), 405, "method");
});

test("body sai: rỗng, JSON hỏng, sai kiểu, UTF-8 hỏng → 400", async () => {
  for (const b of ["", "{", "null", '{"text":1}', new Uint8Array([0x22, 0xff, 0x22]), new Uint8Array([0x22, 0xe6, 0x97])]) await fails(await post(b), 400, "bad_request");
});

test("body: đúng giới hạn thì nhận, hơn 1 byte thì 413; đếm byte chứ không đếm ký tự", async () => {
  const wrap = '{"text":""}'.length;
  assert.equal((await post(`{"text":"${"a".repeat(MAX_BODY - wrap)}"}`)).status, 200);
  await fails(await post(`{"text":"${"a".repeat(MAX_BODY - wrap + 1)}"}`), 413, "too_big");
  await fails(await post(`{"text":"${"あ".repeat(MAX_BODY / 2)}"}`), 413, "too_big");
});

test("body không khai độ dài vẫn bị chặn, và dừng đọc sớm", async () => {
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      sent += 1000;
      if (sent > 1_000_000) c.close();
      else c.enqueue(new Uint8Array(1000).fill(97));
    },
  });
  await fails(await post(body, { duplex: "half" } as RequestInit), 413, "too_big");
  assert.ok(sent <= MAX_BODY + 3000, `đã đọc ${sent} byte`);
});

test("quá tần suất → 429, đếm theo IP", async () => {
  const keys: string[] = [];
  const RATE_LIMITER = { limit: async ({ key }: { key: string }) => (keys.push(key), { success: false }) } as RateLimit;
  await fails(await call("/v1/echo", { method: "POST", headers: { "cf-connecting-ip": "1.2.3.4" } }, WEB, { ...env, RATE_LIMITER }), 429, "rate_limited");
  assert.deepEqual(keys, ["1.2.3.4"]);
});

test("lỗi không lường trước → 500, có CORS, không lộ chi tiết; log không có query", async () => {
  const log = mock.method(console, "error", () => {});
  try {
    const res = await call("/v1/boom?token=bimat");
    assert.equal(res.headers.get("access-control-allow-origin"), WEB);
    await fails(res, 500, "internal");
    assert.equal(log.mock.callCount(), 1);
    assert.doesNotMatch(String(log.mock.calls[0]!.arguments[0]), /bimat/);
  } finally {
    log.mock.restore();
  }
});

test("giới hạn tần suất: IPv6 gom theo dải /64, IPv4 giữ nguyên", () => {
  const key = (ip?: string): string => rateKey(new Request("https://api.test/", ip ? { headers: { "cf-connecting-ip": ip } } : {}));
  assert.equal(key("203.0.113.7"), "203.0.113.7");
  assert.equal(key(), "unknown");
  for (const ip of ["2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:0DB8:0001:0002::1", "2001:db8:1:2::"]) assert.equal(key(ip), "2001:db8:1:2::/64", ip);
  assert.equal(key("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(key("2001:db8:0:0:1::"), "2001:db8:0:0::/64");
  assert.equal(key("::1"), "0:0:0:0::/64");
  assert.notEqual(key("2001:db8:1:3::1"), key("2001:db8:1:2::1"));
});
