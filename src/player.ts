import type { LayoutMode, MaskRect, ViewportSize } from "./geometry";

export interface PlayerFrame {
  mode: LayoutMode;
  bounds: MaskRect;
  viewport: ViewportSize;
}

function viewportSize(): ViewportSize {
  const root = document.compatMode === "BackCompat" ? document.body : document.documentElement;
  return {
    width: root?.clientWidth || window.innerWidth,
    height: root?.clientHeight || window.innerHeight,
  };
}

// 仅比较可见区域，不解析媒体地址、字幕轨或画面，也不进入 iframe。
function findVideo(viewport: ViewportSize): HTMLVideoElement | null {
  const root = document.fullscreenElement ?? document;
  if (root instanceof HTMLVideoElement) return root.getClientRects().length ? root : null;
  let best: HTMLVideoElement | null = null;
  let bestArea = 0;
  for (const video of Array.from(root.querySelectorAll("video"))) {
    const box = video.getBoundingClientRect();
    const width = Math.min(box.right, viewport.width) - Math.max(0, box.left);
    const height = Math.min(box.bottom, viewport.height) - Math.max(0, box.top);
    if (width < Math.min(240, viewport.width / 2) || height < Math.min(120, viewport.height / 2)) {
      continue;
    }
    const area = width * height;
    if (area <= bestArea) continue;
    const style = getComputedStyle(video);
    if (style.visibility !== "visible" || style.opacity === "0") continue;
    bestArea = area;
    best = video;
  }
  return best;
}

function attach(host: HTMLElement): void {
  const fullscreen = document.fullscreenElement;
  // video 和 iframe 不会绘制子元素。用手动 popover 进入浏览器顶层，
  // 常规播放器仍挂在全屏容器内，以免全屏以外的节点失去交互能力。
  const replaced = fullscreen instanceof HTMLVideoElement || fullscreen instanceof HTMLIFrameElement;
  const parent = fullscreen && !replaced ? fullscreen : document.documentElement;
  if (host.parentElement !== parent) parent.append(host);
  if (typeof host.showPopover === "function") {
    if (host.matches(":popover-open")) host.hidePopover();
    if (fullscreen) {
      host.popover = "manual";
      host.showPopover();
    } else {
      host.removeAttribute("popover");
    }
  }
}

export function watchPlayer(
  host: HTMLElement,
  signal: AbortSignal,
  onFrame: (frame: PlayerFrame) => void,
): () => void {
  let video: HTMLVideoElement | null = null;
  let pending = 0;
  const observer = new ResizeObserver(schedule);

  function update(): void {
    pending = 0;
    if (video && (!video.isConnected || !video.getClientRects().length)) {
      select();
      return;
    }
    const viewport = viewportSize();
    const box = video?.getBoundingClientRect();
    host.hidden = !!box && (box.bottom <= 0 || box.right <= 0 ||
      box.top >= viewport.height || box.left >= viewport.width);
    const bounds = box && box.width && box.height ? box : { left: 0, top: 0, ...viewport };
    const mode = document.fullscreenElement ? "fullscreen" : video ? "video" : "window";
    onFrame({ mode, bounds, viewport });
  }

  function schedule(): void {
    if (!pending && !signal.aborted) pending = requestAnimationFrame(update);
  }

  function select(): void {
    cancelAnimationFrame(pending);
    observer.disconnect();
    video = findVideo(viewportSize());
    if (video) observer.observe(video);
    update();
  }

  function onFullscreenChange(): void {
    select();
    attach(host);
  }

  document.addEventListener("fullscreenchange", onFullscreenChange, { signal });
  window.addEventListener("resize", schedule, { signal });
  window.addEventListener("scroll", () => { if (video) schedule(); },
    { signal, passive: true, capture: true });
  signal.addEventListener("abort", () => {
    observer.disconnect();
    cancelAnimationFrame(pending);
  });
  onFullscreenChange();
  return select;
}
