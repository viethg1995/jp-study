// Điều khiển trang game Cửa hàng 数え (plan/cua-hang-dem Q3–Q6, cua-hang-dem-v2) — chạy trên trình duyệt.
// Ca làm chạy toàn trang (common/fullscreen.ts, html.shop-full): Back của trình duyệt = về màn thiết lập; có tạm dừng + nhạc nền.
// Giao diện DOM 2D luôn chơi được (bàn phím, trình đọc màn hình, máy không WebGL); cảnh 3D (scene3d.ts, tải động)
// chỉ là lớp trình bày gọi cùng các hàm add / remove / submit / choose của ShopSession.
import { fill } from "../../../i18n/format.ts";
import { speechFromRuby } from "../../audio.ts";
import { formatNumberJa } from "../../counters.ts";
import { mulberry32, randomSeed } from "../../quiz/random.ts";
import { parseStore, recordAnswer } from "../../quiz/wrong.ts";
import { KEYS, readString, writeString } from "../../storage.ts";
import { el, reducedMotion, rubyNodes } from "../common/env.ts";
import { createFullscreen } from "../common/fullscreen.ts";
import { musicStart, musicStop, setMusicDucked, setMusicEnabled, setMusicIntensity } from "../common/music.ts";
import { hasJaVoice, onVoicesChanged, playSfx, setSoundEnabled, speakJa, stopVoice } from "../common/sfx.ts";
import type { ShopText } from "../text.ts";
import { countLabel, countSequence, countWhilePlaying } from "./count.ts";
import { type GameData, type GameItem, MODEL_EMOJI, itemRuby } from "./data.ts";
import { LEVELS, MODES, type LevelDef, type ModeDef, levelById, levelItems, modeById, modeBySlug } from "./levels.ts";
import { MOOD_EMOJI, type Mood, moodOf } from "./mood.ts";
import { type Order, generateOrders } from "./orders.ts";
import { type ShopProgress, isUnlocked, levelStars, parseProgress, recordRound, slotKey } from "./progress.ts";
import type { ShopScene } from "./scene3d.ts";
import { type OrderResult, RUSH_COMBO, ShopSession, summarize } from "./session.ts";

const TICK_MS = 100;
/** Trả lời đúng → tự sang khách sau bấy nhiêu ms (plan/cua-hang-dem-v2 Q2, D1). */
const AUTO_NEXT_MS = 1200;
const BANNER_MS = 1400;


export function mountShop(root: HTMLElement, data: GameData, base: string, text: ShopText): void {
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
    music: el<HTMLInputElement>(root, "#shop-music"),
  };
  const hud = {
    lives: el(root, '[data-hud="lives"]'),
    combo: el(root, '[data-hud="combo"]'),
    comboBox: el(root, "[data-hud-combo]"),
    coins: el(root, '[data-hud="coins"]'),
    progress: el(root, '[data-hud="progress"]'),
    patience: el(root, '[data-hud="patience"]'),
    patienceBar: el(root, "[data-patience]"),
  };
  const stage = el(root, "[data-stage]");
  const sceneBox = el(root, "[data-scene]");
  const bubble = el(root, "[data-bubble]");
  const pausedEl = el(root, "[data-paused]");
  const avatar = el(root, "[data-avatar]");
  const moodLive = el(root, "[data-mood-live]");
  const banner = el(root, "[data-banner]");
  const tray = el(root, ".shop-tray");
  const basketBar = el(root, ".shop-basket");
  const mirrors = [...root.querySelectorAll<HTMLInputElement>("input[data-mirror]")];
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
  opt.music.checked = progress.music;
  if (reducedMotion()) {
    opt.three.checked = false;
    note3d.textContent = text.reducedMotion;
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
      el(label, "[data-stars]").title = open
        ? fill(text.best, { mode: text.modes[mode.id].label, stars: "★".repeat(progress.stars[slotKey(id, mode.id)] ?? 0) || text.bestNone })
        : text.locked;
    }
    if (!levelInputs.some((i) => i.checked && !i.disabled)) {
      const firstOpen = levelInputs.find((i) => !i.disabled);
      if (firstOpen) firstOpen.checked = true;
    }
    // sao tốt nhất của từng quầy (chế độ) ở màn đang chọn
    const lv = currentLevel();
    for (const pick of root.querySelectorAll<HTMLElement>("[data-mode-pick]")) {
      const st = progress.stars[slotKey(lv.id, pick.dataset.modePick as ModeDef["id"])] ?? 0;
      const box = el(pick, "[data-mode-stars]");
      box.textContent = "★".repeat(st) + "☆".repeat(3 - st);
      box.setAttribute("aria-label", fill(text.starsOf, { level: text.levels[lv.id].label, n: st }));
    }
    el(root, "[data-total-coins]").textContent = formatNumberJa(progress.coins);
    el<HTMLButtonElement>(root, '[data-act="unlock"]').hidden = progress.unlockAll || LEVELS.every((l) => isUnlocked(progress, l.id));
  }
  if (urlLevel && isUnlocked(progress, urlLevel)) for (const i of levelInputs) i.checked = Number(i.value) === urlLevel;
  renderLevels();
  for (const i of [...modeInputs, ...levelInputs]) i.addEventListener("change", renderLevels);

  // giọng đọc: "Chỉ nghe" chỉ bật được khi máy có giọng tiếng Nhật
  const updateVoice = (): void => {
    const ok = hasJaVoice();
    opt.listen.disabled = !ok;
    if (!ok) opt.listen.checked = false;
    for (const row of root.querySelectorAll<HTMLElement>("[data-listen-row]")) row.title = ok ? "" : text.noVoice;
    syncMirrors();
  };
  updateVoice();
  onVoicesChanged(updateVoice);

  opt.sound.addEventListener("change", () => {
    setSoundEnabled(opt.sound.checked);
    progress = { ...progress, sound: opt.sound.checked };
    saveProgress();
  });
  setSoundEnabled(opt.sound.checked);

  opt.music.addEventListener("change", () => {
    setMusicEnabled(opt.music.checked);
    progress = { ...progress, music: opt.music.checked };
    saveProgress();
  });
  setMusicEnabled(opt.music.checked);

  opt.listen.addEventListener("change", () => {
    if (session?.phase === "serving") say.classList.toggle("is-hidden", opt.listen.checked && session.current.mode === "sell");
  });
  opt.furi.addEventListener("change", () => positionBubble());

  // ô cài đặt trong màn tạm dừng = bản sao của ô ở màn thiết lập (data-mirror="<id>"): đổi ở đây → đổi ô gốc + phát change
  function syncMirrors(): void {
    for (const m of mirrors) {
      const o = document.getElementById(m.dataset.mirror!) as HTMLInputElement | null;
      if (!o) continue;
      m.checked = o.checked;
      m.disabled = o.disabled;
    }
  }
  for (const m of mirrors)
    m.addEventListener("change", () => {
      const o = document.getElementById(m.dataset.mirror!) as HTMLInputElement | null;
      if (!o) return;
      o.checked = m.checked;
      o.dispatchEvent(new Event("change", { bubbles: true }));
    });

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
          fallback2d(text.noWebgl);
          return null;
        }
        stage.hidden = false;
        scene = mod.createShopScene(stage, {
          onFail: () => fallback2d(text.sceneFailed),
          onPick: (e) => (e.from === "shelf" ? addItem(e.itemId) : removeItem(e.itemId)),
          onLayout: () => positionBubble(),
        });
        return scene;
      } catch {
        fallback2d(text.sceneMissing);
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
  let paused = false;
  let advanceTimer = 0;
  let bannerTimer = 0;
  let mood: Mood | null = null;
  /** Thứ tự món vừa bỏ vào giỏ (phím ⌫ bỏ món cuối). */
  let added: string[] = [];

  const show = (name: keyof typeof screens): void => {
    for (const [k, s] of Object.entries(screens)) s.hidden = k !== name;
  };

  // ---------------------------------------------------------------- toàn trang + tạm dừng
  const full = createFullscreen(() => backToSetup(true), "shop-full");

  /** Về màn thiết lập: bỏ ca đang chơi dở (không tính kết quả), thoát toàn trang. */
  function backToSetup(viaHistory: boolean): void {
    clearTimeout(advanceTimer);
    stopTimer();
    stopVoice();
    musicStop();
    setPaused(false);
    if (session && !session.isOver) session = null;
    scene?.pause();
    full.leave(viaHistory);
    renderLevels();
    show("setup");
  }

  function canPause(): boolean {
    return !!session && !session.isOver && !screens.play.hidden;
  }

  function setPaused(on: boolean): void {
    if (on && !canPause()) return;
    if (paused === on) return;
    paused = on;
    pausedEl.hidden = !on;
    setMusicDucked(on);
    if (on) {
      clearTimeout(advanceTimer);
      stopVoice();
      scene?.pause();
      syncMirrors();
      el<HTMLButtonElement>(root, '[data-act="resume"]').focus({ preventScroll: true });
    } else {
      scene?.resume();
      lastTick = performance.now();
      positionBubble();
      scheduleAdvance();
      if (!screens.play.hidden) el<HTMLButtonElement>(root, '[data-act="pause"]').focus({ preventScroll: true });
    }
  }

  /** Cảnh 3D, màn rộng: đặt bong bóng thoại cạnh ngực khách (trước mặt quầy, không che kệ), giữ trong khung cảnh. */
  function positionBubble(): void {
    const wide = matchMedia("(min-width: 40rem)").matches;
    if (!scene || !use3d() || !wide) {
      bubble.style.removeProperty("--bx");
      bubble.style.removeProperty("--by");
      return;
    }
    const a = scene.bubbleAnchor();
    const w = sceneBox.clientWidth, h = sceneBox.clientHeight;
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    const hudH = el(root, ".shop-hud").offsetHeight + 8;
    const left = Math.min(Math.max(8, a.x * w + 14), Math.max(8, w - bw - 8));
    const top = Math.min(Math.max(hudH, a.y * h - bh / 2), Math.max(hudH, h - bh - 8));
    bubble.style.setProperty("--bx", `${Math.round(left)}px`);
    bubble.style.setProperty("--by", `${Math.round(top)}px`);
  }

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
    full.enter();
    history.replaceState(history.state, "", `?${qs}`);
    root.dataset.mode = mode.id;
    pausedEl.hidden = true;
    paused = false;
    show("play");
    if (opt.three.checked) {
      root.classList.add("is-3d");
      stage.hidden = false;
      await ensureScene();
    } else {
      root.classList.remove("is-3d");
      stage.hidden = true;
    }
    scene?.resume();
    hud.patienceBar.hidden = session.patienceMs === null;
    clearTimeout(advanceTimer);
    musicStart();
    setMusicIntensity(0, false);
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
      if (document.hidden || !session || paused) return;
      const r = session.tick(dt);
      renderHud();
      updateMood();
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
    hud.lives.setAttribute("aria-label", fill(text.lives, { n: session.lives }));
    hud.combo.textContent = `×${session.combo}`;
    hud.comboBox.dataset.on = session.combo >= 2 ? "1" : "";
    hud.comboBox.dataset.rush = session.isRush ? "1" : "";
    hud.coins.textContent = formatNumberJa(session.coins);
    hud.progress.textContent = fill(text.customer, { n: session.index + 1, total: session.orders.length });
    if (session.patienceMs !== null) {
      const pct = (session.remainingMs / session.patienceMs) * 100;
      hud.patience.style.width = `${pct}%`;
      hud.patience.dataset.low = pct < 30 ? "1" : "";
    }
  }

  /** Tâm trạng khách (Q4): mặt 3D, avatar 2D, màu thanh kiên nhẫn; báo trình đọc màn hình một lần khi sắp hết. */
  function updateMood(): void {
    if (!session) return;
    const m = moodOf(session.remainingMs, session.patienceMs);
    if (m === mood) return;
    mood = m;
    bubble.dataset.mood = m;
    avatar.textContent = MOOD_EMOJI[m];
    scene?.setMood(m);
    moodLive.textContent = m === "angry" && session.phase === "serving" ? text.impatient : "";
  }

  /** Nhãn đếm to nổi lên ở giỏ (Q3): 3D tại giỏ trên quầy, 2D trên thanh giỏ ở khay. */
  function countPop(label: string): void {
    root.dataset.countLast = label; // e2e đọc
    const pop = document.createElement("span");
    pop.className = "shop-countpop";
    pop.lang = "ja";
    pop.textContent = label;
    pop.setAttribute("aria-hidden", "true");
    if (scene && use3d()) {
      const a = scene.basketAnchor();
      pop.style.left = `${a.x * sceneBox.clientWidth}px`;
      pop.style.top = `${a.y * sceneBox.clientHeight}px`;
      sceneBox.append(pop);
    } else {
      pop.style.left = "3rem";
      pop.style.top = "0";
      basketBar.append(pop);
    }
    setTimeout(() => pop.remove(), 900);
  }

  /** Đếm to số món `id` đang có trong giỏ (chỉ màn dễ, không "Chỉ nghe"). */
  function countAloud(id: string): void {
    if (!session || !countWhilePlaying(level, opt.listen.checked)) return;
    const n = session.basket.get(id) ?? 0;
    if (n <= 0) return;
    const label = countLabel(data, itemById.get(id)!, n);
    countPop(label);
    if (opt.sound.checked) speakJa(label, 1.15);
  }

  function showBanner(message: string): void {
    clearTimeout(bannerTimer);
    banner.textContent = message;
    banner.dataset.show = "1";
    bannerTimer = window.setTimeout(() => (banner.dataset.show = ""), BANNER_MS);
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
    if (session.basket.size === 0) basketEl.textContent = text.empty;
    added = added.filter((id) => session!.basket.has(id));
    for (const [id, n] of session.basket) {
      const i = itemById.get(id)!;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shop-chip";
      b.dataset.remove = id;
      b.title = text.removeOne;
      b.append(itemFigure(i), ` ${itemName(i)} ×${n}`);
      b.setAttribute("aria-label", fill(text.inBasket, { item: itemName(i), n }));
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
    added = [];
    mood = null;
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
        ...o.shelf.map((id, idx) => {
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
          const key = document.createElement("span");
          key.className = "shop-item-key";
          key.textContent = String(idx + 1);
          key.setAttribute("aria-hidden", "true");
          b.append(key, itemFigure(i), name, vi, n);
          b.setAttribute("aria-label", fill(text.takeOne, { item: itemName(i), meaning: i.meaning }));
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
        const label = document.createElement("span");
        label.lang = "ja";
        if (o.mode === "counter") {
          const c = data.counters[x]!;
          label.textContent = `～${c.char}`;
          if (c.kana !== c.char) {
            const sub = document.createElement("small");
            sub.textContent = ` ${c.kana}`;
            label.append(sub);
          }
        } else label.textContent = x;
        b.append(key, label);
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
        a.textContent = text.total;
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
    updateMood();
    playSfx("bell");
    speakOrder();
    positionBubble();
  }

  function speakOrder(): void {
    if (!session || !opt.sound.checked) return;
    const o = session.current;
    if (o.mode === "counter") return;
    // hạ nhạc nền trong lúc khách nói (đề nghe phải rõ)
    if (speakJa(speechFromRuby(o.ja), 0.9, () => setMusicDucked(paused))) setMusicDucked(true);
  }

  function addItem(id: string): void {
    if (!session?.add(id)) return;
    added.push(id);
    playSfx("pick");
    renderBasket();
    if (scene && use3d()) scene.updateBasket(session.basket, id);
    countAloud(id);
  }
  function removeItem(id: string): void {
    if (!session?.remove(id)) return;
    playSfx("drop");
    renderBasket();
    if (scene && use3d()) scene.updateBasket(session.basket);
    countAloud(id);
  }

  function describe(o: Order): { detail: string; href: string } {
    const ctr = (id: string) => data.counters[id]!;
    if (o.mode === "sell") {
      const c = ctr(o.item.counter);
      return { detail: fill(text.wanted, { item: itemName(o.item), n: o.n, counter: c.char, reading: o.reading }), href: c.href };
    }
    if (o.mode === "stock") {
      const c = ctr(o.item.counter);
      return { detail: `${itemName(o.item)} ${o.n}${c.char} = ${o.answer}`, href: c.href };
    }
    if (o.mode === "counter") {
      const c = ctr(o.item.counter);
      const also = o.item.also.map((id) => `～${ctr(id).char}`).join(", ");
      return { detail: `${itemName(o.item)}: ${o.answer} · ${c.name}${also ? fill(text.also, { counters: also }) : ""}`, href: c.href };
    }
    return { detail: fill(text.totalOf, { answer: o.answer }), href: "dem-so/en/" };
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
    el(fb, "[data-fb-title]").textContent = r.ok
      ? `✓ ありがとうございます！ +${r.coins} 🪙${r.rush ? text.rushPart : ""}`
      : r.timeout
        ? text.left
        : text.wrong;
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
    // giờ cao điểm (Q5): vào ở đúng đơn thứ RUSH_COMBO liên tiếp, ra khi sai
    if (r.ok && r.rush && session.combo === RUSH_COMBO) {
      showBanner(text.rush);
      playSfx("win");
      setMusicIntensity(2, false);
    } else if (!r.ok) setMusicIntensity(0, false);
    // bán hàng sai / hết giờ: đếm lại 1 → n món khách cần (Q3); đúng ở màn không đếm khi chơi: hiện nhãn số cuối
    if (o.mode === "sell" && !r.ok && opt.sound.checked) speakJa(countSequence(data, o.item, o.n).join("、"), 1.1);
    if (o.mode === "sell" && r.ok && !countWhilePlaying(level, opt.listen.checked)) countPop(countLabel(data, o.item, o.n));
    moodLive.textContent = "";
    renderHud();
    const last = session.lives <= 0 || r.index + 1 >= session.orders.length;
    const next = el<HTMLButtonElement>(fb, '[data-act="next"]');
    next.textContent = last ? text.showResult : r.ok ? text.next : text.nextCustomer;
    next.focus({ preventScroll: true });
    scheduleAdvance();
  }

  /** Trả lời đúng → tự sang khách sau AUTO_NEXT_MS (D1); sai / hết giờ → chờ bấm để đọc giải thích. */
  function scheduleAdvance(): void {
    clearTimeout(advanceTimer);
    if (!session || session.phase !== "feedback" || !session.lastResult?.ok || paused) return;
    advanceTimer = window.setTimeout(next, AUTO_NEXT_MS);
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
    clearTimeout(advanceTimer);
    if (!session || session.phase !== "feedback" || paused) return;
    const hadFocus = fb.contains(document.activeElement);
    session.next();
    el(root, '[data-act="clear"]').removeAttribute("disabled");
    if (session.isOver) return finish();
    renderOrder();
    startTimer();
    // tiêu điểm về khay (nút "Tiếp" vừa ẩn): lựa chọn đầu, hoặc khay của Bán hàng
    if (hadFocus) {
      const first = optionsEl.querySelector<HTMLButtonElement>("[data-option]");
      if (first && !optionsEl.hidden) first.focus({ preventScroll: true });
      else tray.focus({ preventScroll: true });
    }
  }

  function finish(): void {
    if (!session) return;
    clearTimeout(advanceTimer);
    stopTimer();
    stopVoice();
    musicStop();
    setPaused(false);
    session.quit();
    const sum = summarize(session);
    progress = recordRound(progress, level.id, mode.id, sum.stars, sum.coins);
    saveProgress();
    renderLevels();
    show("summary");
    el(root, "[data-sum-stars]").textContent = "★".repeat(sum.stars) + "☆".repeat(3 - sum.stars);
    el(root, "[data-sum-stars]").setAttribute("aria-label", fill(text.stars3, { n: sum.stars }));
    el(root, "[data-sum-title]").textContent = sum.failed ? (session.lives <= 0 ? text.outOfLives : text.stopped) : sum.stars === 3 ? text.perfect : text.done;
    el(root, "[data-sum-text]").textContent =
      fill(text.summary, {
        level: text.levels[level.id].label,
        mode: text.modes[mode.id].label,
        correct: sum.correct,
        served: sum.served,
        shift: sum.served < sum.total ? fill(text.shift, { n: sum.total }) : "",
        coins: formatNumberJa(sum.coins),
        combo: sum.bestCombo,
      });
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
    else if (act === "pause") setPaused(!paused);
    else if (act === "resume") setPaused(false);
    else if (act === "exit") backToSetup(false);
    else if (act === "speak") {
      speakOrder();
      say.classList.remove("is-hidden");
    } else if (act === "setup") backToSetup(false); else if (act === "next-level") {
      const nl = LEVELS.find((l) => l.id === level.id + 1);
      if (nl) for (const i of levelInputs) i.checked = Number(i.value) === nl.id;
      void start();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (screens.play.hidden || !session || session.isOver || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" || e.key === "p" || e.key === "P") {
      e.preventDefault();
      setPaused(!paused);
      return;
    }
    if (paused) return;
    if ((e.target as HTMLElement).closest("input, select, textarea")) return;
    const sell = session.current.mode === "sell";
    if (session.phase === "feedback" && e.key === "Enter") {
      e.preventDefault();
      next();
    } else if (e.key === "r" || e.key === "R") {
      if (!speakBtn.hidden) speakBtn.click();
    } else if (session.phase === "serving" && sell && /^[1-6]$/.test(e.key)) {
      const o = session.current;
      const id = o.mode === "sell" ? o.shelf[Number(e.key) - 1] : undefined;
      if (id) addItem(id);
    } else if (session.phase === "serving" && sell && e.key === "Backspace") {
      e.preventDefault();
      const id = added.at(-1);
      if (id) removeItem(id);
    } else if (session.phase === "serving" && !sell && /^[1-4]$/.test(e.key)) {
      const b = optionsEl.querySelectorAll<HTMLButtonElement>("[data-option]")[Number(e.key) - 1];
      b?.click();
    } else if (session.phase === "serving" && e.key === "Enter" && session.current.mode === "sell" && !(e.target as HTMLElement).closest("button")) {
      e.preventDefault();
      submitBtn.click();
    }
  });

  speakBtn.hidden = !hasJaVoice();
  onVoicesChanged(() => (speakBtn.hidden = !hasJaVoice()));
  // ẩn tab giữa ca → tự tạm dừng (đồng hồ, giọng, nhạc)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && canPause()) setPaused(true);
  });
  window.addEventListener("pagehide", () => {
    stopTimer();
    stopVoice();
    musicStop();
    scene?.dispose();
    scene = null;
  });
  root.dataset.ready = "1";
}
