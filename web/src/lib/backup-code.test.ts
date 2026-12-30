import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { MAX_SIZE, type Backup } from "./backup.ts";
import { decodeBackup, encodeBackup } from "./backup-code.ts";
import { KEYS } from "./storage.ts";

const big = (n: number): Backup => ({
  app: "lu-jp",
  v: 1,
  exportedAt: "2027-01-05T08:00:00.000Z",
  data: { [KEYS.quizWrong]: JSON.stringify({ v: 1, items: Object.fromEntries(Array.from({ length: n }, (_, i) => [`k-hv:k-日${i}`, { w: 1 + (i % 6), s: i % 3, t: 1796000000 + i * 977 }])) }) },
});
const error = async (code: string, gunzip?: boolean) => {
  const r = await decodeBackup(code, gunzip);
  return r.ok ? null : r.error;
};
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64url");

test("mã nén và không nén: mã hóa rồi giải mã ra đúng bản gốc, chỉ gồm ký tự an toàn cho URL", async () => {
  for (const gzip of [true, false])
    for (const n of [0, 1, 1000]) {
      const code = await encodeBackup(big(n), gzip);
      assert.match(code, gzip ? /^1g\.[\w-]+$/ : /^1j\.[\w-]+$/);
      assert.deepEqual(await decodeBackup(code), { ok: true, backup: big(n), skipped: 0 });
    }
});

test("nén nhỏ hơn hẳn không nén", async () => {
  assert.ok((await encodeBackup(big(1000), true)).length * 3 < (await encodeBackup(big(1000), false)).length);
});

test("sao chép dính khoảng trắng / xuống dòng vẫn đọc được; dán thẳng JSON cũng được", async () => {
  const code = await encodeBackup(big(20));
  assert.equal(await error(`\n  ${code.replace(/(.{40})/g, "$1\r\n ")}  `), null);
  assert.equal(await error(`\n${JSON.stringify(big(1))}`), null);
});

test("mã sai → đúng loại lỗi, không ném lỗi ra ngoài", async () => {
  const code = await encodeBackup(big(50), true);
  assert.equal(await error("  "), "empty");
  for (const c of ["xin chào", "https://example.com", "1x.abcd", "0g.abcd", "1g"]) assert.equal(await error(c), "not-ours", c);
  assert.equal(await error("2g.abcd"), "newer");
  assert.equal(await error("1g."), "not-json");
  for (const c of [code.slice(0, -20), code.slice(0, 40), `1g.${"A".repeat(40)}`, `1j.${b64(Uint8Array.of(0xff, 0xfe, 0x7b))}`]) assert.equal(await error(c), "not-json", c.slice(0, 50));
  assert.equal(await error(code, false), "unsupported");
});

test("quá lớn: chuỗi nhập dài, hoặc mã ngắn giải nén ra vượt trần", async () => {
  assert.equal(await error("a".repeat(MAX_SIZE + 1)), "too-big");
  const bomb = `1g.${b64(gzipSync(Buffer.alloc(MAX_SIZE * 20, 32)))}`;
  assert.ok(bomb.length < 50_000);
  assert.equal(await error(bomb), "too-big");
});
