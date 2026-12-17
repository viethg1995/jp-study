// Kiểm thử check-main.mjs: node --test .githooks/test-check-main.mjs
// Chạy git thật với đúng các hook trong repo, trên repo + remote tạm (thư mục tmp của hệ điều hành).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pushesToMain } from "./check-main.mjs";

const HOOKS = dirname(fileURLToPath(import.meta.url));
const A = "a".repeat(40);
const B = "b".repeat(40);

test("pushesToMain: xét nhánh đích, không xét nhánh trên máy", () => {
  const hit = (s) => pushesToMain(s).length;
  assert.equal(hit(`refs/heads/main ${A} refs/heads/main ${B}\n`), 1);
  assert.equal(hit(`refs/heads/feat/x ${A} refs/heads/main ${B}\n`), 1);
  assert.equal(hit(`(delete) ${"0".repeat(40)} refs/heads/main ${B}\n`), 1);
  assert.equal(hit(`refs/heads/feat/x ${A} refs/heads/feat/x ${B}\nrefs/heads/y ${A} refs/heads/main ${B}\n`), 1);
  assert.equal(hit(`refs/heads/main ${A} refs/heads/feat/main ${B}\n`), 0);
  assert.equal(hit(`refs/heads/main-2 ${A} refs/heads/main-2 ${B}\n`), 0);
  assert.equal(hit(""), 0);
});

test("hook thật: main chặn commit / merge / push; nhánh riêng thì được; pull --ff-only ở main được", () => {
  const tmp = mkdtempSync(join(tmpdir(), "check-main-"));
  const dir = join(tmp, "repo");
  const run = (...args) =>
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
  const ok = (...args) => {
    const r = run(...args);
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const blocked = (...args) => {
    const r = run(...args);
    assert.notEqual(r.status, 0, `git ${args.join(" ")} phải bị chặn`);
    assert.match(r.stderr, /\[check-main\] CHẶN/);
  };
  const change = (name) => {
    writeFileSync(join(dir, name), name);
    ok("add", name);
  };
  try {
    spawnSync("git", ["init", "-q", "--bare", "-b", "main", join(tmp, "remote.git")]);
    spawnSync("git", ["init", "-q", "-b", "main", dir]);
    cpSync(join(HOOKS, "..", ".gitignore"), join(dir, ".gitignore"));
    cpSync(HOOKS, join(dir, ".githooks"), { recursive: true });
    for (const f of readdirSync(join(dir, ".githooks"))) chmodSync(join(dir, ".githooks", f), 0o755);
    ok("remote", "add", "origin", join(tmp, "remote.git"));
    ok("config", "core.hooksPath", "/dev/null");
    ok("add", "-A");
    ok("commit", "-q", "-m", "init");
    ok("push", "-q", "-u", "origin", "main");
    ok("config", "core.hooksPath", ".githooks");

    change("a.txt");
    blocked("commit", "-m", "thẳng vào main");
    ok("switch", "-q", "-c", "feat/a");
    ok("commit", "-q", "-m", "a");
    ok("push", "-q", "-u", "origin", "feat/a");
    blocked("push", "origin", "feat/a:main");

    ok("switch", "-q", "main");
    blocked("merge", "--no-ff", "-m", "merge tay", "feat/a");
    ok("merge", "--abort");
    ok("merge", "-q", "--ff-only", "feat/a"); // fast-forward không chạy pre-merge-commit…
    blocked("push", "origin", "main"); // …nên chặn ở bước push
    ok("reset", "-q", "--hard", "origin/main");

    // PR được merge trên GitHub → cập nhật main trên máy
    spawnSync("git", ["-C", join(tmp, "remote.git"), "update-ref", "refs/heads/main", "refs/heads/feat/a"]);
    ok("pull", "-q", "--ff-only");
    assert.equal(ok("rev-parse", "main"), ok("rev-parse", "feat/a"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
