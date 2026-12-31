// Khung chung của BE: CORS → giới hạn tần suất → định tuyến → handler → lỗi về một dạng.
// Tách khỏi index.ts để test truyền bảng route riêng.
import { API_PREFIX, type Health } from "./contract.ts";
import { corsHeaders, isAllowedOrigin } from "./cors.ts";
import type { Env } from "./env.ts";
import { ApiError, failure, ok } from "./http.ts";

export type Handler = (request: Request, env: Env) => Promise<Response>;
/** Đường dẫn sau API_PREFIX → phương thức → handler. */
export type Routes = Readonly<Record<string, Readonly<Partial<Record<"GET" | "POST" | "PUT" | "PATCH" | "DELETE", Handler>>>>>;

async function health(env: Env): Promise<Response> {
  try {
    await env.DB.prepare("SELECT id FROM users LIMIT 1").first();
  } catch {
    throw new ApiError("unavailable"); // chưa chạy migration, hết hạn mức ngày, hoặc D1 lỗi
  }
  return ok({ environment: env.ENVIRONMENT } satisfies Health);
}

async function route(request: Request, env: Env, routes: Routes, originOk: boolean): Promise<Response> {
  const { pathname } = new URL(request.url);
  const isHealth = pathname === "/health";
  if (!isHealth && !originOk) throw new ApiError("origin");

  if (env.RATE_LIMITER) {
    const { success } = await env.RATE_LIMITER.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" });
    if (!success) throw new ApiError("rate_limited");
  }

  if (isHealth) {
    if (request.method !== "GET") throw new ApiError("method");
    return health(env);
  }
  const path = pathname.startsWith(`${API_PREFIX}/`) ? pathname.slice(API_PREFIX.length) : null;
  if (path === null || !Object.hasOwn(routes, path)) throw new ApiError("not_found");
  const methods = routes[path]!;
  const handler = Object.hasOwn(methods, request.method) ? methods[request.method as keyof typeof methods] : undefined;
  if (!handler) throw new ApiError("method");
  return handler(request, env);
}

export async function handle(request: Request, env: Env, routes: Routes): Promise<Response> {
  const origin = request.headers.get("origin") ?? "";
  const originOk = isAllowedOrigin(origin, env.ALLOWED_ORIGINS);
  const cors = corsHeaders(originOk ? origin : null);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

  let response: Response;
  try {
    response = await route(request, env, routes, originOk);
  } catch (e) {
    if (e instanceof ApiError) response = failure(e.code);
    else {
      // Chỉ đường dẫn và lỗi: không ghi body, token, IP, query
      console.error(`[api] ${request.method} ${new URL(request.url).pathname}: ${e instanceof Error ? e.message : "lỗi lạ"}`);
      response = failure("internal");
    }
  }
  for (const [k, v] of Object.entries(cors)) response.headers.set(k, v);
  return response;
}
