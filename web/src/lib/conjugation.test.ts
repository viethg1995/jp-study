// Tiêu đề + meta description trang chia của từng từ (chạy trên toàn bộ data/conjugation.json).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { vi } from "../i18n/vi.ts";
import { loadConjugation } from "../test/data.ts";
import { GROUP_OF_KIND, entryDescription, entryTitle, formPath } from "./conjugation.ts";

const { entries } = loadConjugation();
const text = vi.conjugation.word;

test("tính từ và danh từ không nhắc tới thể của động từ", () => {
  for (const e of entries.filter((x) => GROUP_OF_KIND[x.kind] !== "verb")) {
    assert.doesNotMatch(entryDescription(e, text), /thể (ます|ない|từ điển|た)/, e.vocab_id);
  }
});

test("description nêu kết quả chia thật, không quá 160 ký tự, không còn cú pháp ruby", () => {
  const omoi = entries.find((e) => e.vocab_id === "mn-12-012");
  assert.ok(omoi);
  assert.equal(entryTitle(omoi, text), "Cách chia 重い (nặng) · Tính từ い");
  assert.match(entryDescription(omoi, text), /phủ định 重くない, quá khứ 重かった/);
  for (const e of entries) {
    const d = entryDescription(e, text);
    assert.ok(d.length <= 160, `${e.vocab_id}: ${d.length}`);
    assert.doesNotMatch(d + entryTitle(e, text), /[{}|]|undefined|: \./, e.vocab_id);
  }
});

test("public/_redirects: mọi dạng con (parent) có 301 từ đường dẫn cũ tới ô trong trang thể cha, không thừa dòng", () => {
  const lines = readFileSync(new URL("../../public/_redirects", import.meta.url), "utf-8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const want = loadConjugation()
    .forms.filter((f) => f.parent !== null)
    .map((f) => `/${formPath({ ...f, parent: null })} /${formPath(f)} 301`);
  assert.ok(want.length > 0);
  assert.deepEqual(lines.map((l) => l.split(/\s+/).join(" ")).sort(), want.sort());
});
