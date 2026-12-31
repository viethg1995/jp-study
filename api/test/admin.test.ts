import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error script .mjs không có khai báo kiểu
import { plan } from "../scripts/admin.mjs";

test("admin: mặc định production, tham số sai hoặc tên lạ → không chạy", () => {
  assert.deepEqual(plan(["hide", "mai"]).slice(0, 6), ["d1", "execute", "DB", "--remote", "--env", "production"]);
  assert.ok(plan(["show", "mai", "--env", "local"]).includes("--local"));
  for (const bad of [[], ["hide"], ["xoa", "mai"], ["toString", "mai"], ["hide", "mai' OR 1=1"], ["hide", "Mai"], ["hide", "mai", "hung"], ["hide", "mai", "--env", "prod"], ["hide", "mai", "--env"]]) assert.equal(plan(bad), null, String(bad));
});
