// Chọn hình gợi nhớ cho một chữ (data/kanji/pictures.json) — hàm thuần, chạy lúc build.
import type { KanjiComponent, KanjiPicture } from "./schemas.ts";

export interface PictureSet {
  /** Hình của chính chữ → "hình → chồng nét → chữ"; `scene` → chỉ hình + chữ. */
  own: KanjiPicture | null;
  /** Chữ ghép: hình từng thành phần ≥ 2 nét (`index` = vị trí trong `components`); rỗng nếu còn thành phần chưa có hình. */
  parts: { picture: KanjiPicture; index: number }[];
}

/** Hình của thành phần: tra theo dạng gốc (亻 → 人); 月 gốc 肉 là "thịt" nên không lấy hình mặt trăng; cảnh minh họa chỉ dùng cho chính chữ đó. */
export function pictureOf(c: Pick<KanjiComponent, "char" | "original">, pics: ReadonlyMap<string, KanjiPicture>): KanjiPicture | null {
  const picture = pics.get(c.original ?? c.char);
  return picture && !picture.scene ? picture : null;
}

export function picturesFor(char: string, components: readonly KanjiComponent[], pics: ReadonlyMap<string, KanjiPicture>): PictureSet {
  const own = pics.get(char) ?? null;
  if (own) return { own, parts: [] };
  const parts: PictureSet["parts"] = [];
  for (const [index, c] of components.entries()) {
    if (c.strokes.length < 2) continue; // 丶 丿 丨… không cần hình
    const picture = pictureOf(c, pics);
    if (!picture) return { own: null, parts: [] };
    parts.push({ picture, index });
  }
  return { own: null, parts };
}
