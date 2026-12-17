#!/usr/bin/env node
// Chặn commit / merge / push thẳng vào main (CLAUDE.md "Không commit trực tiếp vào main"): main chỉ nhận thay đổi qua PR
// trên GitHub, và push main là deploy ngay lên trang công khai.
//
// Chế độ:
//   --commit     pre-commit, pre-merge-commit: nhánh đang đứng
//   --pre-push   pre-push: nhánh đích trên remote (đọc stdin theo định dạng hook pre-push của git)
//
// Không có cờ bỏ qua. `git pull --ff-only` ở main không tạo commit nên không bị chặn.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PROTECTED = "refs/heads/main";

/** Các dòng của pre-push ("<ref máy> <sha> <ref remote> <sha>") có đích là main, kể cả xóa main. */
export function pushesToMain(stdin) {
  return stdin.split("\n").filter((l) => l.trim().split(/\s+/)[2] === PROTECTED);
}

function block(what, how) {
  console.error(`\n⛔ [check-main] CHẶN: ${what}. main chỉ nhận thay đổi qua PR (CLAUDE.md).\n\n  ${how}\n  KHÔNG dùng --no-verify để lách.\n`);
  process.exit(1);
}

function main() {
  const mode = process.argv[2];
  if (mode === "--commit") {
    // HEAD tách rời (đang rebase, checkout commit) → không có tên nhánh, cho qua
    const head = spawnSync("git", ["symbolic-ref", "-q", "HEAD"], { encoding: "utf8" }).stdout.trim();
    if (head === PROTECTED) block("đang commit / merge thẳng vào main", "Chuyển sang nhánh riêng (giữ nguyên thay đổi): git switch -c feat/<tên>");
  } else if (mode === "--pre-push") {
    if (pushesToMain(readFileSync(0, "utf8")).length > 0) block("đang push thẳng lên main", "Push nhánh riêng rồi tạo PR: git push -u origin feat/<tên>");
  } else {
    console.error("Dùng: check-main.mjs --commit | --pre-push");
    process.exit(2);
  }
}

// Chỉ chạy khi gọi trực tiếp (test import hàm thuần ở trên).
if (process.argv[1]?.replace(/\\/g, "/").endsWith("/check-main.mjs")) main();
