// Nối DOM ↔ luật chơi ↔ cảnh của Bẻ ghi đường ray (plan/be-ghi-duong-ray Q3). Khung DOM: components/game/RailGame.astro.
// URL: ?nhom=dong-tu&che-do=chia&man=te&bai=14 · &sach=n3 · man=hay-sai (ôn câu hay sai) · &toc-do= · &seed= (cố định bộ câu, e2e) · &3d=0 (cảnh 2D).
import { fill } from "../../../i18n/format.ts";
import { jaVoice, play as playAudio, stop as stopAudio } from "../../audio-player.ts";
import { conjPath } from "../../quiz/chunks.ts";
import { CONJ_GROUP_SLUG, type ConjTable } from "../../quiz/conjugation.ts";
import { mulberry32, randomSeed } from "../../quiz/random.ts";
import { parseStore, recordAnswer } from "../../quiz/wrong.ts";
import { KEYS, readString, writeString } from "../../storage.ts";
import { mountAudioSettings } from "../common/audio-settings.ts";
import { el, reducedMotion, rubyNodes, webglAvailable } from "../common/env.ts";
import { createFullscreen } from "../common/fullscreen.ts";
import { musicStart, musicStop, setMusicDucked, setMusicIntensity } from "../common/music.ts";
import { playSfx } from "../common/sfx.ts";
import { DEFAULT_SPEED, type GameSpeed, isSpeed, SPEEDS, speedFactor } from "../common/speed.ts";
import type { RailText } from "../text.ts";
import { countRailWrong, pickRound, pickWrong, type RailQuestion, sayOf } from "./deck.ts";
import { isUnlocked, parseProgress, type RailProgress, recordRound, starsAt } from "./progress.ts";
import { createRail2D } from "./render2d.ts";
import type { RailScene, SceneState } from "./scene-types.ts";
import { type Branch, type Junction, LEGS, LOCK_AT, type RailEvent, RailSession, type RailSummary, START_LIVES, summarize } from "./session.ts";
import { signFontPx, signPieces } from "./sign-text.ts";
import { clampLesson, MAX_LESSON, modesOf, RAIL_GROUPS, RAIL_MODES, type RailBook, type RailGroup, type RailMode, type RailStage, stageLabel, stagesOf } from "./stages.ts";

const MAX_STEP_MS = 100;
/** "Tiếp tục" chỉ nhận sau bấy nhiêu ms — Enter bấm đúng lúc trật ray không tắt mất lời giải thích. */
const RESUME_GUARD_MS = 400;
/** Meme đường cụt: giữ nguyên bấy nhiêu ms rồi mờ dần MEME_FADE_MS (= transition của .rail-meme). */
const MEME_HOLD_MS = 2500;
const MEME_FADE_MS = 1000;
const FULL_CLASS = "rail-full";
/** Giá trị `man` trên URL của màn "Câu hay sai". */
const REVIEW_SLUG = "hay-sai";

/** `adj`: ID tính từ → nhóm từ (đếm câu hay sai trước khi tải bảng chia). */
export function mountRail(root: HTMLElement, base: string, adj: Readonly<Record<string, RailGroup>>, text: RailText): void {
  /** Ngôn ngữ của trang (chữ không phải tiếng Nhật trên biển). */
  const pageLang = document.documentElement.lang;
  const params = new URLSearchParams(location.search);
  const radios = (name: string): HTMLInputElement[] => [...root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];
  const checked = (name: string): string | undefined => radios(name).find((i) => i.checked)?.value;
  const check = (name: string, value: string | undefined): void => {
    const i = radios(name).find((x) => x.value === value);
    if (i) i.checked = true;
  };
  const screens = {
    setup: el(root, '[data-screen="setup"]'),
    play: el(root, '[data-screen="play"]'),
    summary: el(root, '[data-screen="summary"]'),
  };
  const show = (name: keyof typeof screens): void => {
    for (const [k, s] of Object.entries(screens)) s.hidden = k !== name;
  };

  const stagesEl = el(root, "[data-stages]");
  const wordsEl = el(root, "[data-words]");
  const lessonBox = el(root, "[data-lesson-box]");
  const lessonSel = el<HTMLSelectElement>(root, "#rail-lesson");
  const noteEl = el(root, "[data-note]");
  const threeBox = el<HTMLInputElement>(root, "#rail-3d");
  const startBtn = el<HTMLButtonElement>(root, '[data-act="start"]');
  const field = el(root, "[data-field]");
  const signsEl = el(root, "[data-signs]");
  const signs = [...signsEl.querySelectorAll<HTMLButtonElement>("[data-sign]")];
  const derailEl = el(root, "[data-derail]");
  const memeEl = el(root, "[data-meme]");
  const resumeBtn = el<HTMLButtonElement>(root, '[data-act="resume"]');
  const pausedEl = el(root, "[data-paused]");
  const timeEl = el(root, "[data-time]");
  const liveEl = el(root, "[data-live]");
  const wrongBtn = el<HTMLButtonElement>(root, '[data-act="wrong"]');
  const sayBtn = el<HTMLButtonElement>(root, '[data-act="say"]');

  let progress: RailProgress = parseProgress(readString(KEYS.gameRail));
  const save = (): void => writeString(KEYS.gameRail, JSON.stringify(progress));

  // ---------------------------------------------------------------- âm thanh
  mountAudioSettings({
    root,
    button: el<HTMLButtonElement>(root, '[data-act="sound"]'),
    text,
    get: () => progress,
    set: (patch) => {
      progress = { ...progress, ...patch };
      save();
    },
    onSpeakOff: stopAudio,
  });
  let duckTimer = 0;
  /** Đọc bằng giọng ja của máy (không có mp3 cho dạng chia); nhạc nhỏ lại trong lúc đọc. Máy không có giọng → bỏ qua. */
  function say(q: RailQuestion): void {
    const kana = sayOf(q);
    if (!jaVoice() || !kana) return;
    playAudio(null, kana, sayBtn);
    setMusicDucked(true);
    clearTimeout(duckTimer);
    duckTimer = window.setTimeout(() => setMusicDucked(paused), 700 + kana.length * 170);
  }
  const silence = (): void => {
    clearTimeout(duckTimer);
    stopAudio();
    musicStop();
  };

  // ---------------------------------------------------------------- thiết lập
  const group = (): RailGroup => (checked("rail-group") as RailGroup | undefined) ?? "verb";
  const mode = (): RailMode => (checked("rail-mode") as RailMode | undefined) ?? "chia";
  const speed = (): GameSpeed => {
    const v = checked("rail-speed");
    return isSpeed(v) ? v : DEFAULT_SPEED;
  };
  const stage = (): RailStage => {
    const list = stagesOf(group(), mode());
    return list.find((s) => s.id === checked("rail-stage")) ?? list[0]!;
  };
  const book = (): RailBook => stage().book ?? (checked("rail-book") === "n3" ? "n3" : "minna");

  // màn ghi trên URL chơi được dù đang khóa (link từ trang từng thể)
  let urlStage: { group: RailGroup; mode: RailMode; id: string } | null = null;
  let wantStage: string | null = null;
  let wantLesson: number | undefined;

  function renderSetup(): void {
    const g = group();
    const modes = modesOf(g);
    for (const i of radios("rail-mode")) {
      const ok = modes.some((m) => m.id === i.value);
      i.disabled = !ok;
      i.closest<HTMLElement>("label")!.hidden = !ok;
      if (!ok && i.checked) check("rail-mode", "chia");
    }
    const m = mode();
    const keep = wantStage ?? checked("rail-stage");
    wantStage = null;
    const list = stagesOf(g, m);
    const open = (s: RailStage): boolean =>
      isUnlocked(progress, g, s, m) || (urlStage?.group === g && urlStage.mode === m && urlStage.id === s.id);
    stagesEl.replaceChildren(
      ...list.map((s, i) => {
        const label = document.createElement("label");
        label.className = "rail-stop";
        const input = document.createElement("input");
        input.type = "radio";
        input.name = "rail-stage";
        input.value = s.id;
        input.className = "sr-only";
        input.disabled = !open(s);
        const name = document.createElement("span");
        name.className = "rail-stop-name";
        name.textContent = stageLabel(text.stages, g, s);
        const stars = document.createElement("span");
        stars.className = "rail-stars";
        const n = starsAt(progress, g, s.id, m);
        if (open(s)) {
          const got = document.createElement("b");
          got.textContent = "★".repeat(n);
          stars.append(got, "☆".repeat(3 - n));
        } else stars.textContent = "🔒";
        const before = { stage: list[i - 1] ? stageLabel(text.stages, g, list[i - 1]!) : "" };
        stars.setAttribute("aria-label", open(s) ? fill(text.stars, { n }) : fill(text.lockedLabel, before));
        if (!open(s)) label.title = fill(text.lockedTitle, before);
        const dot = document.createElement("span");
        dot.className = "rail-stop-dot";
        dot.setAttribute("aria-hidden", "true");
        label.append(input, dot, name, stars);
        return label;
      }),
    );
    const inputs = radios("rail-stage");
    // mặc định: màn mở cao nhất trong chuỗi (không tính màn luôn mở ngoài chuỗi)
    const chain = inputs.filter((x) => !x.disabled && list.find((s) => s.id === x.value)?.book !== "n3");
    (inputs.find((x) => x.value === keep && !x.disabled) ?? chain.at(-1) ?? inputs[0]!).checked = true;
    el(root, '[data-act="unlock"]').hidden = progress.unlockAll || list.every(open);
    const n = countRailWrong(parseStore(readString(KEYS.quizWrong)), g, m, adj);
    wrongBtn.textContent = fill(text.wrong, { n });
    wrongBtn.disabled = n === 0;
    renderWords();
  }

  function renderWords(): void {
    const s = stage();
    wordsEl.hidden = s.book !== undefined;
    const keep = clampLesson(s, wantLesson ?? (Number(lessonSel.value) || undefined));
    // đổi màn → về mặc định của màn, trừ khi URL ghi bài
    const value = wantLesson !== undefined || lessonSel.dataset.stage === `${group()}-${s.id}` ? keep : s.lesson;
    wantLesson = undefined;
    lessonSel.dataset.stage = `${group()}-${s.id}`;
    lessonSel.replaceChildren(
      ...Array.from({ length: MAX_LESSON - s.lesson + 1 }, (_, i) => {
        const o = document.createElement("option");
        o.value = String(s.lesson + i);
        o.textContent = fill(text.lesson, { n: s.lesson + i });
        return o;
      }),
    );
    lessonSel.value = String(value);
    lessonSel.disabled = s.lesson >= MAX_LESSON;
    lessonBox.hidden = checked("rail-book") === "n3";
  }

  const groupOfSlug = (slug: string | null): RailGroup | undefined => RAIL_GROUPS.find((g) => CONJ_GROUP_SLUG[g] === slug);
  function readUrl(): void {
    const g = groupOfSlug(params.get("nhom")) ?? "verb";
    check("rail-group", g);
    const m = modesOf(g).find((x) => x.id === params.get("che-do"))?.id ?? "chia";
    check("rail-mode", m);
    const s = stagesOf(g, m).find((x) => x.id === params.get("man"));
    if (s) {
      urlStage = { group: g, mode: m, id: s.id };
      wantStage = s.id;
    }
    if (params.get("sach") === "n3") check("rail-book", "n3");
    const bai = params.get("bai");
    if (bai !== null && /^\d{1,3}$/.test(bai)) wantLesson = Number(bai);
    const v = params.get("toc-do");
    check("rail-speed", isSpeed(v) ? v : progress.speed);
  }
  const fixedSeed = /^\d+$/.test(params.get("seed") ?? "") ? Number(params.get("seed")) >>> 0 : null;

  root.addEventListener("change", (e) => {
    const name = (e.target as HTMLInputElement).name;
    if (name === "rail-group" || name === "rail-mode") renderSetup();
    else if (name === "rail-stage" || name === "rail-book") renderWords();
    else if (name === "rail-speed") {
      progress = { ...progress, speed: speed() };
      save();
    }
  });

  // ---------------------------------------------------------------- màn chơi
  let session: RailSession | null = null;
  let scene: RailScene | null = null;
  let playing: { group: RailGroup; mode: RailMode; /** null = màn Câu hay sai. */ stage: RailStage | null; speed: GameSpeed } | null = null;
  let table: ConjTable | null = null;
  let paused = false;
  let quitting = false;
  let busy = false;
  let raf = 0;
  let last = 0;
  let derailedAt = 0;
  let memeTimer = 0;
  /** Chặng đang chạy — đổi chặng thì còi tàu + nhạc nhanh hơn. */
  let leg = -1;
  const tables = new Map<string, Promise<ConjTable>>();

  const full = createFullscreen(() => backToSetup(true), FULL_CLASS);

  function loadTable(path: string): Promise<ConjTable> {
    let p = tables.get(path);
    if (!p) {
      p = fetch(`${base}/${path}`).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<ConjTable>;
      });
      p.catch(() => tables.delete(path)); // lỗi mạng → lần sau tải lại
      tables.set(path, p);
    }
    return p;
  }

  // ---------------------------------------------------------------- lớp vẽ (3D tải động, 2D dự phòng)
  const view = el(root, "[data-stage-view]");
  let sceneKind: "2d" | "3d" | null = null;
  const sceneState = (): SceneState => ({ progress: session?.progress ?? 0, selected: session?.selected ?? null });

  function use2d(msg?: string): void {
    const live = scene !== null && session !== null && !session.isOver;
    scene?.dispose();
    screens.play.classList.remove("is-3d");
    scene = createRail2D(view, { onFail: () => undefined, state: sceneState });
    sceneKind = "2d";
    if (msg) {
      threeBox.checked = false;
      noteEl.textContent = msg;
    }
    if (live) {
      // 3D hỏng giữa màn: ván vẫn chạy, cảnh 2D vẽ tiếp từ ngã rẽ hiện tại
      scene.reset();
      if (!paused) scene.resume();
    }
  }
  async function ensureScene(): Promise<void> {
    const want = threeBox.checked ? "3d" : "2d";
    if (scene && sceneKind === want) return;
    if (want === "2d") return use2d();
    if (!webglAvailable()) return use2d(text.noWebgl);
    try {
      const mod = await import("./scene3d.ts");
      const next = mod.createRail3D(view, { onFail: () => use2d(text.sceneFailed), state: sceneState });
      scene?.dispose();
      scene = next;
      sceneKind = "3d";
      screens.play.classList.add("is-3d");
    } catch (e) {
      console.info("rail: không dựng được cảnh 3D", e);
      use2d(text.sceneMissing);
    }
  }

  async function start(review: boolean): Promise<void> {
    if (busy) return;
    busy = true;
    const label = startBtn.textContent;
    startBtn.disabled = true;
    startBtn.textContent = text.preparing;
    noteEl.textContent = "";
    try {
      const g = group(), m = mode(), s = stage(), b = book(), sp = speed();
      const upTo = clampLesson(s, Number(lessonSel.value) || undefined);
      const books: readonly RailBook[] = review ? ["minna", "n3"] : [b];
      const loaded = await Promise.all(books.map((x) => loadTable(conjPath(CONJ_GROUP_SLUG[g], x))));
      table = loaded[0]!; // tên thể giống nhau ở cả hai sách
      // chọn câu mất tới vài trăm ms trên điện thoại → cho trình duyệt vẽ nhãn "Đang chuẩn bị…" trước
      await new Promise((r) => setTimeout(r, 0));
      const rng = mulberry32(fixedSeed ?? randomSeed());
      const questions = review
        ? pickWrong(loaded, m, parseStore(readString(KEYS.quizWrong)), rng)
        : pickRound(table, s, m, { book: b, upTo }, rng);
      if (questions.length === 0) {
        if (!review) throw new Error("màn không có câu");
        backToSetup(false);
        noteEl.textContent = text.noWrong;
        return;
      }
      session = new RailSession({ questions, rng, speed: speedFactor(sp) });
      playing = { group: g, mode: m, stage: review ? null : s, speed: sp };

      const qs = new URLSearchParams({ nhom: CONJ_GROUP_SLUG[g], "che-do": m, man: review ? REVIEW_SLUG : s.id });
      if (!review && !s.book) {
        if (b === "n3") qs.set("sach", "n3");
        else qs.set("bai", String(upTo));
      }
      if (sp !== DEFAULT_SPEED) qs.set("toc-do", sp);
      if (fixedSeed !== null) qs.set("seed", String(fixedSeed));
      if (!threeBox.checked) qs.set("3d", "0");
      await ensureScene();
      full.enter();
      history.replaceState(history.state, "", `?${qs}`);
      show("play");
      root.dataset.mode = m;
      derailEl.hidden = true;
      liveEl.textContent = "";
      scene!.reset();
      paused = false;
      pausedEl.hidden = true;
      scene!.resume();
      musicStart();
      leg = -1;
      for (const e of session.start()) handle(e);
      renderHud();
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    } catch (e) {
      console.warn("rail: không bắt đầu được màn", e);
      noteEl.textContent = text.loadError;
      show("setup");
    } finally {
      busy = false;
      startBtn.disabled = false;
      startBtn.textContent = label;
    }
  }

  function loop(now: number): void {
    raf = 0;
    if (!session || session.isOver) return;
    const dt = Math.min(MAX_STEP_MS, Math.max(0, now - last));
    last = now;
    if (!paused && dt > 0) {
      for (const e of session.tick(dt)) handle(e);
      renderTime();
    }
    if (session && !session.isOver) raf = requestAnimationFrame(loop);
  }

  function setPaused(on: boolean): void {
    if (on === paused) return;
    paused = on;
    pausedEl.hidden = !on;
    clearTimeout(duckTimer);
    setMusicDucked(on);
    if (on) {
      scene?.pause();
      el<HTMLButtonElement>(pausedEl, '[data-act="pause"]').focus();
    } else {
      scene?.resume();
      last = performance.now();
      if (!derailEl.hidden) resumeBtn.focus();
      else field.focus({ preventScroll: true });
    }
  }

  function handle(e: RailEvent): void {
    switch (e.type) {
      case "junction":
        scene?.junction(e.junction.leg !== leg);
        derailEl.hidden = true;
        hideMeme();
        if (e.junction.leg !== leg) {
          leg = e.junction.leg;
          setMusicIntensity(leg, false);
          playSfx("whistle");
        }
        renderJunction(e.junction);
        break;
      case "switch":
        playSfx("switch");
        renderSelection();
        break;
      case "lock":
        signsEl.dataset.state = "locked";
        break;
      case "pass":
        scene?.pass(e.junction.options.correct as Branch);
        signsEl.dataset.state = "pass";
        playSfx("pass");
        if (progress.speakHit) say(e.junction.q);
        liveEl.textContent = fill(text.rightLive, { answer: plain(e.junction.q.answer) });
        break;
      case "derail":
        scene?.derail(e.selected, e.junction.options.correct as Branch);
        signsEl.dataset.state = "derail";
        renderDerail(e.junction, e.selected);
        if (e.selected !== null) showMeme(); // chưa bẻ ghi thì không "đâm vào" đường nào
        playSfx("derail");
        if (progress.speakHit) say(e.junction.q);
        break;
      case "arrive":
        scene?.arrive();
        signsEl.dataset.state = "arrive";
        playSfx("arrive");
        el(root, "[data-ask]").textContent = text.arrive;
        el(root, "[data-prompt]").replaceChildren();
        break;
      case "over":
        finish();
        return;
    }
    renderHud();
  }

  const plain = (ruby: string): string => ruby.replace(/\{([^|{}]*)\|[^{}]*\}/g, "$1");
  const formName = (q: RailQuestion): string => table?.forms.find((f) => f.id === q.tags.form)?.name ?? "";
  const isJa = (q: RailQuestion): boolean => q.kind === "c-to";

  /** Chữ trên biển: mỗi mảnh không ngắt bên trong, chỉ ngắt giữa các mảnh. */
  function signNodes(label: string, ja: boolean): Node[] {
    if (!ja) return [document.createTextNode(label)];
    return signPieces(label).map((p) => {
      const s = document.createElement("span");
      s.className = "rail-piece";
      s.append(...rubyNodes(p.reading ? `{${p.text}|${p.reading}}` : p.text));
      return s;
    });
  }
  function fitSigns(): void {
    const j = session?.junction;
    if (!j || screens.play.hidden) return;
    const cs = getComputedStyle(signsEl);
    const maxPx = parseFloat(cs.fontSize);
    signs.forEach((b, i) => {
      const label = el(b, "[data-text]");
      label.style.fontSize = isJa(j.q) ? `${signFontPx(j.options.options[i]!, label.clientWidth, maxPx)}px` : "";
    });
  }
  new ResizeObserver(fitSigns).observe(signsEl);

  function renderJunction(j: Junction): void {
    const ask = el(root, "[data-ask]");
    el(root, "[data-prompt]").replaceChildren(...rubyNodes(j.q.prompt));
    ask.textContent = j.q.kind === "c-to" ? `→ ${formName(j.q)}` : (j.q.question ?? "");
    signsEl.dataset.state = "run";
    // hướng dẫn phím / chạm chỉ cần ở hai ngã rẽ đầu
    field.classList.toggle("has-keys", session!.number <= 2);
    signsEl.classList.toggle("is-ja", isJa(j.q));
    signs.forEach((b, i) => {
      const label = el(b, "[data-text]");
      label.lang = isJa(j.q) ? "ja" : pageLang;
      label.replaceChildren(...signNodes(j.options.options[i]!, isJa(j.q)));
      b.dataset.result = "";
    });
    fitSigns();
    renderSelection();
    renderTime();
    // tiêu điểm còn ở biển của câu trước thì Enter sẽ chọn nhầm → đưa về khung chơi
    if (!paused) field.focus({ preventScroll: true });
  }

  function renderSelection(): void {
    signs.forEach((b, i) => b.setAttribute("aria-pressed", String(session?.selected === i)));
  }

  function renderTime(): void {
    const left = session && (session.phase === "run" || session.phase === "locked") ? Math.max(0, 1 - session.progress / LOCK_AT) : 0;
    timeEl.style.transform = `scaleX(${left.toFixed(4)})`;
    timeEl.classList.toggle("is-low", left < 0.3);
  }

  function renderHud(): void {
    if (!session) return;
    const lives = el(root, '[data-hud="lives"]');
    lives.setAttribute("aria-label", fill(text.lives, { n: session.lives, total: START_LIVES }));
    [...lives.querySelectorAll("i")].forEach((x, i) => x.classList.toggle("is-lost", i >= session!.lives));
    const j = session.junction;
    el(root, '[data-hud="junction"]').textContent = j?.retry ? text.retry : `${session.number}/${session.total}`;
    el(root, '[data-hud="leg"]').textContent = fill(text.leg, { n: (j?.leg ?? 0) + 1, total: LEGS });
    el(root, '[data-hud="score"]').textContent = String(session.score);
    el(root, '[data-hud="combo"]').textContent = session.combo > 1 ? `×${session.combo}` : "";
  }

  function renderDerail(j: Junction, selected: Branch | null): void {
    const q = j.q;
    signs.forEach((b, i) => (b.dataset.result = i === j.options.correct ? "right" : i === selected ? "wrong" : ""));
    el(root, "[data-derail-title]").textContent = selected === null ? text.notSwitched : text.deadEnd;
    const put = (sel: string, answer: string): void => {
      const e = el(root, sel);
      e.lang = isJa(q) ? "ja" : pageLang;
      e.replaceChildren(...(isJa(q) ? rubyNodes(answer) : [document.createTextNode(answer)]));
    };
    sayBtn.hidden = !jaVoice(); // máy không có giọng Nhật → nút bấm không ra tiếng, ẩn đi
    el(root, "[data-derail-chosen-box]").hidden = selected === null;
    if (selected !== null) put("[data-derail-chosen]", j.options.options[selected]!);
    el(root, "[data-derail-prompt]").replaceChildren(...rubyNodes(q.prompt));
    el(root, "[data-derail-form]").textContent = q.kind === "c-to" ? formName(q) : "";
    put("[data-derail-answer]", q.answer);
    el(root, "[data-derail-explain]").textContent = q.explain ?? "";
    // dòng đầu của info: "Động từ - viết"
    el(root, "[data-derail-meaning]").textContent = (q.info ?? "").split("\n")[0] ?? "";
    resumeBtn.textContent = session!.lives > 0 ? text.resume : text.showResult;
    derailEl.hidden = false;
    derailedAt = performance.now();
    if (!paused) resumeBtn.focus();
    liveEl.textContent = fill(text.derailLive, {
      why: selected === null ? text.notSwitchedLive : text.wrongLive,
      answer: plain(q.answer),
      explain: q.explain ?? "",
      n: session!.lives,
    });
  }

  function choose(i: Branch, focus: boolean): void {
    if (!session || paused) return;
    for (const e of session.select(i)) handle(e);
    if (focus && session.phase === "run") signs[i]!.focus({ preventScroll: true });
  }
  const commit = (): void => {
    if (session && !paused) for (const e of session.commit()) handle(e);
  };
  function resume(): void {
    if (!session || paused || session.phase !== "derail" || performance.now() - derailedAt < RESUME_GUARD_MS) return;
    for (const e of session.resume()) handle(e);
  }

  /** Hẹn giờ bằng setTimeout (không theo giờ game): tạm dừng vẫn tắt, e2e điều khiển được bằng đồng hồ giả. */
  function showMeme(): void {
    hideMeme();
    memeEl.hidden = false;
    memeTimer = window.setTimeout(() => {
      memeEl.classList.add("is-fading");
      memeTimer = window.setTimeout(hideMeme, MEME_FADE_MS);
    }, MEME_HOLD_MS);
  }
  function hideMeme(): void {
    clearTimeout(memeTimer);
    memeEl.hidden = true;
    memeEl.classList.remove("is-fading");
  }

  function finish(): void {
    cancelAnimationFrame(raf);
    raf = 0;
    hideMeme();
    if (!session || !playing || quitting) return;
    const sum = summarize(session);
    silence();
    if (!sum.won) playSfx("lose");
    // câu hay sai dùng chung với quiz chia thể: kết quả lần đầu của mỗi câu đã gặp
    let store = parseStore(readString(KEYS.quizWrong));
    const now = Math.floor(Date.now() / 1000);
    for (const [id, ok] of session.results) store = recordAnswer(store, id, ok, now).store;
    writeString(KEYS.quizWrong, JSON.stringify(store));
    if (playing.stage) {
      progress = recordRound(progress, playing.group, playing.stage.id, playing.mode, sum.stars, sum.score);
      save();
    }
    renderSummary(sum);
    scene?.pause();
    show("summary");
    el<HTMLButtonElement>(screens.summary, '[data-act="again"]').focus({ preventScroll: true });
  }

  const nextStage = (): RailStage | null => {
    if (!playing?.stage) return null;
    const list = stagesOf(playing.group, playing.mode);
    const s = list[list.findIndex((x) => x.id === playing!.stage!.id) + 1];
    return s && s.book !== "n3" && isUnlocked(progress, playing.group, s, playing.mode) ? s : null;
  };

  function renderSummary(s: RailSummary): void {
    const p = playing!;
    const stars = el(root, "[data-sum-stars]");
    stars.hidden = p.stage === null;
    stars.textContent = "★".repeat(s.stars) + "☆".repeat(3 - s.stars);
    stars.setAttribute("aria-label", fill(text.stars, { n: s.stars }));
    el(root, "[data-sum-title]").textContent = s.won ? (s.stars === 3 ? text.perfect : text.won) : text.lost;
    const sp = SPEEDS.find((x) => x.id === p.speed)!;
    el(root, "[data-sum-text]").textContent =
      fill(text.summary, {
        mode: text.modes[p.mode],
        stage: p.stage ? stageLabel(text.stages, p.group, p.stage) : text.wrongRound,
        correct: s.correct,
        total: s.total,
        score: s.score,
        combo: s.bestCombo,
      }) +
      (p.speed !== DEFAULT_SPEED ? fill(text.speedPart, { speed: text.speeds[p.speed].toLowerCase() }) + (sp.factor > 1 && p.stage ? text.speedCap : "") : "");
    el(root, "[data-sum-wrong-box]").hidden = s.missed.length === 0;
    el(root, "[data-sum-wrong]").replaceChildren(
      ...s.missed.map((q) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = `${base}/${q.href}`;
        a.className = "rail-link";
        a.title = text.table;
        const ja = (ruby: string): HTMLElement => {
          const x = document.createElement("span");
          x.lang = "ja";
          x.className = "rail-nowrap"; // màn hẹp: không bẻ "疲れ / て"
          x.append(...rubyNodes(ruby));
          return x;
        };
        a.append(ja(q.prompt), " → ", ...(isJa(q) ? [`${formName(q)}: `, ja(q.answer)] : [q.answer]));
        li.append(a);
        return li;
      }),
    );
    const quizSlug = RAIL_MODES.find((m) => m.id === p.mode)!.quiz;
    const n3 = s.missed.some((q) => q.tags.book === "n3") && !s.missed.some((q) => q.tags.book === "minna");
    el<HTMLAnchorElement>(root, "[data-sum-quiz]").href =
      `${base}/chia-the/quiz/?nhom=${CONJ_GROUP_SLUG[p.group]}&sach=${n3 ? "n3" : "minna"}&loai=${quizSlug}&on=sai`;
    const noNext = !s.won || nextStage() === null;
    el(root, '[data-act="next"]').hidden = noNext;
    // không có "Màn tiếp" thì "Chơi lại" là nút chính (nền đặc)
    const again = el(root, '[data-act="again"]');
    again.classList.toggle("rail-go", noNext);
    again.classList.toggle("rail-btn", !noNext);
  }

  function backToSetup(viaHistory: boolean): void {
    cancelAnimationFrame(raf);
    raf = 0;
    if (session && !session.isOver) {
      // bỏ lượt đang chơi, không tính kết quả
      quitting = true;
      session.quit();
      quitting = false;
    }
    session = null;
    hideMeme();
    silence();
    scene?.pause();
    full.leave(viaHistory);
    renderSetup();
    show("setup");
  }

  // ---------------------------------------------------------------- nút + phím
  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const sign = t.closest<HTMLElement>("[data-sign]");
    if (sign) {
      const i = Number(sign.dataset.sign) as Branch;
      if (session?.selected === i) commit();
      else choose(i, false);
      return;
    }
    switch (t.closest<HTMLElement>("[data-act]")?.dataset.act) {
      case "start":
        void start(false);
        break;
      case "wrong":
        void start(true);
        break;
      case "again":
        void start(playing?.stage === null);
        break;
      case "say":
        if (session?.junction) say(session.junction.q);
        break;
      case "sound":
        // bảng âm thanh nằm trong màn tạm dừng (game dừng trong lúc chỉnh)
        if (session && !session.isOver) {
          setPaused(true);
          el<HTMLInputElement>(root, "[data-sound-panel] input").focus();
        }
        break;
      case "next": {
        const s = nextStage();
        if (!s) break;
        wantStage = s.id;
        renderSetup();
        void start(false);
        break;
      }
      case "unlock":
        progress = { ...progress, unlockAll: true };
        save();
        renderSetup();
        break;
      case "pause":
        if (session && !session.isOver) setPaused(!paused);
        break;
      case "resume":
        resume();
        break;
      case "setup":
        backToSetup(false);
        break;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (screens.play.hidden || !session || session.isOver || e.ctrlKey || e.metaKey || e.altKey) return;
    const onButton = e.target instanceof Element && e.target.closest("button, a, input, select") !== null;
    if (e.repeat) {
      // giữ phím không được bấm lặp nút (Tiếp tục, biển)
      if (e.key === "Enter" || e.key === " ") e.preventDefault();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setPaused(!paused);
    } else if (paused) return;
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      for (const x of session.shift(e.key === "ArrowLeft" ? -1 : 1)) handle(x);
      if (session.phase === "run" && session.selected !== null) signs[session.selected]!.focus({ preventScroll: true });
    } else if (/^[1-3]$/.test(e.key)) choose((Number(e.key) - 1) as Branch, true);
    else if (e.key === "Enter" && !onButton) {
      e.preventDefault();
      if (session.phase === "derail") resume();
      else commit();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && session && !session.isOver && !screens.play.hidden) setPaused(true);
  });

  readUrl();
  if (params.get("3d") === "0" || reducedMotion()) threeBox.checked = false;
  renderSetup();
  // mở từ link ôn câu hay sai: vẫn chờ người chơi bấm (âm thanh cần thao tác)
  if (params.get("man") === REVIEW_SLUG && !wrongBtn.disabled) wrongBtn.focus();
  root.dataset.ready = "1";
}
