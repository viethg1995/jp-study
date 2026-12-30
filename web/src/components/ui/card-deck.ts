// Script flashcard dùng chung (từ vựng: vocab/LessonView, Kanji: kanji/KanjiDeckView).
// Trang cần: .word-list[data-lesson] chứa các .word-card#id (checkbox #flip-<id>, .card-pos, CardNav),
// radio #view-grid/#view-single, #order-seq/#order-random, name="part" (#part-all, #part-unknown, tùy chọn #part-N),
// khung [data-known-done] + nút [data-known-reset]; tùy chọn: [data-lesson-quiz], [data-display-summary], #toggle-*.
// Chữ theo ngôn ngữ do trang truyền: .word-list[data-unknown-label] (mẫu "Chưa thuộc ({n})"), giá trị của data-part-quiz
// (chữ trên nút quiz khi đang chọn một phần).
import { fill } from "../../i18n/format";
import { keepOnLoad, nextAfterRemoval, parseKnown, serializeKnown, unknownIds } from "../../lib/known";
import { KEYS, readSession, writeSession } from "../../lib/storage";
// 1) Chế độ Lưới: click một thẻ → chuyển sang "Từng thẻ" và mở đúng thẻ đó (không lật).
// 2) Nút Trước/Sau (data-step) đi theo thứ tự đang chọn: tuần tự hoặc ngẫu nhiên (xáo trộn mỗi lần bật).
// Không JS: link #id vẫn chạy tuần tự + quay vòng.
const ids = [...document.querySelectorAll<HTMLElement>(".word-list .word-card")].map((el) => el.id);
const viewSingle = document.getElementById("view-single") as HTMLInputElement | null;
const viewGrid = document.getElementById("view-grid") as HTMLInputElement | null;
const random = document.getElementById("order-random") as HTMLInputElement | null;

// Học theo phần: `order` chỉ gồm thẻ của phần đang chọn (thẻ khác bị CSS ẩn theo data-part).
const partOf = new Map(ids.map((id) => [id, document.getElementById(id)?.dataset.part ?? "1"]));
const partRadios = [...document.querySelectorAll<HTMLInputElement>('input[name="part"]')];

// Đã thuộc (lib/known.ts, sessionStorage jp:known): chỉ giữ khi TẢI LẠI trang; mở trang bằng link / Back / bài khác
// → reset rỗng (ghi đè luôn danh sách của bài cũ). "Chưa thuộc" là một lựa chọn của "Học theo phần".
const lessonKey = document.querySelector<HTMLElement>(".word-list")?.dataset.lesson ?? location.pathname;
const navType = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
const known = new Set(keepOnLoad(navType) ? parseKnown(readSession(KEYS.known), lessonKey).filter((id) => ids.includes(id)) : []);
const saveKnown = (): void => writeSession(KEYS.known, serializeKnown(lessonKey, known, ids));
saveKnown();

/** Phần đang chọn: "1" | "2" | "3" | "unknown" (Chưa thuộc) | null (Tất cả). */
const selectedPart = (): string | null => {
  const r = partRadios.find((x) => x.checked);
  return r && r.id !== "part-all" ? r.id.slice("part-".length) : null;
};
const inPart = (): string[] => {
  const p = selectedPart();
  if (p === "unknown") return unknownIds(ids, known);
  return p ? ids.filter((id) => partOf.get(id) === p) : [...ids];
};
// ?phan=N khi mở trang (link chia sẻ) → chọn sẵn phần đó; ?phan=chua-thuoc → Chưa thuộc
const phanParam = new URLSearchParams(location.search).get("phan");
const phan = phanParam === "chua-thuoc" ? "unknown" : phanParam;
const initial = phan ? (document.getElementById(`part-${phan}`) as HTMLInputElement | null) : null;
if (initial && partRadios.includes(initial)) initial.checked = true;
let order = inPart();
// Nút quiz: đang chọn một phần → "Luyện tập phần này" (quiz lọc &phan=N)
const quizLink = document.querySelector<HTMLAnchorElement>("[data-lesson-quiz]");
const quizBase = quizLink?.getAttribute("href") ?? "";
const quizText = quizLink?.textContent?.trim() ?? "";
const syncQuizLink = (): void => {
  if (!quizLink) return;
  const p = selectedPart();
  // Chưa thuộc: quiz vẫn nạp cả bài như bình thường. Chỉ quiz hỗ trợ &phan=N (từ vựng) mới gắn data-part-quiz.
  const isPart = p !== null && p !== "unknown" && quizLink.hasAttribute("data-part-quiz");
  quizLink.setAttribute("href", isPart ? `${quizBase}&phan=${p}` : quizBase);
  quizLink.textContent = isPart ? (quizLink.dataset.partQuiz ?? quizText) : quizText;
};
syncQuizLink();

const shuffle = (): string[] => {
  const a = inPart();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j] as string, a[i] as string];
  }
  return a;
};
// Thẻ đang xem do JS quản lý (class .is-current) thay vì :target → đổi thẻ KHÔNG cuộn trang (hết co giật).
// URL #id vẫn cập nhật bằng history.pushState (không cuộn) để chia sẻ link / nút Back hoạt động.
const list = document.querySelector<HTMLElement>(".word-list");
list?.classList.add("js-cards");
const fromHash = (): string | null => {
  const h = decodeURIComponent(location.hash.slice(1));
  return order.includes(h) ? h : null;
};
let cur = fromHash() ?? order[0] ?? "";
const current = (): string => cur;
const updateCounter = (): void => {
  const pos = document.getElementById(cur)?.querySelector(".card-pos");
  if (pos) pos.textContent = `${order.indexOf(cur) + 1} / ${order.length}`;
};
const show = (id: string): void => {
  document.querySelector(".word-card.is-current")?.classList.remove("is-current");
  document.getElementById(id)?.classList.add("is-current");
  const changed = cur !== id;
  cur = id;
  updateCounter();
  // Báo thẻ đang mở đổi (tự đọc từ — plan/audio-tu-vung Q4, WordCard.astro)
  if (changed) document.dispatchEvent(new CustomEvent("deck:show", { detail: id }));
};
const go = (id: string, scroll = false): void => {
  const flip = document.getElementById(`flip-${id}`) as HTMLInputElement | null;
  if (flip) flip.checked = false; // luôn mở thẻ ở mặt trước
  show(id);
  if (location.hash.slice(1) !== id) history.pushState(null, "", `#${id}`);
  if (scroll) document.getElementById(id)?.scrollIntoView({ block: "start" });
};
show(cur);

// "Che bản dịch": chạm/click vào dòng bị che → bật/tắt hiện (cần cho mobile, không có hover).
// Bắt ở pha capture và chặn lan truyền để click KHÔNG lật thẻ / chuyển Lưới → Từng thẻ.
const toggleVi = document.getElementById("toggle-vi") as HTMLInputElement | null;
window.addEventListener(
  "click",
  (e) => {
    if (!toggleVi?.checked) return;
    const vi = (e.target as HTMLElement).closest<HTMLElement>(".example-vi");
    if (!vi) return;
    e.preventDefault();
    e.stopPropagation();
    vi.classList.toggle("is-revealed");
  },
  true,
);
// "Hiện furigana từ vựng" chỉ dùng được khi đang "Ẩn furigana"; bỏ Ẩn → tự bỏ chọn + khóa.
// Chạy cả lúc tải trang (trình duyệt có thể khôi phục trạng thái checkbox khi bấm Back).
const furi = document.getElementById("toggle-furigana") as HTMLInputElement | null;
const vocabReading = document.getElementById("toggle-vocab-reading") as HTMLInputElement | null;
const syncVocabReading = (): void => {
  if (!furi || !vocabReading) return;
  if (!furi.checked) vocabReading.checked = false;
  vocabReading.disabled = !furi.checked;
};
syncVocabReading();
furi?.addEventListener("change", syncVocabReading);

toggleVi?.addEventListener("change", () => {
  document.querySelectorAll(".example-vi.is-revealed").forEach((el) => el.classList.remove("is-revealed"));
});

// Thẻ cách thẻ đang xem d bước theo thứ tự đang chọn, quay vòng.
const neighbor = (d: number): string => {
  const i = order.indexOf(current());
  const k = order.length;
  return order[(i + d + k) % k] ?? "";
};
const step = (d: number): void => {
  if (order.length > 0) go(neighbor(d)); // "Chưa thuộc" đã hết → không còn thẻ để chuyển
};

// Vuốt ngang ở chế độ Từng thẻ (kéo theo tay): khi bắt đầu kéo ngang, tạo BẢN SAO thẻ đang xem đè lên đúng chỗ,
// bản sao bám ngón tay; bên dưới lộ sẵn thẻ sẽ tới (kéo trái → thẻ sau, phải → thẻ trước).
// Thả tay: kéo ≥ 1/3 bề ngang thẻ HOẶC hất nhanh → bản sao bay ra, thẻ bên dưới thành thẻ hiện tại (go: URL + Back);
// không đủ → bản sao trượt về giữa rồi biến mất, giữ thẻ cũ (không ghi lịch sử).
// Kéo dọc → bỏ qua (trình duyệt cuộn; CSS touch-action: pan-y). Bản sao bỏ mọi id/for → không trùng id.
const FLICK = 0.5; // px/ms
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
interface Drag {
  x0: number;
  y0: number;
  from: string;
  card: HTMLElement;
  w: number; // bề ngang thẻ, đo lúc chạm (sau đó thẻ gốc bị ẩn dưới bản sao → offsetWidth = 0)
  ghost: HTMLElement | null;
  dir: number; // +1 thẻ sau, -1 thẻ trước, 0 chưa rõ
  dx: number;
  lastX: number;
  lastT: number;
  vx: number;
}
let drag: Drag | null = null;
let busy = false; // đang chạy hiệu ứng thả tay
// Hiện thẻ id ở dưới bản sao (chưa đổi `cur`, chưa ghi URL): mặt trước + số thứ tự của chính nó.
const preview = (id: string): void => {
  document.querySelector(".word-card.is-current")?.classList.remove("is-current");
  const el = document.getElementById(id);
  el?.classList.add("is-current");
  const flip = document.getElementById(`flip-${id}`) as HTMLInputElement | null;
  if (flip) flip.checked = false;
  const pos = el?.querySelector(".card-pos");
  if (pos) pos.textContent = `${order.indexOf(id) + 1} / ${order.length}`;
};
const makeGhost = (card: HTMLElement): HTMLElement => {
  const g = card.cloneNode(true) as HTMLElement;
  g.removeAttribute("id");
  g.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  g.querySelectorAll("[for]").forEach((n) => n.removeAttribute("for"));
  g.classList.remove("is-current");
  g.classList.add("swipe-ghost");
  g.setAttribute("aria-hidden", "true");
  g.inert = true;
  Object.assign(g.style, {
    top: `${card.offsetTop}px`,
    left: `${card.offsetLeft}px`,
    width: `${card.offsetWidth}px`,
    height: `${card.offsetHeight}px`,
  });
  list?.append(g);
  document.documentElement.classList.add("is-swiping"); // bản sao bay ra ngoài không làm trang tràn ngang
  return g;
};
const place = (g: HTMLElement, dx: number, w: number): void => {
  g.style.transform = `translateX(${dx}px) rotate(${(dx / w) * 6}deg)`;
};
// Chạy chuyển động thả tay rồi gọi done (không có hiệu ứng nếu máy bật giảm chuyển động)
const animate = (g: HTMLElement, dx: number, w: number, opacity: string, ms: number, done: () => void): void => {
  busy = true;
  const finish = (): void => {
    g.remove();
    document.documentElement.classList.remove("is-swiping");
    busy = false;
    done();
  };
  if (reduceMotion.matches) return finish();
  g.style.transition = `transform ${ms}ms ease-out, opacity ${ms}ms ease-out`;
  requestAnimationFrame(() => {
    place(g, dx, w);
    g.style.opacity = opacity;
  });
  window.setTimeout(finish, ms + 30);
};
list?.addEventListener(
  "touchstart",
  (e) => {
    const p = e.touches[0];
    const card = document.getElementById(current());
    drag =
      viewSingle?.checked && !busy && order.length > 0 && e.touches.length === 1 && p && card
        ? { x0: p.clientX, y0: p.clientY, from: current(), card, w: card.offsetWidth, ghost: null, dir: 0, dx: 0, lastX: p.clientX, lastT: e.timeStamp, vx: 0 }
        : null;
  },
  { passive: true },
);
list?.addEventListener(
  "touchmove",
  (e) => {
    const p = e.touches[0];
    const d = drag;
    if (!d || !p) return;
    const dx = p.clientX - d.x0;
    const dy = p.clientY - d.y0;
    if (!d.ghost) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) {
        drag = null; // kéo dọc → để trình duyệt cuộn
        return;
      }
      d.ghost = makeGhost(d.card);
    }
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.vx = 0.6 * ((p.clientX - d.lastX) / dt) + 0.4 * d.vx;
    d.lastX = p.clientX;
    d.lastT = e.timeStamp;
    d.dx = dx;
    const dir = dx < 0 ? 1 : dx > 0 ? -1 : d.dir;
    if (dir !== d.dir && dir !== 0) {
      d.dir = dir;
      preview(neighbor(dir));
    }
    place(d.ghost, dx, d.w);
  },
  { passive: true },
);
const release = (e: TouchEvent): void => {
  const d = drag;
  drag = null;
  if (!d?.ghost) return;
  const g = d.ghost;
  const w = d.w;
  const vx = e.timeStamp - d.lastT > 100 ? 0 : d.vx; // dừng tay rồi mới thả → không tính hất
  const flick = Math.abs(vx) > FLICK && Math.sign(vx) === Math.sign(d.dx) && Math.abs(d.dx) > 20;
  const commit = e.type === "touchend" && d.dir !== 0 && (Math.abs(d.dx) >= w / 3 || flick);
  if (commit) {
    const target = neighbor(d.dir);
    go(target);
    animate(g, -d.dir * (w + 80), w, "0", 250, () => {});
  } else {
    animate(g, 0, w, "1", 200, () => show(d.from));
  }
};
list?.addEventListener("touchend", release, { passive: true });
list?.addEventListener("touchcancel", release, { passive: true });

// Nút bảng "Hiển thị" (mobile): tóm tắt lựa chọn đang bật, vd "Từng thẻ · Ngẫu nhiên · Kanji · Phần 2"
const summary = document.querySelector<HTMLElement>("[data-display-summary]");
const syncSummary = (): void => {
  if (!summary) return;
  const picked = ["view", "order", "focus", "part"]
    .map((name) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`))
    .filter((r): r is HTMLInputElement => !!r && r.id !== "part-all")
    .map((r) => (r.closest("label")?.textContent ?? "").trim().replace(/\s*\(\d+\)$/, ""));
  summary.textContent = picked.join(" · ");
};
syncSummary();
document.getElementById("display-opts")?.addEventListener("change", syncSummary);

// Lưới → Từng thẻ: mặt thẻ đổi transform (none → rotateY) có transition → thẻ đang hiện trông như tự lật.
// Tắt transition (.no-flip-anim), ép tính style ngay để thẻ về mặt trước tức thì, gỡ class ở frame sau.
// Gọi SAU khi #view-single đã được check.
const settleFaces = (): void => {
  if (!list) return;
  list.classList.add("no-flip-anim");
  void list.offsetWidth;
  requestAnimationFrame(() => list.classList.remove("no-flip-anim"));
};
viewSingle?.addEventListener("change", settleFaces);

document.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const stepLink = t.closest<HTMLAnchorElement>(".card-nav a[data-step]");
  if (stepLink) {
    e.preventDefault();
    step(Number(stepLink.dataset.step));
    return;
  }
  if (viewGrid?.checked && viewSingle) {
    const card = t.closest<HTMLElement>(".word-list .word-card");
    if (card && !t.closest("a, .tip")) {
      e.preventDefault(); // chặn label lật thẻ
      viewSingle.checked = true;
      settleFaces();
      syncSummary(); // đổi bằng code không phát sự kiện change
      go(card.id, true); // từ Lưới sang: cuộn tới thẻ một lần
    }
  }
});
// Đổi thứ tự (bật Ngẫu nhiên = xáo lại mỗi lần): sắp lại cả danh sách (lưới cũng đổi theo, bằng CSS order —
// không di chuyển DOM) rồi về thẻ 1. Trước đây chỉ xáo ngầm và giữ thẻ đang xem → thẻ đó nhảy tới vị trí ngẫu nhiên.
const reorder = (next: string[]): void => {
  order = next;
  order.forEach((id, i) => document.getElementById(id)?.style.setProperty("order", String(i)));
  const first = order[0];
  if (first) go(first);
};
random?.addEventListener("change", () => {
  if (random.checked) reorder(shuffle());
});
document.getElementById("order-seq")?.addEventListener("change", () => reorder(inPart()));
// Đổi phần: ghi ?phan=N (bỏ #id cũ), sắp lại theo thứ tự đang chọn, về thẻ đầu của phần
for (const r of partRadios) {
  r.addEventListener("change", () => {
    const u = new URL(location.href);
    const p = selectedPart();
    if (p) u.searchParams.set("phan", p === "unknown" ? "chua-thuoc" : p);
    else u.searchParams.delete("phan");
    u.hash = "";
    history.replaceState(null, "", u);
    syncQuizLink();
    reorder(random?.checked ? shuffle() : inPart());
    renderKnown();
  });
}
// Nút Back/Forward của trình duyệt → hiện lại thẻ theo #id (không cuộn)
window.addEventListener("popstate", () => show(fromHash() ?? order[0] ?? ""));

// ---------------------------------------------------------------- Đã thuộc: nút, nhãn "Chưa thuộc (N)", khung hết bài
const knownDone = document.querySelector<HTMLElement>("[data-known-done]");
const unknownLabel = document.getElementById("part-unknown")?.closest("label");
const renderKnown = (): void => {
  for (const id of ids) {
    const card = document.getElementById(id);
    card?.classList.toggle("is-known", known.has(id));
    card?.querySelector("[data-known]")?.setAttribute("aria-pressed", String(known.has(id)));
  }
  // Nhãn radio = <input> + chữ → chỉ thay nút chữ, giữ nguyên input
  const text = [...(unknownLabel?.childNodes ?? [])].find((x) => x.nodeType === Node.TEXT_NODE && x.textContent?.trim());
  if (text) text.textContent = fill(list?.dataset.unknownLabel ?? "", { n: ids.length - known.size });
  if (knownDone) knownDone.hidden = !(selectedPart() === "unknown" && order.length === 0);
  updateCounter();
  syncSummary();
};
document.querySelectorAll<HTMLElement>("[data-known]").forEach((b) => (b.hidden = false));
document.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-known]");
  const id = btn?.closest<HTMLElement>(".word-card")?.id;
  if (!btn || !id) return;
  e.preventDefault();
  if (known.has(id)) known.delete(id);
  else known.add(id);
  saveKnown();
  // Đang học "Chưa thuộc" mà vừa đánh dấu thuộc → bỏ thẻ khỏi lượt, sang thẻ chưa thuộc kế tiếp
  if (selectedPart() === "unknown" && known.has(id)) {
    const before = order;
    order = order.filter((x) => !known.has(x));
    const next = nextAfterRemoval(before, order, id);
    if (next) go(next);
  }
  renderKnown();
});
// "Học lại tất cả" (khung hết bài): xóa dấu, về Tất cả
document.querySelector("[data-known-reset]")?.addEventListener("click", () => {
  known.clear();
  saveKnown();
  const all = document.getElementById("part-all") as HTMLInputElement | null;
  if (all) {
    all.checked = true;
    all.dispatchEvent(new Event("change", { bubbles: true }));
  }
  renderKnown();
});
// Back lấy trang từ bộ nhớ đệm (bfcache: script không chạy lại) → vẫn tính là vào lại trang → reset
window.addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  known.clear();
  saveKnown();
  if (selectedPart() === "unknown") reorder(random?.checked ? shuffle() : inPart());
  renderKnown();
});
renderKnown();
