// Parse cú pháp ruby của câu ví dụ — phải khớp với pipeline/jp_pipeline/transform/examples.py
//   {漢字|かな}  chữ có furigana
//   [[…]]        từ đang học (đúng 1 lần)
export interface RubySegment {
  text: string;
  reading: string | null;
  target: boolean;
}

const TOKEN = /\[\[|\]\]|\{([^{}|]+)\|([^{}|]+)\}|([^[\]{}]+)/g;

export function parseRuby(ruby: string): RubySegment[] {
  const out: RubySegment[] = [];
  let inTarget = false;
  for (const m of ruby.matchAll(TOKEN)) {
    const tok = m[0];
    if (tok === "[[") inTarget = true;
    else if (tok === "]]") inTarget = false;
    else if (m[1] !== undefined && m[2] !== undefined) out.push({ text: m[1], reading: m[2], target: inTarget });
    else out.push({ text: tok, reading: null, target: inTarget });
  }
  return out;
}

export interface RubyGroup {
  target: boolean;
  segs: RubySegment[];
  /** Trợ từ tách riêng bởi splitParticle. */
  particle?: true;
}
/** Gộp các segment liên tiếp cùng trạng thái target để bọc [[…]] trong một thẻ. */
export function groupByTarget(segs: RubySegment[]): RubyGroup[] {
  const groups: RubyGroup[] = [];
  for (const s of segs) {
    const last = groups.at(-1);
    if (last && last.target === s.target) last.segs.push(s);
    else groups.push({ target: s.target, segs: [s] });
  }
  return groups;
}

/**
 * Tách ký tự cuối của câu (thường là "。") để giữ nút đặt sau câu dính vào chữ, không rớt xuống dòng riêng.
 * Câu kết thúc bằng chữ có furigana hoặc từ đang học → tail rỗng, câu giữ nguyên.
 */
export function splitTail(groups: RubyGroup[]): { groups: RubyGroup[]; tail: string } {
  const g = groups.at(-1);
  const seg = g?.segs.at(-1);
  if (!g || !seg || g.target || g.particle || seg.reading !== null) return { groups, tail: "" };
  const chars = [...seg.text];
  const tail = chars.pop()!;
  const segs = [...g.segs.slice(0, -1), ...(chars.length > 0 ? [{ ...seg, text: chars.join("") }] : [])];
  return { groups: [...groups.slice(0, -1), ...(segs.length > 0 ? [{ ...g, segs }] : [])], tail };
}

/** Tách trợ từ đứng ngay trước từ đang học thành nhóm riêng để làm nổi: ドアが[[閉まります]] → ドア · が · 閉まります. */
export function splitParticle(groups: RubyGroup[], particles: readonly string[]): RubyGroup[] {
  return groups.flatMap((g, i) => {
    const last = g.segs.at(-1);
    const particle = particles.find((p) => last?.reading === null && last.text.endsWith(p));
    if (g.target || !groups[i + 1]?.target || !last || particle === undefined) return [g];
    const text = last.text.slice(0, -particle.length);
    const before = [...g.segs.slice(0, -1), ...(text ? [{ ...last, text }] : [])];
    const own: RubyGroup = { target: false, segs: [{ ...last, text: particle }], particle: true };
    return before.length > 0 ? [{ ...g, segs: before }, own] : [own];
  });
}
