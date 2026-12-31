// Gói tiến độ ↔ chuỗi ASCII gửi lên BE (plan/tai-khoan Q4):
//   1g.<base64url(gzip(JSON))> · trình duyệt không có CompressionStream, hoặc gửi lúc rời trang → 1j.<base64url(JSON)>
import { type Data, MAX_SIZE, packText, parsePack } from "./data.ts";

const CODE = /^1([gj])\.([A-Za-z0-9_-]+)$/;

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

/** Không nén, chạy đồng bộ: dùng lúc rời trang, khi không kịp chờ nén. */
export const encodePlain = (data: Data): string => `1j.${toBase64Url(new TextEncoder().encode(packText(data)))}`;

export async function encode(data: Data, gzip = typeof CompressionStream !== "undefined"): Promise<string> {
  if (!gzip) return encodePlain(data);
  const packed = await readAll(new Blob([packText(data)]).stream().pipeThrough(new CompressionStream("gzip")), Infinity);
  return `1g.${toBase64Url(packed!)}`;
}

/** Hỏng, quá lớn, không phải gói của Lu-JP, hoặc trình duyệt không giải nén được → null. */
export async function decode(code: string): Promise<Data | null> {
  const m = CODE.exec(code);
  if (!m) return null;
  try {
    let bytes: Uint8Array | null = fromBase64Url(m[2]!);
    if (m[1] === "g") bytes = await readAll(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("gzip")), MAX_SIZE);
    return bytes && bytes.length <= MAX_SIZE ? parsePack(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) : null;
  } catch {
    return null;
  }
}
