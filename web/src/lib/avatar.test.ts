import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AVATAR_NAMES } from "./account-text.ts";
import { AVATARS } from "./api/contract.ts";
import { avatarHref } from "./avatar.ts";

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf-8");
const svg = read("../../public/avatars.svg").replace(/<!--.*?-->/gs, "");

test("mỗi mã avatar có đúng một hình và một tên", () => {
  assert.deepEqual([...svg.matchAll(/<symbol id="(\w+)"/g)].map((m) => m[1]), [...AVATARS]);
  assert.equal(new Set(AVATAR_NAMES).size, AVATARS.length);
});

test("hình chỉ dùng token luôn có trong CSS (khối @theme static), không có script", () => {
  const css = read("../styles/tokens.css");
  const start = css.indexOf("@theme static {");
  const fixed = css.slice(start, css.indexOf("\n}", start));
  const used = new Set([...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1]!).filter((c) => c !== "none"));
  assert.ok(used.size > 5);
  for (const c of used) {
    const token = /^var\((--color-[a-z-]+)\)$/.exec(c)?.[1];
    assert.ok(token && fixed.includes(`${token}:`), c);
  }
  assert.doesNotMatch(svg, /<script|\son\w+=|href=/);
});

test("mã lạ → hình đầu tiên", () => {
  assert.equal(avatarHref("/x/", "a07"), "/x/avatars.svg#a07");
  for (const bad of ["a99", "", '"><script>']) assert.equal(avatarHref("/", bad), "/avatars.svg#a01");
});
