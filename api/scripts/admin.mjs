// Quản lý người dùng bằng dòng lệnh (plan/tai-khoan Q3), chưa có trang quản trị.
//   npm run admin -- show <tên>      xem biệt danh, trạng thái ẩn
//   npm run admin -- hide <tên>      ẩn khỏi bảng xếp hạng
//   npm run admin -- unhide <tên>    bỏ ẩn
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
  };
  if (!Object.hasOwn(sql, action)) return null;
  return ["d1", "execute", "DB", ...(env === "local" ? ["--local"] : ["--remote", "--env", env]), "--json", "--command", sql[action]];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = plan(process.argv.slice(2));
  if (!args) {
    console.error("Dùng: npm run admin -- show|hide|unhide <tên đăng nhập> [--env production|preview|local]");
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
    console.error("✗ Không có tài khoản này.");
    process.exit(1);
  }
  console.log(`✓ ${user.username} (${user.nickname}): ${user.is_hidden ? "đang ẩn" : "không ẩn"}, ${user.is_public ? "có" : "không"} bật hiện trên bảng xếp hạng`);
}
