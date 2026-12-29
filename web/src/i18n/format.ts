// Điền chỗ trống {tên} trong mẫu câu — cho script trình duyệt: hàm trong từ điển không truyền qua data-* / JSON được,
// nên chuỗi có tham số dùng ở trình duyệt viết dạng mẫu "Học tiếp Bài {n}". Lúc build dùng hàm trong từ điển.

/** Thiếu giá trị → giữ nguyên {tên} để dễ thấy lỗi. */
export const fill = (template: string, vars: Readonly<Record<string, string | number>>): string =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
