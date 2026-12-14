// Khung cảnh 3D dùng chung (plan/phi-thuyen-chu Q1, tách từ plan/cua-hang-dem Q4). Chỉ import từ module cảnh
// được tải bằng import() động. Lo: renderer (DPR ≤ 2), nền theo token --color-canvas + data-theme, đổi kích thước,
// vòng vẽ dừng khi ẩn tab / khung ra ngoài màn hình, mất context WebGL → onFail, dọn GPU.
import * as THREE from "three";

export interface HostOptions {
  onFail: () => void;
  /** class của canvas (CSS từng game). */
  canvasClass: string;
  /** Gọi sau khi đổi kích thước (đặt lại camera); w, h tính bằng px CSS. */
  onResize: (w: number, h: number) => void;
  /** Mỗi khung hình trước khi render; `now` = ms (requestAnimationFrame). */
  onFrame: (now: number) => void;
  /** Màu nền khi không đọc được token. */
  fallbackBg?: { light: number; dark: number };
  /** Nền cố định (không theo token), vd không gian tối của Phi thuyền chữ. */
  background?: number;
  /** Đổi giao diện sáng / tối (ánh sáng riêng từng game). */
  onTheme?: (dark: boolean) => void;
}

export interface ThreeHost {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  /** Bắt đầu / tiếp tục vòng vẽ (khi tab hiện và khung trong màn hình). */
  start(): void;
  /** Tạm dừng vòng vẽ (vd game tạm dừng). */
  pause(): void;
  /** Vẽ đúng một khung (khi đang tạm dừng mà cảnh đổi). */
  renderOnce(camera: THREE.Camera): void;
  dispose(): void;
}

export function cssColor(name: string, fallback: number): THREE.Color {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (v) return new THREE.Color(v);
  } catch {
    /* màu CSS không đọc được → dùng mặc định */
  }
  return new THREE.Color(fallback);
}

/** Giải phóng geometry + material (không phải material dùng chung — truyền `keep`) của cả cây. */
export function disposeTree(root: THREE.Object3D, keep: ReadonlySet<THREE.Material> = new Set()): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
      o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms as THREE.Material[]) if (!keep.has(m)) m.dispose();
    }
  });
}

export function createHost(container: HTMLElement, camera: THREE.Camera, opts: HostOptions): ThreeHost {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = opts.canvasClass;
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);
  const scene = new THREE.Scene();

  const bg = opts.fallbackBg ?? { light: 0xf7f7f9, dark: 0x1c1d21 };
  const applyTheme = (): void => {
    const dark = document.documentElement.dataset.theme === "dark";
    scene.background = opts.background !== undefined ? new THREE.Color(opts.background) : cssColor("--color-canvas", dark ? bg.dark : bg.light);
    opts.onTheme?.(dark);
  };
  applyTheme();
  const themeObs = new MutationObserver(applyTheme);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  const resize = (): void => {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    opts.onResize(w, h);
    if (!raf) renderer.render(scene, camera);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const onLost = (e: Event): void => {
    e.preventDefault();
    opts.onFail();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  let raf = 0;
  let visible = true;
  let paused = false;
  const io = new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    schedule();
  });
  io.observe(container);
  const onVis = (): void => schedule();
  document.addEventListener("visibilitychange", onVis);
  function schedule(): void {
    if (!raf && !paused && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function frame(now: number): void {
    raf = 0;
    opts.onFrame(now);
    renderer.render(scene, camera);
    schedule();
  }
  resize();

  return {
    renderer,
    scene,
    canvas,
    start() {
      paused = false;
      schedule();
    },
    pause() {
      paused = true;
      cancelAnimationFrame(raf);
      raf = 0;
    },
    renderOnce(cam) {
      renderer.render(scene, cam);
    },
    dispose() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      themeObs.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      disposeTree(scene);
      renderer.dispose();
      canvas.remove();
    },
  };
}
