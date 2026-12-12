import {
  fitRectToViewport,
  resolveRect,
  toRelativeRect,
  type LayoutMode,
  type Layouts,
  type MaskRect,
} from "./geometry";
import { bindControls } from "./controls";
import { watchPlayer, type PlayerFrame } from "./player";
import { colorWithOpacity, type AppearanceSettings } from "./settings";
import styles from "./mask.css";

const HOST_ID = "caption-mask-extension-root";

// 更新扩展会替换隔离环境，但原页面仍可能留有旧版本创建的 DOM。
export function removeStaleMasks(): boolean {
  let visible = false;
  const nodes = document.querySelectorAll<HTMLElement>(`#${HOST_ID}`);
  for (const node of Array.from(nodes)) {
    const handle = node.shadowRoot?.querySelector(".mask > .resize-handle");
    if (!handle) continue;
    // 1.0 没有设置按钮，1.0 和 1.1 的旧版宿主及缩放柄都有这些标记。
    const isLegacy = node.getAttribute("role") === "presentation" &&
      handle.getAttribute("aria-label") === "调整字幕遮罩大小";
    if (!node.hasAttribute("data-caption-mask") && !isLegacy) continue;
    if (!node.hidden && node.getClientRects().length) visible = true;
    node.dispatchEvent(new Event("caption-mask:dispose"));
    node.remove();
  }
  return visible;
}

export interface MountedMask {
  destroy(): void;
  isVisible(): boolean;
  setAppearance(settings: AppearanceSettings): void;
}

interface MaskOptions {
  layouts: Layouts;
  legacy: MaskRect | null;
  appearance: AppearanceSettings;
  saveLayout(mode: LayoutMode, rect: MaskRect | null): void;
  close(): void;
}

function tool(label: string, path: string, action: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const glyph = document.createElementNS(svg.namespaceURI, "path");
  glyph.setAttribute("d", path);
  glyph.setAttribute("stroke", "currentColor");
  glyph.setAttribute("stroke-width", "2");
  glyph.setAttribute("stroke-linecap", "round");
  glyph.setAttribute("stroke-linejoin", "round");
  glyph.setAttribute("fill", "none");
  svg.append(glyph);
  button.append(svg);
  button.addEventListener("pointerdown", (event) => event.preventDefault());
  button.addEventListener("click", action);
  return button;
}

export function mountMask(options: MaskOptions): MountedMask {
  const { layouts, legacy, saveLayout, close } = options;
  const lifetime = new AbortController();
  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("data-caption-mask", "");
  host.addEventListener("caption-mask:dispose", () => lifetime.abort(), { signal: lifetime.signal });
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = styles;

  const surface = document.createElement("div");
  surface.className = "surface";
  const mask = document.createElement("div");
  mask.className = "mask";
  mask.tabIndex = 0;
  mask.setAttribute("role", "group");
  mask.setAttribute("aria-label", "字幕遮罩");
  mask.setAttribute("aria-describedby", "controls");
  const instructions = document.createElement("span");
  instructions.id = "controls";
  instructions.hidden = true;
  instructions.textContent = "方向键移动，Shift 加方向键调整大小，按住空格查看字幕，Esc 隐藏。";
  const handle = document.createElement("span");
  handle.className = "resize-handle";
  handle.setAttribute("aria-hidden", "true");
  mask.append(handle);

  const tools = document.createElement("div");
  tools.className = "tools";
  const rail = document.createElement("div");
  rail.className = "rail";
  rail.append(
    tool("重新对齐", "M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M7 15h10", reset),
    tool("外观设置", "M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0", () => {
      void chrome.runtime.sendMessage({ type: "caption-mask:open-options" });
    }),
    tool("隐藏遮罩", "m6 6 12 12M18 6 6 18", close),
  );
  tools.append(rail);
  surface.append(mask, tools);
  shadow.append(style, instructions, surface);

  function setAppearance(settings: AppearanceSettings): void {
    mask.style.setProperty("--cm-background", colorWithOpacity(settings.color, settings.opacity));
    mask.style.setProperty("--cm-reveal", colorWithOpacity(settings.color, settings.hoverOpacity));
  }
  setAppearance(options.appearance);

  let frame: PlayerFrame;
  let rect: MaskRect;

  function paint(next: MaskRect): void {
    rect = fitRectToViewport(next, frame.viewport);
    const { top, left, width, height } = rect;
    host.style.setProperty("--cm-top", `${Math.round(top)}px`);
    host.style.setProperty("--cm-left", `${Math.round(left)}px`);
    host.style.setProperty("--cm-width", `${Math.round(width)}px`);
    host.style.setProperty("--cm-height", `${Math.round(height)}px`);
    surface.dataset.dock = top >= 46 ? "above" : top + height + 46 <= frame.viewport.height ? "below" : "inside";
  }

  function restore(): void {
    paint(resolveRect(frame.bounds, frame.mode, layouts[frame.mode], legacy));
  }

  function commit(): void {
    const relative = toRelativeRect(rect, frame.bounds);
    layouts[frame.mode] = relative;
    saveLayout(frame.mode, relative);
  }

  function reset(): void {
    selectPlayer();
    layouts[frame.mode] = null;
    saveLayout(frame.mode, null);
    restore();
  }

  const controls = bindControls({
    signal: lifetime.signal,
    surface,
    mask,
    handle,
    getRect: () => rect,
    getViewport: () => frame.viewport,
    paint,
    commit,
    close,
  });

  const selectPlayer = watchPlayer(host, lifetime.signal, (next) => {
    if (frame?.mode !== next.mode) controls.cancel();
    frame = next;
    if (!controls.dragging()) restore();
  });

  return {
    isVisible: () => host.isConnected && !host.hidden,
    setAppearance,
    destroy(): void {
      lifetime.abort();
      host.remove();
    },
  };
}
