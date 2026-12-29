// Sinh "lỗi đọc hay gặp" từ một cách đọc kana — làm đáp án nhiễu cho câu hỏi đọc (Q4-3, kiểu bẫy JLPT 漢字読み):
//   trường âm (せんせい → せんせ / せんせいい→…), っ (がっこう → がこう, じしょ → じっしょ),
//   âm nhỏ ゃゅょ (きょう → きよう), dấu đục (たいがく ← だいがく).
// Hàm thuần; nơi gọi tự loại mọi dạng trùng cách đọc đúng (validReadings).

const VOWEL: Record<string, "a" | "i" | "u" | "e" | "o"> = {};
const ROWS: [string, "a" | "i" | "u" | "e" | "o"][] = [
  ["あかさたなはまやらわがざだばぱゃ", "a"],
  ["いきしちにひみりぎじぢびぴ", "i"],
  ["うくすつぬふむゆるぐずづぶぷゅ", "u"],
  ["えけせてねへめれげぜでべぺ", "e"],
  ["おこそとのほもよろをごぞどぼぽょ", "o"],
];
for (const [chars, v] of ROWS) for (const ch of chars) VOWEL[ch] = v;

// Đục / bán đục: mỗi chữ → các dạng đổi được
const VOICE_PAIRS: [string, string][] = [
  ["かきくけこ", "がぎぐげご"],
  ["さしすせそ", "ざじずぜぞ"],
  ["たちつてと", "だぢづでど"],
  ["はひふへほ", "ばびぶべぼ"],
  ["はひふへほ", "ぱぴぷぺぽ"],
  ["ばびぶべぼ", "ぱぴぷぺぽ"],
];
const VOICE: Record<string, string[]> = {};
for (const [a, b] of VOICE_PAIRS) {
  [...a].forEach((x, i) => {
    const y = b[i]!;
    (VOICE[x] ??= []).push(y);
    (VOICE[y] ??= []).push(x);
  });
}
const SMALL_TO_BIG: Record<string, string> = { ゃ: "や", ゅ: "ゆ", ょ: "よ" };
const BIG_TO_SMALL: Record<string, string> = { や: "ゃ", ゆ: "ゅ", よ: "ょ" };
const SOKUON_BEFORE = /[かきくけこさしすせそたちつてとぱぴぷぺぽ]/;
const SMALL = /[ゃゅょぁぃぅぇぉっ]/;

const at = (s: string[], i: number): string => s[i] ?? "";
const join = (s: string[]): string => s.join("");

/** Bỏ trường âm: こう→こ, ゆう→ゆ, せい→せ, ああ/いい/うう… → một âm. */
function shorten(s: string[]): string[] {
  const out: string[] = [];
  for (let i = 1; i < s.length; i++) {
    const v = VOWEL[at(s, i - 1)];
    const c = at(s, i);
    const long =
      (c === "う" && (v === "o" || v === "u")) ||
      (c === "い" && v === "e") ||
      (c === "あ" && v === "a") ||
      (c === "い" && v === "i") ||
      (c === "え" && v === "e") ||
      (c === "お" && v === "o") ||
      c === "ー";
    if (long) out.push(join([...s.slice(0, i), ...s.slice(i + 1)]));
  }
  return out;
}

const PURE_VOWEL = /[あいうえお]/;
const EXTENDER = { a: "あ", i: "い", u: "う", e: "い", o: "う" } as const;

/**
 * Thêm trường âm: o/u +う, e +い; a +あ, i +い chỉ trước さん (おばさん → おばあさん, おじさん → おじいさん).
 * Chỉ ở âm có phụ âm, không ở 2 âm cuối, không trước ん/っ/nguyên âm (tránh dạng vô lý せいんせい, いえい, よせいる).
 */
function lengthen(s: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length - 2; i++) {
    const c = at(s, i);
    const v = VOWEL[c];
    const next = at(s, i + 1);
    if (!v || PURE_VOWEL.test(c) || SMALL.test(next) || next === "ん" || next === "っ" || PURE_VOWEL.test(next)) continue;
    // a/i kéo dài chỉ hay nhầm ở cặp おばさん/おばあさん, おじさん/おじいさん → chỉ ngay trước さん
    if ((v === "a" || v === "i") && !(next === "さ" && at(s, i + 2) === "ん")) continue;
    out.push(join([...s.slice(0, i + 1), EXTENDER[v], ...s.slice(i + 1)]));
  }
  return out;
}

/** Bỏ っ / thêm っ trước âm k, s, t, p (không đứng đầu, không sau ん/っ/nguyên âm; từ đã có っ thì không thêm). */
function sokuon(s: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) if (at(s, i) === "っ") out.push(join([...s.slice(0, i), ...s.slice(i + 1)]));
  if (s.includes("っ")) return out;
  for (let i = 1; i < s.length; i++) {
    const prev = at(s, i - 1);
    if (!SOKUON_BEFORE.test(at(s, i)) || prev === "ん" || !VOWEL[prev] || PURE_VOWEL.test(prev)) continue;
    out.push(join([...s.slice(0, i), "っ", ...s.slice(i)]));
  }
  return out;
}

/** Âm ghép: きょ → きよ, và ngược lại きよ → きょ (sau âm hàng i). */
function yoon(s: string[]): string[] {
  const out: string[] = [];
  for (let i = 1; i < s.length; i++) {
    const c = at(s, i);
    const big = SMALL_TO_BIG[c];
    if (big) out.push(join([...s.slice(0, i), big, ...s.slice(i + 1)]));
    const small = BIG_TO_SMALL[c];
    if (small && VOWEL[at(s, i - 1)] === "i" && at(s, i - 1) !== "い") out.push(join([...s.slice(0, i), small, ...s.slice(i + 1)]));
  }
  return out;
}

/** Đổi đục / trong ở từng vị trí. */
function voicing(s: string[]): string[] {
  const out: string[] = [];
  s.forEach((c, i) => {
    for (const v of VOICE[c] ?? []) out.push(join([...s.slice(0, i), v, ...s.slice(i + 1)]));
  });
  return out;
}

const GENERATORS = [shorten, lengthen, sokuon, yoon, voicing];

/** Dạng kana hợp lệ về mặt chữ viết (không bắt đầu bằng chữ nhỏ/ん, không kết thúc bằng っ). */
function wellFormed(s: string): boolean {
  return s.length > 0 && !SMALL.test(s[0]!) && s[0] !== "ん" && !s.endsWith("っ");
}

/** Đuôi ngữ pháp giữ nguyên (lỗi ở たべまっす, いじょうでいす là vô lý — người học chỉ nhầm phần thân). */
const SUFFIXES = ["ませんでした", "ました", "ません", "ます", "です。", "です"];

/**
 * Các cách đọc sai hay gặp của `reading`, xen kẽ từng loại lỗi (để 3 nhiễu thường khác loại nhau),
 * đã loại mọi dạng có trong `valid` (gồm chính reading). Giữ tiền tố "～" (～じん → ～しん) và đuôi ます.
 */
export function misreadings(reading: string, valid: Iterable<string> = [], max = 8): string[] {
  const prefix = reading.startsWith("～") ? "～" : "";
  const body = reading.slice(prefix.length);
  const suffix = SUFFIXES.find((x) => body.endsWith(x) && body.length > x.length) ?? "";
  const core = [...body.slice(0, body.length - suffix.length)];
  const banned = new Set([reading, ...valid]);
  const lists = GENERATORS.map((g) => g(core).map((x) => prefix + x + suffix));
  const out: string[] = [];
  const seen = new Set<string>();
  for (let round = 0; out.length < max; round++) {
    let any = false;
    for (const list of lists) {
      const x = list[round];
      if (x === undefined) continue;
      any = true;
      if (seen.has(x) || banned.has(x) || !wellFormed(x.slice(prefix.length, x.length - suffix.length))) continue;
      seen.add(x);
      out.push(x);
      if (out.length >= max) break;
    }
    if (!any) break;
  }
  return out;
}

// ---------------------------------------------------------------- Khung kana của đề
// Đề có sẵn kana (弟さん, 乗ります, お母さん) → mọi lựa chọn phải giữ đúng phần kana đó, chỉ khác ở âm của chữ Hán;
// nếu không người học loại được ngay (おとうとざん) mà không cần biết cách đọc.

const LITERAL = /[ぁ-ゖァ-ヴー～？。]/u;

interface Frame {
  pattern: RegExp;
  /** Cụm chữ Hán theo thứ tự (持って行きます → 持, 行). */
  runs: string[];
  /** Kana ngay sau từng cụm (って, きます). */
  tails: string[];
}

function parseFrame(word: string): Frame | null {
  const parts = word.match(/[ぁ-ゖァ-ヴー～？。]+|[^ぁ-ゖァ-ヴー～？。]+/gu) ?? [];
  const isKana = (p: string | undefined): boolean => p !== undefined && LITERAL.test(p);
  if (!parts.some(isKana) || parts.every(isKana)) return null;
  const runs: string[] = [];
  const tails: string[] = [];
  parts.forEach((p, i) => {
    if (isKana(p)) return;
    runs.push(p);
    tails.push(isKana(parts[i + 1]) ? parts[i + 1]! : "");
  });
  return { pattern: new RegExp(`^${parts.map((p) => (isKana(p) ? p : "(.+)")).join("")}$`, "u"), runs, tails };
}

/** Khung của `word` khớp với `reading`; đề ghi nhiều cách viết ("暑い, 熱い") → lấy cách viết đầu tiên khớp. */
function frameOf(word: string, reading: string): Frame | null {
  for (const w of [word, ...word.split(/[,、]\s*/u)]) {
    const f = parseFrame(w);
    if (f?.pattern.test(reading)) return f;
  }
  return null;
}

/** Hàm kiểm một lựa chọn có giữ phần kana của đề không; null = đề không có kana (hoặc không ghép được với cách đọc). */
export function frameCheck(word: string, reading: string): ((x: string) => boolean) | null {
  const f = frameOf(word, reading);
  return f && ((x) => f.pattern.test(x));
}

export interface StemSource {
  run: string;
  stem: string;
  tail: string;
}

/** Âm của từng cụm chữ Hán trong các từ thật (借ります/かります → 借: か, đuôi ります) — nguồn cho borrowStems. */
export function stemSources(words: Iterable<{ word: string; kana: string }>): StemSource[] {
  const out = new Map<string, StemSource>();
  for (const { word, kana } of words) {
    const f = frameOf(word, kana);
    if (!f) continue;
    const m = f.pattern.exec(kana)!;
    f.runs.forEach((run, i) => {
      const s = { run, stem: m[i + 1]!, tail: f.tails[i]! };
      out.set(`${s.run}|${s.stem}|${s.tail}`, s);
    });
  }
  return [...out.values()];
}

/**
 * Bù nhiễu cho đề có kana: thay âm của một cụm chữ Hán bằng âm của cụm khác (乗ります → かります, とります).
 * Ưu tiên cụm cùng đuôi kana, cùng số chữ, cùng độ dài âm. `avoid`: âm khác của chính chữ đó (có thể cũng đúng).
 */
export function borrowStems(
  word: string,
  reading: string,
  sources: readonly StemSource[],
  banned: ReadonlySet<string>,
  max: number,
  avoid: ReadonlySet<string> = new Set(),
): string[] {
  const f = frameOf(word, reading);
  if (!f || max <= 0) return [];
  const stems = f.pattern.exec(reading)!.slice(1);
  const own = new Set([...avoid, ...sources.filter((s) => f.runs.includes(s.run)).map((s) => s.stem)]);
  const ranked: { x: string; score: number }[] = [];
  f.runs.forEach((run, i) => {
    const cur = stems[i]!;
    for (const s of sources) {
      const diff = Math.abs(s.stem.length - cur.length);
      if (diff > 1 || own.has(s.stem)) continue;
      const score = (s.tail === f.tails[i] ? 0 : s.tail[0] === f.tails[i]![0] ? 2 : 4) + diff * 3 + (s.run.length === run.length ? 0 : 3);
      // ghép lại từ đầu: cụm chữ → âm, kana giữ nguyên
      let n = 0;
      const x = f.pattern.source.slice(1, -1).replace(/\(\.\+\)/g, () => (n++ === i ? s.stem : stems[n - 1]!));
      ranked.push({ x, score });
    }
  });
  ranked.sort((a, b) => a.score - b.score);
  return [...new Set(ranked.map((r) => r.x))].filter((x) => x !== reading && !banned.has(x)).slice(0, max);
}

// ---------------------------------------------------------------- Cách đọc có thật
// 包みます: つつみます và くるみます đều là từ thật → くるみます không được làm nhiễu (chọn vào bị chấm sai oan).

const GODAN: Record<string, string> = {
  う: "わいうえお", く: "かきくけこ", ぐ: "がぎぐげご", す: "さしすせそ", つ: "たちつてと",
  ぬ: "なにぬねの", ぶ: "ばびぶべぼ", む: "まみむめも", る: "らりるれろ",
};

/** Kana sau chữ trên đề (みます) có phải một dạng chia của đuôi trong từ điển (む) không. */
function tailFits(okurigana: string, tail: string): boolean {
  if (tail.startsWith(okurigana)) return true;
  const last = okurigana.slice(-1);
  const head = okurigana.slice(0, -1);
  if (!tail.startsWith(head)) return false;
  const next = tail[head.length] ?? "";
  if (last === "い") return /[いくかけさみ]/u.test(next); // tính từ い: 高く, 高さ
  if (last === "る" && head && /[えけせてねへめれげぜでべぺいきしちにひみりぎじびぴ]$/u.test(head)) return true; // nhóm II: 止め(る) → 止めます
  return next !== "" && (GODAN[last]?.includes(next) ?? false);
}

/**
 * Các cách đọc khác cũng có thật của `word`, suy từ âm Kun có đuôi kana (KANJIDIC: "くる.む") của từng chữ đứng một mình
 * trước kana. Thà loại thừa vài nhiễu còn hơn chấm sai một cách đọc đúng. Bỏ âm "-づか.い" (chỉ dùng trong từ ghép).
 */
export function realReadings(word: string, reading: string, kunOf: (char: string) => readonly string[]): Set<string> {
  const out = new Set<string>();
  const f = frameOf(word, reading);
  if (!f) return out;
  const stems = f.pattern.exec(reading)!.slice(1);
  f.runs.forEach((run, i) => {
    if ([...run].length !== 1) return;
    for (const kun of kunOf(run)) {
      const [stem, okurigana] = kun.split(".");
      if (!stem || !okurigana || kun.startsWith("-") || !tailFits(okurigana.replace(/-$/, ""), f.tails[i]!)) continue;
      let n = 0;
      const x = f.pattern.source.slice(1, -1).replace(/\(\.\+\)/g, () => (n++ === i ? stem : stems[n - 1]!));
      if (x !== reading) out.add(x);
    }
  });
  return out;
}
