// Câu chào ở trang chủ — mỗi lần vào trang hiện ngẫu nhiên một cặp (không JS: hiện cặp đầu).
// jp dùng cú pháp ruby {漢字|かな} như câu ví dụ; chỉ dùng từ vựng / ngữ pháp N5–N4.

import type { Locale } from "../i18n/locales";

interface QuoteText {
  slogan?: string; // khẩu hiệu (không có → chỉ hiện câu Nhật + nghĩa)
  meaning: string; // nghĩa câu tiếng Nhật
}

export interface Quote extends Record<Locale, QuoteText> {
  jp: string; // câu tiếng Nhật (ruby)
}

export const QUOTES: Quote[] = [
  {
    jp: "{日本|にほん}へ{行|い}きたい。{将来|しょうらい}はお{金持|かねも}ちになりたい。",
    vi: { meaning: "Tôi muốn đi Nhật. Sau này tôi muốn giàu có." },
    en: { meaning: "I want to go to Japan. I want to be rich someday." },
  },
  {
    jp: "{暇|ひま}でも{忙|いそが}しくても、{勉強|べんきょう}しなければなりません。",
    vi: { slogan: "Rảnh thì học, không rảnh thì cũng phải học", meaning: "Dù rảnh hay bận cũng phải học." },
    en: { slogan: "Study when you are free; study when you are not", meaning: "Free or busy, you have to study." },
  },
  {
    jp: "{毎日|まいにち}{少|すこ}しずつ{頑張|がんば}りましょう。",
    vi: { slogan: "Mỗi ngày một chút, rồi sẽ thành thạo", meaning: "Mỗi ngày cố gắng một chút nhé." },
    en: { slogan: "A little every day and you will master it", meaning: "Let's do a little every day." },
  },
  {
    jp: "{一緒|いっしょ}に{日本語|にほんご}を{勉強|べんきょう}しましょう！",
    vi: { slogan: "Học hôm nay, nói được ngày mai", meaning: "Cùng học tiếng Nhật nào!" },
    en: { slogan: "Study today, speak tomorrow", meaning: "Let's study Japanese together!" },
  },
  {
    jp: "{継続|けいぞく}は{力|ちから}なり。",
    vi: { slogan: "Chậm mà chắc", meaning: "Kiên trì là sức mạnh." },
    en: { slogan: "Slow but sure", meaning: "Persistence is power." },
  },
  {
    jp: "{間違|まちが}えても{大丈夫|だいじょうぶ}です。",
    vi: { slogan: "Sai thì sửa, đừng sợ sai", meaning: "Sai cũng không sao đâu." },
    en: { slogan: "Fix mistakes, don't fear them", meaning: "It's okay to make mistakes." },
  },
  {
    jp: "{今日|きょう}も{新|あたら}しい{言葉|ことば}を{覚|おぼ}えましょう。",
    vi: { slogan: "Hôm nay đã học từ mới chưa?", meaning: "Hôm nay cũng nhớ thêm từ mới nhé." },
    en: { slogan: "Learned a new word today?", meaning: "Let's learn new words today too." },
  },
  {
    jp: "{一日|いちにち}に{一|ひと}つ{漢字|かんじ}を{覚|おぼ}えましょう。",
    vi: { slogan: "Mỗi ngày một chữ Hán", meaning: "Mỗi ngày nhớ một chữ Hán nhé." },
    en: { slogan: "One kanji a day", meaning: "Let's learn one kanji a day." },
  },
  {
    jp: "{夢|ゆめ}のために{今日|きょう}も{勉強|べんきょう}します。",
    vi: { slogan: "Ước mơ cần hành động", meaning: "Hôm nay tôi cũng học vì ước mơ." },
    en: { slogan: "Dreams need action", meaning: "I'm studying today too, for my dream." },
  },
];
