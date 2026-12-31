// Dùng chung cho mọi API: lỗi, đọc body có giới hạn, trả JSON.
import type { z } from "zod";
import { type ErrorCode, MAX_BODY } from "./contract.ts";

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  origin: 403,
  not_found: 404,
  method: 405,
  too_big: 413,
  rate_limited: 429,
  unavailable: 503,
  internal: 500,
  captcha: 403,
  username_taken: 409,
  bad_credentials: 401,
  locked: 429,
  unauthorized: 401,
  conflict: 409,
  client_outdated: 409,
};

/** Ném ở bất kỳ đâu trong handler → trả `{ ok: false, error }` với mã HTTP tương ứng. */
export class ApiError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}

/** `no-store`: dữ liệu riêng của từng người, không để trình duyệt hay proxy giữ lại. */
export function json(data: object, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

export const ok = (data: object = {}): Response => json({ ok: true, ...data });
export const failure = (code: ErrorCode): Response => json({ ok: false, error: code }, STATUS[code]);

/** IP người gọi do Cloudflare đặt (không giả được từ ngoài); chỉ dùng để giới hạn tần suất, không lưu, không log. */
export const clientIp = (request: Request): string => request.headers.get("cf-connecting-ip") ?? "unknown";

/**
 * Khóa giới hạn tần suất. Một nhà mạng cấp cho mỗi thuê bao IPv6 cả dải /64 → gom theo 4 nhóm đầu,
 * không thì đổi địa chỉ trong dải là hết bị giới hạn.
 */
export function rateKey(request: Request): string {
  const ip = clientIp(request);
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** Đọc body, dừng ngay khi vượt `max` byte (đếm byte thật, không tin Content-Length). */
async function readText(request: Request, max: number): Promise<string> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false });
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new ApiError("too_big");
    }
    try {
      text += decoder.decode(value, { stream: true });
    } catch {
      throw new ApiError("bad_request");
    }
  }
  try {
    return text + decoder.decode();
  } catch {
    throw new ApiError("bad_request"); // UTF-8 bị cắt giữa chừng
  }
}

/** Body JSON đúng `schema`; JSON hỏng hoặc sai dạng → bad_request. */
export async function readJson<T>(request: Request, schema: z.ZodType<T>, max = MAX_BODY): Promise<T> {
  const text = await readText(request, max);
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ApiError("bad_request");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError("bad_request");
  return parsed.data;
}
