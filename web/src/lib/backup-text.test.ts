import assert from "node:assert/strict";
import { test } from "node:test";
import { backupFileName, fillText, summaryLines } from "./backup-text.ts";

test("dòng tóm tắt: bỏ mục bằng 0, cộng sao mọi game", () => {
  const stars = { shop: 0, ship: 0, shipKanji: 0, rail: 0 };
  assert.deepEqual(summaryLines({ wrong: 0, stars, pairs: 0, lastLesson: null }), []);
  assert.deepEqual(summaryLines({ wrong: 1000, stars: { ...stars, shop: 3, rail: 4 }, pairs: 2, lastLesson: "Bài 12" }), [
    "Đang học: Bài 12", "1.000 câu hay sai", "2 cặp từ đã nhớ", "7 sao trong các game",
  ]);
});

test("tên file theo ngày của máy; điền biến vào câu", () => {
  assert.equal(backupFileName(new Date(2027, 0, 5)), "lu-jp-backup-2027-01-05.json");
  assert.equal(fillText("Bỏ {n} mục {x}", { n: 0 }), "Bỏ 0 mục {x}");
});
