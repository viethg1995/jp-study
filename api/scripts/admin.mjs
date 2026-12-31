// Quản lý người dùng bằng dòng lệnh (plan/tai-khoan Q3), chưa có trang quản trị.
//   npm run admin -- show <tên>      xem biệt danh, trạng thái ẩn
//   npm run admin -- hide <tên>      ẩn khỏi bảng xếp hạng
//   npm run admin -- unhide <tên>    bỏ ẩn
//   npm run admin -- restore-state <tên>   lấy lại bản tiến độ dự phòng (Q4); chạy lần nữa thì đổi ngược lại
// Mặc định chạy trên production; thêm `--env preview` hoặc `--env local` để đổi.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const COLUMNS = "username, nickname, is_public, is_hidden";
/** Tham số dòng lệnh → lệnh wrangler; sai → null. Tên chỉ gồm a-z 0-9 _ nên ghép vào SQL an toàn. */
export function plan(args) {
  const rest = [...args];
  const i = rest.indexOf("--env");
  const env = i === -1 ? "production" : rest.splice(i, 2)[1];
  const [action, username, ...extra] = rest;
  if (extra.length || !["production", "preview", "local"].includes(env) || !/^[a-z0-9_]{3,20}$/.test(username ?? "")) return null;
  const sql = {
    show: `SELECT ${COLUMNS} FROM users WHERE username = '${username}'`,
    hide: `UPDATE users SET is_hidden = 1 WHERE username = '${username}' RETURNING ${COLUMNS}`,
    unhide: `UPDATE users SET is_hidden = 0 WHERE username = '${username}' RETURNING ${COLUMNS}`,
    // Tăng rev và đổi write_id: các máy của người này thấy bản mới và tải về
    "restore-state": `UPDATE user_state SET data = prev_data, schema = prev_schema, prev_data = data, prev_schema = schema, prev_at = unixepoch(), updated_at = unixepoch(), rev = rev + 1, write_id = 'restore-' || (rev + 1) WHERE prev_data IS NOT NULL AND user_id = (SELECT id FROM users WHERE username = '${username}') RETURNING rev`,
  };
  if (!Object.hasOwn(sql, action)) return null;
  return ["d1", "execute", "DB", ...(env === "local" ? ["--local"] : ["--remote", "--env", env]), "--json", "--command", sql[action]];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = plan(process.argv.slice(2));
  if (!args) {
    console.error("Dùng: npm run admin -- show|hide|unhide|restore-state <tên đăng nhập> [--env production|preview|local]");
    process.exit(1);
  }
  const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));
  const run = spawnSync(process.execPath, [wrangler, ...args], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" });
  if (run.status !== 0) {
    console.error(run.stderr || run.stdout);
    process.exit(1);
  }
  const user = JSON.parse(run.stdout)[0]?.results?.[0];
  if (!user) {
    console.error("✗ Không có tài khoản này (hoặc chưa có bản dự phòng).");
    process.exit(1);
  }
  if (user.rev) console.log(`✓ Đã lấy lại bản dự phòng (rev ${user.rev}). Máy của người dùng tự tải về ở lần mở trang tới.`);
  else console.log(`✓ ${user.username} (${user.nickname}): ${user.is_hidden ? "đang ẩn" : "không ẩn"}, ${user.is_public ? "có" : "không"} bật hiện trên bảng xếp hạng`);
}
