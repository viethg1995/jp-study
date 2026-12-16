// Danh sách id có file audio — đọc data/audio/manifest.json LÚC BUILD (chỉ import trong frontmatter .astro,
// không gửi xuống trình duyệt). Trang chỉ nhúng data-src cho nút có file; còn lại dùng Web Speech.
import raw from "../../../data/audio/manifest.json";
import { audioManifest } from "./schemas.ts";

const manifest = audioManifest.parse(raw);
const ids = new Set(manifest.items.map((i) => i.id));

export const audioCredit = `VOICEVOX:${manifest.voice.replace(/（.*$/, "")}`;

export function hasAudio(id: string): boolean {
  return ids.has(id);
}

/** Id từ dùng được cho quiz nghe: có file và cách đọc đã đối chiếu (bỏ `text-unchecked` — số, chữ Latin; bỏ `-p` — file nghe trọng âm). */
export function listenableIds(): Set<string> {
  return new Set(manifest.items.filter((i) => i.mode !== "text-unchecked" && !i.id.endsWith("-p")).map((i) => i.id));
}
