// Quản lý người dùng bằng dòng lệnh (plan/tai-khoan Q3), chưa có trang quản trị.
//   npm run admin -- show <tên>      xem biệt danh, trạng thái ẩn
//   npm run admin -- hide <tên>      ẩn khỏi bảng xếp hạng
//   npm run admin -- unhide <tên>    bỏ ẩn
//   npm run admin -- stats           số tổng để quyết Q7, Q8 (D17), không in tên ai
//   npm run admin -- restore-state <tên>   lấy lại bản tiến độ dự phòng (Q4); chạy lần nữa thì đổi ngược lại
// Mặc định chạy trên production; thêm `--env preview` hoặc `--env local` để đổi.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const COLUMNS = "username, nickname, is_public, is_hidden";
const WEEK = 7 * 86_400;
/** Hai câu: số tổng; tài khoản mới theo tuần (thứ Hai đầu tuần, giờ Việt Nam), 12 tuần gần nhất. */
export const STATS_SQL = `SELECT count(*) AS total, count(s.user_id) AS synced,
  coalesce(sum(u.created_at <= unixepoch() - ${WEEK}), 0) AS old,
  coalesce(sum(u.created_at <= unixepoch() - ${WEEK} AND s.updated_at >= u.created_at + ${WEEK}), 0) AS returned
  FROM users u LEFT JOIN user_state s ON s.user_id = u.id;
SELECT date(created_at, 'unixepoch', '+7 hours', 'weekday 0', '-6 days') AS week, count(*) AS n
  FROM users GROUP BY week ORDER BY week DESC LIMIT 12`;

const percent = (a, b) => (b ? `${a}/${b} (${Math.round((a / b) * 100)}%)` : "chưa có");
export function statsText({ total, synced, old, returned }, weeks) {
  return [
    `Tài khoản: ${total}`,
    `Có dùng đồng bộ: ${percent(synced, total)}`,
    `Quay lại sau 7 ngày: ${percent(returned, old)} (chỉ tính tài khoản đã tạo ít nhất 7 ngày)`,
    "Tài khoản mới theo tuần (tính từ thứ Hai):",
    ...(weeks.length ? weeks.map((w) => `  ${w.week}: ${w.n}`) : ["  chưa có"]),
  ].join("\n");
}

/** Tham số dòng lệnh → lệnh wrangler; sai → null. Tên chỉ gồm a-z 0-9 _ nên ghép vào SQL an toàn. */
export function plan(args) {
  const rest = [...args];
  const i = rest.indexOf("--env");
  const env = i === -1 ? "production" : rest.splice(i, 2)[1];
  const [action, username, ...extra] = rest;
  if (extra.length || !["production", "preview", "local"].includes(env)) return null;
  const run = (sql) => ["d1", "execute", "DB", ...(env === "local" ? ["--local"] : ["--remote", "--env", env]), "--json", "--command", sql];
  if (action === "stats") return username === undefined ? run(STATS_SQL) : null;
  if (!/^[a-z0-9_]{3,20}$/.test(username ?? "")) return null;
  const sql = {
    show: `SELECT ${COLUMNS} FROM users WHERE username = '${username}'`,
    hide: `UPDATE users SET is_hidden = 1 WHERE username = '${username}' RETURNING ${COLUMNS}`,
    unhide: `UPDATE users SET is_hidden = 0 WHERE username = '${username}' RETURNING ${COLUMNS}`,
    // Tăng rev và đổi write_id: các máy của người này thấy bản mới và tải về
    "restore-state": `UPDATE user_state SET data = prev_data, schema = prev_schema, prev_data = data, prev_schema = schema, prev_at = unixepoch(), updated_at = unixepoch(), rev = rev + 1, write_id = 'restore-' || (rev + 1) WHERE prev_data IS NOT NULL AND user_id = (SELECT id FROM users WHERE username = '${username}') RETURNING rev`,
  };
  if (!Object.hasOwn(sql, action)) return null;
  return run(sql[action]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = plan(process.argv.slice(2));
  if (!args) {
    console.error("Dùng: npm run admin -- show|hide|unhide|restore-state <tên đăng nhập> [--env production|preview|local]\n      npm run admin -- stats [--env …]");
    process.exit(1);
  }
  const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));
  const run = spawnSync(process.execPath, [wrangler, ...args], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" });
  if (run.status !== 0) {
    console.error(run.stderr || run.stdout);
    process.exit(1);
  }
  const results = JSON.parse(run.stdout);
  if (args.at(-1) === STATS_SQL) {
    console.log(statsText(results[0].results[0], results[1].results));
    process.exit(0);
  }
  const user = results[0]?.results?.[0];
  if (!user) {
    console.error("✗ Không có tài khoản này (hoặc chưa có bản dự phòng).");
    process.exit(1);
  }
  if (user.rev) console.log(`✓ Đã lấy lại bản dự phòng (rev ${user.rev}). Máy của người dùng tự tải về ở lần mở trang tới.`);
  else console.log(`✓ ${user.username} (${user.nickname}): ${user.is_hidden ? "đang ẩn" : "không ẩn"}, ${user.is_public ? "có" : "không"} bật hiện trên bảng xếp hạng`);
}
