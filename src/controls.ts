import { moveRect, resizeEdge, resizeRect, type Edge, type MaskRect, type ViewportSize } from "./geometry";

interface Controls {
  signal: AbortSignal;
  surface: HTMLElement;
  mask: HTMLElement;
  getRect(): MaskRect;
  getViewport(): ViewportSize;
  paint(rect: MaskRect): void;
  commit(): void;
  close(): void;
}

interface Drag {
  pointer: number;
  start: MaskRect;
  x: number;
  y: number;
  edge: Edge | null;
  moved: boolean;
}

export function bindControls(controls: Controls) {
  const { signal, surface, mask, getRect, getViewport, paint, commit, close } = controls;
  let drag: Drag | undefined;
  let native: HTMLVideoElement | null = null;

  function clearPeek(): void {
    surface.classList.remove("peeking");
  }

  function finish(save: boolean): void {
    if (!drag) return;
    const { start, moved } = drag;
    drag = undefined;
    mask.style.removeProperty("cursor");
    // 捕获由浏览器在 pointerup / pointercancel 时释放。失焦时提前释放会让
    // 复位后落在遮罩外的 pointerup 合成为一次网页点击。
    surface.classList.remove("dragging", "reading");
    if (!moved) return;
    if (save) commit();
    else paint(start);
  }

  function cancel(): void {
    finish(false);
    clearPeek();
    surface.classList.remove("reading");
  }

  function inside(event: MouseEvent): boolean {
    const { left, top, width, height } = getRect();
    return event.clientX >= left && event.clientX < left + width &&
      event.clientY >= top && event.clientY < top + height;
  }

  function down(event: PointerEvent): void {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    if (native && !inside(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const start = getRect();
    const target = native ?? mask;
    target.setPointerCapture(event.pointerId);
    const edge = resizeEdge(start, event.clientX, event.clientY);
    mask.style.cursor = edge ? `${edge}-resize` : "grabbing";
    drag = {
      pointer: event.pointerId, start, edge, moved: false,
      x: event.clientX, y: event.clientY,
    };
    clearPeek();
    if (event.pointerType === "touch") surface.classList.add("reading");
  }

  function move(event: PointerEvent): void {
    if (!drag) {
      // 只响应真实移入或移动，快捷键打开时静止的光标不会直接露出字幕。
      if (event.pointerType !== "touch" && event.buttons === 0) {
        surface.classList.toggle("peeking", !native || inside(event));
        if (!native) {
          const edge = resizeEdge(getRect(), event.clientX, event.clientY);
          mask.style.cursor = edge ? `${edge}-resize` : "grab";
        }
      }
      return;
    }
    if (event.pointerId !== drag.pointer) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 2) return;
    drag.moved = true;
    surface.classList.remove("reading");
    surface.classList.add("dragging");
    paint(drag.edge
      ? resizeRect(drag.start, dx, dy, getViewport(), drag.edge)
      : moveRect(drag.start, dx, dy, getViewport()));
  }

  function up(event: PointerEvent): void {
    if (event.pointerId !== drag?.pointer) return;
    event.stopPropagation();
    finish(true);
  }

  function interrupted(event: PointerEvent): void {
    if (event.pointerId === drag?.pointer) cancel();
  }

  function stopClick(event: MouseEvent): void {
    if (!native || inside(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function bindPointer(target: HTMLElement, listenerSignal: AbortSignal): void {
    const options = { signal: listenerSignal, capture: true };
    target.addEventListener("pointerdown", down, options);
    target.addEventListener("pointermove", move, options);
    target.addEventListener("pointerup", up, options);
    target.addEventListener("pointercancel", interrupted, options);
    target.addEventListener("lostpointercapture", interrupted, options);
    if (target === native) target.addEventListener("pointerleave", clearPeek, options);
    target.addEventListener("click", stopClick, options);
    target.addEventListener("dblclick", stopClick, options);
  }

  bindPointer(mask, signal);
  surface.addEventListener("pointerleave", clearPeek, { signal });
  surface.addEventListener("click", (event) => event.stopPropagation(), { signal });
  window.addEventListener("blur", cancel, { signal });

  // 原生视频全屏时，浏览器只向视频发送指针事件。只处理遮罩范围内的操作。
  let videoEvents: AbortController | undefined;
  function bindFullscreenVideo(): void {
    cancel();
    videoEvents?.abort();
    const fullscreen = document.fullscreenElement;
    native = fullscreen instanceof HTMLVideoElement && typeof mask.showPopover === "function"
      ? fullscreen : null;
    surface.classList.toggle("native", !!native);
    if (native) {
      videoEvents = new AbortController();
      bindPointer(native, videoEvents.signal);
    }
  }
  document.addEventListener("fullscreenchange", bindFullscreenVideo, { signal });
  signal.addEventListener("abort", () => {
    cancel();
    videoEvents?.abort();
  });
  bindFullscreenVideo();

  surface.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (drag) cancel();
      else close();
      return;
    }
    if (event.target !== mask || drag) return;
    if (event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      surface.classList.add("reading");
      return;
    }
    const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
    const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
    if (!dx && !dy) return;
    event.preventDefault();
    event.stopPropagation();
    const adjust = event.shiftKey ? resizeRect : moveRect;
    paint(adjust(getRect(), dx * 4, dy * 4, getViewport()));
    commit();
  }, { signal });
  mask.addEventListener("keyup", (event) => {
    if (event.key === " ") {
      surface.classList.remove("reading");
      event.stopPropagation();
    }
  }, { signal });
  mask.addEventListener("blur", () => surface.classList.remove("reading"), { signal });
  return { cancel, dragging: () => !!drag };
}
