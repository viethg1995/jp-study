// Trình phát audio dùng chung cho mọi nút 🔊 (plan/audio-tu-vung Q3) — chạy trên trình duyệt.
// Một <audio> duy nhất: bấm nút khác thì dừng âm cũ. File lỗi / không có → Web Speech (giọng ja của máy).
import { pickJaVoice } from "./audio.ts";

let audio: HTMLAudioElement | null = null;
let playingBtn: HTMLElement | null = null;

const setPlaying = (btn: HTMLElement | null): void => {
  playingBtn?.classList.remove("is-playing");
  playingBtn = btn;
  btn?.classList.add("is-playing");
};

const synth = (): SpeechSynthesis | null => ("speechSynthesis" in window ? window.speechSynthesis : null);

/** Giọng ja của máy (danh sách giọng có thể tải chậm → gọi lại khi `voiceschanged`). */
export function jaVoice(): SpeechSynthesisVoice | null {
  const s = synth();
  return s ? pickJaVoice(s.getVoices()) : null;
}

export function stop(): void {
  audio?.pause();
  synth()?.cancel();
  setPlaying(null);
}

function speak(text: string, btn: HTMLElement): void {
  const s = synth();
  const voice = jaVoice();
  if (!s || !voice || !text) {
    setPlaying(null);
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.9;
  u.onend = u.onerror = () => {
    if (playingBtn === btn) setPlaying(null);
  };
  setPlaying(btn);
  s.speak(u);
}

/** Phát file `src`; không có src hoặc tải lỗi → đọc `text` bằng Web Speech. */
export function play(src: string | null, text: string, btn: HTMLElement): void {
  stop();
  if (!src) {
    speak(text, btn);
    return;
  }
  audio ??= new Audio();
  const a = audio;
  a.preload = "auto";
  a.onended = () => {
    if (playingBtn === btn) setPlaying(null);
  };
  a.onerror = () => {
    if (playingBtn === btn) speak(text, btn);
  };
  a.src = src;
  setPlaying(btn);
  a.play().catch((e: unknown) => {
    // AbortError: bị lệnh phát khác chen ngang; NotAllowedError: trình duyệt chặn tự phát (chưa tương tác) — không phải lỗi file
    if (e instanceof DOMException && (e.name === "AbortError" || e.name === "NotAllowedError")) {
      if (playingBtn === btn && e.name === "NotAllowedError") setPlaying(null);
      return;
    }
    if (playingBtn === btn) speak(text, btn);
  });
}
