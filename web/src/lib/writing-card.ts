// Thẻ luyện viết 2 mặt (plan/luyen-viet Q7) — markup ở components/kanji/WritingFlipCard.astro.
// Mặt viết: đề (Hán-Việt · nghĩa · số nét, KHÔNG hiện chữ), khung viết (WritingPadController), Gợi ý nét, Viết lại.
// Mặt cách viết: hình động + từng nét một màu của chữ đang luyện (vẽ bằng JS để đổi chữ được ở trang theo bài).
// Ảnh nhắc (.wp-nag, do WritingPadController quyết định — Q8): bấm Gợi ý nét từ lần NAG_AFTER, HOẶC tổng số lần
// viết sai trong chữ từ NAG_MISTAKES; về 0 khi Viết lại / đổi chữ.
// Nút "⇄ Xem cách viết" (Q9): khi chưa viết xong, lần bấm 1…PEEK_NAG_AFTER−1 lật thẻ; từ lần PEEK_NAG_AFTER
// không lật nữa mà hiện ảnh nhắc. Viết xong cả chữ → lật thoải mái. Đếm riêng, về 0 khi Viết lại / đổi chữ.
import { PEEK_NAG_AFTER } from "./writing";
import { WritingPadController } from "./writing-pad";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Một chữ để luyện: c chữ, d path từng nét, n vị trí số thứ tự nét, hv Hán-Việt, m nghĩa. */
export interface WritingItem {
  c: string;
  d: string[];
  n: [number, number][];
  hv: string;
  m: string;
}

export interface CardEvents {
  change?(state: { index: number; total: number; mistakes: number; done: boolean }): void;
  complete?(mistakes: number): void;
}

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** Câu đề trên mặt viết: "NHẬT · ngày, mặt trời · 4 nét". */
export function promptText(it: Pick<WritingItem, "hv" | "m" | "d">): string {
  return [it.hv || "—", it.m, `${it.d.length} nét`].filter(Boolean).join(" · ");
}

export class WritingCard {
  readonly pad: WritingPadController;
  private item: WritingItem | null = null;
  private peeks = 0; // số lần bấm "Xem cách viết" khi chưa viết xong chữ (Q9)
  private readonly front: HTMLElement;
  private readonly back: HTMLElement;
  private readonly status: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly events: CardEvents = {},
  ) {
    const q = <T extends Element>(sel: string): T => {
      const el = root.querySelector<T>(sel);
      if (!el) throw new Error(`WritingCard: thiếu ${sel}`);
      return el;
    };
    this.front = q<HTMLElement>(".wf-front");
    this.back = q<HTMLElement>(".wf-back");
    this.status = q<HTMLElement>("[data-wp-status]");
    this.pad = new WritingPadController(q<SVGSVGElement>("[data-wp-pad]"), {
      status: (msg) => {
        this.status.textContent = msg;
      },
      change: (s) => {
        root.dataset.wpIndex = String(s.index);
        root.dataset.wpMistakes = String(s.mistakes);
        root.dataset.wpState = s.done ? "done" : "writing";
        this.events.change?.(s);
      },
      complete: (m) => this.events.complete?.(m),
    });
    q("[data-wp-hint]").addEventListener("click", () => this.pad.hintClicked());
    q("[data-wp-reset]").addEventListener("click", () => this.reset());
    q("[data-wf-flip]").addEventListener("click", () => this.flip(true));
    q("[data-wf-unflip]").addEventListener("click", () => this.flip(false));
    q("[data-wf-replay]").addEventListener("click", () => this.replay());
    this.showFace(false);
  }

  get current(): WritingItem | null {
    return this.item;
  }

  load(item: WritingItem): void {
    this.item = item;
    this.root.querySelector("[data-wf-prompt]")!.textContent = promptText(item);
    this.renderReference(item);
    this.showFace(false);
    this.pad.load(item.d);
    this.peeks = 0;
  }

  reset(): void {
    this.peeks = 0;
    this.pad.reset();
  }

  /** Lật sang mặt cách viết (true) / về mặt viết (false). */
  flip(toReference: boolean): void {
    if (toReference) {
      if (!this.pad.finished && ++this.peeks >= PEEK_NAG_AFTER) {
        this.pad.nag();
        return;
      }
      this.showFace(true);
      this.replay();
    } else {
      this.showFace(false);
    }
  }

  private showFace(reference: boolean): void {
    this.root.dataset.wfFace = reference ? "ref" : "write";
    this.front.inert = reference;
    this.back.inert = !reference;
    this.front.setAttribute("aria-hidden", String(reference));
    this.back.setAttribute("aria-hidden", String(!reference));
    const focus = this.root.querySelector<HTMLElement>(reference ? "[data-wf-unflip]" : "[data-wf-flip]");
    if (focus && this.root.contains(document.activeElement)) focus.focus({ preventScroll: true });
  }

  /** Chạy lại hình động trên mặt cách viết. */
  private replay(): void {
    const anim = this.root.querySelector<SVGSVGElement>("[data-wf-anim]");
    if (!anim) return;
    anim.classList.remove("wf-play");
    void anim.getBoundingClientRect();
    anim.classList.add("wf-play");
  }

  private renderReference(it: WritingItem): void {
    const guide = (): SVGPathElement => svgEl("path", { d: "M54.5 0V109M0 54.5H109", class: "wf-guide" });
    const anim = this.root.querySelector<SVGSVGElement>("[data-wf-anim]");
    if (anim) {
      const ghost = svgEl("g", { class: "wf-anim-ghost" });
      const ink = svgEl("g", { class: "wf-anim-ink" });
      it.d.forEach((d, i) => {
        ghost.append(svgEl("path", { d }));
        ink.append(svgEl("path", { d, pathLength: "1", style: `--i:${i}` }));
      });
      anim.replaceChildren(guide(), ghost, ink);
    }
    const color = this.root.querySelector<SVGSVGElement>("[data-wf-color]");
    if (color) {
      const ink = svgEl("g", { class: "wf-color-ink" });
      const nums = svgEl("g", { class: "wf-color-num" });
      it.d.forEach((d, i) => {
        const c = `var(--color-stroke-${(i % 8) + 1})`;
        ink.append(svgEl("path", { d, style: `stroke:${c}` }));
        const pos = it.n[i];
        if (pos) {
          const t = svgEl("text", { x: String(pos[0]), y: String(pos[1]), style: `fill:${c}` });
          t.textContent = String(i + 1);
          nums.append(t);
        }
      });
      color.replaceChildren(guide(), ink, nums);
    }
  }
}
