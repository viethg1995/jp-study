// 3 công tắc âm thanh riêng Nhạc nền / Hiệu ứng / Đọc từ (tách từ ship/controller.ts — plan/be-ghi-duong-ray Q1).
// Mọi ô input[data-audio="music|sfx|speak"] trong `root` (thiết lập + màn tạm dừng) luôn đồng bộ; nút 🔊 trên HUD
// hiện trạng thái tắt hết. Lưu trữ do game lo (`get` / `set`).
import type { GameText } from "../text.ts";
import { setMusicEnabled } from "./music.ts";
import { setSoundEnabled } from "./sfx.ts";

export interface AudioFlags {
  music: boolean;
  sfx: boolean;
  speakHit: boolean;
}
const FIELD = { music: "music", sfx: "sfx", speak: "speakHit" } as const;
type AudioPart = keyof typeof FIELD;

export interface AudioSettingsOptions {
  root: ParentNode;
  /** Nút âm thanh trên HUD: class is-muted + aria-label khi tắt cả ba. */
  button: HTMLElement;
  text: Pick<GameText, "sound" | "soundOff">;
  get: () => AudioFlags;
  /** Ghi nhận + lưu phần vừa đổi. */
  set: (patch: Partial<AudioFlags>) => void;
  /** Vừa tắt "Đọc từ" → dừng tiếng đang đọc. */
  onSpeakOff: () => void;
}

/** Gắn công tắc và áp dụng trạng thái đã lưu ngay. */
export function mountAudioSettings(o: AudioSettingsOptions): void {
  const inputs = [...o.root.querySelectorAll<HTMLInputElement>("input[data-audio]")];
  const apply = (): void => {
    const f = o.get();
    for (const i of inputs) i.checked = f[FIELD[i.dataset.audio as AudioPart]];
    setMusicEnabled(f.music);
    setSoundEnabled(f.sfx);
    const muted = !f.music && !f.sfx && !f.speakHit;
    o.button.classList.toggle("is-muted", muted);
    o.button.setAttribute("aria-label", muted ? o.text.soundOff : o.text.sound);
  };
  for (const i of inputs)
    i.addEventListener("change", () => {
      const k = i.dataset.audio as AudioPart;
      if (k === "speak" && !i.checked) o.onSpeakOff();
      o.set({ [FIELD[k]]: i.checked });
      apply();
    });
  apply();
}
