// D1 cục bộ trong bộ nhớ (workerd thật qua wrangler) + chạy mọi migration theo thứ tự, như khi deploy.
import { readdirSync, readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import type { Env } from "../src/env.ts";

const MIGRATIONS = new URL("../migrations/", import.meta.url);

/** Tách file SQL thành từng câu: bỏ chú thích `--`, cắt ở `;` (migration không dùng trigger hay chuỗi chứa hai ký hiệu này). */
function statements(sql: string): string[] {
  return sql
    .replace(/--.*$/gm, "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function openDb({ migrate = true } = {}): Promise<{ env: Env; close: () => Promise<void> }> {
  const proxy = await getPlatformProxy<Env>({ configPath: new URL("../wrangler.jsonc", import.meta.url).pathname, persist: false });
  const { DB } = proxy.env;
  if (migrate) {
    for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
      await DB.batch(statements(readFileSync(new URL(file, MIGRATIONS), "utf8")).map((s) => DB.prepare(s)));
    }
  }
  return {
    env: {
      DB,
      ENVIRONMENT: "local",
      ALLOWED_ORIGINS: "https://lu-jp.pages.dev,https://*.lu-jp.pages.dev",
      PASSWORD_KEY: "test-password-key-0123456789abcdef",
      JWT_KEY: "test-jwt-key-0123456789abcdefghijk",
    },
    close: () => proxy.dispose(),
  };
}
