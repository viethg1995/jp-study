-- Tài khoản (plan/tai-khoan Q2, Q3). Thời điểm: giây Unix (UTC). File đã chạy trên production thì không sửa, chỉ thêm file mới.
CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT, -- AUTOINCREMENT: id của tài khoản đã xóa không cấp lại (token cũ không trỏ sang người khác)
  username      TEXT    NOT NULL UNIQUE,
  pw_ver        INTEGER NOT NULL DEFAULT 1, -- bộ (số vòng PBKDF2, khóa băm) đã dùng; đổi một trong hai → tăng số
  pw_salt       TEXT    NOT NULL,
  pw_hash       TEXT    NOT NULL,
  recovery_ver  INTEGER NOT NULL DEFAULT 1, -- khóa băm đã dùng cho mã khôi phục (riêng với pw_ver: chỉ đổi khi tạo mã mới)
  recovery_hash TEXT    NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 1,
  nickname      TEXT    NOT NULL,
  full_name     TEXT,
  name_ja       TEXT,
  avatar        TEXT    NOT NULL,
  is_public     INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  is_hidden     INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at    INTEGER NOT NULL
) STRICT;

-- Đăng nhập / nhập mã khôi phục sai liên tiếp theo tên (kể cả tên không tồn tại) → khóa tạm.
CREATE TABLE login_fails (
  username     TEXT    NOT NULL,
  kind         TEXT    NOT NULL CHECK (kind IN ('login', 'recover')),
  fails        INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (username, kind)
) STRICT, WITHOUT ROWID;
