// Đồng bộ tiến độ học (plan/tai-khoan Q4). Chỉ giữ và so số phiên bản; gộp dữ liệu là việc của web.
import { z } from "zod";
import type { Handler, Routes } from "./app.ts";
import { MAX_STATE, STATE_RE, type SyncBody, type SyncSaved, type SyncState } from "./contract.ts";
import { ApiError, ok, readJson } from "./http.ts";
import { authenticate, nowSeconds } from "./session.ts";

const PREV_AGE = 86_400;

const syncBody = z.object({
  baseRev: z.int().min(0),
  writeId: z.string().regex(/^[\w-]{8,64}$/),
  schema: z.int().min(1).max(1_000_000),
  data: z.string().max(MAX_STATE).regex(STATE_RE),
}) satisfies z.ZodType<SyncBody>;

const pull: Handler = async (request, env) => {
  const { user } = await authenticate(request, env);
  const row = await env.DB.prepare("SELECT rev, write_id AS writeId, schema, data FROM user_state WHERE user_id = ?").bind(user.id).first<SyncState>();
  if (!row) return ok({ rev: 0, writeId: null, schema: 0, data: null } satisfies SyncState);
  // Máy đã có bản này → không gửi lại dữ liệu
  const have = new URL(request.url).searchParams.get("have");
  return ok({ ...row, data: have === String(row.rev) ? null : row.data } satisfies SyncState);
};

const push: Handler = async (request, env) => {
  const { user } = await authenticate(request, env);
  const body = await readJson(request, syncBody, MAX_STATE + 1000);
  const now = nowSeconds();
  // Điều kiện nằm trong câu ghi: hai máy gửi cùng lúc thì chỉ một máy được
  const saved =
    body.baseRev === 0
      ? await env.DB.prepare(
          "INSERT INTO user_state (user_id, rev, write_id, schema, data, updated_at) VALUES (?, 1, ?, ?, ?, ?) ON CONFLICT (user_id) DO NOTHING RETURNING rev",
        )
          .bind(user.id, body.writeId, body.schema, body.data, now)
          .first<SyncSaved>()
      : await env.DB.prepare(
          `UPDATE user_state SET
             prev_data   = CASE WHEN prev_at IS NULL OR prev_at <= ?1 - ?2 THEN data ELSE prev_data END,
             prev_schema = CASE WHEN prev_at IS NULL OR prev_at <= ?1 - ?2 THEN schema ELSE prev_schema END,
             prev_at     = CASE WHEN prev_at IS NULL OR prev_at <= ?1 - ?2 THEN ?1 ELSE prev_at END,
             rev = rev + 1, write_id = ?3, schema = ?4, data = ?5, updated_at = ?1
           WHERE user_id = ?6 AND rev = ?7 AND schema <= ?4 RETURNING rev`,
        )
          .bind(now, PREV_AGE, body.writeId, body.schema, body.data, user.id, body.baseRev)
          .first<SyncSaved>();
  if (saved) return ok({ rev: saved.rev } satisfies SyncSaved);

  const row = await env.DB.prepare("SELECT rev, write_id, schema FROM user_state WHERE user_id = ?").bind(user.id).first<{ rev: number; write_id: string; schema: number }>();
  if (row?.write_id === body.writeId) return ok({ rev: row.rev } satisfies SyncSaved); // gửi lại lần đã ghi rồi
  throw new ApiError(row && row.schema > body.schema ? "client_outdated" : "conflict");
};

export const SYNC_ROUTES: Routes = { "/sync": { GET: pull, PUT: push } };
