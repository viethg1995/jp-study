// Mọi chữ giao diện tài khoản (plan/tai-khoan), gom một chỗ để đưa vào bản đa ngôn ngữ sau.
import type { CallError } from "./api/client";
import type { PasswordProblem } from "./password";

export const ACCOUNT_TEXT = {
  login: "Đăng nhập",
  register: "Đăng ký",
  account: "Tài khoản",
  recover: "Quên mật khẩu",
  closed: "Tính năng tài khoản chưa mở. Bạn vẫn học được đầy đủ mà không cần đăng nhập.",
  noScript: "Trang này cần JavaScript để hoạt động.",

  username: "Tên đăng nhập",
  usernameHint: "3–20 ký tự: chữ thường không dấu, số, dấu gạch dưới. Không đổi được sau này.",
  password: "Mật khẩu",
  newPassword: "Mật khẩu mới",
  currentPassword: "Mật khẩu hiện tại",
  passwordHint: "Ít nhất 8 ký tự. Đừng dùng lại mật khẩu của Facebook hay email.",
  showPassword: "Hiện mật khẩu",
  hidePassword: "Ẩn mật khẩu",
  nickname: "Biệt danh",
  nicknameHint: "2–20 ký tự, là tên hiện trên trang.",
  isPublic: "Hiện biệt danh của tôi trên bảng xếp hạng",
  recoveryCode: "Mã khôi phục",
  recoveryCodeHint: "16 ký tự, đưa cho bạn lúc đăng ký.",

  registerIntro: "Tài khoản không bắt buộc và miễn phí, không cần email hay số điện thoại.",
  haveAccount: "Đã có tài khoản?",
  noAccount: "Chưa có tài khoản?",
  registerBtn: "Tạo tài khoản",
  consentBefore: "Khi tạo tài khoản, bạn đồng ý để Lu-JP lưu các thông tin trên và tiến độ học của bạn, theo",
  privacy: "Chính sách quyền riêng tư",
  invite: "Tạo tài khoản để giữ tiến độ trên mọi máy",
  inviteClose: "Đóng lời mời tạo tài khoản",
  recoverIntro: "Nhập mã khôi phục bạn đã lưu lúc đăng ký để đặt mật khẩu mới. Các máy khác sẽ bị đăng xuất.",
  recoverLost: "Mất cả mật khẩu lẫn mã khôi phục thì không lấy lại được tài khoản. Bạn có thể tạo tài khoản mới.",
  recoverBtn: "Đặt mật khẩu mới",
  busy: "Đang xử lý…",

  codeTitle: "Lưu mã khôi phục",
  codeIntro: "Đây là cách duy nhất để lấy lại tài khoản khi quên mật khẩu. Hãy chụp màn hình hoặc chép ra giấy. Mã này chỉ hiện một lần.",
  codeCopy: "Sao chép mã",
  codeCopied: "Đã sao chép.",
  codeCopyFailed: "Không sao chép được. Hãy tự chép mã ở trên.",
  codeDone: "Tôi đã lưu mã",

  profile: "Hồ sơ",
  avatar: "Hình đại diện",
  fullName: "Tên",
  nameJa: "Tên tiếng Nhật",
  optionalHint: "Không bắt buộc, chỉ mình bạn thấy.",
  nameJaHint: "Không bắt buộc, chỉ mình bạn thấy. Người Việt thường viết bằng katakana.",
  isPublicHint: "Người khác chỉ thấy biệt danh và hình đại diện.",
  save: "Lưu hồ sơ",
  saved: "Đã lưu.",
  changePassword: "Đổi mật khẩu",
  changePasswordIntro: "Các máy khác sẽ bị đăng xuất.",
  changePasswordDone: "Đã đổi mật khẩu.",
  newCode: "Tạo mã khôi phục mới",
  newCodeIntro: "Mã cũ sẽ hết dùng được.",
  logout: "Đăng xuất",
  logoutAll: "Đăng xuất mọi máy",

  remove: "Xóa tài khoản",
  removeIntro: "Xóa hẳn hồ sơ và mọi dữ liệu của tài khoản, không lấy lại được. Tiến độ học trên máy này vẫn còn.",
  removeConfirm: "Tôi hiểu và muốn xóa tài khoản",
  removeBtn: "Xóa vĩnh viễn",
  removed: "Đã xóa tài khoản. Tiến độ học trên máy này vẫn còn.",
  goHome: "Về trang chủ",
} as const;

/** Tên từng hình trong public/avatars.svg, theo thứ tự a01 … a24. */
export const AVATAR_NAMES = [
  "Mèo", "Cáo", "Chó Shiba", "Thỏ", "Gấu trúc", "Gấu", "Cú", "Ếch", "Gà con", "Chim cánh cụt", "Cơm nắm", "Daruma",
  "Núi Phú Sĩ", "Hoa anh đào", "Sóng", "Trăng", "Mặt trời", "Tách trà", "Đèn lồng", "Cờ cá chép", "Sách", "Sushi", "Dango", "Cổng Torii",
] as const;

const count = ({ wrong, stars, pairs }: { wrong: number; stars: number; pairs: number }): string =>
  [wrong > 0 && `${wrong} câu hay sai`, stars > 0 && `${stars} sao trong game`, pairs > 0 && `${pairs} cặp từ đã nhớ`].filter(Boolean).join(", ");

export const SYNC_TEXT = {
  title: "Đồng bộ tiến độ",
  intro: "Câu hay sai, sao trong game, cặp từ đã nhớ và bài mở gần nhất tự lưu vào tài khoản.",
  now: "Đồng bộ ngay",
  checked: (time: string): string => `Đồng bộ lần cuối: ${time}.`,
  pending: "Có thay đổi chưa gửi.",
  notLinked: "Tiến độ trên máy này chưa vào tài khoản.",
  status: {
    ok: "Đã đồng bộ.",
    unlinked: "Tiến độ trên máy này chưa vào tài khoản.",
    offline: "Chưa kết nối được. Tiến độ vẫn nằm trên máy, trang sẽ tự gửi lại.",
    outdated: "Trang có bản mới. Hãy tải lại trang rồi thử lại.",
    "bad-data": "Không đọc được bản đã lưu. Tiến độ trên máy vẫn còn. Hãy tải lại trang; vẫn lỗi thì báo cho chúng tôi.",
    full: "Trình duyệt không cho lưu thêm dữ liệu. Tiến độ trên máy vẫn còn.",
    "too-big": "Tiến độ quá lớn, chưa gửi được. Tiến độ trên máy vẫn còn.",
  },

  have: (s: { wrong: number; stars: number; pairs: number }): string => `Trên máy này: ${count(s) || "bài mở gần nhất và cài đặt"}.`,
  mergeTitle: "Gộp tiến độ trên máy này vào tài khoản?",
  mergeBody: "Nếu máy này của người khác, hãy chọn Bỏ qua. Bỏ qua sẽ xóa tiến độ trên máy này và dùng tiến độ của tài khoản.",
  merge: "Gộp",
  skip: "Bỏ qua",
  replaceTitle: "Máy này còn tiến độ của tài khoản khác",
  replaceBody: "Một phần chưa được gửi lên tài khoản đó và sẽ mất nếu bạn thay. Muốn giữ, hãy đăng xuất và để người đó đăng nhập lại.",
  replace: "Thay bằng tiến độ của tôi",
  replaceLogout: "Đăng xuất",
  outdated: "Trang có bản mới. Tải lại để tiếp tục lưu tiến độ.",
  reload: "Tải lại",

  logoutNote: "Đăng xuất sẽ xóa tiến độ trên máy này. Bản đã lưu trong tài khoản vẫn còn.",
  logoutLost: "Còn tiến độ chưa gửi được lên tài khoản. Đăng xuất bây giờ thì phần đó sẽ mất.",
  logoutStay: "Ở lại",
  logoutAnyway: "Vẫn đăng xuất",
};

export const PASSWORD_PROBLEMS: Record<PasswordProblem, string> = {
  short: "Mật khẩu cần ít nhất 8 ký tự.",
  long: "Mật khẩu dài quá 128 ký tự.",
  common: "Mật khẩu này quá dễ đoán. Hãy chọn mật khẩu khác.",
  same: "Mật khẩu không được trùng tên đăng nhập.",
};

export const FIELD_ERRORS = {
  username: "Tên đăng nhập cần 3–20 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch dưới.",
  usernameReserved: "Tên này không dùng được. Hãy chọn tên khác.",
  nickname: "Biệt danh cần 2–20 ký tự, không có từ tục, không gây nhầm với quản trị viên.",
  code: "Mã khôi phục gồm 16 ký tự. Hãy kiểm tra lại.",
  name: "Tên dài quá 50 ký tự.",
  confirm: "Hãy đánh dấu ô này để xác nhận.",
  required: "Hãy điền ô này.",
} as const;

export const CALL_ERRORS: Record<CallError, string> = {
  network: "Chưa kết nối được. Kiểm tra mạng rồi thử lại.",
  unavailable: "Hệ thống tài khoản đang tạm nghỉ. Bạn thử lại sau nhé.",
  internal: "Có lỗi xảy ra. Bạn thử lại sau nhé.",
  rate_limited: "Bạn thử hơi nhanh. Đợi một phút rồi thử lại.",
  captcha: "Chưa xác minh được bạn không phải robot. Hãy thử lại.",
  username_taken: "Tên đăng nhập này đã có người dùng. Hãy chọn tên khác.",
  bad_credentials: "Thông tin chưa đúng. Hãy kiểm tra lại.",
  locked: "Bạn đã nhập sai nhiều lần. Đợi 15 phút rồi thử lại.",
  unauthorized: "Phiên đăng nhập đã hết. Hãy đăng nhập lại.",
  // Lỗi do trang gửi sai: người dùng chỉ cần tải lại để lấy bản mới
  bad_request: "Trang có thể đã cũ. Hãy tải lại trang rồi thử lại.",
  origin: "Trang này không dùng được tài khoản. Hãy mở lu-jp.pages.dev.",
  not_found: "Trang có thể đã cũ. Hãy tải lại trang rồi thử lại.",
  method: "Trang có thể đã cũ. Hãy tải lại trang rồi thử lại.",
  too_big: "Dữ liệu gửi đi quá lớn.",
  conflict: "Dữ liệu vừa đổi ở máy khác. Hãy thử lại.",
  client_outdated: "Trang có thể đã cũ. Hãy tải lại trang rồi thử lại.",
};

export const LOGIN_FAILED = "Tên đăng nhập hoặc mật khẩu chưa đúng.";
export const RECOVER_FAILED = "Tên đăng nhập hoặc mã khôi phục chưa đúng.";
export const PASSWORD_FAILED = "Mật khẩu hiện tại chưa đúng.";
export const NO_STORAGE = "Trình duyệt đang chặn lưu dữ liệu nên không giữ được đăng nhập. Hãy tắt chế độ ẩn danh hoặc dùng trình duyệt khác.";
