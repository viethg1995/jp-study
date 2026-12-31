-- Tiến độ học đồng bộ giữa các máy (plan/tai-khoan Q4). BE không đọc bên trong `data`.
CREATE TABLE user_state (
  user_id     INTEGER PRIMARY KEY REFERENCES users (id), -- tài khoản vừa bị xóa thì không ghi thêm được
  rev         INTEGER NOT NULL, -- tăng 1 mỗi lần ghi; máy gửi kèm số nó đang có, lệch thì không ghi
  write_id    TEXT    NOT NULL, -- mã của lần ghi cuối: máy nhận ra lần gửi của chính nó
  schema      INTEGER NOT NULL, -- bản dữ liệu của web đã ghi; bản web cũ hơn không được đè
  data        TEXT    NOT NULL,
  updated_at  INTEGER NOT NULL,
  prev_data   TEXT, -- bản dự phòng, thay khi đã cũ hơn 24 giờ
  prev_schema INTEGER,
  prev_at     INTEGER
) STRICT;
