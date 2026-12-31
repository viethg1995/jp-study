// Cloudflare Turnstile: phân biệt người với bot ở trang đăng ký và khôi phục.
import type { Env } from "./env.ts";
import { ApiError, clientIp } from "./http.ts";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Chỉ bỏ qua khi chạy trên máy. Preview / production thiếu secret → 503, không âm thầm mở cửa cho bot. */
export async function checkCaptcha(request: Request, env: Env, token: string | undefined): Promise<void> {
  if (!env.TURNSTILE_SECRET) {
    if (env.ENVIRONMENT === "local") return;
    console.error("[api] thiếu secret TURNSTILE_SECRET");
    throw new ApiError("unavailable");
  }
  if (!token) throw new ApiError("captcha");
  let success = false;
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: clientIp(request) }),
      signal: AbortSignal.timeout(5000),
    });
    success = ((await res.json()) as { success?: unknown }).success === true;
  } catch {
    throw new ApiError("unavailable");
  }
  if (!success) throw new ApiError("captcha");
}
