// Worker lu-jp-api: tài khoản và tiến độ học (plan/tai-khoan). Web gọi qua hợp đồng ở contract.ts.
import { ACCOUNT_ROUTES } from "./account.ts";
import { handle, type Routes } from "./app.ts";
import type { Env } from "./env.ts";
import { purgeAttempts } from "./session.ts";
import { SYNC_ROUTES } from "./sync.ts";

/** Mỗi mảng việc một bảng route, gộp ở đây. */
const ROUTES: Routes = { ...ACCOUNT_ROUTES, ...SYNC_ROUTES };

export default {
  fetch: (request, env) => handle(request, env, ROUTES),
  /** Cron mỗi ngày (wrangler.jsonc, chỉ production). */
  scheduled: (_event, env) => purgeAttempts(env),
} satisfies ExportedHandler<Env>;
