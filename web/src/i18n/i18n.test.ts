import assert from "node:assert/strict";
import { test } from "node:test";
import { OPENED, type Section, expandLocales, hasPage, localesOf, withLocales } from "./availability";
import { fill } from "./format";
import { dict } from "./index";
import { LOCALES, localeBase, localeHref, localeOfPath, pageBase, pathOf } from "./locales";

for (const base of ["/", "/jp-study/", "/jp-study"]) {
  const root = base.replace(/\/$/, "");
  test(`đường dẫn theo ngôn ngữ, base "${base}"`, () => {
    assert.equal(localeBase(base, "vi"), root);
    assert.equal(localeBase(base, "en"), `${root}/en`);
    assert.equal(localeHref(base, "vi", "kanji/n5/"), `${root}/kanji/n5/`);
    assert.equal(localeHref(base, "en", "/kanji/n5/"), `${root}/en/kanji/n5/`);
    assert.equal(localeHref(base, "en", ""), `${root}/en/`);
    assert.equal(localeOfPath(base, `${root}/`), "vi");
    assert.equal(localeOfPath(base, `${root}/kanji/日/`), "vi");
    assert.equal(localeOfPath(base, `${root}/en/kanji/日/`), "en");
    assert.equal(localeOfPath(base, `${root}/en`), "en");
    assert.equal(pageBase(base, `${root}/en/kanji/`), `${root}/en`);
    assert.equal(pageBase(base, `${root}/kanji/`), root);
    assert.equal(pathOf(base, `${root}/en/kanji/日/`), "kanji/日/");
    assert.equal(pathOf(base, `${root}/kanji/日`), "kanji/日/");
    assert.equal(pathOf(base, `${root}/en/`), "");
  });
}

test("localeOfPath: chỉ nhận đúng đoạn đầu tiên sau base", () => {
  assert.equal(localeOfPath("/", "/english/"), "vi");
  assert.equal(localeOfPath("/", "/kanji/en/"), "vi");
  assert.equal(localeOfPath("/en/", "/en/kanji/"), "vi"); // repo tên "en": đoạn đầu là base, không phải ngôn ngữ
  assert.equal(localeOfPath("/en/", "/en/en/kanji/"), "en");
});

test("expandLocales: tiếng Việt lang = undefined, giữ params và props", () => {
  const out = expandLocales([{ params: { char: "日" }, props: { n: 1 } }], ["vi", "en"]);
  assert.deepEqual(out, [
    { params: { char: "日", lang: undefined }, props: { n: 1 } },
    { params: { char: "日", lang: "en" }, props: { n: 1 } },
  ]);
});

test("withLocales: mọi phần luôn có tiếng Việt, không trùng ngôn ngữ", async () => {
  for (const s of Object.keys(OPENED) as Section[]) {
    const ls = localesOf(s);
    assert.equal(ls[0], "vi");
    assert.equal(new Set(ls).size, ls.length, s);
    assert.equal((await withLocales(s)()).length, ls.length);
  }
});

test("hasPage: tiếng Việt có mọi trang trừ 404; tiếng Anh theo phần đã mở, trang ngoài danh sách không có", () => {
  for (const p of ["", "kanji/日/", "sensei/", "dem-so/cua-hang/"]) assert.equal(hasPage(p, "vi"), true, p);
  for (const p of ["", "kanji/日/", "vocabulary/n3/1/", "lien-he/"]) assert.equal(hasPage(p, "en"), true, p);
  for (const p of ["sensei/", "moi-ca-phe/", "404.html"]) assert.equal(hasPage(p, "en"), false, p);
  assert.equal(hasPage("dem-so/cua-hang/", "en"), OPENED.games.includes("en")); // game không theo phần Đếm số
});

test("từ điển: không ngôn ngữ nào để chuỗi rỗng", () => {
  const walk = (o: object, path: string): void => {
    for (const [k, v] of Object.entries(o) as [string, unknown][]) {
      if (typeof v === "string") assert.notEqual(v.trim(), "", `${path}.${k}`);
      else if (typeof v === "object" && v !== null) walk(v, `${path}.${k}`);
    }
  };
  for (const l of LOCALES) walk(dict(l), l);
});

test("từ điển: mẫu {tên} ở mọi ngôn ngữ có cùng chỗ trống", () => {
  const slots = (o: object, path: string, out: Record<string, string>): Record<string, string> => {
    for (const [k, v] of Object.entries(o) as [string, unknown][]) {
      if (typeof v === "string") out[`${path}.${k}`] = [...v.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
      else if (typeof v === "object" && v !== null) slots(v, `${path}.${k}`, out);
    }
    return out;
  };
  const vi = slots(dict("vi"), "", {});
  for (const l of LOCALES) assert.deepEqual(slots(dict(l), "", {}), vi, l);
});

test("từ điển: bản tiếng Anh không còn chữ Việt có dấu", () => {
  assert.doesNotMatch(JSON.stringify(dict("en")), /[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ\u1ea0-\u1ef9]/i);
});

test("fill: điền chỗ trống, thiếu giá trị thì giữ nguyên", () => {
  assert.equal(fill("Học tiếp Bài {n}", { n: 12 }), "Học tiếp Bài 12");
  assert.equal(fill("{a} / {b}", { a: "x" }), "x / {b}");
});
