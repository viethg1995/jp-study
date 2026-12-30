// Điều khiển khung luyện viết (plan/luyen-viet Q1, Q4): nhận nét vẽ bằng pointer events trên SVG của
// components/kanji/WritingCanvas.astro, chấm bằng lib/writing.ts, vẽ nét chuẩn / nét sai / gợi ý.
// Bọc bởi lib/writing-card.ts (thẻ 2 mặt: viết / cách viết) — dùng ở modal trang chữ và trang luyện viết theo bài.
import { fill } from "../i18n/format";
import type { Dict } from "../i18n/vi";
import { checkStroke, HINT_AFTER, NAG_AFTER, NAG_MISTAKES, refStrokes, type Point, type RefStroke } from "./writing";

const SVG_NS = "http://www.w3.org/2000/svg";

export interface PadEvents {
  /** Câu báo cho người học (đặt vào vùng aria-live). */
  status(msg: string): void;
  /** Mỗi lần chấm xong một nét (đúng hoặc sai). */
  change?(state: { index: number; total: number; mistakes: number; done: boolean }): void;
  /** Viết xong cả chữ. */
  complete?(mistakes: number): void;
}

export class WritingPadController {
  private ds: string[] = [];
  private refs: RefStroke[] = [];
  private index = 0;
  private mistakes = 0;
  private missHere = 0;
  private drawing: Point[] | null = null;
  private pointerId: number | null = null;
  private badTimer = 0;
  private hintClicks = 0; // số lần bấm nút "Gợi ý nét" ở chữ hiện tại (Q6)
  private readonly nagEl: HTMLElement | null;
  private readonly ghost: SVGGElement;
  private readonly done: SVGGElement;
  private readonly ink: SVGPolylineElement;
  private readonly hint: SVGPathElement;

  constructor(
    private readonly pad: SVGSVGElement,
    private readonly events: PadEvents,
    private readonly labels: Dict["writing"]["pad"],
  ) {
    const q = <T extends Element>(sel: string): T => {
      const el = pad.querySelector<T>(sel);
      if (!el) throw new Error(`WritingPadController: thiếu ${sel}`);
      return el;
    };
    this.ghost = q<SVGGElement>(".wp-ghost");
    this.done = q<SVGGElement>(".wp-done");
    this.ink = q<SVGPolylineElement>(".wp-ink");
    this.hint = q<SVGPathElement>(".wp-hint");
    this.nagEl = pad.parentElement?.querySelector<HTMLElement>("[data-wp-nag]") ?? null;
    const nagEl = this.nagEl;
    if (nagEl) {
      // Hết animation / chạm bất kỳ đâu / Esc → tắt ảnh nhắc. Esc chặn ở capture để không đóng luôn modal <dialog>.
      nagEl.addEventListener("animationend", () => this.hideNag());
      nagEl.addEventListener("click", () => this.hideNag());
      document.addEventListener(
        "keydown",
        (e) => {
          if (e.key !== "Escape" || !nagEl.classList.contains("is-on")) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          this.hideNag();
        },
        true,
      );
    }
    pad.addEventListener("pointerdown", (e) => this.down(e));
    pad.addEventListener("pointermove", (e) => this.move(e));
    pad.addEventListener("pointerup", (e) => this.end(e, false));
    pad.addEventListener("pointercancel", (e) => this.end(e, true));
  }

  get total(): number {
    return this.ds.length;
  }

  /** Đã viết xong cả chữ. */
  get finished(): boolean {
    return this.total > 0 && this.index >= this.total;
  }

  /** Nạp chữ mới (danh sách path `d` theo thứ tự nét) và bắt đầu lại từ nét 1. */
  load(ds: string[]): void {
    this.ds = ds;
    this.refs = refStrokes(ds);
    this.ghost.replaceChildren(
      ...ds.map((d) => {
        const p = document.createElementNS(SVG_NS, "path");
        p.setAttribute("d", d);
        return p;
      }),
    );
    this.reset();
  }

  reset(): void {
    this.index = 0;
    this.mistakes = 0;
    this.missHere = 0;
    this.hintClicks = 0;
    this.hideNag();
    this.drawing = null;
    this.pointerId = null;
    window.clearTimeout(this.badTimer);
    this.done.replaceChildren();
    this.setInk([]);
    this.ink.classList.remove("is-bad");
    this.hint.classList.remove("is-on");
    this.emit();
    this.events.status(fill(this.labels.start, { total: this.total }));
  }

  /** Người học bấm nút "Gợi ý nét": gợi ý nét kế; từ lần thứ NAG_AFTER của chữ này → hiện ảnh nhắc. */
  hintClicked(): void {
    this.showHint();
    this.hintClicks++;
    if (this.hintClicks >= NAG_AFTER) this.nag();
  }

  /** Hiện ảnh nhắc toàn màn hình (WritingNag, popover): hiện ngay, giữ 4 giây rồi mờ dần; tự đóng khi hết. */
  nag(): void {
    const el = this.nagEl;
    if (!el) return;
    el.classList.remove("is-on");
    if (!el.matches(":popover-open")) el.showPopover();
    void el.getBoundingClientRect(); // reflow → chạy lại animation
    el.classList.add("is-on");
  }

  hideNag(): void {
    const el = this.nagEl;
    if (!el) return;
    el.classList.remove("is-on");
    if (el.matches(":popover-open")) el.hidePopover();
  }

  showHint(): void {
    if (this.index >= this.total) return;
    this.hint.setAttribute("d", this.ds[this.index]!);
    this.hint.classList.remove("is-on");
    void this.hint.getBoundingClientRect(); // reflow → chạy lại animation
    this.hint.classList.add("is-on");
  }

  private emit(): void {
    this.events.change?.({ index: this.index, total: this.total, mistakes: this.mistakes, done: this.index >= this.total });
  }

  /** Ma trận màn hình → viewBox, tính một lần lúc đặt bút (không đổi trong lúc vẽ một nét). */
  private inv: DOMMatrix | null = null;

  private toLocal(e: PointerEvent): Point {
    if (!this.inv) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.inv);
    return [p.x, p.y];
  }

  private setInk(pts: readonly Point[]): void {
    this.ink.setAttribute("points", pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
  }

  private down(e: PointerEvent): void {
    if (this.index >= this.total || this.pointerId !== null) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    this.pointerId = e.pointerId;
    this.pad.setPointerCapture(e.pointerId);
    this.inv = this.pad.getScreenCTM()?.inverse() ?? null;
    window.clearTimeout(this.badTimer);
    this.ink.classList.remove("is-bad");
    this.drawing = [this.toLocal(e)];
    this.setInk(this.drawing);
  }

  private move(e: PointerEvent): void {
    const drawing = this.drawing;
    if (e.pointerId !== this.pointerId || !drawing) return;
    const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    for (const ev of events.length ? events : [e]) {
      const p = this.toLocal(ev);
      const last = drawing[drawing.length - 1]!;
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 0.5) drawing.push(p);
    }
    this.setInk(drawing);
  }

  private end(e: PointerEvent, cancel: boolean): void {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    const pts = this.drawing;
    this.drawing = null;
    if (cancel || !pts) {
      this.setInk([]);
      return;
    }
    this.finish(pts);
  }

  private finish(pts: Point[]): void {
    const total = this.total;
    const verdict = checkStroke(pts, this.refs, this.index);
    if (verdict === "ok") {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", this.ds[this.index]!);
      this.done.append(p);
      this.setInk([]);
      this.index++;
      this.missHere = 0;
      this.hint.classList.remove("is-on");
      this.emit();
      if (this.index >= total) {
        this.events.status(
          this.mistakes === 0 ? fill(this.labels.doneClean, { total }) : fill(this.labels.doneMissed, { n: this.mistakes }),
        );
        this.events.complete?.(this.mistakes);
      } else {
        this.events.status(fill(this.labels.correct, { n: this.index + 1, total }));
      }
      return;
    }
    this.mistakes++;
    this.missHere++;
    this.emit();
    this.ink.classList.remove("is-bad");
    void this.ink.getBoundingClientRect();
    this.ink.classList.add("is-bad");
    window.clearTimeout(this.badTimer);
    this.badTimer = window.setTimeout(() => {
      this.ink.classList.remove("is-bad");
      this.setInk([]);
    }, 600);
    this.events.status(fill(this.labels.wrongStroke, { n: this.index + 1, total, reason: this.labels[verdict] }));
    if (this.missHere >= HINT_AFTER) this.showHint();
    if (this.mistakes >= NAG_MISTAKES) this.nag();
  }
}
