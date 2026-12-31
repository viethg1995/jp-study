// Bản hợp đồng ở web phải giống hệt nguồn chuẩn api/src/contract.ts (plan/tai-khoan Q1).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");

test("hợp đồng FE – BE khớp nguồn chuẩn (lệch → cd api && npm run sync:contract)", () => {
  assert.equal(read("./contract.ts"), read("../../../../api/src/contract.ts"));
});
