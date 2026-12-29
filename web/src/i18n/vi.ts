// Từ điển giao diện tiếng Việt — bản gốc: kiểu Dict suy từ đây, ngôn ngữ khác thiếu khóa thì lỗi type (D6).
// Chuỗi có tham số viết thành hàm, không ghép câu từ nhiều mảnh. Q3 chuyển dần chuỗi trong trang vào đây.

export const vi = {
  ogLocale: "vi_VN",
  layout: {
    openMenu: "Mở menu",
    siteInfo: "Thông tin trang",
    contact: "Liên hệ",
    privacy: "Chính sách quyền riêng tư",
    donate: "Mời cà phê",
    dataSources: "Nguồn dữ liệu",
  },
};

export type Dict = typeof vi;
