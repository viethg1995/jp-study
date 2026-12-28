#!/usr/bin/env node
// PreToolUse guard — chặn AI đọc trực tiếp tài liệu gốc trong sources/ (tốn token + bản quyền).
// AI phải đi qua pipeline: score-pdf → extract-pdf → status / show / export-queue.
// Exit 2 = chặn tool call, stderr được gửi lại cho Claude làm lý do.

import { readFileSync, statSync } from "node:fs";

const BINARY_EXT = /\.(pdf|mp3|m4a|mp4|wav|zip|rar|7z|skill|xlsx)$/i;
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i;
const BIG_MD_BYTES = 40_000;

const HINT =
  "Dùng pipeline thay thế (cd pipeline):\n" +
  "  .venv/Scripts/python -I -m jp_pipeline status                      # tóm tắt route mọi PDF\n" +
  '  .venv/Scripts/python -I -m jp_pipeline show "<tên>" --page 21      # đọc vài trang đã trích\n' +
  '  .venv/Scripts/python -I -m jp_pipeline export-queue "<tên>"        # ảnh trang cho AI (cần user duyệt)';

function block(reason) {
  process.stderr.write(`[guard-sources] CHẶN: ${reason}\n${HINT}\n`);
  process.exit(2);
}

const norm = (p) => String(p ?? "").replace(/\\/g, "/").toLowerCase();
const inSources = (p) => /(^|\/)sources(\/|$)/.test(norm(p));

/** `ls -R sources`, `find sources`, `tree sources`, `Get-ChildItem sources -Recurse`. Thư mục con thì không tính. */
function listsAllSources(command) {
  const parts = String(command ?? "").replace(/\\/g, "/").split(/[;|&\n]/);
  return parts.some((part) => {
    if (!/\s(\S*\/)?sources\/?(\s|$)/i.test(part)) return false;
    if (/^\s*(find|tree)\s/.test(part)) return !/\s-(maxdepth|L)\s/.test(part);
    if (/^\s*ls\s/.test(part) && /\s(-[a-zA-Z]*R|--recursive)/.test(part)) return true;
    return /^\s*(ls|dir|gci|get-childitem)\s/i.test(part) && /\s-rec\w*/i.test(part);
  });
}

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  block("hook không đọc được dữ liệu đầu vào.");
}
const tool = input.tool_name ?? "";
const ti = input.tool_input ?? {};

if (tool === "Read") {
  const p = norm(ti.file_path);
  if (inSources(p)) {
    if (BINARY_EXT.test(p)) block(`không đọc trực tiếp file gốc: ${ti.file_path}`);
    if (IMAGE_EXT.test(p) && !p.includes("/ai_queue/"))
      block(`chỉ được xem ảnh trong ai_queue/ (đã qua export-queue): ${ti.file_path}`);
    if (p.endsWith("/content.md") && ti.limit === undefined) {
      let size = 0;
      try {
        size = statSync(ti.file_path).size;
      } catch {}
      if (size > BIG_MD_BYTES)
        block(`content.md ${Math.round(size / 1024)}KB — không đọc cả file, dùng "show --page".`);
    }
  }
}

if (tool === "Grep") {
  const target = `${norm(ti.path)} ${norm(ti.glob)} ${norm(ti.type)}`;
  if (inSources(ti.path) && /pdf/.test(target)) block("không grep vào PDF trong sources/.");
}

if (tool === "Bash" || tool === "PowerShell") {
  const cmd = norm(ti.command);
  const viaPipeline = /-m\s+jp_pipeline\b|jp-pipeline(\.exe)?\s/.test(cmd);
  // Đường dẫn sources/….mp3 viết thẳng trong lệnh, hoặc đang đứng / vừa cd vào sources/
  const RAW = "\\.(pdf|mp3|m4a|mp4|wav|zip|rar|7z)\\b";
  const direct = new RegExp(`(^|[\\s"'\`=/(])sources/[^"'\`;|&\\n]*${RAW}`).test(cmd);
  const standingInside = inSources(input.cwd) || /\b(cd|pushd|set-location)\s+["']?([^\s;|&"']*\/)?sources(\/|["'\s;|&]|$)/.test(cmd);
  if (!viaPipeline && (direct || (standingInside && new RegExp(RAW).test(cmd))))
    block("lệnh shell chạm tới PDF / audio / video / file nén trong sources/ ngoài jp_pipeline.");
  // Không nhắc tới sources/ nhưng tên tương đối hoặc glob có thể trúng PDF trong đó → chặn.
  // URL và đường dẫn tuyệt đối cụ thể ngoài sources/ thì cho qua.
  const pdfs = cmd.match(/[^\s"'`;|&()<>=,]*\.pdf\b/g) ?? [];
  if (!viaPipeline && pdfs.some((p) => !/^(https?:\/|~?\/|[a-z]:\/)[^*?[{$]*$/.test(p)))
    block("lệnh shell chạm tới file .pdf ngoài jp_pipeline.");
  if (listsAllSources(ti.command)) block("không liệt kê đệ quy cả sources/ — dùng \"status\".");
  if (!viaPipeline && /(cat|type|get-content|less|more)\s[^|;&]*content\.md/.test(cmd))
    block("không in cả content.md ra console — dùng \"show --page\".");
}

process.exit(0);
