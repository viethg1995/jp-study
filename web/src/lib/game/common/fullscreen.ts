// Chế độ toàn trang dùng chung (tách từ ship/controller.ts — plan/be-ghi-duong-ray Q1): vào màn chơi → html.game-full,
// header trượt lên, menu trái thu lại, khung game phủ cả trang (styles/game-full.css + CSS riêng của từng game).
// Thêm một mục lịch sử: nút Back của trình duyệt = thoát về bố cục thường (onBack).

export const GAME_FULL = "game-full";

export interface Fullscreen {
  isFull(): boolean;
  enter(): void;
  /** `viaHistory` = đang thoát do nút Back (mục lịch sử đã mất) → không gọi history.back() nữa. */
  leave(viaHistory: boolean): void;
}

/** `extraClass`: class riêng của game gắn kèm trên <html> (Phi thuyền: "ship-full"). */
export function createFullscreen(onBack: () => void, extraClass?: string): Fullscreen {
  const html = document.documentElement;
  const classes = extraClass ? [GAME_FULL, extraClass] : [GAME_FULL];
  const isFull = (): boolean => html.classList.contains(GAME_FULL);
  window.addEventListener("popstate", () => {
    if (isFull()) onBack();
  });
  return {
    isFull,
    enter() {
      if (isFull()) return;
      html.classList.add(...classes);
      const navOpen = document.getElementById("nav-open");
      if (navOpen instanceof HTMLInputElement) navOpen.checked = false;
      history.pushState({ gameFull: 1 }, "", location.href);
      window.scrollTo(0, 0);
    },
    leave(viaHistory) {
      if (!isFull()) return;
      html.classList.remove(...classes);
      // bỏ mục lịch sử đã thêm (popstate sau đó thấy đã thoát → bỏ qua)
      if (!viaHistory && (history.state as { gameFull?: number } | null)?.gameFull) history.back();
    },
  };
}
