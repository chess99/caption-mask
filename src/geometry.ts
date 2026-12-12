export interface MaskRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

// 旧版本即使没有操作也会写入这个矩形。升级时将其视作未调整过。
export const LEGACY_DEFAULT_RECT: MaskRect = {
  top: 0,
  left: 0,
  width: 800,
  height: 32,
};

export type LayoutMode = "window" | "video" | "fullscreen";
export type Layouts = Record<LayoutMode, MaskRect | null | undefined>;

export const MIN_MASK_WIDTH = 160;
export const MIN_MASK_HEIGHT = 24;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
}

export function parseStoredRect(value: unknown): MaskRect | null {
  if (typeof value !== "object" || value === null) return null;

  const candidate = value as Record<keyof MaskRect, unknown>;
  const values = [candidate.top, candidate.left, candidate.width, candidate.height];
  if (!values.every((item) => typeof item === "number" && Number.isFinite(item))) {
    return null;
  }
  if ((candidate.width as number) <= 0 || (candidate.height as number) <= 0) {
    return null;
  }

  return {
    top: candidate.top as number,
    left: candidate.left as number,
    width: candidate.width as number,
    height: candidate.height as number,
  };
}

export function toRelativeRect(rect: MaskRect, frame: MaskRect): MaskRect {
  return {
    left: (rect.left - frame.left) / frame.width,
    top: (rect.top - frame.top) / frame.height,
    width: rect.width / frame.width,
    height: rect.height / frame.height,
  };
}

export function resolveRect(
  frame: MaskRect,
  mode: LayoutMode,
  saved: MaskRect | null | undefined,
  legacy: MaskRect | null,
): MaskRect {
  if (saved) {
    return {
      left: frame.left + saved.left * frame.width,
      top: frame.top + saved.top * frame.height,
      width: saved.width * frame.width,
      height: saved.height * frame.height,
    };
  }

  // undefined 表示尚未调整过，null 表示用户明确选择了自动对齐。
  if (saved === undefined && legacy && mode !== "fullscreen") {
    const untouched =
      legacy.top === LEGACY_DEFAULT_RECT.top && legacy.left === LEGACY_DEFAULT_RECT.left &&
      legacy.width === LEGACY_DEFAULT_RECT.width && legacy.height === LEGACY_DEFAULT_RECT.height;
    if (!untouched) return legacy;
  }

  // 保留下方播放器控件的空间。找不到播放器时，用窗口下方的紧凑条带。
  const width = mode === "window" ? Math.min(800, frame.width * 0.72) : frame.width * 0.84;
  const height = mode === "window" ? 56 : Math.max(38, frame.height * 0.125);
  return {
    left: frame.left + (frame.width - width) / 2,
    top: frame.top + frame.height * 0.93 - height,
    width,
    height,
  };
}

export function fitRectToViewport(rect: MaskRect, viewport: ViewportSize): MaskRect {
  const viewportWidth = Math.max(1, viewport.width);
  const viewportHeight = Math.max(1, viewport.height);
  const minimumWidth = Math.min(MIN_MASK_WIDTH, viewportWidth);
  const minimumHeight = Math.min(MIN_MASK_HEIGHT, viewportHeight);
  const width = clamp(rect.width, minimumWidth, viewportWidth);
  const height = clamp(rect.height, minimumHeight, viewportHeight);

  return {
    top: clamp(rect.top, 0, viewportHeight - height),
    left: clamp(rect.left, 0, viewportWidth - width),
    width,
    height,
  };
}

export function moveRect(
  start: MaskRect,
  deltaX: number,
  deltaY: number,
  viewport: ViewportSize,
): MaskRect {
  return fitRectToViewport(
    { ...start, left: start.left + deltaX, top: start.top + deltaY },
    viewport,
  );
}

export function resizeRect(
  start: MaskRect,
  deltaX: number,
  deltaY: number,
  viewport: ViewportSize,
): MaskRect {
  const fittedStart = fitRectToViewport(start, viewport);
  const maximumWidth = Math.max(1, viewport.width - fittedStart.left);
  const maximumHeight = Math.max(1, viewport.height - fittedStart.top);
  const minimumWidth = Math.min(MIN_MASK_WIDTH, maximumWidth);
  const minimumHeight = Math.min(MIN_MASK_HEIGHT, maximumHeight);

  return {
    ...fittedStart,
    width: clamp(fittedStart.width + deltaX, minimumWidth, maximumWidth),
    height: clamp(fittedStart.height + deltaY, minimumHeight, maximumHeight),
  };
}
