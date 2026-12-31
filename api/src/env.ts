export interface Env {
  DB: D1Database;
  /** Giới hạn theo IP; không khai ở môi trường local. */
  RATE_LIMITER?: RateLimit;
  /** Chặt hơn, riêng cho đăng ký / đăng nhập / khôi phục. */
  AUTH_LIMITER?: RateLimit;
  /** "local" | "preview" | "production" */
  ENVIRONMENT: string;
  /** Các origin được gọi, cách nhau bằng dấu phẩy (cors.ts). */
  ALLOWED_ORIGINS: string;
  // Secret (wrangler secret put …) — thiếu hoặc quá ngắn → API liên quan trả 503
  /** Khóa băm mật khẩu + mã khôi phục. MẤT KHÓA = mọi mật khẩu hết dùng được. */
  PASSWORD_KEY?: string;
  /** Khóa ký JWT; đổi khóa → mọi người đăng nhập lại. */
  JWT_KEY?: string;
  /** Bắt buộc ở preview / production. */
  TURNSTILE_SECRET?: string;
}
