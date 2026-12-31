// Worker lu-jp-api: tài khoản và tiến độ học (plan/tai-khoan). Web gọi qua hợp đồng ở contract.ts.
import { handle, type Routes } from "./app.ts";
import type { Env } from "./env.ts";

/** API theo từng task: đăng ký / đăng nhập (Q2), hồ sơ (Q3), đồng bộ (Q4)… */
const ROUTES: Routes = {};

export default {
  fetch: (request, env) => handle(request, env, ROUTES),
} satisfies ExportedHandler<Env>;
