import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLastLesson } from "./last-lesson.ts";

test("parseLastLesson: bài Minna và N3 → link + sách, số bài", () => {
  assert.deepEqual(parseLastLesson("vocabulary/12", 14), { href: "vocabulary/12/", book: "minna", lesson: 12 });
  assert.deepEqual(parseLastLesson("vocabulary/n3/3", 14), { href: "vocabulary/n3/3/", book: "n3", lesson: 3 });
});

test("parseLastLesson: thiếu / hỏng / ngoài phạm vi → null", () => {
  for (const raw of [null, "", "12", "vocabulary/0", "vocabulary/51", "vocabulary/n3/15", "//evil.example/1", "vocabulary/12/", "kanji/n5/gt-3"])
    assert.equal(parseLastLesson(raw, 14), null, String(raw));
});
