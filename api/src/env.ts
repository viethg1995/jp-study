export interface Env {
  DB: D1Database;
  /** Giới hạn theo IP; không khai ở môi trường local. */
  RATE_LIMITER?: RateLimit;
  ENVIRONMENT: string;
  /** Các origin được gọi, cách nhau bằng dấu phẩy (cors.ts). */
  ALLOWED_ORIGINS: string;
}
