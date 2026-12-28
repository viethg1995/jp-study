import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLearned, serializeLearned } from "./pair-learned.ts";

test("cặp đã nhớ: ghi rồi đọc lại; thiếu, hỏng, sai phiên bản, phần tử lạ → bỏ", () => {
  const ids = new Set(["wp-otto-tsuma", "wp-aku-akeru"]);
  assert.deepEqual(parseLearned(serializeLearned(ids)), ids);
  for (const raw of [null, "", "{", "[]", "1", '{"v":2,"items":["wp-a"]}', '{"v":1,"items":"wp-a"}']) assert.equal(parseLearned(raw).size, 0, String(raw));
  assert.deepEqual(parseLearned('{"v":1,"items":["wp-a",1,null,"mn-01-001"]}'), new Set(["wp-a"]));
});
