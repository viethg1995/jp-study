// Tâm trạng khách theo thời gian kiên nhẫn còn lại (plan/cua-hang-dem-v2 Q4). Hàm thuần.
export type Mood = "happy" | "neutral" | "angry";

/** > 60% → vui · 25–60% → bình thường · < 25% → bực. Không giới hạn thời gian → luôn vui. */
export function moodOf(remainingMs: number, patienceMs: number | null): Mood {
  if (patienceMs === null || patienceMs <= 0) return "happy";
  const r = remainingMs / patienceMs;
  if (r > 0.6) return "happy";
  if (r >= 0.25) return "neutral";
  return "angry";
}

export const MOOD_EMOJI: Record<Mood, string> = { happy: "🙂", neutral: "😐", angry: "😠" };
