// Công tắc "Trọng âm" ở flashcard từ vựng (plan/trong-am Q3): ghi nhớ bằng jp:pitch:show qua storage.ts, mặc định bật.
import { KEYS, readString, writeString } from "./storage.ts";

export const getPitchShow = (): boolean => readString(KEYS.pitchShow) !== "0";
export const setPitchShow = (on: boolean): void => writeString(KEYS.pitchShow, on ? "1" : "0");
