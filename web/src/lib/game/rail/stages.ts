// Tuyến, chế độ và màn của game Bẻ ghi đường ray (plan/be-ghi-duong-ray, bảng "Tuyến và màn" ở README). Màn xếp theo
// nhóm thể; `lesson` = bài học thể muộn nhất của màn = giới hạn từ mặc định và thấp nhất (conjItems lọc cả từ lẫn thể
// theo bài, thấp hơn thì màn thiếu câu).
import { type ConjGroupId, CONJ_GROUPS, type ConjKindSlug } from "../../quiz/conjugation.ts";

export type RailGroup = ConjGroupId;
export const RAIL_GROUPS: readonly RailGroup[] = CONJ_GROUPS;

export type RailMode = "chia" | "nhan" | "nhom";
export interface RailModeDef {
  id: RailMode;
  label: string;
  /** Loại câu của quiz chia thể (CONJ_KINDS) — ID câu giữ nguyên để dùng chung jp:quiz:wrong. */
  quiz: ConjKindSlug;
}
export const RAIL_MODES: readonly RailModeDef[] = [
  { id: "chia", label: "Chia thể", quiz: "chia" },
  { id: "nhan", label: "Nhận thể", quiz: "the" },
  { id: "nhom", label: "Phân nhóm", quiz: "nhom" },
];

export type RailBook = "minna" | "n3";
export interface RailStage {
  id: string;
  label: string;
  /** Thể được hỏi; rỗng ở chế độ Phân nhóm. */
  forms: readonly string[];
  lesson: number;
  /** Vốn từ cố định theo màn (Phân nhóm) → không cho chọn sách / bài. */
  book?: RailBook;
}

export const MAX_LESSON = 50;

const withAll = (stages: readonly RailStage[]): RailStage[] => [
  ...stages,
  { id: "tong-hop", label: "Tổng hợp", forms: stages.flatMap((s) => s.forms), lesson: MAX_LESSON },
];

// `id` là một phần khóa lưu sao (jp:game:rail) — đổi nhãn thoải mái, không đổi id (vd y-dinh giữ nguyên dù nhãn là "Ý chí").
const FORM_STAGES: Record<RailGroup, readonly RailStage[]> = {
  verb: withAll([
    { id: "lich-su", label: "Lịch sự, mong muốn", forms: ["masen", "mashita", "masendeshita", "mashou", "tai"], lesson: 13 },
    { id: "te", label: "Thể て", forms: ["te"], lesson: 14 },
    { id: "nai", label: "Phủ định", forms: ["nai", "nakatta"], lesson: 20 },
    { id: "tu-dien-ta", label: "Từ điển, quá khứ", forms: ["dict", "ta"], lesson: 19 },
    { id: "kha-nang", label: "Khả năng", forms: ["potential"], lesson: 27 },
    { id: "y-dinh", label: "Ý chí", forms: ["volitional"], lesson: 31 },
    { id: "menh-lenh", label: "Mệnh lệnh, cấm chỉ", forms: ["imperative", "prohibitive"], lesson: 33 },
    { id: "dieu-kien", label: "Điều kiện たら, ば", forms: ["tara", "ba"], lesson: 35 },
    { id: "bi-dong", label: "Bị động", forms: ["passive"], lesson: 37 },
    // bị sai khiến: ngoài giáo trình, quiz chỉ hỏi khi đã học tới bài 50
    { id: "sai-khien", label: "Sai khiến, bị sai khiến", forms: ["causative", "causative_passive"], lesson: 50 },
  ]),
  "adj-i": withAll([
    { id: "lich-su", label: "Lịch sự", forms: ["desu", "neg_polite", "past_polite", "past_neg_polite"], lesson: 12 },
    // không có "plain": trùng với đề (悪い → 悪い)
    { id: "thuong", label: "Thể thường", forms: ["neg", "past", "past_neg"], lesson: 20 },
    { id: "noi", label: "て, trạng từ, ば", forms: ["te", "adverb", "ba"], lesson: 35 },
  ]),
  "adj-na": withAll([
    { id: "lich-su", label: "Lịch sự", forms: ["desu", "neg_polite", "past_polite", "past_neg_polite", "attributive"], lesson: 12 },
    { id: "thuong", label: "Thể thường", forms: ["da", "neg", "past", "past_neg"], lesson: 20 },
    { id: "noi", label: "て, trạng từ, なら", forms: ["te", "adverb", "nara"], lesson: 35 },
  ]),
};

const GROUP_STAGES: readonly RailStage[] = [
  { id: "nhom-14", label: "Từ tới bài 14", forms: [], lesson: 14, book: "minna" },
  { id: "nhom-25", label: "Từ tới bài 25", forms: [], lesson: 25, book: "minna" },
  { id: "nhom-50", label: "Từ tới bài 50", forms: [], lesson: 50, book: "minna" },
  { id: "nhom-n3", label: "Từ N3", forms: [], lesson: 50, book: "n3" },
];

/** Chế độ dùng được với nhóm từ (Phân nhóm: chỉ động từ). */
export const modesOf = (group: RailGroup): readonly RailModeDef[] => RAIL_MODES.filter((m) => m.id !== "nhom" || group === "verb");

/** Các màn theo thứ tự; nhóm từ không có chế độ đó → rỗng. */
export function stagesOf(group: RailGroup, mode: RailMode): readonly RailStage[] {
  if (mode !== "nhom") return FORM_STAGES[group];
  return group === "verb" ? GROUP_STAGES : [];
}

/** Màn riêng có thể này (không tính Tổng hợp); null = game không hỏi thể đó (thể ます, thể thường của tính từ い). */
export const stageOfForm = (group: RailGroup, form: string): RailStage | null =>
  FORM_STAGES[group].find((s) => s.id !== "tong-hop" && s.forms.includes(form)) ?? null;

/** Giới hạn bài thật sự dùng: không thấp hơn bài của màn, không quá bài 50. */
export const clampLesson = (stage: RailStage, upTo: number | undefined): number =>
  Math.min(MAX_LESSON, Math.max(stage.lesson, upTo !== undefined && Number.isFinite(upTo) ? Math.floor(upTo) : 0));
