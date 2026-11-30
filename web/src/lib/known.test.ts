import assert from "node:assert/strict";
import { test } from "node:test";
import { keepOnLoad, nextAfterRemoval, parseKnown, serializeKnown, unknownIds } from "./known.ts";

const L = "vocabulary/n3/1";

test("parseKnown: đúng bài → danh sách; bài khác / JSON hỏng / sai phiên bản → rỗng", () => {
  const raw = serializeKnown(L, new Set(["n3-003", "n3-001"]), ["n3-001", "n3-002", "n3-003"]);
  assert.deepEqual(parseKnown(raw, L), ["n3-001", "n3-003"]);
  assert.deepEqual(parseKnown(raw, "vocabulary/n3/2"), []);
  assert.deepEqual(parseKnown(null, L), []);
  assert.deepEqual(parseKnown("{hỏng", L), []);
  assert.deepEqual(parseKnown(JSON.stringify({ v: 2, lesson: L, items: ["x"] }), L), []);
  assert.deepEqual(parseKnown(JSON.stringify({ v: 1, lesson: L, items: ["a", 3, null] }), L), ["a"]);
});

test("serializeKnown: chỉ id có trong bài, theo thứ tự bài", () => {
  const raw = serializeKnown(L, new Set(["c", "a", "ngoài-bài"]), ["a", "b", "c"]);
  assert.deepEqual(JSON.parse(raw), { v: 1, lesson: L, items: ["a", "c"] });
});

test("keepOnLoad: chỉ tải lại trang mới giữ", () => {
  assert.equal(keepOnLoad("reload"), true);
  for (const t of ["navigate", "back_forward", "prerender", undefined]) assert.equal(keepOnLoad(t), false);
});

test("unknownIds giữ thứ tự", () => {
  assert.deepEqual(unknownIds(["a", "b", "c", "d"], new Set(["b", "d"])), ["a", "c"]);
});

test("nextAfterRemoval: thẻ sau trong danh sách cũ còn lại, quay vòng; hết → null", () => {
  assert.equal(nextAfterRemoval(["a", "b", "c"], ["a", "c"], "b"), "c");
  assert.equal(nextAfterRemoval(["a", "b", "c"], ["a", "b"], "c"), "a"); // cuối → quay về đầu
  assert.equal(nextAfterRemoval(["c", "a", "b"], ["c", "b"], "a"), "b"); // thứ tự ngẫu nhiên
  assert.equal(nextAfterRemoval(["a"], [], "a"), null);
});
