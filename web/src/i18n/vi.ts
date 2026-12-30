// Từ điển giao diện tiếng Việt — bản gốc: kiểu Dict suy từ đây, ngôn ngữ khác thiếu khóa thì lỗi type (D6).
// Chuỗi có tham số viết thành hàm, không ghép câu từ nhiều mảnh. Q3 chuyển dần chuỗi trong trang vào đây.

export const vi = {
  ogLocale: "vi_VN",
  layout: {
    openMenu: "Mở menu",
    siteInfo: "Thông tin trang",
    contact: "Liên hệ",
    privacy: "Chính sách quyền riêng tư",
    donate: "Mời cà phê",
    dataSources: "Nguồn dữ liệu",
    ogImageAlt: "Lu-JP: mèo đeo băng đầu 日本語 đọc sách trước núi Phú Sĩ",
  },
  site: {
    tagline: "Học tiếng Nhật N5–N3 cho người Việt",
    alternateName: "Lu-JP · Học tiếng Nhật",
    description:
      "Học tiếng Nhật N5–N3 miễn phí cho người Việt theo Minna no Nihongo: từ vựng có ví dụ, Kanji kèm âm Hán-Việt, chia thể, cách đếm và bài luyện tập.",
  },
  sidebar: {
    title: "Menu chính",
    soon: "Sắp có",
    soonTitle: (label: string): string => `${label} — sắp có`,
    toggleGroup: "Thu/xổ mục con",
    toggleGroupOf: (label: string): string => `Thu/xổ mục con của ${label}`,
    collapse: "Thu gọn",
    expand: "Mở rộng",
    collapseTitle: "Thu gọn menu",
    expandTitle: "Mở rộng menu",
  },
  /** Menu và thẻ phần học ở trang chủ; cấu trúc, link ở lib/nav.ts. */
  nav: {
    home: { label: "Trang chủ", glyphMeaning: "家 — nhà" },
    vocabulary: {
      label: "Từ vựng",
      glyphMeaning: "語 — ngôn ngữ, từ",
      description: "Từ vựng theo bài: kanji, furigana, âm Hán-Việt, câu ví dụ, flashcard",
      n5: "N5 · Bài 1–25",
      n4: "N4 · Bài 26–50",
      n3: "N3 · Bài 1–14",
      pairs: "Cặp từ",
      pitch: "Trọng âm",
      practice: "Luyện tập",
      game: "Phi thuyền chữ (game)",
    },
    kanji: {
      label: "Kanji",
      glyphMeaning: "字 — chữ",
      description: "Chữ Hán trong từ vựng: âm On/Kun, Hán-Việt, bộ thủ, số nét",
      radicals: "Bộ thủ",
      practice: "Luyện tập",
      game: "Phi thuyền Kanji (game)",
    },
    conjugation: {
      label: "Chia thể",
      glyphMeaning: "活 — 活用: chia thể",
      description: "Chia động từ, tính từ, danh từ từ thể ます theo cách học ở Việt Nam",
      rules: "Quy tắc",
      verbs: "Động từ",
      iAdjectives: "Tính từ い",
      naAdjectives: "Tính từ な",
      practice: "Luyện tập",
      game: "Bẻ ghi đường ray (game)",
    },
    counters: {
      label: "Đếm số",
      glyphMeaning: "数 — số",
      description: "Số đếm, trợ số từ (～人, ～枚, ～本…), biến âm và ví dụ",
      counters: "Trợ số từ",
      numbers: "Số đếm",
      soundChanges: "Biến âm",
      practice: "Luyện tập",
      game: "Cửa hàng 数え (game)",
    },
    practice: {
      label: "Luyện tập",
      glyphMeaning: "練 — luyện tập",
      description: "Ôn tổng hợp từ vựng, Kanji, chia thể, đếm số theo bài đã học",
    },
    translation: {
      label: "Luyện dịch",
      glyphMeaning: "訳 — dịch",
      description: "Dịch đoạn văn tiếng Việt, tiếng Anh sang tiếng Nhật, AI chấm và chỉ ra câu sai",
      sentences: "Câu đơn",
      passagesN5: "Đoạn văn N5",
      passagesN4: "Đoạn văn N4",
      passagesN3: "Đoạn văn N3",
    },
    connectives: {
      label: "Từ nối",
      glyphMeaning: "接 — 接続詞: từ nối",
      description: "Từ nối câu và mẫu nối mệnh đề (から, のに, ても…): ý nghĩa, cách nối, phân biệt, ví dụ",
    },
    sensei: { label: "Sensei", glyphMeaning: "師 — thầy, cô giáo", description: "Cô giáo đã dạy tôi tiếng Nhật" },
    donate: { label: "Mời cà phê", glyphMeaning: "茶 — trà, mời một ly nhé", description: "Mời người làm trang một ly cà phê" },
  },
  /** Cụm nút nổi góc phải dưới. */
  dock: {
    toggle: "Hiển thị, liên hệ, mời cà phê",
    backToTop: "Lên đầu",
    backToTopTitle: "Lên đầu trang",
  },
  display: {
    title: "Hiển thị",
    toggle: "Hiển thị: cỡ chữ, giao diện sáng / tối",
    fontSize: "Cỡ chữ",
    small: "Tiểu",
    medium: "Trung",
    large: "Đại",
    theme: "Giao diện",
    system: "Hệ thống",
    light: "Sáng",
    dark: "Tối",
    alwaysLight: "Trang này luôn hiển thị sáng.",
  },
  home: {
    logoAlt: "Lu-JP · Học nhiều ngu nhiều, học ít ngu ít, không học ngu hẳn",
    heading: "Học tiếng Nhật N5–N3",
    /** Hai nửa câu quanh tên giáo trình みんなの日本語 (thẻ lang="ja" riêng). */
    introBefore: "Từ vựng, Kanji, chia thể theo từng bài",
    introAfter: "và sách N3, giải thích bằng tiếng Việt.",
    start: "Bắt đầu từ Bài 1",
    /** Mẫu cho script trình duyệt: {n} = số bài. */
    continueMinna: "Học tiếp Bài {n}",
    continueN3: "Học tiếp N3 · Bài {n}",
    otherLesson: "Chọn bài khác",
    greeting: "Câu chào",
    wrongHeading: "Ôn câu hay sai",
    wrongNote: "Câu bạn trả lời sai khi luyện tập được lưu trên trình duyệt này; trả lời đúng 3 lần liên tiếp thì tự xóa.",
    sections: "Nội dung học",
  },
  /** Tên trang quiz trong danh sách "Ôn câu hay sai" (lib/quiz/wrong-summary.ts). */
  wrongSections: {
    vocab: "Từ vựng",
    "word-pair": "Cặp từ",
    kanji: "Kanji",
    radical: "Bộ thủ",
    conj: "Chia thể",
    counter: "Đếm số",
    number: "Số đếm",
    pair: "Nghe trọng âm",
  },
  /** Dùng chung cho trang học từ vựng, Kanji, bộ thủ (danh sách, flashcard). */
  study: {
    levels: "Cấp độ",
    level: "Cấp",
    all: "Tất cả",
    lesson: (n: number | string): string => `Bài ${n}`,
    lessonRange: (from: number, to: number): string => `Bài ${from}–${to}`,
    n3Lesson: (n: number): string => `N3 · Bài ${n}`,
    lessonCount: (n: number): string => `${n} bài`,
    wordCount: (n: number): string => `${n} từ`,
    charCount: (n: number): string => `${n} chữ`,
    strokeCount: (n: number): string => `${n} nét`,
    practice: "Luyện tập →",
    practiceLesson: "Luyện tập bài này →",
    practicePart: "Luyện tập phần này →",
    view: "Chế độ xem",
    viewGrid: "Lưới",
    viewSingle: "Từng thẻ",
    order: "Thứ tự",
    orderSequential: "Tuần tự",
    orderRandom: "Ngẫu nhiên",
    parts: "Học theo phần",
    part: (n: number, size: number): string => `Phần ${n} (${size})`,
    /** Mẫu: script card-deck.ts cập nhật {n} khi bấm "Đã thuộc". */
    unknown: "Chưa thuộc ({n})",
    known: "Đã thuộc",
    allKnown: "Đã thuộc hết bài này",
    restart: "Học lại tất cả",
    previous: "Trước",
    next: "Sau",
    changeCard: "Chuyển thẻ",
    flipCard: "Lật thẻ",
    flipToMeaning: "Nhấn để xem nghĩa",
    listen: "Nghe cách đọc",
    listenExample: "Nghe câu ví dụ",
    choose: "Chọn…",
    search: "Tìm…",
    notFound: "Không tìm thấy",
  },
  vocab: {
    levelName: (level: string): string => `Từ vựng ${level}`,
    levelSubtitle: { n5: "みんなの日本語 · Bài 1–25", n4: "みんなの日本語 · Bài 26–50", n3: "N3 準備 文字語彙" },
    index: {
      title: "Từ vựng tiếng Nhật N5, N4, N3 theo bài Minna no Nihongo",
      description:
        "Từ vựng tiếng Nhật theo Minna no Nihongo (50 bài N5–N4) và N3: nghĩa tiếng Việt, âm Hán-Việt, furigana, câu ví dụ, chế độ thẻ ghi nhớ.",
      heading: "Từ vựng tiếng Nhật N5–N3",
      /** Đứng trước "(閉まる – 閉める)." */
      pairs: "Học hai từ đi với nhau: vợ – chồng, đóng – mở, tự động từ – tha động từ",
      /** Ba mảnh quanh 箸 và 橋 (thẻ lang="ja" riêng). */
      pitchBefore: "Cách đọc đường kẻ và số [n] trên thẻ từ, nghe phân biệt",
      pitchBetween: "(đũa) và",
      pitchAfter: "(cầu).",
      ship: "Phi thuyền chữ",
      shipText: "Bắn thiên thạch mang chữ Hán, nghĩa hoặc âm thanh — gõ cách đọc hay chọn đáp án, theo từng bài.",
    },
    levelPage: {
      heading: (level: string, minna: boolean): string => `Từ vựng ${level}${minna ? " Minna no Nihongo" : ""}`,
      title: (heading: string, words: number, from: number, to: number): string => `${heading}: ${words} từ, Bài ${from}–${to}`,
      description: (p: { level: string; minna: boolean; subtitle: string; lessons: number; words: number }): string =>
        `Từ vựng tiếng Nhật ${p.level}${p.minna ? " theo Minna no Nihongo" : ""} (${p.subtitle}): ${p.lessons} bài, ${p.words} từ có nghĩa tiếng Việt, âm Hán-Việt, furigana và câu ví dụ.`,
    },
    lesson: {
      heading: (n: number, minna: boolean): string => (minna ? `Từ vựng Minna no Nihongo Bài ${n}` : `Từ vựng N3 Bài ${n}`),
      title: (p: { heading: string; level: string; minna: boolean; words: number }): string =>
        p.minna ? `${p.heading} (${p.level}): ${p.words} từ` : `${p.heading}: ${p.words} từ có ví dụ`,
      description: (heading: string, words: number, sample: string): string =>
        `${heading}: ${words} từ có nghĩa tiếng Việt, furigana, câu ví dụ — ${sample}.`,
      list: "Danh sách bài cùng cấp",
      ship: "🚀 Bắn từ bài này",
      focus: "Nhấn mạnh từ vựng",
      hideFurigana: "Ẩn furigana",
      showVocabReading: "Hiện furigana từ vựng",
      hideTranslation: "Che bản dịch (rê chuột để xem)",
      autoplay: "Tự đọc khi sang thẻ (Từng thẻ)",
      pitchHelp: "Cách đọc trọng âm",
      nothingLeft: "Không còn từ nào chưa thuộc.",
      audioCredit: "Âm thanh: giọng đọc tổng hợp",
    },
    card: {
      transitivity: { 自: "tự động từ", 他: "tha động từ", "自/他": "tự / tha động từ" } as Record<string, string>,
      kind: "Loại:",
      particle: "Đi với:",
      variants: "Cách viết khác:",
      dictionaryForm: "Từ điển:",
      hanViet: "Âm Hán-Việt",
      conjugation: "Chia thể →",
      counting: "Cách đếm →",
      noExample: "Cụm hội thoại — không có câu ví dụ",
      flipToWord: "Nhấn để xem từ",
    },
  },
  kanji: {
    /** Tên giáo trình / danh sách bài, theo id nhóm ở lib/kanji.ts. */
    groups: {
      "gt-n5": "Ebook Kanji N5",
      "gt-n4": "Ebook Kanji N4",
      "gt-n3": "Sách Kanji N3",
      "tv-n5": "Từ vựng Minna bài 1–25",
      "tv-n4": "Từ vựng Minna bài 26–50",
      "tv-n3": "Từ vựng N3 (chữ chưa gặp ở Minna)",
    },
    /** gt = theo giáo trình Kanji, tv = theo bài từ vựng. */
    views: { gt: "Giáo trình Kanji", tv: "Bài từ vựng" },
    deckTitle: (view: "gt" | "tv", level: string, lesson: number): string =>
      `${view === "gt" ? "Kanji" : "Từ vựng"} ${level} · Bài ${lesson}`,
    /** Bản cho <title>, mô tả: "Từ vựng N5 · Bài 1" đứng một mình dễ nhầm với trang từ vựng. */
    deckSeoTitle: (view: "gt" | "tv", level: string, lesson: number): string =>
      view === "gt" ? `Kanji ${level} · Bài ${lesson}` : `Kanji theo từ vựng ${level} · Bài ${lesson}`,
    list: "Danh sách",
    backToList: "Về danh sách",
    backToKanjiList: "Về danh sách Kanji",
    readings: { on: "Âm On", kun: "Âm Kun", other: "Cách đọc đặc biệt" },
    index: {
      title: "Kanji N5, N4, N3: âm Hán-Việt, cách đọc, thứ tự nét",
      description:
        "Kanji N5, N4, N3 cho người Việt: âm Hán-Việt, nghĩa, âm On/Kun, số nét, bộ thủ, thứ tự nét viết và từ vựng ví dụ theo giáo trình.",
      heading: "Kanji N5, N4, N3",
      total: (n: number): string => `${n} chữ Hán · N5 – N3`,
      byVocab: "Theo bài từ vựng",
      radicals: "214 bộ Khang Hy, nhóm theo số nét",
      ship: "Phi thuyền Kanji",
      shipText: "Bắn thiên thạch mang chữ Hán — gõ âm Hán-Việt không dấu, gõ cách đọc, chọn nghĩa hoặc chọn đúng chữ, theo từng bài.",
    },
    levelPage: {
      title: (level: string, chars: number): string => `Kanji ${level}: ${chars} chữ Hán theo bài, âm Hán-Việt, cách đọc`,
      description: (level: string): string =>
        `Danh sách Kanji ${level} theo giáo trình và theo bài từ vựng: âm Hán-Việt, nghĩa tiếng Việt, âm On/Kun, số nét, thứ tự nét viết.`,
      practice: (level: string): string => `Luyện tập Kanji ${level} →`,
      viewBy: "Xem theo",
      empty: "Chưa có dữ liệu.",
      flashcards: "Flashcard →",
      writing: "Luyện viết →",
    },
    deck: {
      title: (deck: string): string => `Flashcard ${deck}`,
      /** sample: chữ kèm âm Hán-Việt đầu tiên (nếu có). */
      description: (deck: string, chars: number, sample: readonly { char: string; hanViet: string | undefined }[]): string =>
        `Flashcard ${deck}: ${chars} chữ Hán — ${sample.map((k) => `${k.char}${k.hanViet ? ` ${k.hanViet}` : ""}`).join(", ")}. Lật thẻ xem âm Hán-Việt, nghĩa, âm On/Kun, từ ví dụ.`,
      writing: "Luyện viết bài này →",
      ship: "🚀 Bắn chữ bài này",
      nothingLeft: "Không còn chữ nào chưa thuộc.",
    },
    card: {
      detail: "Chi tiết →",
      flipToChar: "Nhấn để xem chữ",
      replay: "Viết lại",
      replayLabel: "Viết lại hình động cách viết",
    },
    detail: {
      title: (k: { char: string; hanViet: readonly string[] }): string =>
        `Kanji ${k.char}${k.hanViet[0] ? ` (${k.hanViet[0]})` : ""}: cách đọc, nghĩa, thứ tự nét`,
      description: (k: { char: string; hanViet: readonly string[]; meaning: string | null; on: string; kun: string; strokes: number | null }): string =>
        [
          `Chữ Hán ${k.char}${k.hanViet.length ? ` (${k.hanViet.join(", ")})` : ""}${k.meaning ? `: ${k.meaning}` : ""}.`,
          k.on && `Âm On ${k.on}.`,
          k.kun && `Âm Kun ${k.kun}.`,
          k.strokes !== null ? `${k.strokes} nét.` : "",
          "Từ vựng ví dụ, thứ tự nét viết, luyện viết.",
        ].join(" "),
      strokes: "Số nét",
      appearsIn: "Xuất hiện",
      inKanjiBook: (level: string, lessons: string): string => `Kanji ${level} bài ${lessons}`,
      inMinna: (lesson: number): string => `Từ vựng Minna bài ${lesson}`,
      radical: "Bộ thủ",
      radicalInfo: (n: number, strokes: number): string => `bộ số ${n}, ${strokes} nét`,
      otherRadicals: "Có bộ",
      /** Đứng trước chữ đang xem. */
      summaryHeading: "Tóm tắt về chữ",
      /** Đoạn tóm tắt: chỉ ghép từ trường dữ liệu có sẵn. */
      summary: (k: {
        char: string;
        hanViet: readonly string[];
        meaning: string | null;
        on: string;
        kun: string;
        strokes: number | null;
        radical: { char: string; name: string } | null;
      }): string =>
        [
          `Chữ Hán ${k.char}${k.hanViet.length ? ` có âm Hán-Việt là ${k.hanViet.join(", ")}` : ""}${
            k.meaning ? `${k.hanViet.length ? ", nghĩa là" : " có nghĩa là"} “${k.meaning}”` : ""
          }.`,
          k.on || k.kun ? `Chữ có ${[k.on && `âm On ${k.on}`, k.kun && `âm Kun ${k.kun}`].filter(Boolean).join(" và ")}.` : "",
          k.strokes !== null ? `Chữ viết bằng ${k.strokes} nét${k.radical ? `, thuộc bộ ${k.radical.char} (${k.radical.name})` : ""}.` : "",
        ]
          .filter(Boolean)
          .join(" "),
      summaryLessons: "Chữ xuất hiện trong:",
      summaryWords: "Từ thường gặp:",
      sameOn: "Chữ Hán cùng âm On",
      sameOnNote: "Các chữ khác đọc giống nhau theo âm On — dễ nhầm khi nghe và gõ.",
      examples: "Ví dụ",
    },
    mnemonic: {
      heading: "Mẹo nhớ",
      label: (char: string): string => `Mẹo nhớ chữ ${char}`,
      note: "gợi ý để ghi nhớ, không phải nguồn gốc chữ",
      scene: "Minh họa câu chuyện",
      picture: "Hình gợi nhớ",
      byPart: (char: string): string => `Chữ ${char} tô màu theo thành phần`,
      pictureAlt: (label: string): string => `Hình: ${label}`,
      overlayAlt: "Nét chữ chồng lên hình",
      glyphAlt: (char: string): string => `Chữ ${char}`,
    },
    strokeOrder: {
      heading: "Cách viết",
      label: (char: string): string => `Cách viết chữ ${char}`,
      replay: "↻ Viết lại",
      numbers: "Số thứ tự nét",
      animation: "Hình động",
      animationAlt: (char: string): string => `Hình động thứ tự viết chữ ${char}`,
      colored: "Từng nét một màu",
      coloredAlt: (char: string): string => `Chữ ${char} tô màu từng nét`,
      steps: "Thứ tự từng nét",
      step: (n: number, total: number): string => `Nét ${n}/${total}`,
    },
  },
  writing: {
    label: "Luyện viết",
    open: "✍ Luyện viết",
    close: "Đóng",
    lesson: {
      title: (deck: string): string => `Luyện viết ${deck}`,
      description: (deck: string, chars: number, sample: readonly { char: string; hanViet: string | undefined }[]): string =>
        `Luyện viết ${deck}: ${chars} chữ Hán — ${sample.map((k) => `${k.char}${k.hanViet ? ` ${k.hanViet}` : ""}`).join(", ")}. Viết từng nét theo trí nhớ, chấm ngay thứ tự và hướng nét; in giấy luyện cả bài.`,
      flashcards: "Flashcard bài này →",
      chars: "Chữ trong bài",
      print: "🖨 In cả bài",
      previous: "← Chữ trước",
      next: "Chữ sau →",
      /** Đứng trước "3/12". */
      position: "Chữ",
      summary: "Tổng kết bài",
      retryWrong: "Viết lại chữ sai",
      retryAll: "Viết lại cả bài",
    },
    /** Mẫu cho script trang luyện viết cả bài. */
    lessonScript: {
      char: "Chữ {n}",
      charDone: "{char}, đã viết đúng",
      charMissed: "{char}, sai {n} lần",
      allCorrect: "Viết đúng cả {total} chữ, không sai nét nào!",
      result: "{ok}/{total} chữ không sai nét nào · {wrong} chữ còn sai.",
      missed: "sai {n}",
      advancing: "Sang chữ kế…",
    },
    card: {
      front: (label: string): string => `${label} — mặt viết`,
      back: (label: string): string => `${label} — cách viết`,
      hint: "Gợi ý nét",
      reset: "↻ Viết lại",
      showOrder: "⇄ Xem cách viết",
      backToWriting: "⇄ Quay lại viết",
      replay: "↻ Xem lại hình động",
      animationAlt: "Hình động thứ tự nét",
    },
    /** Mẫu cho script khung viết (lib/writing-pad.ts). */
    pad: {
      start: "Viết nét 1/{total} — đặt bút đúng điểm đầu, vẽ theo thứ tự nét.",
      correct: "Đúng ✓ — viết nét {n}/{total}.",
      doneClean: "Hoàn thành ✓ — đúng cả {total} nét!",
      doneMissed: "Hoàn thành ✓ — sai {n} lần.",
      wrongStroke: "Nét {n}/{total}: {reason}.",
      short: "Nét quá ngắn — kéo bút thành nét",
      reversed: "Viết ngược chiều — đặt bút ở đầu nét",
      order: "Sai thứ tự nét — nét này viết sau",
      wrong: "Chưa đúng — thử lại",
    },
    tryAgain: 'Bấm "Viết lại" để luyện tiếp.',
    print: {
      button: "🖨 In giấy luyện",
      nameDate: "Họ tên: ……………………… Ngày: …………",
      credit: "Nét chữ: KanjiVG © Ulrich Apel, CC BY-SA 3.0",
    },
    nag: {
      label: "Nhắc nhở",
      alt: "Chú chó Shiba chỉ tay nhắc nhở",
      message: "Nhớ người yêu cũ thì giỏi lắm! Chữ thì không nhớ",
      dismiss: "Chạm để tắt",
    },
  },
  radicals: {
    title: "Bộ thủ Kanji: tên Hán-Việt, ý nghĩa, số nét",
    description: "Bộ thủ Kanji: tên Hán-Việt, ý nghĩa, số nét và các chữ Hán trong giáo trình N5–N3 có chứa từng bộ.",
    heading: "Bộ thủ Kanji",
    count: (n: number): string => `${n} bộ`,
    strokes: "Số nét:",
    jump: "Đến nhóm số nét",
    chooseStrokes: "Chọn số nét…",
    searchStrokes: "Tìm: 3, 10…",
    outside: "ngoài giáo trình",
    name: (name: string): string => `Bộ ${name}`,
    navLabel: "Bộ thủ trước / sau",
    backToList: "Về danh sách bộ thủ",
    page: {
      title: (name: string, char: string): string => `Bộ ${name} ${char}: ý nghĩa, số nét, chữ Hán có bộ này`,
      description: (r: { char: string; name: string; meaning: string | null; number: number; strokes: number; total: number; sample: string }): string =>
        `Bộ thủ ${r.char} ${r.name}${r.meaning ? ` (${r.meaning})` : ""} — bộ số ${r.number}, ${r.strokes} nét. ${r.total} chữ Hán trong giáo trình N5–N3 có bộ này${r.sample ? `: ${r.sample}` : ""}.`,
      info: (n: number, strokes: number): string => `Bộ số ${n} · ${strokes} nét`,
      variants: "biến thể",
      practice: (strokes: number): string => `Luyện nhóm ${strokes} nét →`,
      /** Đứng trước ký tự của bộ. */
      total: (n: number): string => `${n} chữ trong giáo trình Kanji N5–N3 có bộ`,
      primary: "Bộ chính của",
      primaryNote: "chữ được tra theo bộ này trong từ điển",
      parts: "Có mặt trong",
      partsNote: "bộ xuất hiện ở một phần của chữ",
      others: (n: number): string => `Chữ khác chỉ có trong từ vựng · ${n} chữ`,
    },
  },
  notFound: {
    title: "Không tìm thấy trang",
    text: "Đường dẫn có thể đã đổi. Thử về trang chủ hoặc một mục bên dưới.",
  },
};

export type Dict = typeof vi;
