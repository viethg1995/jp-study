// Điều khiển trang game Cửa hàng 数え (plan/cua-hang-dem Q3–Q6) — chạy trên trình duyệt.
// Giao diện DOM 2D luôn chơi được (bàn phím, trình đọc màn hình, máy không WebGL); cảnh 3D (scene3d.ts, tải động)
// chỉ là lớp trình bày gọi cùng các hàm add / remove / submit / choose của ShopSession.
import { speechFromRuby } from "../../audio.ts";
import { formatNumberJa } from "../../counters.ts";
import { mulberry32, randomSeed } from "../../quiz/random.ts";
import { parseStore, recordAnswer } from "../../quiz/wrong.ts";
import { parseRuby } from "../../ruby.ts";
import { KEYS, readString, writeString } from "../../storage.ts";
import { hasJaVoice, onVoicesChanged, playSfx, setSoundEnabled, speakJa, stopVoice } from "../sfx.ts";
import { type GameData, type GameItem, MODEL_EMOJI, itemRuby } from "./data.ts";
import { LEVELS, MODES, type LevelDef, type ModeDef, levelById, levelItems, modeById, modeBySlug } from "./levels.ts";
import { type Order, generateOrders } from "./orders.ts";
import { type ShopProgress, isUnlocked, levelStars, parseProgress, recordRound, slotKey } from "./progress.ts";
import type { ShopScene } from "./scene3d.ts";
import { type OrderResult, ShopSession, summarize } from "./session.ts";

const TICK_MS = 100;

function el<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T {
  const e = root.querySelector<T>(sel);
  if (!e) throw new Error(`shop: thiếu phần tử ${sel}`);
  return e;
}

/** Ruby {漢字|かな} → <ruby> (an toàn: chỉ dùng textContent). */
function rubyNodes(ruby: string): Node[] {
  return parseRuby(ruby).map((s) => {
    if (!s.reading) return document.createTextNode(s.text);
    const r = document.createElement("ruby");
    r.append(s.text);
    const rt = document.createElement("rt");
    rt.textContent = s.reading;
    r.append(rt);
    return r;
  });
}

const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function mountShop(root: HTMLElement, data: GameData, base: string): void {
  const itemById = new Map(data.items.map((i) => [i.id, i]));
  const screens = {
    setup: el(root, '[data-screen="setup"]'),
    play: el(root, '[data-screen="play"]'),
    summary: el(root, '[data-screen="summary"]'),
  };
  const opt = {
    furi: el<HTMLInputElement>(root, "#shop-furi"),
    timer: el<HTMLInputElement>(root, "#shop-timer"),
    three: el<HTMLInputElement>(root, "#shop-3d"),
    sound: el<HTMLInputElement>(root, "#shop-sound"),
    listen: el<HTMLInputElement>(root, "#shop-listen"),
  };
  const hud = {
    lives: el(root, '[data-hud="lives"]'),
    combo: el(root, '[data-hud="combo"]'),
    coins: el(root, '[data-hud="coins"]'),
    progress: el(root, '[data-hud="progress"]'),
    patience: el(root, '[data-hud="patience"]'),
    patienceBar: el(root, "[data-patience]"),
  };
  const stage = el(root, "[data-stage]");
  const say = el(root, "[data-say]");
  const sayVi = el(root, "[data-say-vi]");
  const speakBtn = el<HTMLButtonElement>(root, '[data-act="speak"]');
  const panels = [...root.querySelectorAll<HTMLElement>("[data-panel]")];
  const shelfEl = el(root, "[data-shelf]");
  const basketEl = el(root, "[data-basket]");
  const submitBtn = el<HTMLButtonElement>(root, '[data-act="submit"]');
  const countEl = el(root, "[data-count]");
  const bigEl = el(root, "[data-big]");
  const receiptEl = el(root, "[data-receipt]");
  const optionsEl = el(root, "[data-options]");
  const fb = el(root, "[data-feedback]");
  const note3d = el(root, "[data-note-3d]");

  const params = new URLSearchParams(location.search);
  const fixedSeed = params.get("seed") !== null ? Number(params.get("seed")) >>> 0 : null;

  let progress: ShopProgress = parseProgress(readString(KEYS.gameShop));
  const saveProgress = (): void => writeString(KEYS.gameShop, JSON.stringify(progress));

  // ---------------------------------------------------------------- thiết lập
  const modeInputs = [...root.querySelectorAll<HTMLInputElement>('input[name="shop-mode"]')];
  const levelInputs = [...root.querySelectorAll<HTMLInputElement>('input[name="shop-level"]')];
  const currentMode = (): ModeDef => modeById((modeInputs.find((i) => i.checked)?.value ?? "sell") as ModeDef["id"]);
  const currentLevel = (): LevelDef => levelById(Number(levelInputs.find((i) => i.checked)?.value ?? 1)) ?? LEVELS[0]!;

  const urlMode = modeBySlug(params.get("che-do"));
  if (urlMode) for (const i of modeInputs) i.checked = i.value === urlMode.id;
  const urlLevel = Number(params.get("man"));
  if (params.get("3d") === "0") opt.three.checked = false;
  opt.sound.checked = progress.sound;
  if (reducedMotion()) {
    opt.three.checked = false;
    note3d.textContent = "Máy đang bật giảm chuyển động → mặc định giao diện 2D.";
  }

  function renderLevels(): void {
    for (const input of levelInputs) {
      const id = Number(input.value);
      const open = isUnlocked(progress, id);
      input.disabled = !open;
      const label = input.closest("label")!;
      label.dataset.locked = open ? "" : "1";
      const stars = levelStars(progress, id);
      el(label, "[data-stars]").textContent = open ? "★".repeat(stars) + "☆".repeat(3 - stars) : "🔒";
      const mode = currentMode();
      el(label, "[data-stars]").title = open ? `Tốt nhất (${mode.label}): ${"★".repeat(progress.stars[slotKey(id, mode.id)] ?? 0) || "chưa có"}` : "Cần ≥ 1★ ở màn trước";
    }
    if (!levelInputs.some((i) => i.checked && !i.disabled)) {
      const firstOpen = levelInputs.find((i) => !i.disabled);
      if (firstOpen) firstOpen.checked = true;
    }
    el(root, "[data-total-coins]").textContent = formatNumberJa(progress.coins);
    el<HTMLButtonElement>(root, '[data-act="unlock"]').hidden = progress.unlockAll || LEVELS.every((l) => isUnlocked(progress, l.id));
  }
  if (urlLevel && isUnlocked(progress, urlLevel)) for (const i of levelInputs) i.checked = Number(i.value) === urlLevel;
  renderLevels();
  for (const i of modeInputs) i.addEventListener("change", renderLevels);

  // giọng đọc: "Chỉ nghe" chỉ bật được khi máy có giọng tiếng Nhật
  const updateVoice = (): void => {
    const ok = hasJaVoice();
    opt.listen.disabled = !ok;
    if (!ok) opt.listen.checked = false;
    el(root, "[data-listen-row]").title = ok ? "" : "Máy không có giọng đọc tiếng Nhật";
  };
  updateVoice();
  onVoicesChanged(updateVoice);

  opt.sound.addEventListener("change", () => {
    setSoundEnabled(opt.sound.checked);
    progress = { ...progress, sound: opt.sound.checked };
    saveProgress();
  });
  setSoundEnabled(opt.sound.checked);

  el(root, '[data-act="unlock"]').addEventListener("click", () => {
    progress = { ...progress, unlockAll: true };
    saveProgress();
    renderLevels();
  });

  // ---------------------------------------------------------------- 3D
  let scene: ShopScene | null = null;
  let sceneLoading: Promise<ShopScene | null> | null = null;
  const use3d = (): boolean => scene !== null && root.classList.contains("is-3d");

  function fallback2d(msg: string): void {
    scene?.dispose();
    scene = null;
    root.classList.remove("is-3d");
    stage.hidden = true;
    opt.three.checked = false;
    note3d.textContent = msg;
    if (session && session.phase !== "over") renderOrder();
  }

  async function ensureScene(): Promise<ShopScene | null> {
    if (scene) return scene;
    sceneLoading ??= (async () => {
      try {
        const mod = await import("./scene3d.ts");
        if (!mod.webglAvailable()) {
          fallback2d("Trình duyệt không hỗ trợ WebGL → dùng giao diện 2D.");
          return null;
        }
        stage.hidden = false;
        scene = mod.createShopScene(stage, {
          onFail: () => fallback2d("Cảnh 3D gặp lỗi → chuyển sang giao diện 2D."),
          onPick: (e) => (e.from === "shelf" ? addItem(e.itemId) : removeItem(e.itemId)),
        });
        return scene;
      } catch {
        fallback2d("Không tải được cảnh 3D → dùng giao diện 2D.");
        return null;
      } finally {
        sceneLoading = null;
      }
    })();
    return sceneLoading;
  }

  // ---------------------------------------------------------------- ca làm
  let session: ShopSession | null = null;
  let level: LevelDef = LEVELS[0]!;
  let mode: ModeDef = MODES[0]!;
  let timer = 0;
  let lastTick = 0;

  const show = (name: keyof typeof screens): void => {
    for (const [k, s] of Object.entries(screens)) s.hidden = k !== name;
  };

  async function start(): Promise<void> {
    mode = currentMode();
    level = currentLevel();
    const seed = fixedSeed ?? randomSeed();
    const items = levelItems(data, level);
    const orders = generateOrders(data, level, mode.id, items, mulberry32(seed));
    session = new ShopSession(orders, { patienceMs: opt.timer.checked ? Math.round(mode.patienceMs * level.patienceScale) : null });
    const qs = new URLSearchParams({ "che-do": mode.slug, man: String(level.id) });
    if (fixedSeed !== null) qs.set("seed", String(fixedSeed));
    if (!opt.three.checked) qs.set("3d", "0");
    history.replaceState(null, "", `?${qs}`);
    root.dataset.mode = mode.id;
    show("play");
    if (opt.three.checked) {
      root.classList.add("is-3d");
      stage.hidden = false;
      await ensureScene();
    } else {
      root.classList.remove("is-3d");
      stage.hidden = true;
    }
    hud.patienceBar.hidden = session.patienceMs === null;
    renderOrder();
    startTimer();
  }

  function startTimer(): void {
    stopTimer();
    if (!session || session.patienceMs === null) return;
    lastTick = performance.now();
    timer = window.setInterval(() => {
      const now = performance.now();
      const dt = now - lastTick;
      lastTick = now;
      if (document.hidden || !session) return;
      const r = session.tick(dt);
      renderHud();
      if (r) onResult(r);
    }, TICK_MS);
  }
  function stopTimer(): void {
    if (timer) clearInterval(timer);
    timer = 0;
  }

  function renderHud(): void {
    if (!session) return;
    hud.lives.textContent = "♥".repeat(Math.max(0, session.lives)) + "♡".repeat(Math.max(0, 3 - session.lives));
    hud.lives.setAttribute("aria-label", `Còn ${session.lives} mạng`);
    hud.combo.textContent = session.combo >= 2 ? `Combo ×${session.combo}` : "";
    hud.coins.textContent = formatNumberJa(session.coins);
    hud.progress.textContent = `Khách ${session.index + 1}/${session.orders.length}`;
    if (session.patienceMs !== null) {
      const pct = (session.remainingMs / session.patienceMs) * 100;
      hud.patience.style.width = `${pct}%`;
      hud.patience.dataset.low = pct < 30 ? "1" : "";
    }
  }

  const itemName = (i: GameItem): string => (i.display === "kanji" && i.kanji ? i.kanji : i.kana);

  function itemFigure(i: GameItem, n = 1): HTMLElement {
    const fig = document.createElement("span");
    fig.className = "shop-emoji";
    fig.textContent = MODEL_EMOJI[i.model].repeat(n);
    fig.setAttribute("aria-hidden", "true");
    return fig;
  }

  function renderBasket(): void {
    if (!session) return;
    basketEl.replaceChildren();
    const o = session.current;
    if (session.basket.size === 0) basketEl.textContent = "(trống)";
    for (const [id, n] of session.basket) {
      const i = itemById.get(id)!;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shop-chip";
      b.dataset.remove = id;
      b.title = "Bỏ bớt một";
      b.append(itemFigure(i), ` ${itemName(i)} ×${n}`);
      b.setAttribute("aria-label", `${itemName(i)} ${n} cái — bỏ bớt một`);
      basketEl.append(b);
    }
    for (const b of shelfEl.querySelectorAll<HTMLElement>("[data-add]")) {
      const n = session.basket.get(b.dataset.add!) ?? 0;
      el(b, "[data-n]").textContent = n ? `×${n}` : "";
    }
    submitBtn.disabled = session.phase !== "serving" || o.mode !== "sell" || session.basketTotal() === 0;
  }

  function renderOrder(): void {
    if (!session) return;
    const o = session.current;
    fb.hidden = true;
    sayVi.hidden = true;
    root.dataset.item = o.mode === "pay" ? "" : o.item.id; // món đang hỏi (e2e đọc để biết đáp án)
    say.replaceChildren(...rubyNodes(o.ja));
    say.classList.toggle("is-hidden", opt.listen.checked && o.mode === "sell");
    sayVi.textContent = o.vi;
    for (const p of panels) p.hidden = p.dataset.panel !== o.mode;
    optionsEl.replaceChildren();
    optionsEl.hidden = o.mode === "sell";

    if (o.mode === "sell") {
      shelfEl.replaceChildren(
        ...o.shelf.map((id) => {
          const i = itemById.get(id)!;
          const b = document.createElement("button");
          b.type = "button";
          b.className = "shop-shelf-item";
          b.dataset.add = id;
          const name = document.createElement("span");
          name.className = "shop-item-name";
          name.lang = "ja";
          name.append(...rubyNodes(itemRuby(i)));
          const vi = document.createElement("span");
          vi.className = "shop-item-vi";
          vi.textContent = i.meaning;
          const n = document.createElement("span");
          n.className = "shop-item-n";
          n.dataset.n = "";
          b.append(itemFigure(i), name, vi, n);
          b.setAttribute("aria-label", `Lấy một ${itemName(i)} (${i.meaning})`);
          return b;
        }),
      );
      renderBasket();
    } else {
      const opts = o.options.map((x, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "shop-option";
        b.dataset.option = x;
        const key = document.createElement("span");
        key.className = "shop-key";
        key.textContent = String(idx + 1);
        key.setAttribute("aria-hidden", "true");
        const text = document.createElement("span");
        text.lang = "ja";
        if (o.mode === "counter") {
          const c = data.counters[x]!;
          text.textContent = `～${c.char}`;
          if (c.kana !== c.char) {
            const sub = document.createElement("small");
            sub.textContent = ` ${c.kana}`;
            text.append(sub);
          }
        } else text.textContent = x;
        b.append(key, text);
        return b;
      });
      optionsEl.replaceChildren(...opts);
      if (o.mode === "stock") {
        countEl.replaceChildren(itemFigure(o.item, o.n));
        countEl.setAttribute("aria-label", `${o.n} ${itemName(o.item)}`);
      } else if (o.mode === "counter") {
        bigEl.replaceChildren(itemFigure(o.item));
        const name = document.createElement("span");
        name.className = "shop-item-name";
        name.lang = "ja";
        name.append(...rubyNodes(itemRuby(o.item)));
        const vi = document.createElement("span");
        vi.className = "shop-item-vi";
        vi.textContent = o.item.meaning;
        bigEl.append(name, vi);
      } else if (o.mode === "pay") {
        receiptEl.replaceChildren(
          ...o.lines.map((l) => {
            const tr = document.createElement("tr");
            const a = document.createElement("td");
            a.append(itemFigure(l.item), " ", itemName(l.item));
            a.lang = "ja";
            const b = document.createElement("td");
            b.textContent = `${formatNumberJa(l.price)}円 × ${l.n}`;
            const c = document.createElement("td");
            c.textContent = `${formatNumberJa(l.price * l.n)}円`;
            tr.append(a, b, c);
            return tr;
          }),
        );
        const tr = document.createElement("tr");
        tr.className = "shop-total";
        const a = document.createElement("td");
        a.colSpan = 2;
        a.textContent = "合計 (Tổng)";
        const c = document.createElement("td");
        c.textContent = `${formatNumberJa(o.total)}円`;
        c.dataset.total = "";
        tr.append(a, c);
        receiptEl.append(tr);
      }
    }

    if (scene && use3d()) {
      scene.customer(session.index);
      if (o.mode === "sell") scene.showSell(o.shelf.map((id) => ({ id, model: itemById.get(id)!.model, label: itemRuby(itemById.get(id)!) })), session.basket);
      else if (o.mode === "stock") scene.showStock(o.item.model, o.n, (fixedSeed ?? 0) + session.index * 7919 + o.n);
      else if (o.mode === "counter") scene.showCounter(o.item.model);
      else scene.showPay(o.lines.map((l) => ({ model: l.item.model, n: l.n })));
    }
    renderHud();
    playSfx("bell");
    speakOrder();
  }

  function speakOrder(): void {
    if (!session || !opt.sound.checked) return;
    const o = session.current;
    if (o.mode === "counter") return;
    speakJa(speechFromRuby(o.ja));
  }

  function addItem(id: string): void {
    if (!session?.add(id)) return;
    playSfx("pick");
    renderBasket();
    if (scene && use3d()) scene.updateBasket(session.basket, id);
  }
  function removeItem(id: string): void {
    if (!session?.remove(id)) return;
    playSfx("drop");
    renderBasket();
    if (scene && use3d()) scene.updateBasket(session.basket);
  }

  function describe(o: Order): { detail: string; href: string } {
    const ctr = (id: string) => data.counters[id]!;
    if (o.mode === "sell") {
      const c = ctr(o.item.counter);
      return { detail: `Khách cần: ${itemName(o.item)} ${o.n}${c.char} — ${o.reading}`, href: c.href };
    }
    if (o.mode === "stock") {
      const c = ctr(o.item.counter);
      return { detail: `${itemName(o.item)} ${o.n}${c.char} = ${o.answer}`, href: c.href };
    }
    if (o.mode === "counter") {
      const c = ctr(o.item.counter);
      const also = o.item.also.map((id) => `～${ctr(id).char}`).join(", ");
      return { detail: `${itemName(o.item)}: ${o.answer} · ${c.name}${also ? ` (cũng dùng ${also})` : ""}`, href: c.href };
    }
    return { detail: `Tổng ${o.answer}`, href: "dem-so/en/" };
  }

  function onResult(r: OrderResult): void {
    if (!session) return;
    stopTimer();
    stopVoice();
    const o = session.orders[r.index]!;
    if (r.quizId) {
      const store = recordAnswer(parseStore(readString(KEYS.quizWrong)), r.quizId, r.ok, Math.floor(Date.now() / 1000)).store;
      writeString(KEYS.quizWrong, JSON.stringify(store));
    }
    say.classList.remove("is-hidden");
    sayVi.hidden = false;
    const d = describe(o);
    fb.hidden = false;
    fb.dataset.ok = r.ok ? "1" : "";
    el(fb, "[data-fb-title]").textContent = r.ok ? `✓ ありがとうございます！ +${r.coins} xu` : r.timeout ? "⏰ Khách chờ lâu quá nên đã đi mất" : "✗ Chưa đúng";
    el(fb, "[data-fb-detail]").textContent = d.detail;
    const link = el<HTMLAnchorElement>(fb, "[data-fb-link]");
    link.href = `${base}/${d.href}`;
    link.hidden = r.ok;
    for (const b of optionsEl.querySelectorAll<HTMLButtonElement>("[data-option]")) {
      b.disabled = true;
      if (o.mode !== "sell" && o.accepted.includes(b.dataset.option!)) b.dataset.state = "ok";
      else if (b.dataset.option === r.given) b.dataset.state = "bad";
    }
    for (const b of shelfEl.querySelectorAll<HTMLButtonElement>("button")) b.disabled = true;
    for (const b of basketEl.querySelectorAll<HTMLButtonElement>("button")) b.disabled = true;
    submitBtn.disabled = true;
    el(root, '[data-act="clear"]').toggleAttribute("disabled", true);
    playSfx(r.ok ? "coin" : "bad");
    scene?.react(r.ok);
    if (r.ok && !reducedMotion()) popCoins(r.coins);
    if (!r.ok && !reducedMotion()) {
      root.classList.remove("shake");
      void root.offsetWidth;
      root.classList.add("shake");
    }
    renderHud();
    const next = el<HTMLButtonElement>(fb, '[data-act="next"]');
    next.textContent = session.lives <= 0 || r.index + 1 >= session.orders.length ? "Xem kết quả →" : "Khách tiếp →";
    next.focus({ preventScroll: true });
  }

  function popCoins(n: number): void {
    const s = document.createElement("span");
    s.className = "shop-pop";
    s.textContent = `+${n}`;
    s.setAttribute("aria-hidden", "true");
    hud.coins.parentElement!.append(s);
    setTimeout(() => s.remove(), 900);
  }

  function next(): void {
    if (!session || session.phase !== "feedback") return;
    session.next();
    el(root, '[data-act="clear"]').removeAttribute("disabled");
    if (session.isOver) return finish();
    renderOrder();
    startTimer();
  }

  function finish(): void {
    if (!session) return;
    stopTimer();
    stopVoice();
    session.quit();
    const sum = summarize(session);
    progress = recordRound(progress, level.id, mode.id, sum.stars, sum.coins);
    saveProgress();
    renderLevels();
    show("summary");
    el(root, "[data-sum-stars]").textContent = "★".repeat(sum.stars) + "☆".repeat(3 - sum.stars);
    el(root, "[data-sum-stars]").setAttribute("aria-label", `${sum.stars} trên 3 sao`);
    el(root, "[data-sum-title]").textContent = sum.failed ? (session.lives <= 0 ? "Hết mạng — đóng cửa hàng!" : "Đã dừng ca làm") : sum.stars === 3 ? "Hoàn hảo! お疲れさまでした！" : "Xong ca làm! お疲れさまでした！";
    el(root, "[data-sum-text]").textContent =
      `${level.label} · ${mode.label}: đúng ${sum.correct}/${sum.served} khách` +
      (sum.served < sum.total ? ` (ca có ${sum.total} khách)` : "") +
      ` · ${formatNumberJa(sum.coins)} xu · combo cao nhất ${sum.bestCombo}`;
    const list = el(root, "[data-sum-wrong]");
    list.replaceChildren(
      ...session.results
        .filter((r) => !r.ok)
        .map((r) => {
          const d = describe(session!.orders[r.index]!);
          const li = document.createElement("li");
          const a = document.createElement("a");
          a.href = `${base}/${d.href}`;
          a.textContent = d.detail;
          a.lang = "ja";
          li.append(a);
          return li;
        }),
    );
    el(root, "[data-sum-wrong-box]").hidden = list.children.length === 0;
    const nextLevel = LEVELS.find((l) => l.id === level.id + 1);
    el<HTMLButtonElement>(root, '[data-act="next-level"]').hidden = !nextLevel || !isUnlocked(progress, nextLevel.id);
    if (sum.stars > 0) playSfx("win");
    stage.hidden = true;
    el<HTMLButtonElement>(root, '[data-act="again"]').focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- sự kiện
  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const add = t.closest<HTMLElement>("[data-add]");
    if (add) return addItem(add.dataset.add!);
    const rm = t.closest<HTMLElement>("[data-remove]");
    if (rm) return removeItem(rm.dataset.remove!);
    const optBtn = t.closest<HTMLButtonElement>("[data-option]");
    if (optBtn && session) {
      const r = session.choose(optBtn.dataset.option!);
      if (r) onResult(r);
      return;
    }
    const act = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (!act) return;
    if (act === "start" || act === "again") void start();
    else if (act === "submit" && session) {
      const r = session.submit();
      if (r) onResult(r);
    } else if (act === "clear" && session) {
      session.clearBasket();
      renderBasket();
      if (scene && use3d()) scene.updateBasket(session.basket);
    } else if (act === "next") next();
    else if (act === "quit") finish();
    else if (act === "speak") {
      speakOrder();
      say.classList.remove("is-hidden");
    } else if (act === "setup") {
      stopVoice();
      show("setup");
    } else if (act === "next-level") {
      const nl = LEVELS.find((l) => l.id === level.id + 1);
      if (nl) for (const i of levelInputs) i.checked = Number(i.value) === nl.id;
      void start();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (screens.play.hidden || !session || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement).closest("input, select, textarea")) return;
    if (session.phase === "feedback" && e.key === "Enter") {
      e.preventDefault();
      next();
    } else if (session.phase === "serving" && /^[1-4]$/.test(e.key)) {
      const b = optionsEl.querySelectorAll<HTMLButtonElement>("[data-option]")[Number(e.key) - 1];
      b?.click();
    } else if (session.phase === "serving" && e.key === "Enter" && session.current.mode === "sell" && !(e.target as HTMLElement).closest("button")) {
      e.preventDefault();
      submitBtn.click();
    }
  });

  speakBtn.hidden = !hasJaVoice();
  onVoicesChanged(() => (speakBtn.hidden = !hasJaVoice()));
  window.addEventListener("pagehide", () => {
    stopTimer();
    stopVoice();
    scene?.dispose();
    scene = null;
  });
  root.dataset.ready = "1";
}
