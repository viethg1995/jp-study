// Điều khiển trang game phi thuyền (plan/phi-thuyen-chu Q3–Q6; nguồn đề Từ vựng / Kanji: plan/phi-thuyen-kanji Q1)
// — chạy trên trình duyệt. Mọi chỗ khác nhau giữa hai game đọc từ `source` (source.ts).
// Chữ (nhãn thiên thạch, lựa chọn, ô gõ) luôn là DOM — bàn phím, trình đọc màn hình. Hình vẽ ở lớp dưới:
// Canvas 2D (render2d.ts, luôn có) hoặc three (scene3d.ts, tải động khi bật 3D), cùng tọa độ (layout.ts).
import { audioUrl } from "../../audio.ts";
import { play as playAudio, stop as stopAudio } from "../../audio-player.ts";
import { uniqueById } from "../../quiz/chunks.ts";
import { mulberry32, randomSeed } from "../../quiz/random.ts";
import { toKana } from "../../quiz/romaji.ts";
import { readingOf } from "../../quiz/typing.ts";
import type { Deck, QuizItem } from "../../quiz/types.ts";
import { countWrong, parseStore, recordAnswer } from "../../quiz/wrong.ts";
import { KEYS, readString, writeString } from "../../storage.ts";
import { el, reducedMotion, rubyNodes, touchFirst } from "../common/env.ts";
import { musicStart, musicStop, setMusicDucked, setMusicEnabled, setMusicIntensity } from "../common/music.ts";
import { playSfx, setSoundEnabled } from "../common/sfx.ts";
import { inputKey, pickRound, pickWrong, type ShipQuestion } from "./deck.ts";
import { SHIP_POS, bossPos, rockPos } from "./layout.ts";
import { type AnswerMode, DEFAULT_SPEED, isSpeed, SPEEDS, type ShipSpeed, speedFactor } from "./levels.ts";
import { type ShipProgress, isUnlocked, lessonStars, parseProgress, recordRound, totalStars } from "./progress.ts";
import { createShip2D } from "./render2d.ts";
import { BOSS_R, Pilot, ROCK_R, type SceneState, type ShipScene } from "./scene-types.ts";
import { drawShip2D, isShipModel, SHIP_MODELS, shipModel, shipUnlocked } from "./ships.ts";
import { type Rock, type ShipEvent, ShipSession, type ShipSummary, summarize } from "./session.ts";
import {
  findMode,
  isLevelOf,
  isViewOf,
  lessonChunkPaths,
  lessonsIn,
  levelChunkPaths,
  rangeOf,
  roundConfig,
  type ShipModeDef,
  type ShipSourceData,
} from "./source.ts";
import { kanjiSay } from "./sources/kanji.ts";

const ANSWER_SLUG: Record<AnswerMode, string> = { type: "go", pick: "chon" };
const MAX_STEP_MS = 100;

/** Chữ thường của chuỗi ruby (bỏ furigana) — nhãn aria. */
const plain = (ruby: string): string => ruby.replace(/\{([^|}]*)\|[^}]*\}/g, "$1");
const vocabIdOf = (q: ShipQuestion): string => q.id.slice(q.id.indexOf(":") + 1);

/** Đề có `[[…]]` (Kanji Cách đọc: `[[大]]学`) → tô sáng phần đó; còn lại ruby như thường. */
function promptNodes(s: string): Node[] {
  if (!s.includes("[[")) return rubyNodes(s);
  return s.split(/(\[\[.+?\]\])/).flatMap((part) => {
    const m = /^\[\[(.+)\]\]$/.exec(part);
    if (!m) return part ? rubyNodes(part) : [];
    const b = document.createElement("b");
    b.className = "ship-hl";
    b.append(...rubyNodes(m[1]!));
    return [b];
  });
}

export function mountShip(root: HTMLElement, source: ShipSourceData, base: string): void {
  const audioIds = new Set(source.audioIds);
  const Unit = source.unit.charAt(0).toUpperCase() + source.unit.slice(1);
  root.dataset.source = source.id;
  const screens = {
    setup: el(root, '[data-screen="setup"]'),
    play: el(root, '[data-screen="play"]'),
    summary: el(root, '[data-screen="summary"]'),
  };
  const opt = {
    three: el<HTMLInputElement>(root, "#ship-3d"),
  };
  const hud = {
    lives: el(root, '[data-hud="lives"]'),
    progress: el(root, '[data-hud="progress"]'),
    combo: el(root, '[data-hud="combo"]'),
    score: el(root, '[data-hud="score"]'),
  };
  const hudCells = [...hud.lives.querySelectorAll<HTMLElement>(".ship-cells > i")];
  const hudSegs = [...root.querySelectorAll<HTMLElement>("[data-seg] > b")];
  const hudTrack = el(root, ".ship-track");
  const bannerEl = el(root, "[data-banner]");
  const field = el(root, "[data-field]");
  const stage = el(root, "[data-stage]");
  const rocksEl = el(root, "[data-rocks]");
  const bossEl = el(root, "[data-boss]");
  const bossHp = el(root, "[data-boss-hp]");
  const bossLabel = el(root, "[data-boss-label]");
  const pauseEl = el(root, "[data-paused]");
  const speakBtn = el<HTMLButtonElement>(root, '[data-act="speak"]');
  const optionsEl = el(root, "[data-options]");
  const typeForm = el<HTMLFormElement>(root, "[data-type-form]");
  const typeInput = el<HTMLInputElement>(root, "#ship-input");
  const logEl = el(root, "[data-log]");
  const noteEl = el(root, "[data-note]");
  const startBtn = el<HTMLButtonElement>(root, '[data-act="start"]');
  const wrongBtn = el<HTMLButtonElement>(root, '[data-act="wrong"]');
  const lessonsEl = el(root, "[data-lessons]");

  const params = new URLSearchParams(location.search);
  const fixedSeed = params.get("seed") !== null ? Number(params.get("seed")) >>> 0 : null;
  const progressKey = KEYS[source.progressKey];
  let progress: ShipProgress = parseProgress(readString(progressKey));
  const saveProgress = (): void => writeString(progressKey, JSON.stringify(progress));

  // ---------------------------------------------------------------- thiết lập
  const radios = (name: string): HTMLInputElement[] => [...root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];
  const levelInputs = radios("ship-level");
  const viewInputs = radios("ship-view");
  const modeInputs = radios("ship-mode");
  const answerInputs = radios("ship-answer");
  const speedInputs = radios("ship-speed");
  const shipInputs = radios("ship-model");
  const currentSpeed = (): ShipSpeed => {
    const v = checked(speedInputs);
    return isSpeed(v) ? v : DEFAULT_SPEED;
  };
  const checked = (xs: HTMLInputElement[]): string | undefined => xs.find((i) => i.checked)?.value;
  const currentLevel = (): string => {
    const v = checked(levelInputs);
    return v !== undefined && isLevelOf(source, v) ? v : source.levels[0]!.id;
  };
  /** Cách xếp bài (Kanji gt / tv); null = nguồn chỉ có một cách. */
  const currentView = (): string | null => {
    if (!source.views) return null;
    const v = checked(viewInputs);
    return v !== undefined && isViewOf(source, v) ? v : source.views[0]!.id;
  };
  const currentRange = () => rangeOf(source, currentLevel(), currentView());
  const currentMode = (): ShipModeDef => findMode(source, checked(modeInputs)) ?? source.modes[0]!;
  const currentAnswer = (): AnswerMode => (currentMode().typing !== null && checked(answerInputs) === "type" ? "type" : "pick");
  const currentLesson = (): number => Number(checked(radios("ship-lesson")) ?? currentRange().from);

  // giá trị ban đầu: URL > đã lưu > mặc định
  const urlLevel = params.get("cap");
  if (isLevelOf(source, urlLevel)) for (const i of levelInputs) i.checked = i.value === urlLevel;
  const urlView = params.get("xep");
  if (isViewOf(source, urlView)) for (const i of viewInputs) i.checked = i.value === urlView;
  const urlMode = findMode(source, params.get("che-do"));
  if (urlMode) for (const i of modeInputs) i.checked = i.value === urlMode.id;
  const urlAnswer = params.get("tra-loi");
  const answerDefault: AnswerMode =
    urlAnswer === "go" ? "type" : urlAnswer === "chon" ? "pick" : (progress.answer ?? (touchFirst() ? "pick" : "type"));
  for (const i of answerInputs) i.checked = i.value === answerDefault;
  if (urlAnswer === "go" || urlAnswer === "chon") progress = { ...progress, answer: answerDefault };
  const urlSpeed = params.get("toc-do");
  if (isSpeed(urlSpeed)) progress = { ...progress, speed: urlSpeed };
  for (const i of speedInputs) i.checked = i.value === progress.speed;
  if (params.get("3d") === "0") opt.three.checked = false;
  if (reducedMotion()) {
    opt.three.checked = false;
    noteEl.textContent = "Máy đang bật giảm chuyển động → mặc định giao diện 2D.";
  }

  // ---------------------------------------------------------------- âm thanh: 3 công tắc riêng (thiết lập + màn tạm dừng)
  type AudioPart = "music" | "sfx" | "speak";
  const audioInputs = [...root.querySelectorAll<HTMLInputElement>("input[data-audio]")];
  const soundBtn = el<HTMLButtonElement>(root, '[data-act="sound"]');
  const audioOn = (k: AudioPart): boolean => (k === "music" ? progress.music : k === "sfx" ? progress.sfx : progress.speakHit);
  function applyAudio(): void {
    for (const i of audioInputs) i.checked = audioOn(i.dataset.audio as AudioPart);
    setMusicEnabled(progress.music);
    setSoundEnabled(progress.sfx);
    const muted = !progress.music && !progress.sfx && !progress.speakHit;
    soundBtn.classList.toggle("is-muted", muted);
    soundBtn.setAttribute("aria-label", muted ? "Âm thanh (đang tắt hết)" : "Âm thanh");
  }
  for (const i of audioInputs)
    i.addEventListener("change", () => {
      const k = i.dataset.audio as AudioPart;
      const on = i.checked;
      progress = k === "music" ? { ...progress, music: on } : k === "sfx" ? { ...progress, sfx: on } : { ...progress, speakHit: on };
      if (k === "speak" && !on) stopAudio();
      saveProgress();
      applyAudio();
    });
  applyAudio();

  // ---------------------------------------------------------------- chọn phi thuyền (mở theo tổng sao)
  const previews = [...root.querySelectorAll<HTMLCanvasElement>("canvas[data-ship-preview]")];
  function renderShips(): void {
    const total = progress.unlockAll ? Number.MAX_SAFE_INTEGER : totalStars(progress);
    let pick = shipModel(progress.ship);
    if (!shipUnlocked(pick, total)) pick = SHIP_MODELS[0]!;
    for (const i of shipInputs) {
      const m = shipModel(i.value);
      const open = shipUnlocked(m, total);
      i.disabled = !open;
      i.checked = m.id === pick.id;
      const card = i.closest<HTMLElement>("[data-ship-model]")!;
      el(card, "[data-ship-req]").textContent = open ? (m.stars ? `${m.stars}★ ✓` : "Có sẵn") : `🔒 ${m.stars}★`;
      card.title = open ? m.desc : `${m.desc} — cần tổng ${m.stars}★`;
    }
    el(root, "[data-ship-total]").textContent =
      `Tổng sao: ${progress.unlockAll ? "—" : totalStars(progress)}★ · tàu mới mở theo tổng sao. Chỉ khác hình dáng, luật chơi như nhau.`;
  }
  function drawPreviews(): void {
    for (const c of previews) {
      const ctx = c.getContext("2d");
      if (!ctx) continue;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.save();
      ctx.translate(c.width / 2, c.height * 0.46);
      drawShip2D(ctx, shipModel(c.dataset.shipPreview), c.width * 0.33, 0, true);
      ctx.restore();
    }
  }
  const currentShip = () => shipModel(checked(shipInputs));
  for (const i of shipInputs)
    i.addEventListener("change", () => {
      const v = checked(shipInputs);
      if (!isShipModel(v)) return;
      progress = { ...progress, ship: v };
      saveProgress();
    });
  renderShips();
  drawPreviews();

  let wantLesson = Number(params.get("bai")) || null;

  function renderLessons(): void {
    const level = currentLevel();
    const view = currentView();
    const range = currentRange();
    const keep = wantLesson ?? currentLesson();
    wantLesson = null;
    lessonsEl.replaceChildren(
      ...lessonsIn(range).map((n) => {
        const open = isUnlocked(progress, level, n, range, view);
        const label = document.createElement("label");
        label.className = "ship-lesson";
        const input = document.createElement("input");
        input.type = "radio";
        input.name = "ship-lesson";
        input.value = String(n);
        input.className = "sr-only";
        input.disabled = !open;
        const num = document.createElement("span");
        num.className = "font-semibold";
        num.textContent = String(n);
        const stars = document.createElement("span");
        stars.className = "ship-stars";
        stars.dataset.stars = "";
        const s = lessonStars(progress, level, n, view);
        stars.textContent = open ? "★".repeat(s) + "☆".repeat(3 - s) : "🔒";
        label.title = open ? `Bài ${n}` : `Bài ${n}: cần ≥ 1★ ở bài ${n - 1}`;
        label.append(input, num, stars);
        return label;
      }),
    );
    const inputs = radios("ship-lesson");
    const want = inputs.find((i) => Number(i.value) === keep && !i.disabled);
    // mặc định: bài mở cao nhất
    (want ?? inputs.filter((i) => !i.disabled).at(-1) ?? inputs[0]!).checked = true;
    el<HTMLButtonElement>(root, '[data-act="unlock"]').hidden = progress.unlockAll;
  }

  function renderOptions(): void {
    const mode = currentMode();
    // Nghe: chỉ chọn; đổi lại chế độ gõ được → theo lựa chọn đã lưu / thiết bị
    const typable = mode.typing !== null;
    const want: AnswerMode = typable ? (progress.answer ?? answerDefault) : "pick";
    for (const i of answerInputs) {
      if (i.value === "type") i.disabled = !typable;
      i.checked = i.value === want;
    }
    el(root, "[data-answer-note]").textContent = typable ? "" : `Chế độ ${mode.label} chỉ chọn đáp án.`;
    for (const h of root.querySelectorAll<HTMLElement>("[data-type-hint]")) h.hidden = h.dataset.typeHint !== (mode.typing ?? "kana");
    const n = countWrong(parseStore(readString(KEYS.quizWrong)), [mode.kind]);
    wrongBtn.textContent = `${Unit} hay sai (${n})`;
    wrongBtn.disabled = n === 0;
  }
  renderLessons();
  renderOptions();
  for (const i of [...levelInputs, ...viewInputs]) i.addEventListener("change", renderLessons);
  for (const i of modeInputs) i.addEventListener("change", renderOptions);
  for (const i of answerInputs)
    i.addEventListener("change", () => {
      progress = { ...progress, answer: i.value === "type" ? "type" : "pick" };
      saveProgress();
    });
  for (const i of speedInputs)
    i.addEventListener("change", () => {
      progress = { ...progress, speed: currentSpeed() };
      saveProgress();
    });
  el(root, '[data-act="unlock"]').addEventListener("click", () => {
    progress = { ...progress, unlockAll: true };
    saveProgress();
    renderLessons();
    renderShips();
  });

  // ---------------------------------------------------------------- tải đề
  const cache = new Map<string, Promise<QuizItem[]>>();
  const load = (path: string): Promise<QuizItem[]> => {
    let p = cache.get(path);
    if (!p) {
      p = fetch(`${base}/${path}`)
        .then((r) => {
          if (!r.ok) throw new Error(`${r.status} ${path}`);
          return r.json() as Promise<Deck>;
        })
        .then((d) => d.items);
      p.catch(() => cache.delete(path));
      cache.set(path, p);
    }
    return p;
  };
  const loadAll = async (paths: string[]): Promise<QuizItem[]> => uniqueById((await Promise.all(paths.map(load))).flat());

  // ---------------------------------------------------------------- lớp vẽ (2D canvas / 3D)
  let scene: ShipScene | null = null;
  let sceneKind: "2d" | "3d" | null = null;
  const pilot = new Pilot();

  function use2d(msg?: string): void {
    scene?.dispose();
    root.classList.remove("is-3d");
    scene = createShip2D(stage, { onFail: () => undefined, state: sceneState, ship: currentShip });
    sceneKind = "2d";
    if (msg) {
      opt.three.checked = false;
      noteEl.textContent = msg;
    }
  }

  async function ensureScene(): Promise<void> {
    const want = opt.three.checked ? "3d" : "2d";
    if (scene && sceneKind === want) return;
    if (want === "2d") return use2d();
    try {
      const mod = await import("./scene3d.ts");
      if (!mod.webglAvailable()) return use2d("Trình duyệt không hỗ trợ WebGL → dùng cảnh 2D.");
      scene?.dispose();
      scene = mod.createShipScene(stage, { onFail: () => use2d("Cảnh 3D gặp lỗi → chuyển sang cảnh 2D."), state: sceneState, ship: currentShip });
      sceneKind = "3d";
      root.classList.add("is-3d");
    } catch {
      use2d("Không tải được cảnh 3D → dùng cảnh 2D.");
    }
  }

  function sceneState(): SceneState {
    const ship = { x: pilot.x, y: SHIP_POS.y, bank: pilot.bank };
    if (!session) return { rocks: [], boss: null, ship, speed: 0 };
    return {
      rocks: session.rocks.map((r) => ({ uid: r.uid, ...rockPos(r.lane, r.progress), danger: r.progress > 0.75 })),
      boss: session.boss && session.phase === "boss" ? { ...bossPos(session.boss.progress), hp: session.boss.queue.length / session.boss.max } : null,
      ship,
      speed: session.phase === "boss" ? 0.7 : session.wave / 2,
    };
  }

  /** Tàu tự lái tới thiên thạch nguy hiểm nhất (gần tàu nhất) / trùm. */
  function pilotTarget(): number | null {
    if (!session) return null;
    if (session.phase === "boss") return 0.5;
    const r = [...session.rocks].sort((a, b) => b.progress - a.progress)[0];
    return r ? rockPos(r.lane, r.progress).x : null;
  }

  // bán kính đá / trùm (px) → nhãn DOM nằm ngay dưới hình
  new ResizeObserver(() => {
    const u = Math.min(field.clientWidth, field.clientHeight);
    field.style.setProperty("--rock-r", `${(ROCK_R * u).toFixed(1)}px`);
    field.style.setProperty("--boss-r", `${(BOSS_R * u).toFixed(1)}px`);
  }).observe(field);

  // ---------------------------------------------------------------- màn chơi
  let session: ShipSession | null = null;
  let mode: ShipModeDef = source.modes[0]!;
  let level = source.levels[0]!.id;
  let view: string | null = null;
  let speed: ShipSpeed = DEFAULT_SPEED;
  let lesson = 1;
  let review = false;
  let raf = 0;
  let last = 0;
  let paused = false;
  /** Đoạn kết (trùm / tàu nổ) trước màn tổng kết; bấm ✕ Kết thúc thì bỏ qua. */
  let finaleTimer = 0;
  let quitting = false;
  const rockEls = new Map<number, HTMLElement>();

  const show = (name: keyof typeof screens): void => {
    for (const [k, s] of Object.entries(screens)) s.hidden = k !== name;
  };

  // ---------------------------------------------------------------- toàn trang
  // Vào màn chơi → html.ship-full: header trượt lên, menu trái thu lại, khung game phủ cả trang (CSS ở ShipGame.astro).
  // Thêm một mục lịch sử: nút Back của trình duyệt = thoát về bố cục thường (màn thiết lập).
  const FULL = "ship-full";
  const isFull = (): boolean => document.documentElement.classList.contains(FULL);
  function enterFull(): void {
    if (isFull()) return;
    document.documentElement.classList.add(FULL);
    const navOpen = document.getElementById("nav-open");
    if (navOpen instanceof HTMLInputElement) navOpen.checked = false;
    history.pushState({ shipFull: 1 }, "", location.href);
    window.scrollTo(0, 0);
  }
  function leaveFull(viaHistory: boolean): void {
    if (!isFull()) return;
    document.documentElement.classList.remove(FULL);
    // bỏ mục lịch sử đã thêm (popstate sau đó thấy đã thoát → bỏ qua)
    if (!viaHistory && (history.state as { shipFull?: number } | null)?.shipFull) history.back();
  }
  function backToSetup(viaHistory: boolean): void {
    clearTimeout(finaleTimer);
    endFinale();
    if (session && !session.isOver) {
      // bỏ lượt đang chơi (không tính kết quả)
      cancelAnimationFrame(raf);
      raf = 0;
      session = null;
      scene?.pause();
    }
    stopAudio();
    musicStop();
    leaveFull(viaHistory);
    renderLessons();
    renderShips();
    renderOptions();
    show("setup");
  }
  window.addEventListener("popstate", () => {
    if (isFull()) backToSetup(true);
  });

  async function start(asReview: boolean): Promise<void> {
    mode = currentMode();
    level = currentLevel();
    view = currentView();
    lesson = currentLesson();
    review = asReview;
    const answer = currentAnswer();
    const seed = fixedSeed ?? randomSeed();
    const rng = mulberry32(seed);
    startBtn.disabled = wrongBtn.disabled = true;
    const label = startBtn.textContent;
    startBtn.textContent = "Đang tải…";
    let questions: ShipQuestion[];
    try {
      if (review) {
        const items = await loadAll(levelChunkPaths(source, mode, level, view));
        questions = pickWrong(items, parseStore(readString(KEYS.quizWrong)), answer === "type", rng, roundConfig(source, mode));
      } else {
        const items = await loadAll(lessonChunkPaths(source, mode, level, view, lesson));
        questions = pickRound(items, lesson, answer === "type", rng, roundConfig(source, mode));
      }
    } catch {
      noteEl.textContent = "Không tải được dữ liệu từ vựng — kiểm tra kết nối mạng rồi thử lại.";
      return;
    } finally {
      startBtn.disabled = false;
      startBtn.textContent = label;
      renderOptions();
    }
    if (questions.length === 0) {
      noteEl.textContent = review ? "Không có từ hay sai ở cấp + chế độ này." : "Bài này không có từ cho chế độ này.";
      return;
    }
    noteEl.textContent = "";
    speed = currentSpeed();
    session = new ShipSession({ answer, rng, questions, typing: mode.typing ?? "kana", speed: speedFactor(speed) });
    const qs = new URLSearchParams({ cap: level, ...(view ? { xep: view } : {}), bai: String(lesson), "che-do": mode.id, "tra-loi": ANSWER_SLUG[answer] });
    if (speed !== DEFAULT_SPEED) qs.set("toc-do", speed);
    if (review) qs.set("on", "sai");
    if (fixedSeed !== null) qs.set("seed", String(fixedSeed));
    if (!opt.three.checked) qs.set("3d", "0");
    enterFull();
    history.replaceState(history.state, "", `?${qs}`);
    root.dataset.mode = mode.id;
    typeInput.placeholder = mode.typing === "hv" ? "gõ âm Hán-Việt, không dấu… (hoc)" : "gõ cách đọc… (gakusei)";
    typeInput.setAttribute("aria-label", mode.typing === "hv" ? "Gõ âm Hán-Việt" : "Gõ cách đọc");
    typeInput.lang = mode.typing === "hv" ? "vi" : "ja";
    root.dataset.answer = answer;
    rocksEl.replaceChildren();
    rockEls.clear();
    bossEl.hidden = true;
    logEl.replaceChildren();
    typeForm.hidden = answer !== "type";
    optionsEl.hidden = true;
    speakBtn.hidden = !mode.listen;
    show("play");
    resetHud();
    pilot.reset();
    await ensureScene();
    scene?.reset();
    setPaused(false);
    musicStart();
    renderHud();
    if (answer === "type") typeInput.focus();
    last = performance.now();
    loop(last);
  }

  function loop(now: number): void {
    raf = 0;
    if (!session || session.isOver) return;
    const dt = Math.min(MAX_STEP_MS, Math.max(0, now - last));
    last = now;
    if (!paused) {
      for (const e of session.tick(dt)) handle(e);
      if (!session.isOver) {
        pilot.update(dt, pilotTarget());
        place();
      }
    }
    if (session && !session.isOver) raf = requestAnimationFrame(loop);
  }

  function place(): void {
    if (!session) return;
    for (const r of session.rocks) {
      const e = rockEls.get(r.uid);
      if (!e) continue;
      const p = rockPos(r.lane, r.progress);
      e.style.left = `${p.x * 100}%`;
      e.style.top = `${p.y * 100}%`;
      e.dataset.danger = r.progress > 0.75 ? "1" : "";
    }
    if (session.boss && session.phase === "boss") {
      const p = bossPos(session.boss.progress);
      bossEl.style.left = `${p.x * 100}%`;
      bossEl.style.top = `${p.y * 100}%`;
    }
  }

  function setPaused(on: boolean): void {
    paused = on;
    pauseEl.hidden = !on;
    const btn = el(root, '[data-act="pause"]');
    // chỉ đổi hình trong SVG (không ghi emoji đè icon)
    btn.querySelector("svg")!.innerHTML = on ? '<path d="M8 5l11 7-11 7z"></path>' : '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"></path>';
    btn.setAttribute("aria-label", on ? "Tiếp tục" : "Tạm dừng");
    setMusicDucked(on);
    if (on) scene?.pause();
    else {
      scene?.resume();
      last = performance.now();
      if (session?.answer === "type") typeInput.focus();
    }
  }

  // --- hiển thị đề
  function rockLabel(q: ShipQuestion): Node[] {
    if (q.audio && mode.listen) return [document.createTextNode("🔊")];
    return q.promptLang === "ja" ? promptNodes(q.prompt) : [document.createTextNode(q.prompt)];
  }

  function addRock(r: Rock): void {
    const e = document.createElement("div");
    e.className = "ship-rock";
    e.dataset.uid = String(r.uid);
    e.dataset.q = r.q.id;
    const label = document.createElement("span");
    label.className = "ship-rock-label";
    label.lang = r.q.promptLang;
    label.append(...rockLabel(r.q));
    e.append(label);
    if (r.q.hint) {
      const h = document.createElement("small");
      h.className = "ship-rock-hint";
      h.textContent = r.q.hint;
      e.append(h);
    }
    const p = rockPos(r.lane, r.progress);
    e.style.left = `${p.x * 100}%`;
    e.style.top = `${p.y * 100}%`;
    rocksEl.append(e);
    rockEls.set(r.uid, e);
  }

  function removeRock(uid: number, how: "boom" | "crash"): void {
    const e = rockEls.get(uid);
    rockEls.delete(uid);
    if (!e) return;
    e.classList.add(how === "boom" ? "is-boom" : "is-crash");
    e.removeAttribute("data-uid");
    setTimeout(() => e.remove(), reducedMotion() ? 0 : 350);
  }

  let shownOptions: string[] | null = null;
  /** Câu đang hỏi: 4 lựa chọn (chế độ chọn) + nhãn trùm. Đề của thiên thạch nằm trên chính thiên thạch. */
  function renderTarget(): void {
    if (!session) return;
    const q = session.target;
    const opts = session.targetOptions;
    optionsEl.hidden = !(q && opts);
    if (session.phase === "boss" && q) {
      bossLabel.lang = q.promptLang;
      bossLabel.replaceChildren(...rockLabel(q));
      bossLabel.dataset.q = q.id;
    }
    if (!q) return;
    optionsEl.dataset.q = q.id;
    shownOptions = opts?.options ?? null;
    if (opts) {
      optionsEl.replaceChildren(
        ...opts.options.map((o, i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "ship-option";
          b.dataset.option = String(i);
          const key = document.createElement("span");
          key.className = "ship-key";
          key.textContent = String(i + 1);
          const text = document.createElement("span");
          const ja = /[぀-ヿ㐀-鿿]/u.test(o);
          if (ja) text.lang = "ja";
          text.append(...(ja ? rubyNodes(o) : [document.createTextNode(o)]));
          b.append(key, text);
          b.setAttribute("aria-label", `${i + 1}: ${plain(o)}`);
          return b;
        }),
      );
    }
    if (mode.listen && q.audio) sayQuestion(q);
  }

  /** Câu hỏi chế độ Nghe: luôn phát (là đề bài), không theo công tắc "Đọc từ". */
  function sayQuestion(q: ShipQuestion): void {
    if (!q.audio) return;
    playAudio(`${base}/${q.audio.src}`, q.audio.say, speakBtn);
  }

  function sayWord(q: ShipQuestion): void {
    if (!progress.speakHit) return;
    if (q.audio) return playAudio(`${base}/${q.audio.src}`, q.audio.say, speakBtn);
    if (source.id === "kanji") {
      // Kanji không có mp3 → giọng Web Speech: Cách đọc đọc cả từ, chế độ khác đọc âm On/Kun đầu tiên
      const say = mode.id === "doc" ? readingOf(q.answer) : kanjiSay(q.explain);
      if (say) playAudio(null, say, speakBtn);
      return;
    }
    const id = vocabIdOf(q);
    if (audioIds.has(id)) playAudio(audioUrl(base, id), q.keys[0] ?? "", speakBtn);
  }

  /** Dòng nhật ký: ✓ / 💥 + đề → đáp án (giải thích của deck: 学生（がくせい） — học sinh). */
  function log(kind: "ok" | "bad", q: ShipQuestion, extra = ""): void {
    const p = document.createElement("p");
    p.dataset.kind = kind;
    p.dataset.q = q.id;
    const icon = document.createElement("span");
    icon.textContent = kind === "ok" ? "✓ " : "✗ ";
    const text = document.createElement("span");
    text.lang = "ja";
    text.textContent = q.explain ?? `${plain(q.prompt)} → ${plain(q.answer)}`;
    p.append(icon, text);
    if (extra) {
      const x = document.createElement("span");
      x.className = "text-ink-muted";
      x.textContent = ` ${extra}`;
      p.append(x);
    }
    logEl.prepend(p);
    while (logEl.childElementCount > 3) logEl.lastElementChild!.remove();
  }

  function flash(cls: string): void {
    if (reducedMotion()) return;
    field.classList.remove(cls);
    void field.offsetWidth;
    field.classList.add(cls);
  }

  function handle(e: ShipEvent): void {
    if (!session) return;
    switch (e.type) {
      case "spawn":
        addRock(e.rock);
        if (session.answer === "pick") renderTarget();
        break;
      case "shot":
        playSfx("shoot");
        scene?.shoot(e.rock.uid);
        removeRock(e.rock.uid, "boom");
        playSfx("boom");
        log("ok", e.rock.q, `+${e.points}`);
        sayWord(e.rock.q);
        if (session.answer === "pick") optionsEl.hidden = true;
        break;
      case "miss":
        playSfx("bad");
        flash("is-shake");
        {
          const i = e.choice === undefined ? -1 : (shownOptions?.indexOf(e.choice) ?? -1);
          const b = optionsEl.querySelector<HTMLButtonElement>(`[data-option="${i}"]`);
          if (b) {
            b.dataset.state = "bad";
            b.disabled = true;
          }
        }
        break;
      case "typo":
        playSfx("bad");
        typeForm.classList.remove("is-shake");
        void typeForm.offsetWidth;
        typeForm.classList.add("is-shake");
        break;
      case "crash":
        playSfx("hit");
        flash("is-hit");
        scene?.crash();
        if (e.rock) {
          removeRock(e.rock.uid, "crash");
          log("bad", e.rock.q);
          if (session.answer === "pick") optionsEl.hidden = true;
        } else if (session.boss?.queue[0]) log("bad", session.boss.queue[0]);
        break;
      case "boss":
        playSfx("bell");
        banner("⚠ TRÙM XUẤT HIỆN", "danger");
        bossEl.hidden = false;
        bossHp.style.width = "100%";
        renderTarget();
        break;
      case "boss-hit":
        playSfx("boom");
        scene?.shoot(-1);
        log("ok", e.q, `+${e.points}`);
        bossHp.style.width = `${(e.left / (session.boss?.max ?? 1)) * 100}%`;
        if (e.left > 0) sayWord(e.q);
        break;
      case "boss-next":
        renderTarget();
        break;
      case "over":
        finale(e.won);
        return;
    }
    renderHud();
  }

  // --- HUD: đọc trạng thái session, không giữ luật chơi riêng
  let hudWave = -1;
  let hudCombo = 0;
  let scoreShown = 0;
  let scoreRaf = 0;
  let bannerTimer = 0;

  /** Banner sự kiện ngắn giữa phía trên khung bay. */
  function banner(text: string, tone: "glow" | "danger" | "gold" = "glow"): void {
    clearTimeout(bannerTimer);
    bannerEl.textContent = text;
    bannerEl.dataset.tone = tone;
    bannerEl.classList.remove("is-on");
    void bannerEl.offsetWidth;
    bannerEl.classList.add("is-on");
    bannerTimer = window.setTimeout(() => bannerEl.classList.remove("is-on"), 1600);
  }

  function resetHud(): void {
    hudWave = -1;
    hudCombo = 0;
    scoreShown = 0;
    cancelAnimationFrame(scoreRaf);
    scoreRaf = 0;
    clearTimeout(bannerTimer);
    bannerEl.classList.remove("is-on");
    hud.score.textContent = "0";
  }

  /** Điểm đếm tăng dần tới giá trị thật (giảm chuyển động → nhảy thẳng). */
  function tweenScore(): void {
    scoreRaf = 0;
    const goal = session?.score ?? 0;
    if (reducedMotion() || goal <= scoreShown) scoreShown = goal;
    else scoreShown = Math.min(goal, scoreShown + Math.max(1, Math.ceil((goal - scoreShown) * 0.2)));
    hud.score.textContent = String(scoreShown);
    if (scoreShown !== goal) scoreRaf = requestAnimationFrame(tweenScore);
  }

  function renderHud(): void {
    if (!session) return;
    const lives = Math.max(0, session.lives);
    hud.lives.setAttribute("aria-label", `Còn ${lives} mạng`);
    hudCells.forEach((c, i) => c.classList.toggle("is-empty", i >= lives));
    const low = lives === 1 && !session.isOver;
    hud.lives.classList.toggle("is-low", low);
    field.classList.toggle("is-low", low);

    // tiến độ: 3 sóng chia đều số từ + đoạn trùm
    const boss = session.phase === "boss" ? session.boss : null;
    const per = Math.ceil(session.total / 3);
    for (let i = 0; i < 3; i++) {
      const size = Math.max(1, Math.min(per, session.total - i * per));
      const fill = Math.min(1, Math.max(0, (session.done - i * per) / size));
      hudSegs[i]!.style.width = `${fill * 100}%`;
    }
    const bossDone = boss ? boss.max - boss.queue.length : 0;
    hudSegs[3]!.style.width = boss ? `${(bossDone / Math.max(1, boss.max)) * 100}%` : "0%";
    hudTrack.classList.toggle("is-boss", Boolean(boss));
    setMusicIntensity(session.wave, Boolean(boss));
    hud.progress.textContent = boss ? `Trùm · ${bossDone}/${boss.max}` : `Sóng ${session.wave + 1} · ${session.done}/${session.total}`;
    if (!boss && session.phase === "waves" && session.wave > hudWave) {
      hudWave = session.wave;
      banner(`SÓNG ${hudWave + 1}`);
    }

    // combo: ô cố định, nảy khi tăng, vàng từ ×5, banner mỗi mốc 5
    const combo = session.combo;
    hud.combo.textContent = combo >= 2 ? `×${combo}` : "";
    hud.combo.classList.toggle("is-on", combo >= 2);
    hud.combo.classList.toggle("is-hot", combo >= 5);
    if (combo > hudCombo && combo >= 2) {
      hud.combo.classList.remove("is-bump");
      void hud.combo.offsetWidth;
      hud.combo.classList.add("is-bump");
      if (combo % 5 === 0) banner(`COMBO ×${combo}`, "gold");
    }
    hudCombo = combo;

    if (!scoreRaf && scoreShown !== session.score) scoreRaf = requestAnimationFrame(tweenScore);
  }

  // --- trả lời
  function answerTyped(value: string): void {
    if (!session || paused) return;
    const ev = session.type(value);
    if (ev.length === 0) return;
    typeInput.value = "";
    for (const e of ev) handle(e);
    place();
  }

  /** Gõ xong một cách đọc khớp thiên thạch (và không là tiền tố của cách đọc khác đang bay) → bắn luôn. */
  function autoFire(): void {
    if (!session || session.answer !== "type") return;
    const key = inputKey(typeInput.value, session.typing);
    if (!key || (session.typing === "kana" && /[a-z]/i.test(typeInput.value))) return;
    const targets = session.phase === "boss" ? (session.boss?.queue.slice(0, 1) ?? []) : session.rocks.map((r) => r.q);
    const keys = targets.flatMap((q) => q.keys);
    if (keys.includes(key) && !keys.some((k) => k !== key && k.startsWith(key))) answerTyped(typeInput.value);
  }

  let composing = false;
  typeInput.addEventListener("compositionstart", () => (composing = true));
  typeInput.addEventListener("compositionend", () => {
    composing = false;
    autoFire();
  });
  typeInput.addEventListener("input", () => {
    if (composing) return;
    if (session?.typing !== "hv") {
      const k = toKana(typeInput.value, false);
      if (k !== typeInput.value) typeInput.value = k;
    }
    autoFire();
  });
  typeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    answerTyped(typeInput.value);
  });

  function choose(i: number): void {
    if (!session || paused || optionsEl.hidden) return;
    const ev = session.choose(i);
    for (const e of ev) handle(e);
  }
  optionsEl.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-option]");
    if (b) choose(Number(b.dataset.option));
  });
  speakBtn.addEventListener("click", () => {
    const q = session?.target;
    if (q) sayQuestion(q);
  });

  // --- kết thúc
  function stopLoop(): void {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function endFinale(): void {
    finaleTimer = 0;
    delete root.dataset.finale;
    typeInput.disabled = false;
  }

  /** Thắng → trùm nổ tung; thua (hết mạng) → tàu nổ; ~2 s sau mới tổng kết. Bỏ cuộc (✕) → tổng kết ngay. */
  function finale(won: boolean): void {
    stopLoop();
    if (quitting || !session) {
      quitting = false;
      return finish();
    }
    root.dataset.finale = won ? "win" : "lose";
    optionsEl.hidden = true;
    typeInput.disabled = true;
    const calm = reducedMotion();
    if (won) {
      bossEl.hidden = true;
      scene?.bossDown();
      banner("TRÙM BỊ HẠ!", "gold");
      for (const ms of calm ? [0] : [0, 400, 800, 1000]) setTimeout(() => playSfx("boom"), ms);
    } else {
      scene?.shipDown();
      banner("PHI THUYỀN BỊ HẠ", "danger");
      playSfx("boom");
    }
    finaleTimer = window.setTimeout(finish, calm ? 600 : won ? 2000 : 1500);
  }

  function finish(): void {
    endFinale();
    stopLoop();
    stopAudio();
    if (!session) return;
    const s = summarize(session);
    // ghi câu hay sai (kết quả lần đầu của mỗi từ đã gặp)
    let store = parseStore(readString(KEYS.quizWrong));
    const now = Math.floor(Date.now() / 1000);
    for (const [id, ok] of session.results) store = recordAnswer(store, id, ok, now).store;
    writeString(KEYS.quizWrong, JSON.stringify(store));
    if (!review) {
      progress = recordRound(progress, level, lesson, mode.id, s.stars, s.score, view);
      saveProgress();
    }
    musicStop();
    playSfx(s.won ? "win" : "lose");
    renderSummary(s);
    show("summary");
    scene?.pause();
  }

  function renderSummary(s: ShipSummary): void {
    el(root, "[data-sum-stars]").textContent = "★".repeat(s.stars) + "☆".repeat(3 - s.stars);
    el(root, "[data-sum-stars]").setAttribute("aria-label", `${s.stars} sao`);
    el(root, "[data-sum-title]").textContent = s.won ? (s.stars === 3 ? "Hoàn hảo! 🚀" : "Qua màn!") : "Phi thuyền bị hạ 💥";
    el(root, "[data-sum-text]").textContent =
      `Đúng ${s.correct}/${s.total} ${source.unit} · ${s.score} điểm · combo cao nhất ×${s.bestCombo}` +
      (speed !== DEFAULT_SPEED ? ` · tốc độ ${SPEEDS.find((x) => x.id === speed)?.label.toLowerCase()}${speedFactor(speed) > 1 ? " (tối đa 2★)" : ""}` : "") +
      (review ? ` · màn ${Unit} hay sai (không tính sao)` : "");
    const box = el(root, "[data-sum-wrong-box]");
    const list = el(root, "[data-sum-wrong]");
    box.hidden = s.missed.length === 0;
    list.replaceChildren(
      ...s.missed.map((q) => {
        const li = document.createElement("li");
        li.lang = "ja";
        const a = document.createElement("a");
        a.href = `${base}/${q.href}`;
        a.className = "hover:text-primary hover:underline";
        a.textContent = q.explain ?? `${plain(q.prompt)} → ${plain(q.answer)}`;
        li.append(a);
        return li;
      }),
    );
    el<HTMLAnchorElement>(root, "[data-sum-quiz]").href = `${base}/${source.quizPath}?cap=${level}${view ? `&xep=${view}` : ""}&on=sai`;
    const nextLesson = lesson + 1;
    const nextBtn = el<HTMLButtonElement>(root, '[data-act="next-level"]');
    const range = rangeOf(source, level, view);
    nextBtn.hidden = review || !s.won || nextLesson > range.to || !isUnlocked(progress, level, nextLesson, range, view);
  }

  function quit(): void {
    if (!session || session.isOver) return;
    quitting = true;
    for (const e of session.quit()) handle(e);
    quitting = false;
  }

  // ---------------------------------------------------------------- nút + phím
  root.addEventListener("click", (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
    switch (act) {
      case "start":
        void start(false);
        break;
      case "wrong":
        void start(true);
        break;
      case "again":
        void start(review);
        break;
      case "next-level": {
        wantLesson = lesson + 1;
        renderLessons();
        void start(false);
        break;
      }
      case "setup":
        backToSetup(false);
        break;
      case "pause":
        if (session && !session.isOver) setPaused(!paused);
        break;
      case "sound":
        // bảng âm thanh nằm trong màn tạm dừng (game dừng trong lúc chỉnh)
        if (session && !session.isOver) {
          setPaused(true);
          el<HTMLInputElement>(root, "[data-sound-panel] input").focus();
        }
        break;
      case "quit":
        quit();
        break;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (screens.play.hidden || !session || session.isOver) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setPaused(!paused);
      return;
    }
    const inInput = e.target === typeInput;
    if (inInput) return;
    if (e.key === "p" || e.key === "P") setPaused(!paused);
    else if (/^[1-4]$/.test(e.key)) choose(Number(e.key) - 1);
    else if (e.key === "r" || e.key === "R") {
      const q = session.target;
      if (q) sayQuestion(q);
    }
  });

  // tab ẩn → tạm dừng (không mất mạng khi người chơi rời đi)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && session && !session.isOver && !screens.play.hidden) setPaused(true);
  });

  if (params.get("on") === "sai" && countWrong(parseStore(readString(KEYS.quizWrong)), [currentMode().kind]) > 0) {
    // vào thẳng từ link "Từ hay sai" — vẫn chờ người chơi bấm (âm thanh cần thao tác)
    wrongBtn.classList.add("ship-pulse");
  }
  root.dataset.ready = "1";
}
