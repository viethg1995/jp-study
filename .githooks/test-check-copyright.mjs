// Kiểm thử check-copyright.mjs: node --test .githooks/test-check-copyright.mjs
// Hàm thuần + chạy thật 3 chế độ trên repo git tạm (thư mục tmp của hệ điều hành).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { violation, missingGitignoreLines, GITIGNORE_REQUIRED, MAX_BYTES } from "./check-copyright.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "check-copyright.mjs");
const GITIGNORE = readFileSync(join(dirname(SCRIPT), "..", ".gitignore"), "utf8");

test("violation: cho phép dữ liệu lõi và audio TTS", () => {
  for (const p of [
    "sources/vocabulary/lesson-01.json",
    "sources/grammar/md/N5/bai-01.md",
    "sources/counters/counters.json",
    "sources/tracking/progress.xlsx",
    "sources/googlef0fa3885411bd314.html",
    "data/audio/vocab/mn-01-001.mp3",
    "data/kanji/kanji.json",
    "web/src/assets/doge-nhac.webp",
  ]) {
    assert.equal(violation(p, 1000), null, p);
  }
});

test("violation: chặn sources/ ngoài dữ liệu lõi, đuôi cấm, mp3 lạc chỗ, file lớn", () => {
  for (const p of [
    "sources/books/N5/Nhập môn.pdf",
    "sources/audio/N5/Bài 4/CD4.3.mp4",
    "sources/_extracted/books/x/content.md",
    "sources/dictionaries/_index/jmdict.json",
    "sources/dictionaries/tessdata/jpn.traineddata",
    "sources/kanji/Ebook Kanji N4.pdf",
    "sources/kanji/page-01.png",
    "sources/homework/bai-1.md",
    "sources/grammar/pdf/N5.pdf",
    "plan/tai-lieu.pdf",
    "web/public/bai-nghe.m4a",
    "backup.zip",
    "sources\\books\\a.pdf",
    "web/public/nhac.mp3",
  ]) {
    assert.notEqual(violation(p, 1000), null, p);
  }
  assert.notEqual(violation("data/kanji/kanji.json", MAX_BYTES + 1), null);
});

test("missingGitignoreLines: .gitignore hiện tại đủ khối chặn; xóa khối → báo thiếu", () => {
  assert.deepEqual(missingGitignoreLines(GITIGNORE), []);
  assert.deepEqual(missingGitignoreLines(""), GITIGNORE_REQUIRED);
  assert.deepEqual(missingGitignoreLines(GITIGNORE.replace("*.pdf\n", "")), ["*.pdf"]);
});

function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), "check-copyright-"));
  const git = (...args) => {
    const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const write = (p, content) => {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), content);
  };
  const run = (args, input) => spawnSync("node", [SCRIPT, ...args], { cwd: dir, input, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  write(".gitignore", GITIGNORE);
  write("sources/vocabulary/lesson-01.json", "{}");
  git("add", "-A");
  git("commit", "-q", "-m", "init");
  return { dir, git, write, run, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test("--staged: sạch → 0; ép add PDF trong sources/books → 1; xóa khối .gitignore → 1", () => {
  const r = makeRepo();
  try {
    r.write("data/a.json", "{}");
    r.git("add", "data/a.json");
    assert.equal(r.run(["--staged"]).status, 0);

    r.write("sources/books/N5/sach.pdf", "%PDF-1.4");
    r.git("add", "-f", "sources/books/N5/sach.pdf");
    const bad = r.run(["--staged"]);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /sources\/books\/N5\/sach\.pdf/);
    r.git("restore", "--staged", "sources/books/N5/sach.pdf");

    r.write(".gitignore", "node_modules/\n");
    r.git("add", ".gitignore");
    const gi = r.run(["--staged"]);
    assert.equal(gi.status, 1);
    assert.match(gi.stderr, /\.gitignore thiếu/);
  } finally {
    r.cleanup();
  }
});

test("--pre-push và --history: commit chứa file cấm (kể cả đã xóa ở commit sau) bị bắt", () => {
  const r = makeRepo();
  try {
    const base = r.git("rev-parse", "HEAD");
    assert.equal(r.run(["--history", "HEAD"]).status, 0);

    r.write("sources/audio/N5/CD1.mp4", "x");
    r.git("add", "-f", "sources/audio/N5/CD1.mp4");
    r.git("commit", "-q", "--no-verify", "-m", "lỡ tay");
    r.git("rm", "-q", "--cached", "sources/audio/N5/CD1.mp4");
    r.git("commit", "-q", "-m", "gỡ");
    const tip = r.git("rev-parse", "HEAD");

    const push = r.run(["--pre-push"], `refs/heads/main ${tip} refs/heads/main ${base}\n`);
    assert.equal(push.status, 1);
    assert.match(push.stderr, /CD1\.mp4/);

    assert.equal(r.run(["--history", "HEAD"]).status, 1);
    // Xóa nhánh trên remote: không kiểm gì.
    assert.equal(r.run(["--pre-push"], `(delete) ${"0".repeat(40)} refs/heads/x ${tip}\n`).status, 0);
  } finally {
    r.cleanup();
  }
});
