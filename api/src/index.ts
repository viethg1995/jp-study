// Worker lu-jp-api: tài khoản và tiến độ học (plan/tai-khoan). Web gọi qua hợp đồng ở contract.ts.
import { ACCOUNT_ROUTES } from "./account.ts";
import { handle, type Routes } from "./app.ts";
import type { Env } from "./env.ts";

/** Mỗi task một bảng: hồ sơ (Q3), đồng bộ (Q4)… thêm vào đây. */
const ROUTES: Routes = { ...ACCOUNT_ROUTES };

export default {
  fetch: (request, env) => handle(request, env, ROUTES),
} satisfies ExportedHandler<Env>;
