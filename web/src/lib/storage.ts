// Mọi truy cập localStorage đi qua file này (CLAUDE.md luật 7, gate check:storage).
// Key phải có tiền tố jp: và đăng ký trong bảng ở .claude/rules/web.md.
// localStorage có thể bị chặn (chế độ riêng tư, iframe) → mọi thao tác bọc try/catch, lỗi thì bỏ qua.

export const KEYS = {
  quizWrong: "jp:quiz:wrong", // câu quiz hay sai (Q10): JSON lib/quiz/wrong.ts
  known: "jp:known", // sessionStorage — từ đã thuộc của bài từ vựng đang mở: JSON lib/known.ts
  fontScale: "jp:font-scale", // cỡ chữ toàn site: "s" | "m" | "l" (lib/font-scale.ts, plan/co-chu)
  gameShop: "jp:game:shop", // tiến độ game Cửa hàng 数え: JSON lib/game/shop/progress.ts (plan/cua-hang-dem Q6)
  gameShip: "jp:game:ship", // tiến độ game Phi thuyền chữ: JSON lib/game/ship/progress.ts (plan/phi-thuyen-chu Q6)
  gameShipKanji: "jp:game:ship-kanji", // tiến độ game Phi thuyền Kanji: cùng dạng jp:game:ship (plan/phi-thuyen-kanji Q4)
  gameRail: "jp:game:rail", // tiến độ game Bẻ ghi đường ray: JSON lib/game/rail/progress.ts (plan/be-ghi-duong-ray Q3)
  lastLesson: "jp:last-lesson", // bài từ vựng mở gần nhất → "Học tiếp" ở trang chủ: "vocabulary/12" (lib/last-lesson.ts)
  audioAuto: "jp:audio:auto", // tự đọc từ khi sang thẻ (flashcard Từng thẻ): "1" | "0" (lib/audio-auto.ts, plan/audio-tu-vung Q4)
  pitchShow: "jp:pitch:show", // hiện trọng âm trên thẻ từ: "1" | "0", thiếu → bật (lib/pitch-toggle.ts, plan/trong-am Q3)
  pairsLearned: "jp:pairs:learned", // cặp từ đã nhớ: JSON lib/pair-learned.ts (plan/cap-tu)
  auth: "jp:auth", // đăng nhập: JSON lib/auth.ts (plan/tai-khoan Q2)
  sync: "jp:sync", // đồng bộ tiến độ: JSON lib/sync/engine.ts (plan/tai-khoan Q4)
  inviteClosed: "jp:invite:closed", // đã đóng dòng mời tạo tài khoản: "1" (components/account/Invite.astro, plan/tai-khoan Q5)
  theme: "jp:theme", // giao diện: "system" | "light" | "dark" (lib/theme.ts, plan/che-do-toi)
} as const;

/** Script chạy inline trong <head> (Base.astro) TRƯỚC lần vẽ đầu tiên: gắn <html data-fs> từ jp:font-scale → không nháy chữ.
 *  Viết thành chuỗi ở đây vì script inline không import được module và chỉ file này được dùng localStorage (gate E1).
 *  Key viết thẳng (gate E2/E3 đọc được); test font-scale.test.ts giữ nó khớp KEYS.fontScale. */
export const FONT_SCALE_BOOT =
  "try{var v=localStorage.getItem('jp:font-scale');if(v==='m'||v==='l')document.documentElement.dataset.fs=v}catch(e){}";

/** Script chạy inline trong <head> (Base.astro) TRƯỚC lần vẽ đầu tiên: gắn <html data-theme="dark"> theo jp:theme
 *  ("dark", hoặc "system"/thiếu/lạ + hệ điều hành đang tối) → không nháy trắng (plan/che-do-toi). Cùng lý do với
 *  FONT_SCALE_BOOT. matchMedia nằm ngoài try → storage bị chặn vẫn theo hệ thống. Trang có data-theme-lock luôn sáng.
 *  Test theme.test.ts giữ key khớp KEYS.theme và logic khớp effectiveTheme. */
export const THEME_BOOT =
  "(function(){var d=document.documentElement,v=null;if(d.dataset.themeLock)return;try{v=localStorage.getItem('jp:theme')}catch(e){}if(v==='dark'||(v!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))d.dataset.theme='dark'})()";

/** Thử ghi/xóa một key tạm: false khi bị chặn (chế độ riêng tư chặn hẳn, iframe…) → tính năng cần lưu thì ẩn đi. */
export function storageAvailable(): boolean {
  try {
    localStorage.setItem("jp:probe", "1");
    localStorage.removeItem("jp:probe");
    return true;
  } catch {
    return false;
  }
}

export function readString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

let onWrite: ((key: string) => void) | null = null;
/** Đồng bộ (lib/sync/client.ts) đăng ký để biết tab này vừa ghi gì. */
export const watchWrites = (fn: (key: string) => void): void => void (onWrite = fn);

export function writeString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    return; // bị chặn → bỏ qua, chỉ mất ghi nhớ
  }
  onWrite?.(key);
}

/** Như writeString nhưng báo kết quả: false = không ghi được (đầy, bị chặn). Dùng khi người dùng cần biết. */
export function tryWriteString(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* bị chặn → không có gì để xóa */
  }
}

// sessionStorage: sống theo tab (mất khi đóng tab), dùng cho trạng thái tạm của một trang (vd từ đã thuộc).
export function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSession(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* bị chặn → bỏ qua, tính năng vẫn chạy trong bộ nhớ của trang */
  }
}
