// Từ / chữ đã thuộc của bài flashcard đang mở (nút "Đã thuộc" ở chế độ Từng thẻ — từ vựng và Kanji).
// Lưu sessionStorage key jp:known (qua lib/storage.ts): {"v":1,"lesson":"vocabulary/n3/1","items":[id…]}.
// Chỉ nhớ MỘT bài: giữ khi tải lại trang (F5); mọi cách vào trang khác (link, Back, bài khác) → reset rỗng.
// File này chỉ có hàm thuần (unit test known.test.ts); đọc/ghi storage ở components/ui/card-deck.ts.

interface KnownData {
  v: 1;
  lesson: string;
  items: string[];
}

/** Danh sách id đã thuộc đang lưu, chỉ khi đúng bài `lesson`; JSON hỏng / bài khác → rỗng. */
export function parseKnown(raw: string | null, lesson: string): string[] {
  if (!raw) return [];
  try {
    const d = JSON.parse(raw) as Partial<KnownData> | null;
    if (!d || d.v !== 1 || d.lesson !== lesson || !Array.isArray(d.items)) return [];
    return d.items.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

/** Chuỗi JSON để lưu; id sắp theo thứ tự `order` (thứ tự trong bài) cho ổn định. */
export function serializeKnown(lesson: string, known: ReadonlySet<string>, order: readonly string[]): string {
  const data: KnownData = { v: 1, lesson, items: order.filter((id) => known.has(id)) };
  return JSON.stringify(data);
}

/**
 * Có giữ danh sách đã lưu khi trang vừa mở không: chỉ khi tải lại trang.
 * `navType` = PerformanceNavigationTiming.type: "navigate" | "reload" | "back_forward" | "prerender".
 */
export function keepOnLoad(navType: string | undefined): boolean {
  return navType === "reload";
}

/** Id chưa thuộc, giữ nguyên thứ tự của `ids`. */
export function unknownIds(ids: readonly string[], known: ReadonlySet<string>): string[] {
  return ids.filter((id) => !known.has(id));
}

/**
 * Thẻ kế tiếp sau khi thẻ `cur` vừa bị bỏ khỏi danh sách đang học (`before` → `after`):
 * thẻ đứng ngay sau `cur` trong `before` mà còn trong `after` (quay vòng); `after` rỗng → null.
 */
export function nextAfterRemoval(before: readonly string[], after: readonly string[], cur: string): string | null {
  if (after.length === 0) return null;
  const keep = new Set(after);
  const i = before.indexOf(cur);
  for (let k = 1; k <= before.length; k++) {
    const id = before[(i + k + before.length) % before.length];
    if (id !== undefined && keep.has(id)) return id;
  }
  return after[0] ?? null;
}
