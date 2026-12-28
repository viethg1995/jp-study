#!/usr/bin/env node
// Approval gate — Claude chỉ được sửa file sau khi user chat "APPLY" hoặc "đồng ý".
//
// Một script, xử lý 3 sự kiện hook:
//   UserPromptSubmit          → mỗi tin nhắn mới của user: đặt lại cờ duyệt (true nếu có từ khóa, false nếu không);
//                               lượt do hệ thống tự khởi động thì giữ nguyên cờ
//   PostToolUse AskUserQuestion → user chọn/gõ đáp án "APPLY"/"đồng ý" trong hộp hỏi → bật cờ
//   PreToolUse Edit|Write|NotebookEdit|Bash|PowerShell → chưa duyệt mà sửa file → exit 2 (CHẶN)
//
// Phạm vi duyệt: từ tin nhắn có từ khóa tới tin nhắn kế tiếp của user (một lượt).
// Cờ lưu ở thư mục tạm của OS theo session_id, không nằm trong repo.

import { readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve, relative, isAbsolute } from "node:path";

// ---- Từ khóa duyệt ---------------------------------------------------------
// "APPLY" phải viết HOA (tránh nhầm với từ "apply" trong câu thường).
// "đồng ý" / "dong y" không phân biệt hoa thường, nhưng không tính khi đứng sau phủ định.
const APPLY_RE = /(^|[^A-Za-z])APPLY([^A-Za-z]|$)/;
const AGREE_RE = /(^|[^\p{L}])(đồng ý|dong y)([^\p{L}]|$)/iu;
const NEGATED_AGREE_RE = /(không|khong|chưa|chua|ko|k|đừng|dung)\s+(đồng ý|dong y)/iu;

// UserPromptSubmit còn chạy ở lượt do Claude Code tự khởi động (agent nền báo xong, phiên khác nhắn).
// Những lượt này không phải lời user → giữ nguyên cờ: không bật, cũng không xóa.
const SYSTEM_TURN_RE = /^\s*(<(agent-message|task-notification)\b|\[SYSTEM NOTIFICATION\b)/;
// Phần dán vào, đoạn đang chọn / file đang mở trong editor: có chữ APPLY cũng không phải lời user.
// Lấy tới thẻ đóng CUỐI cùng: phần dán có tự chứa thẻ đóng giả thì vẫn bị bỏ hết.
const EMBEDDED_RE = /<(pasted_content|ide_selection|ide_opened_file|system-reminder)\b[^>]*>[\s\S]*<\/\1\b[^>]*>/g;

export const isSystemTurn = (text) => SYSTEM_TURN_RE.test(String(text ?? ""));

export function isApproval(text) {
  const s = String(text ?? "").replace(EMBEDDED_RE, " ").normalize("NFC");
  if (APPLY_RE.test(s)) return true;
  if (AGREE_RE.test(s) && !NEGATED_AGREE_RE.test(s)) return true;
  return false;
}

// ---- Nhận diện lệnh shell có sửa file ----------------------------------------
// Đây là lớp chống sửa nhầm, KHÔNG phải hàng rào bảo mật: đọc chuỗi lệnh thì không bắt hết được.
// Không chắc → chặn (user duyệt là chạy được). Bảo vệ thật cho `main` là ruleset trên GitHub.

// jp_pipeline: lệnh chỉ đọc thì cho qua, còn lại (build, apply-*, extract-*...) đều ghi file.
const PIPELINE_READONLY = new Set([
  "check", "status", "show", "check-passages", "check-n3-examples",
  "check-examples", "check-accent", "check-word-pairs", "inspect-zip", "layout-dump",
]);
// Script chạy trực tiếp (node x.mjs, python x.py…): chỉ cho qua khi tên cho biết là kiểm tra, hoặc khi nằm
// ngoài dự án (script tạm trong scratchpad, đường dẫn tuyệt đối) — hook không xem script đó làm gì.
const READONLY_SCRIPT = /^((check|test)[-_]|serve-dist\.mjs$)/;

const MASK = "\u0001"; // thay cho ký tự nằm trong dấu nháy

/**
 * Che phần trong dấu nháy và chú thích, giữ nguyên độ dài (vị trí khớp với lệnh gốc),
 * để `grep "a > b"` không bị coi là redirect. Trả nguyên lệnh khi phần trong nháy vẫn được
 * shell chạy ($(…), bash -c, eval), khi có heredoc, hoặc khi dấu nháy không đóng.
 */
export function maskQuotes(cmd, shell = "bash") {
  if (/<<|\beval\s|\b(ba|z|da)?sh\s+(-\w+\s+)*-\w*c\b|\b(powershell|pwsh)\b|\binvoke-expression\b|\biex\b/i.test(cmd)) return cmd;
  const esc = shell === "bash" ? "\\" : "`";
  let out = "";
  let quote = null;
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) {
      if (quote === '"' && shell === "bash" && (c === "`" || (c === "$" && cmd[i + 1] === "("))) return cmd;
      if (quote === '"' && shell !== "bash" && c === "$" && cmd[i + 1] === "(") return cmd;
      if (c === esc && quote === '"' && i + 1 < cmd.length) {
        out += MASK + MASK;
        i++;
      } else {
        if (c === quote) quote = null;
        out += MASK;
      }
    } else if (c === esc && i + 1 < cmd.length) {
      out += c + cmd[++i];
    } else if (c === "'" || c === '"') {
      quote = c;
      out += MASK;
    } else if (c === "#" && (i === 0 || /[\s;&|(]/.test(cmd[i - 1]))) {
      while (i < cmd.length && cmd[i] !== "\n") (out += " "), i++;
      if (i < cmd.length) out += "\n";
    } else out += c;
  }
  return quote ? cmd : out;
}

/** Từ bắt đầu tại vị trí `at` trong lệnh gốc, đã bỏ dấu nháy bao ngoài. */
function wordAt(raw, at) {
  const m = /^\s*(?:"([^"]*)"|'([^']*)'|([^\s;&|()<>]+))/.exec(raw.slice(at));
  return m ? (m[1] ?? m[2] ?? m[3]) : "";
}

/** Đích ghi an toàn: /dev/null, stdout, hoặc đường dẫn tuyệt đối ngoài dự án. Có biến / đường dẫn tương đối → không chắc. */
function harmlessTarget(target, cwd) {
  if (/^(\/dev\/(null|stdout|stderr)|\$null|nul|-)$/i.test(target)) return true;
  if (/[$`*?%\u0001]/.test(target)) return false;
  const abs = target.startsWith("~/") ? join(homedir(), target.slice(2)) : target;
  return isAbsolute(abs) && !insideProject(abs, cwd);
}

function redirectReason(raw, masked, cwd) {
  for (const m of masked.matchAll(/>{1,2}/g)) {
    const prev = masked[m.index - 1] ?? "";
    const next = masked.slice(m.index + m[0].length);
    if (prev === "=" || prev === "-") continue; // => ->
    if (/^\(/.test(next) || /^&\s*[\d-]/.test(next)) continue; // >(…), 2>&1
    const skip = /^[&|]/.test(next) ? 1 : 0; // >& file, >| file
    if (!harmlessTarget(wordAt(raw, m.index + m[0].length + skip), cwd)) return "redirect > ra file";
  }
  return null;
}

// Đầu một lệnh đơn, cho phép tiền tố kiểu `FOO=1 timeout 60 …`
const HEAD = String.raw`(?:^|[;&|(\n]|\b(?:then|do|else|xargs)\s)\s*(?:(?:\w+=\S*|env|time|nohup|exec|sudo|command|timeout\s+\S+)\s+)*`;
const INTERPRETER = new RegExp(HEAD + String.raw`(?:\S*[\\/])?(python[\d.]*|py|node|deno|bun|tsx|ts-node|bash|sh|zsh)(?:\.exe)?[ \t]+([^;&|\n]*)`, "gi");
const DIRECT_SCRIPT = new RegExp(HEAD + String.raw`(\S*[\\/]\S+\.(?:sh|py|mjs|ps1))\b`, "gi");
const SCRIPT_FILE = /\.(py|[cm]?js|ts|sh|ps1)$/i;

function scriptReason(masked, cwd) {
  const bad = (path) => !READONLY_SCRIPT.test(path.split(/[\\/]/).pop()) && !harmlessTarget(path, cwd);
  for (const [, , rest] of masked.matchAll(INTERPRETER)) {
    const args = rest.trim().split(/\s+/);
    if (args.includes("-m") || args.includes("--check") || args[0] === "-n") continue; // module, kiểm cú pháp
    const files = args.filter((a, i) => SCRIPT_FILE.test(a) && !/^(--import|--require|-r|--loader)$/.test(args[i - 1] ?? ""));
    if (files[0] && bad(files[0])) return `chạy script ${files[0]} (không rõ có ghi file không)`;
  }
  for (const [, path] of masked.matchAll(DIRECT_SCRIPT)) if (bad(path)) return `chạy script ${path} (không rõ có ghi file không)`;
  return null;
}

function downloadReason(raw, masked, cwd) {
  if (/(^|[\s;&|(])wget\s/i.test(masked)) return "wget tải file";
  for (const m of masked.matchAll(/(?:^|[\s;&|(])curl\s[^;&|\n]*/gi)) {
    if (/\s(-[a-zA-Z]*O|--remote-name)/.test(m[0])) return "curl tải file";
    for (const o of m[0].matchAll(/\s(?:-[a-zA-Z]*o|--output)(?:\s+|=)/g)) {
      if (!harmlessTarget(wordAt(raw, m.index + o.index + o[0].length), cwd)) return "curl tải file";
    }
  }
  return null;
}

function ghApiReason(raw, masked) {
  for (const m of masked.matchAll(/\bgh\s+api\s[^;&|\n]*/gi)) {
    const text = raw.slice(m.index, m.index + m[0].length);
    const method = /(?:-X|--method)[\s=]*["']?(\w+)/i.exec(text)?.[1]?.toUpperCase();
    const hasBody = /\s(-f|-F|--field|--raw-field|--input)\b/.test(m[0]);
    const readOnlyGraphql = /\sgraphql\b/.test(m[0]) && !/mutation|\s--input\b|=@/i.test(text);
    if (method ? method !== "GET" : hasBody && !readOnlyGraphql) return "gh api ghi dữ liệu";
  }
  return null;
}

// So trên lệnh đã che phần trong dấu nháy
const COMMAND_PATTERNS = [
  [/(^|[\s;&|(])(sed|perl)\s+(-[a-z]*\s+)*-i/i, "sed/perl -i"],
  [/(^|[\s;&|(])(tee|rm|rmdir|mv|cp|mkdir|touch|truncate|dd|ln|unlink|chmod|install|rsync|unzip)\s/i, "lệnh shell ghi/xóa file"],
  [/(^|[;&|(\s])find\s[^;|\n]*\s-delete\b/i, "find -delete"],
  [/(^|[\s;&|(])(set-content|add-content|out-file|new-item|remove-item|move-item|copy-item|rename-item|clear-content|ni|del|erase|ren|move|copy|rd|md)\s/i, "lệnh PowerShell ghi/xóa file"],
  [/\bgit\s+((-c|--git-dir|--work-tree)\s+\S+\s+|-\S+\s+)*(add|commit|checkout|switch|restore|reset|revert|stash(?!\s+(list|show)\b)|merge|rebase|cherry-pick|apply|am|pull|push|rm|mv|clean|tag|worktree\s+(add|remove|move|prune)|branch\s+-[dm])(?=\s|$|[;&|)])/i, "git thay đổi working tree/repo"],
  [/\bgh\s+(pr|issue|release|repo|secret|variable|workflow|run|label|cache|gist)\s+(create|merge|close|reopen|edit|delete|comment|review|ready|checkout|update-branch|set|remove|run|rerun|cancel|enable|disable|upload|download|sync|fork|clone|rename|archive|lock|unlock|transfer|pin|unpin)\b/i, "gh thay đổi GitHub hoặc tải file"],
  [/\b(npm|pnpm|yarn)\s+(i|install|add|remove|uninstall|update|ci|init|publish)\b/i, "cài/gỡ package"],
  [/\b(npm|pnpm|yarn)\s+(run\s+)?deploy\b/i, "deploy"],
  [/\bwrangler\s[^;&|\n]*\b(deploy|publish|put|delete|create|rollback|login|execute|upload)\b/i, "wrangler thay đổi Cloudflare"],
  [/\bpip\s+(install|uninstall)\b/i, "cài/gỡ package"],
  [/--write\b|--fix\b/i, "công cụ tự sửa file (--write/--fix)"],
];
// So trên lệnh gốc, vì đoạn code nằm trong dấu nháy
const RUNS_CODE = /\b(python[\d.]*|py|node|deno|bun|tsx|ts-node|ruby|perl)\b/i;
const CODE_WRITE = /write_text|write_bytes|\.write\(|writefile|appendfile|createwritestream|\b(rm|unlink|rename|mkdir|copyfile|cp)(sync)?\(|shutil\.|os\.(remove|rename|replace|makedirs)|json\.dump\(|open\([^)]*['"][wax]\+?b?['"]/i;

export function shellWriteReason(command, { shell = "bash", cwd } = {}) {
  const raw = String(command ?? "");
  const masked = maskQuotes(raw, shell);

  for (const [, sub] of masked.matchAll(new RegExp(String.raw`(?:-m\s+jp_pipeline|${HEAD}(?:\S*[\\/])?jp-pipeline(?:\.exe)?)\s+([a-z0-9][a-z0-9-]*)`, "gi"))) {
    if (!PIPELINE_READONLY.has(sub.toLowerCase())) return `jp_pipeline ${sub} (ghi data/)`;
  }
  for (const [re, why] of COMMAND_PATTERNS) if (re.test(masked)) return why;
  if (/\[(system\.)?io\.(file|directory)\]::(write|append|create|delete|move|copy)/i.test(raw)) return "[IO.File] ghi file";
  if (RUNS_CODE.test(masked) && CODE_WRITE.test(raw)) return "script ghi file";
  if (/\bawk\b/i.test(masked) && /\bprintf?\b[^}|;]*>/.test(raw)) return "awk ghi file";
  return redirectReason(raw, masked, cwd) ?? downloadReason(raw, masked, cwd) ?? ghApiReason(raw, masked) ?? scriptReason(masked, cwd);
}

// ---- Trạng thái duyệt (theo session) ----------------------------------------
export const stateFile = (sid) => join(tmpdir(), `claude-approval-${String(sid || "default").replace(/[^\w-]/g, "_")}.json`);

function setApproved(sid, approved, via) {
  try {
    writeFileSync(stateFile(sid), JSON.stringify({ approved, via, at: new Date().toISOString() }), "utf8");
  } catch {}
}

function isApproved(sid) {
  try {
    return JSON.parse(readFileSync(stateFile(sid), "utf8")).approved === true;
  } catch {
    return false;
  }
}

// File ngoài dự án (scratchpad, memory của Claude) không thuộc phạm vi gate.
function insideProject(filePath, cwd) {
  if (!filePath) return true;
  const root = resolve(process.env.CLAUDE_PROJECT_DIR || cwd || process.cwd());
  const abs = resolve(root, filePath);
  const rel = relative(root, abs);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function block(reason) {
  process.stderr.write(
    `[approval-gate] CHẶN: ${reason}\n` +
      "Luật dự án: chỉ sửa file khi user đã chat \"APPLY\" hoặc \"đồng ý\" trong tin nhắn gần nhất.\n" +
      "Hãy dừng lại, trình bày thay đổi dự định (file nào, sửa gì) và hỏi user xác nhận " +
      "(gợi ý dùng AskUserQuestion với lựa chọn \"APPLY\"). Không tìm cách lách gate.\n",
  );
  process.exit(2);
}

// ---- Main -------------------------------------------------------------------
function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    block("hook không đọc được dữ liệu đầu vào.");
  }
  const event = input.hook_event_name ?? "";
  const sid = input.session_id;
  const tool = input.tool_name ?? "";
  const ti = input.tool_input ?? {};

  if (event === "UserPromptSubmit") {
    if (isSystemTurn(input.prompt)) process.exit(0);
    const ok = isApproval(input.prompt);
    setApproved(sid, ok, ok ? "prompt" : null);
    process.exit(0);
  }

  if (event === "PostToolUse" && tool === "AskUserQuestion") {
    const answers = { ...(ti.answers ?? {}), ...(input.tool_response?.answers ?? {}) };
    if (Object.values(answers).some(isApproval)) setApproved(sid, true, "ask-user-question");
    process.exit(0);
  }

  if (event === "PreToolUse") {
    if (isApproved(sid)) process.exit(0);
    if (tool === "Edit" || tool === "Write" || tool === "NotebookEdit") {
      const p = ti.file_path ?? ti.notebook_path;
      if (insideProject(p, input.cwd)) block(`${tool} ${p ?? ""} khi chưa được duyệt.`);
    }
    if (tool === "Bash" || tool === "PowerShell") {
      const why = shellWriteReason(ti.command, { shell: tool === "PowerShell" ? "powershell" : "bash", cwd: input.cwd });
      if (why) block(`lệnh ${tool} có sửa file (${why}) khi chưa được duyệt.`);
    }
  }
  process.exit(0);
}

// Cho phép test import hàm thuần mà không chạy main.
if (!process.env.APPROVAL_GATE_NO_MAIN) main();
