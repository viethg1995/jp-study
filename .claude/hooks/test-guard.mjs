// Kiểm thử guard-sources.mjs: node .claude/hooks/test-guard.mjs
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const hook = join(here, "guard-sources.mjs");
const root = join(here, "..", "..").replace(/\\/g, "/");
// Thư mục sources/_extracted/ không có trên GitHub → dựng file content.md lớn ở thư mục tạm
const tmp = mkdtempSync(join(tmpdir(), "guard-"));
const bigMd = join(tmp, "sources", "_extracted", "books", "content.md");
mkdirSync(dirname(bigMd), { recursive: true });
writeFileSync(bigMd, "x".repeat(41_000), "utf8");

const P = "." + "pdf"; // tránh chuỗi đuôi PDF trong lệnh shell gọi file này

const cases = [
  ["Read", { file_path: "D:\\VietH\\JP\\sources\\books\\N5\\x" + P }, 2, "Read PDF (đường dẫn \\)"],
  ["Read", { file_path: `${root}/sources/kanji/a${P}` }, 2, "Read PDF (đường dẫn /)"],
  ["Read", { file_path: `${root}/sources/audio/N5/a.mp3` }, 2, "Read audio"],
  ["Read", { file_path: `${root}/sources/_extracted/x/images/a.png` }, 2, "Read ảnh ngoài ai_queue"],
  ["Read", { file_path: `${root}/sources/_extracted/x/ai_queue/p0021.png` }, 0, "Read ảnh trong ai_queue"],
  ["Read", { file_path: bigMd }, 2, "Read content.md lớn, không limit"],
  ["Read", { file_path: bigMd, limit: 50 }, 0, "Read content.md có limit"],
  ["Read", { file_path: `${root}/sources/vocabulary/bai_1.json` }, 0, "Read JSON từ vựng"],
  ["Read", { file_path: `${root}/CLAUDE.md` }, 0, "Read file ngoài sources"],
  ["Grep", { pattern: "x", path: `${root}/sources`, glob: "*" + P }, 2, "Grep vào PDF"],
  ["Grep", { pattern: "x", path: `${root}/sources/vocabulary` }, 0, "Grep JSON"],
  ["Bash", { command: `python -c "import fitz; fitz.open('a${P}')"` }, 2, "Bash mở PDF"],
  ["Bash", { command: `.venv/Scripts/python -I -m jp_pipeline extract-pdf --only a${P}` }, 0, "Bash qua jp_pipeline"],
  ["Bash", { command: "cat sources/_extracted/a/content.md" }, 2, "cat content.md"],
  ["PowerShell", { command: "Get-Content sources/_extracted/a/content.md" }, 2, "Get-Content content.md"],
  ["Bash", { command: "ls sources" }, 0, "ls"],
  // plan/ccar-f/q01: audio, video, zip trong sources/ cũng bị chặn; file ngoài sources/ thì không
  ["Bash", { command: "ffprobe sources/audio/N5/a.mp3" }, 2, "Bash mở mp3 trong sources"],
  ["Bash", { command: "cd sources/_archives && unzip -l a.zip" }, 2, "Bash mở zip sau khi cd vào sources"],
  ["Bash", { command: "ffprobe a.m4a" }, 2, "Bash mở audio khi cwd nằm trong sources", `${root}/sources/audio`],
  ["Bash", { command: "ls -la data/audio/vocab/mn-01-001.mp3" }, 0, "mp3 trong data/audio"],
  ["Bash", { command: `pdftotext /tmp/guide${P} -` }, 0, "PDF ngoài dự án (đường dẫn tuyệt đối)"],
  ["Bash", { command: `curl -s https://example.com/guide${P}` }, 0, "URL PDF"],
  ["Bash", { command: `find . -name "*${P}" -exec pdftotext {} -` }, 2, "PDF theo glob, có thể trúng sources"],
  ["Bash", { command: `cat ${root}/sources/kanji/a${P}` }, 2, "PDF trong sources (đường dẫn tuyệt đối)"],
  ["Bash", { command: "ls -lR sources" }, 2, "ls -R cả sources"],
  ["Bash", { command: "find ./sources -type f | head" }, 2, "find cả sources"],
  ["Bash", { command: "tree sources/" }, 2, "tree cả sources"],
  ["Bash", { command: "find sources/vocabulary -name '*.json'" }, 0, "find trong thư mục con nhỏ"],
  ["PowerShell", { command: "Get-ChildItem sources -Recurse" }, 2, "Get-ChildItem -Recurse cả sources"],
];

let fail = 0;
for (const [tool_name, tool_input, want, label, cwd = root] of cases) {
  const r = spawnSync("node", [hook], { input: JSON.stringify({ tool_name, tool_input, cwd }) });
  const ok = r.status === want;
  if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  exit=${r.status} want=${want}  ${label}`);
}
rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `\n${fail} FAIL` : "\nTất cả PASS");
process.exit(fail ? 1 : 0);
