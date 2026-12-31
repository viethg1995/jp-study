import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedOrigin } from "../src/cors.ts";

const LIST = "https://lu-jp.pages.dev, https://*.lu-jp.pages.dev,http://localhost:4321";

test("origin được phép: khớp chính xác hoặc đúng một nhãn thay cho *", () => {
  for (const o of ["https://lu-jp.pages.dev", "https://feat-tai-khoan.lu-jp.pages.dev", "https://3eba23cf.lu-jp.pages.dev", "http://localhost:4321"])
    assert.equal(isAllowedOrigin(o, LIST), true, o);
});

test("origin lạ hoặc giả gần giống bị từ chối", () => {
  for (const o of [
    "", "null", "https://evil.com", "http://lu-jp.pages.dev", "https://a.b.lu-jp.pages.dev", "https://.lu-jp.pages.dev",
    "https://evil-lu-jp.pages.dev", "https://lu-jp.pages.dev.evil.com", "https://evil.com/.lu-jp.pages.dev", "http://localhost:43210",
  ])
    assert.equal(isAllowedOrigin(o, LIST), false, o);
});

test("danh sách rỗng → không ai được phép", () => assert.equal(isAllowedOrigin("https://lu-jp.pages.dev", ""), false));
