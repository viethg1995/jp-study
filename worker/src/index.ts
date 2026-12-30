// Cloudflare Worker chấm bài luyện dịch. Web tĩnh (GitHub Pages) gọi POST /grade.
//   { exerciseId: "t-LL-NN", answer }                          — câu đơn (Việt/Anh → Nhật)
//   { exerciseId: "p-nX-NNN", direction: "ja-vi"|"vi-ja", answer } — đoạn văn 2 chiều
// Thêm lang: "vi" (mặc định) | "en" = ngôn ngữ của người học: đề, bản mẫu và lời nhận xét theo ngôn ngữ đó; giá trị lạ → 400.
// Lỗi: web hiện câu theo mã `error`; `message_vi` giữ cho bản web cũ.
// Giữ API key ở đây (secret) — không bao giờ đưa key ra trình duyệt.
//
// Luồng: CORS → giới hạn tần suất (theo IP) → Turnstile (nếu bật) → cache KV → lần lượt từng
// nhà cung cấp trong PROVIDERS (lỗi / hết quota / JSON sai → thử nhà kế tiếp) → lưu cache.
import { DIRECTIONS, type Direction, LANGS, type Lang, getExercise, getPassage } from "./exercises";
import { PROMPT_VERSION, SYSTEM_PROMPT, SYSTEM_PROMPT_JA_VI, passageUserPrompt, userPrompt } from "./prompt";
import { PROMPT_VERSION_EN, SYSTEM_PROMPT_EN, SYSTEM_PROMPT_JA_EN, passageUserPromptEn, userPromptEn } from "./prompt-en";
import { anthropic } from "./providers/anthropic";
import { gemini } from "./providers/gemini";
import { openaiCompat } from "./providers/openai-compat";
import type { Provider } from "./providers/types";
import { workersAi } from "./providers/workers-ai";
import { type GradeResult, parseGrade } from "./result";

export interface Env {
  // Secret (wrangler secret put …) — thiếu key nào thì bỏ qua nhà cung cấp đó
  OPENAI_COMPAT_API_KEY?: string;
  GEMINI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  TURNSTILE_SECRET?: string; // có → bắt buộc token Turnstile
  // Binding (wrangler.jsonc) — đều tùy chọn
  AI?: Ai;
  CACHE?: KVNamespace;
  RATE_LIMITER?: RateLimit;
  // Biến thường
  ALLOWED_ORIGINS: string; // "https://user.github.io,http://localhost:4321"
  PROVIDERS: string; // thứ tự thử: "openai-compat,gemini,workers-ai,anthropic"
  OPENAI_COMPAT_BASE_URL: string; // vd "https://llm.trambyte.store/v1"
  OPENAI_COMPAT_MODEL: string;
  GEMINI_MODEL: string;
  WORKERS_AI_MODEL: string;
  ANTHROPIC_MODEL: string;
  MAX_ANSWER_CHARS?: string;
}

type ErrorCode = "bad_request" | "origin" | "rate_limited" | "captcha" | "unknown_exercise" | "too_long" | "unavailable";

const MESSAGES: Record<ErrorCode, string> = {
  bad_request: "Yêu cầu không hợp lệ.",
  origin: "Trang này không được phép gọi máy chấm.",
  rate_limited: "Bạn nộp hơi nhanh, đợi một phút rồi thử lại nhé.",
  captcha: "Chưa xác minh được bạn không phải robot, tải lại trang rồi thử lại.",
  unknown_exercise: "Không tìm thấy đề này.",
  too_long: "Bài làm quá dài.",
  unavailable: "Máy chấm đang quá tải hoặc hết lượt miễn phí hôm nay. Thử lại sau nhé.",
};
const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  origin: 403,
  rate_limited: 429,
  captcha: 403,
  unknown_exercise: 404,
  too_long: 413,
  unavailable: 503,
};
const CACHE_TTL = 60 * 60 * 24 * 30; // 30 ngày
const PROVIDER_TIMEOUT_MS = 30_000; // câu đơn
const PASSAGE_TIMEOUT_MS = 60_000; // đoạn văn dài hơn → AI trả lời lâu hơn

/** Việc chấm đã chuẩn hóa — câu đơn hay đoạn văn đều về dạng này. */
interface Job {
  id: string;
  lang: Lang;
  direction: Direction | null; // null = câu đơn
  system: string;
  user: string;
  sentenceCount: number;
  timeoutMs: number;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("origin") ?? "";
    const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
    const originOk = isAllowedOrigin(origin, allowed);
    const cors = corsHeaders(originOk ? origin : null);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (url.pathname === "/health") {
      return json({ ok: true, providers: providers(env).map((p) => p.name) }, 200, cors);
    }
    if (url.pathname !== "/grade" || request.method !== "POST") return new Response("Not found", { status: 404 });

    const fail = (code: ErrorCode): Response =>
      json({ ok: false, error: code, message_vi: MESSAGES[code] }, STATUS[code], cors);
    if (!originOk) return fail("origin");

    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    if (env.RATE_LIMITER) {
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return fail("rate_limited");
    }

    let body: { exerciseId?: unknown; answer?: unknown; direction?: unknown; lang?: unknown; turnstileToken?: unknown };
    try {
      body = await request.json();
    } catch {
      return fail("bad_request");
    }
    if (typeof body.exerciseId !== "string" || typeof body.answer !== "string") return fail("bad_request");
    const lang = body.lang ?? "vi"; // web cũ không gửi lang
    if (!LANGS.includes(lang as Lang)) return fail("bad_request");
    const answer = normalize(body.answer);
    if (!answer) return fail("bad_request");
    if (answer.length > Number(env.MAX_ANSWER_CHARS ?? 1000)) return fail("too_long");
    const job = makeJob(body.exerciseId, body.direction, lang as Lang, answer);
    if (job === "bad_request" || job === "unknown_exercise") return fail(job);

    if (env.TURNSTILE_SECRET) {
      const token = typeof body.turnstileToken === "string" ? body.turnstileToken : "";
      if (!(await verifyTurnstile(env.TURNSTILE_SECRET, token, ip))) return fail("captcha");
    }

    const key = await cacheKey(job, answer);
    const hit = await env.CACHE?.get<{ result: GradeResult; provider: string }>(key, "json");
    if (hit) return json({ ok: true, ...hit, cached: true }, 200, cors);

    const req = { system: job.system, user: job.user };
    for (const p of providers(env)) {
      try {
        const raw = await p.grade(req, AbortSignal.timeout(job.timeoutMs));
        const result = parseGrade(raw, job.sentenceCount);
        if (env.CACHE) {
          ctx.waitUntil(env.CACHE.put(key, JSON.stringify({ result, provider: p.name }), { expirationTtl: CACHE_TTL }));
        }
        return json({ ok: true, result, provider: p.name, cached: false }, 200, cors);
      } catch (e) {
        // Không ghi bài làm của học viên vào log — chỉ ghi lỗi
        console.warn(`[grade] ${job.id}${job.direction ? ` ${job.direction}` : ""} ${p.name} lỗi: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    return fail("unavailable");
  },
} satisfies ExportedHandler<Env>;

/** id + chiều → đề cần chấm. Đoạn văn bắt buộc direction hợp lệ; câu đơn bỏ qua direction. */
function makeJob(id: string, direction: unknown, lang: Lang, answer: string): Job | "bad_request" | "unknown_exercise" {
  const en = lang === "en";
  if (id.startsWith("p-")) {
    if (!DIRECTIONS.includes(direction as Direction)) return "bad_request";
    const dir = direction as Direction;
    const p = getPassage(id, lang);
    if (!p) return "unknown_exercise";
    return {
      id,
      lang,
      direction: dir,
      system: dir === "ja-vi" ? (en ? SYSTEM_PROMPT_JA_EN : SYSTEM_PROMPT_JA_VI) : en ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT,
      user: (en ? passageUserPromptEn : passageUserPrompt)(p, dir, answer),
      sentenceCount: p.sentences.length,
      timeoutMs: PASSAGE_TIMEOUT_MS,
    };
  }
  const ex = getExercise(id, lang);
  if (!ex) return "unknown_exercise";
  return {
    id,
    lang,
    direction: null,
    system: en ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT,
    user: (en ? userPromptEn : userPrompt)(ex, answer),
    sentenceCount: ex.sentences.length,
    timeoutMs: PROVIDER_TIMEOUT_MS,
  };
}

/** Danh sách nhà cung cấp theo thứ tự PROVIDERS, bỏ qua nhà chưa cấu hình key/binding. */
function providers(env: Env): Provider[] {
  const out: Provider[] = [];
  for (const name of env.PROVIDERS.split(",").map((s) => s.trim())) {
    if (name === "openai-compat" && env.OPENAI_COMPAT_API_KEY && env.OPENAI_COMPAT_BASE_URL) {
      out.push(openaiCompat(env.OPENAI_COMPAT_BASE_URL, env.OPENAI_COMPAT_API_KEY, env.OPENAI_COMPAT_MODEL));
    } else if (name === "gemini" && env.GEMINI_API_KEY) out.push(gemini(env.GEMINI_API_KEY, env.GEMINI_MODEL));
    else if (name === "workers-ai" && env.AI) out.push(workersAi(env.AI, env.WORKERS_AI_MODEL));
    else if (name === "anthropic" && env.ANTHROPIC_API_KEY) out.push(anthropic(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL));
  }
  return out;
}

/** Chuẩn hóa để cache khớp: NFC, gộp khoảng trắng (cả khoảng trắng toàn góc), bỏ khoảng trắng đầu/cuối dòng. */
function normalize(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[ \t　]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

/** Khóa tiếng Việt giữ nguyên dạng cũ (cache đang có vẫn dùng được); ngôn ngữ khác thêm lang. */
async function cacheKey(job: Job, answer: string): Promise<string> {
  const dir = job.direction ?? "";
  const version = job.lang === "vi" ? `${PROMPT_VERSION}` : `${job.lang}${PROMPT_VERSION_EN}`;
  const data = new TextEncoder().encode(`${version}|${job.id}|${dir}|${answer}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `grade:${job.lang === "vi" ? "" : `${job.lang}:`}${job.id}:${dir ? `${dir}:` : ""}${hex}`;
}

async function verifyTurnstile(secret: string, token: string, ip: string): Promise<boolean> {
  if (!token) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  form.append("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const out = (await res.json()) as { success?: boolean };
  return out.success === true;
}

/**
 * Origin khớp chính xác một mục, hoặc khớp mục wildcard dạng `https://*.lu-jp.pages.dev`.
 * `*` chỉ thay cho đúng MỘT nhãn DNS (vd `feat-bo-thu`, `a1b2c3d4`), không khớp tên miền gốc
 * và không khớp nhiều cấp (`a.b.lu-jp.pages.dev`) → preview Cloudflare Pages gọi được, trang lạ thì không.
 */
function isAllowedOrigin(origin: string, allowed: string[]): boolean {
  if (!origin) return false;
  return allowed.some((entry) => {
    const star = entry.indexOf("://*.");
    if (star === -1) return entry === origin;
    const scheme = entry.slice(0, star + 3); // "https://"
    const suffix = entry.slice(star + 4); // ".lu-jp.pages.dev"
    if (!origin.startsWith(scheme) || !origin.endsWith(suffix)) return false;
    const label = origin.slice(scheme.length, origin.length - suffix.length);
    return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label);
  });
}

function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "access-control-allow-methods": "POST, GET, OPTIONS",
    "access-control-allow-headers": "content-type",
    vary: "origin",
  };
  if (origin) h["access-control-allow-origin"] = origin;
  return h;
}

function json(data: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, "content-type": "application/json; charset=utf-8" },
  });
}
