#!/usr/bin/env node
// Chặn commit / push tài liệu có bản quyền (CLAUDE.md luật 4).
// Sự cố 2026-12-12: một commit xóa khối chặn trong .gitignore rồi đẩy ~622MB sách PDF, video bài nghe,
// từ điển trong sources/ lên repo public. Script này là lớp chặn thứ hai, không phụ thuộc .gitignore.
//
// Chế độ:
//   --staged             pre-commit: các file đang stage (thêm / sửa / đổi tên)
//   --pre-push           pre-push: mọi commit sắp đẩy (đọc stdin theo định dạng hook pre-push của git)
//   --history [ref]      CI: mọi file từng có trong lịch sử của ref (mặc định HEAD)
//
// Không có cờ bỏ qua. Cần đưa thêm loại file vào sources/ → sửa SOURCES_ALLOW bên dưới (qua review).

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const MAX_BYTES = 10 * 1024 * 1024; // file lớn nhất hiện tại: data/kanji/kanji.json ≈ 3,9MB

// sources/ chỉ cho phép dữ liệu lõi nhỏ (CLAUDE.md); mọi thứ khác trong sources/ bị chặn.
const TEXT = /\.(json|md|txt|csv|tsv|ya?ml)$/i;
const SOURCES_ALLOW = [
  { dir: "sources/vocabulary/", ext: TEXT },
  { dir: "sources/grammar/md/", ext: TEXT },
  { dir: "sources/counters/", ext: TEXT },
  { dir: "sources/kanji/", ext: TEXT },
  { dir: "sources/tracking/", ext: /\.(json|md|txt|csv|tsv|ya?ml|xlsx)$/i },
];
const SOURCES_ROOT_ALLOW = /^sources\/google[0-9a-f]+\.html$/; // mã xác minh Google Search Console

// Đuôi file cấm ở mọi nơi (sách, audio/video gốc, nén, mô hình OCR, từ điển nén).
const BANNED_EXT = /\.(pdf|epub|mobi|djvu|mp4|m4a|m4v|mov|mkv|avi|wav|flac|aac|ogg|wma|zip|rar|7z|tar|gz|tgz|bz2|xz|traineddata|skill)$/i;
// mp3 chỉ được phép trong audio TTS do pipeline sinh.
const MP3_ALLOW = /^data\/audio\/.+\.mp3$/i;

// Các dòng bắt buộc trong .gitignore (khối "Tài liệu có bản quyền").
export const GITIGNORE_REQUIRED = [
  "sources/books/",
  "sources/audio/",
  "sources/_archives/",
  "sources/_extracted/",
  "sources/dictionaries/",
  "sources/grammar/pdf/",
  "*.pdf",
  "*.mp3",
  "*.m4a",
  "*.mp4",
  "*.zip",
  "*.rar",
];

/** Lý do chặn một file, hoặc null nếu hợp lệ. */
export function violation(path, size) {
  const p = path.replace(/\\/g, "/");
  if (p.startsWith("sources/")) {
    const ok =
      SOURCES_ROOT_ALLOW.test(p) || SOURCES_ALLOW.some((r) => p.startsWith(r.dir) && r.ext.test(p));
    if (!ok) return "nằm trong sources/ nhưng không thuộc dữ liệu lõi được phép commit";
  }
  if (BANNED_EXT.test(p)) return "đuôi file bị cấm (sách / audio / video / file nén)";
  if (/\.mp3$/i.test(p) && !MP3_ALLOW.test(p)) return "mp3 chỉ được phép trong data/audio/ (audio TTS)";
  if (size != null && size > MAX_BYTES) {
    return `file ${(size / 1048576).toFixed(1)}MB vượt giới hạn ${MAX_BYTES / 1048576}MB`;
  }
  return null;
}

/** Các dòng bắt buộc còn thiếu trong nội dung .gitignore. */
export function missingGitignoreLines(content) {
  const lines = new Set(content.split(/\r?\n/).map((l) => l.trim()));
  return GITIGNORE_REQUIRED.filter((l) => !lines.has(l));
}

function git(args, input) {
  const r = spawnSync("git", ["-c", "core.quotepath=off", ...args], {
    input,
    encoding: "utf8",
    maxBuffer: 512 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} lỗi: ${r.stderr.trim()}`);
  return r.stdout;
}

function gitOk(args) {
  return spawnSync("git", args, { encoding: "utf8" }).status === 0;
}

/** Kích thước nhiều blob một lượt: Map sha → size. */
function blobSizes(shas) {
  const uniq = [...new Set(shas)];
  const out = new Map();
  if (uniq.length === 0) return out;
  const res = git(["cat-file", "--batch-check=%(objectname) %(objectsize)"], uniq.join("\n") + "\n");
  for (const line of res.split("\n")) {
    const [sha, size] = line.split(" ");
    if (sha && size) out.set(sha, Number(size));
  }
  return out;
}

/** Phân tích output `--raw -z` (diff / diff-tree): [{path, sha}] cho file thêm / sửa / đổi tên / chép. */
function parseRaw(raw) {
  const parts = raw.split("\0");
  const items = [];
  for (let i = 0; i < parts.length; i++) {
    const meta = parts[i];
    if (!meta.startsWith(":")) continue;
    const [, , , dst, status] = meta.slice(1).split(" ");
    const s = status[0];
    if (s === "R" || s === "C") {
      items.push({ path: parts[i + 2], sha: dst });
      i += 2;
    } else {
      items.push({ path: parts[i + 1], sha: dst });
      i += 1;
    }
  }
  return items.filter((x) => x.path && !/^0+$/.test(x.sha));
}

function checkItems(items) {
  const sizes = blobSizes(items.map((x) => x.sha));
  const bad = [];
  for (const { path, sha, where } of items) {
    const why = violation(path, sizes.get(sha));
    if (why) bad.push({ path, why, where });
  }
  return bad;
}

function stagedMode() {
  const items = parseRaw(git(["diff", "--cached", "--raw", "-z", "--no-abbrev", "--diff-filter=ACMR"]));
  const bad = checkItems(items);
  const gitignoreStaged = items.some((x) => x.path === ".gitignore") || !gitOk(["cat-file", "-e", ":.gitignore"]);
  const missing = gitignoreStaged
    ? missingGitignoreLines(gitOk(["cat-file", "-e", ":.gitignore"]) ? git(["show", ":.gitignore"]) : "")
    : [];
  return { bad, missing };
}

const ZERO = /^0+$/;

function prePushMode(stdin) {
  const bad = [];
  const missing = new Set();
  for (const line of stdin.split("\n")) {
    const [localRef, localSha, , remoteSha] = line.trim().split(/\s+/);
    if (!localSha || ZERO.test(localSha)) continue; // xóa nhánh
    const exclude = ["--not", "--remotes"];
    if (remoteSha && !ZERO.test(remoteSha) && gitOk(["cat-file", "-e", `${remoteSha}^{commit}`])) {
      exclude.push(remoteSha);
    }
    const commits = git(["rev-list", localSha, ...exclude]).split("\n").filter(Boolean);
    for (const c of commits) {
      const items = parseRaw(git(["diff-tree", "-r", "--root", "--no-commit-id", "--raw", "-z", "--no-abbrev", "--diff-filter=ACMR", c]));
      for (const b of checkItems(items)) bad.push({ ...b, where: `${c.slice(0, 7)} (${localRef})` });
    }
    const gi = gitOk(["cat-file", "-e", `${localSha}:.gitignore`]) ? git(["show", `${localSha}:.gitignore`]) : "";
    for (const m of missingGitignoreLines(gi)) missing.add(m);
  }
  return { bad, missing: [...missing] };
}

function historyMode(ref) {
  const items = [];
  for (const line of git(["rev-list", "--objects", ref]).split("\n")) {
    const sp = line.indexOf(" ");
    if (sp > 0) items.push({ sha: line.slice(0, sp), path: line.slice(sp + 1) });
  }
  // rev-list --objects liệt kê cả tree (thư mục): chỉ giữ blob.
  const types = new Map();
  const res = git(["cat-file", "--batch-check=%(objectname) %(objecttype)"], items.map((x) => x.sha).join("\n") + "\n");
  for (const l of res.split("\n")) {
    const [sha, type] = l.split(" ");
    if (sha) types.set(sha, type);
  }
  const bad = checkItems(items.filter((x) => types.get(x.sha) === "blob"));
  const gi = gitOk(["cat-file", "-e", `${ref}:.gitignore`]) ? git(["show", `${ref}:.gitignore`]) : "";
  return { bad, missing: missingGitignoreLines(gi) };
}

function main() {
  const [mode, arg] = process.argv.slice(2);
  let result;
  if (mode === "--staged") result = stagedMode();
  else if (mode === "--pre-push") result = prePushMode(readFileSync(0, "utf8"));
  else if (mode === "--history") result = historyMode(arg || "HEAD");
  else {
    console.error("Dùng: check-copyright.mjs --staged | --pre-push | --history [ref]");
    process.exit(2);
  }
  const { bad, missing } = result;
  if (bad.length === 0 && missing.length === 0) return;

  console.error("\n⛔ [check-copyright] CHẶN: có tài liệu có bản quyền hoặc file không được phép (CLAUDE.md luật 4).\n");
  const shown = bad.slice(0, 30);
  for (const b of shown) console.error(`  - ${b.path}${b.where ? `  [${b.where}]` : ""}\n      → ${b.why}`);
  if (bad.length > shown.length) console.error(`  … và ${bad.length - shown.length} file khác`);
  if (missing.length) {
    console.error(`\n  .gitignore thiếu dòng chặn bản quyền: ${missing.join(", ")}`);
  }
  console.error(
    "\n  Gỡ file khỏi stage: git restore --staged <file>  ·  commit cũ đã chứa file: sửa lịch sử trước khi push." +
      "\n  KHÔNG dùng --no-verify để lách: repo public, push lên là lộ.\n",
  );
  process.exit(1);
}

// Chỉ chạy khi gọi trực tiếp (test import các hàm thuần ở trên).
if (process.argv[1]?.replace(/\\/g, "/").endsWith("/check-copyright.mjs")) {
  main();
}
