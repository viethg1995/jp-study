// Luyện dịch — kiểu dữ liệu trả về từ máy chấm (Cloudflare Worker, thư mục worker/).
// ĐỒNG BỘ với worker/src/result.ts (gradeResult) và mã lỗi ở worker/src/index.ts.
import type { Dict } from "../i18n/vi";

export type ErrorType = "particle" | "conjugation" | "vocabulary" | "word_order" | "politeness" | "meaning" | "spelling" | "other";
export type Verdict = "correct" | "minor" | "wrong" | "missing";

export interface GradeResult {
  overall: "good" | "minor" | "wrong";
  summary_vi: string;
  sentences: {
    index: number;
    learner: string;
    verdict: Verdict;
    corrected: string;
    errors: { type: ErrorType; excerpt: string; explanation_vi: string }[];
  }[];
}

export type GradeResponse =
  | { ok: true; result: GradeResult; provider: string; cached: boolean }
  | { ok: false; error: string; message_vi: string };

/** Chuỗi cho script trình duyệt — trang nhúng vào JSON #t-data. */
export type ClientText = Dict["translation"]["client"];

/** Máy chấm trả mã lỗi, web hiện câu theo ngôn ngữ trang; mã lạ (worker mới hơn web) → câu "quá tải". */
export const gradeError = (code: string, text: ClientText): string =>
  code in text.errors ? text.errors[code as keyof ClientText["errors"]] : text.errors.unavailable;

export const MAX_ANSWER_CHARS = 1000; // khớp MAX_ANSWER_CHARS trong worker/wrangler.jsonc

export function exercisePath(id: string): string {
  return `dich/${id}/`;
}

// ---------------------------------------------------------------- Đoạn văn (p-nX-NNN)

/** Chiều dịch đoạn văn ("vi" = ngôn ngữ của trang, trên trang tiếng Anh là tiếng Anh) — khớp DIRECTIONS ở worker/src/exercises.ts. */
export type Direction = "ja-vi" | "vi-ja";
export const DIRECTIONS: readonly Direction[] = ["ja-vi", "vi-ja"];
export const DEFAULT_DIRECTION: Direction = "ja-vi"; // giống bài đọc hiểu

export type PassageLevel = "n5" | "n4" | "n3";
export const PASSAGE_LEVELS: readonly PassageLevel[] = ["n5", "n4", "n3"];
export const LEVEL_LABELS: Record<PassageLevel, string> = { n5: "N5", n4: "N4", n3: "N3" };

export type PassageGenre = "letter" | "diary" | "notice" | "essay" | "dialogue" | "email";

export function passagePath(id: string): string {
  return `dich/doan/${id}/`;
}

/** Đọc ?chieu=… — giá trị lạ hoặc thiếu → mặc định. */
export function parseDirection(value: string | null): Direction {
  return DIRECTIONS.includes(value as Direction) ? (value as Direction) : DEFAULT_DIRECTION;
}

