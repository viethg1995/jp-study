import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error script .mjs không có khai báo kiểu
import { overLimit, usageOf } from "../../.github/scripts/cf-quota-check.mjs";

const reply = (requests: number, rowsRead: number, rowsWritten: number): object => ({
  data: { viewer: { accounts: [{ workers: [{ sum: { requests } }], d1: [{ sum: { rowsRead, rowsWritten } }] }] } },
});

test("hạn mức: từ 70% thì báo đúng mục", () => {
  assert.deepEqual(overLimit(usageOf(reply(69_999, 3_499_999, 69_999))), []);
  assert.deepEqual(overLimit(usageOf(reply(70_000, 0, 70_000))), ["yêu cầu Worker", "dòng ghi D1"]);
  assert.deepEqual(overLimit(usageOf(reply(0, 3_500_000, 0))), ["dòng đọc D1"]);
});

test("hạn mức: ngày chưa dùng gì → 0; API lỗi hoặc không thấy tài khoản → báo lỗi, không coi là 0", () => {
  assert.deepEqual(usageOf({ data: { viewer: { accounts: [{ workers: [], d1: [] }] } } }), { requests: 0, rowsRead: 0, rowsWritten: 0 });
  assert.throws(() => usageOf({ data: null, errors: [{ message: "not authorized" }] }), /not authorized/);
  assert.throws(() => usageOf({ data: { viewer: { accounts: [] } } }), /CF_ACCOUNT_ID/);
});
