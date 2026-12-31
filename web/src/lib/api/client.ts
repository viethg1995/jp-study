// Gọi BE tài khoản (api/, plan/tai-khoan). Địa chỉ BE nằm ở <html data-api> (Base.astro, từ PUBLIC_API_URL lúc build);
// không có → apiUrl() = null và mọi giao diện tài khoản ẩn.
import { API_PREFIX, type ApiResult, type ErrorCode } from "./contract";

/** Lỗi của BE, hoặc "network": không kết nối được / trả lời lạ. */
export type CallError = ErrorCode | "network";
export type CallResult<T extends object> = ({ ok: true } & T) | { ok: false; error: CallError };

export const apiUrl = (): string | null => document.documentElement.dataset.api || null;

const TIMEOUT_MS = 15_000;

/** Không ném lỗi: mọi trục trặc mạng đều về `{ ok: false, error: "network" }`. */
export async function call<T extends object = object>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  { body, token, keepalive = false }: { body?: object; token?: string; keepalive?: boolean } = {},
): Promise<CallResult<T>> {
  const url = apiUrl();
  if (!url) return { ok: false, error: "network" };
  try {
    const res = await fetch(`${url}${API_PREFIX}${path}`, {
      method,
      headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      keepalive, // yêu cầu sống tiếp khi trang đã đóng
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await res.json()) as ApiResult<T> | null;
    return data && typeof data.ok === "boolean" ? data : { ok: false, error: "network" };
  } catch {
    return { ok: false, error: "network" };
  }
}
