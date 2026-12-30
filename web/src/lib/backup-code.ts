// Mã sao lưu để sao chép hoặc đặt sau "#" của link (plan/sao-luu-tien-do Q1, Q3): JSON của lib/backup.ts ↔ chuỗi ASCII.
//   1g.<base64url(gzip(JSON))> · trình duyệt không có CompressionStream → 1j.<base64url(JSON)>
import { type Backup, BACKUP_VERSION, type BackupError, MAX_SIZE, parseBackup, type ParsedBackup } from "./backup.ts";

const CODE = /^(\d+)([a-z])\.([A-Za-z0-9_-]*)$/;

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  // Từng khúc: String.fromCharCode nhận quá nhiều đối số sẽ tràn stack
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Đọc hết luồng; vượt `max` byte → null (chặn mã nhỏ giải nén ra rất lớn). */
async function readAll(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array | null> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

export async function encodeBackup(backup: Backup, gzip = typeof CompressionStream !== "undefined"): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(backup));
  if (!gzip) return `${BACKUP_VERSION}j.${toBase64Url(bytes)}`;
  const packed = await readAll(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")), Infinity);
  return `${BACKUP_VERSION}g.${toBase64Url(packed!)}`;
}

/** Mã người dùng dán (bỏ khoảng trắng, xuống dòng do sao chép) → bản sao lưu. Dán thẳng nội dung file JSON cũng nhận. */
export async function decodeBackup(input: string, gunzip = typeof DecompressionStream !== "undefined"): Promise<ParsedBackup> {
  const fail = (error: BackupError): ParsedBackup => ({ ok: false, error });
  if (input.length > MAX_SIZE) return fail("too-big");
  if (input.trimStart().startsWith("{")) return parseBackup(input);
  const code = input.replace(/\s+/g, "");
  if (code === "") return fail("empty");
  const m = CODE.exec(code);
  if (!m) return fail("not-ours");
  if (Number(m[1]) > BACKUP_VERSION) return fail("newer");
  const kind = m[2];
  if (Number(m[1]) !== BACKUP_VERSION || (kind !== "g" && kind !== "j")) return fail("not-ours");
  if (kind === "g" && !gunzip) return fail("unsupported");
  try {
    const packed = fromBase64Url(m[3]!);
    let bytes: Uint8Array | null = packed;
    if (kind === "g") bytes = await readAll(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip")), MAX_SIZE);
    if (!bytes) return fail("too-big");
    return parseBackup(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return fail("not-json"); // mã bị cắt / sửa: base64, gzip hoặc UTF-8 hỏng
  }
}
