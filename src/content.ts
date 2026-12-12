import { parseStoredRect, type LayoutMode, type Layouts, type MaskRect } from "./geometry";
import { mountMask, removeStaleMasks, type MountedMask } from "./mask";
import { APPEARANCE_STORAGE_KEY, parseAppearanceSettings, type AppearanceSettings } from "./settings";

const LEGACY_KEY = "captionMask.rect.v1";
const LAYOUT_KEYS = {
  window: "captionMask.layout.window.v1",
  video: "captionMask.layout.video.v1",
  fullscreen: "captionMask.layout.fullscreen.v1",
};
const modes = Object.keys(LAYOUT_KEYS) as LayoutMode[];

declare global {
  interface Window {
    __captionMaskController__?: { toggle(): void };
  }
}

function readLegacyRect(): MaskRect | null {
  try {
    const value = localStorage.getItem("caption-mask-sizing");
    return value ? parseStoredRect(JSON.parse(value)) : null;
  } catch {
    return null;
  }
}

function createController() {
  let visible = removeStaleMasks();
  let framePending = false;
  let mask: MountedMask | undefined;
  const layouts: Layouts = { window: undefined, video: undefined, fullscreen: undefined };
  let legacy: MaskRect | null = null;
  let appearance: AppearanceSettings | undefined;
  let ready = false;

  function saveLayout(mode: LayoutMode, relative: MaskRect | null): void {
    layouts[mode] = relative;
    chrome.storage.local.set({ [LAYOUT_KEYS[mode]]: relative });
  }

  // 点击同步改变意图。等首屏数据齐备后，每帧只提交一次最终状态。
  function render(): void {
    framePending = false;
    if (!visible) {
      mask?.destroy();
      mask = undefined;
    } else if (appearance && !mask) {
      mask = mountMask({
        layouts: { ...layouts },
        legacy,
        appearance,
        saveLayout,
        close: () => setVisible(false),
      });
    }
  }

  function setVisible(next: boolean): void {
    visible = next;
    if (framePending || !ready) return;
    framePending = true;
    requestAnimationFrame(render);
  }

  // 其他标签页的布局在下次显示时生效，外观立即同步。
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const mode of modes) {
      const change = changes[LAYOUT_KEYS[mode]];
      if (change) layouts[mode] = parseStoredRect(change.newValue);
    }
    if (changes[APPEARANCE_STORAGE_KEY]) {
      appearance = parseAppearanceSettings(changes[APPEARANCE_STORAGE_KEY].newValue);
      mask?.setAppearance(appearance);
    }
  });
  const keys = [LEGACY_KEY, APPEARANCE_STORAGE_KEY, ...Object.values(LAYOUT_KEYS)];
  chrome.storage.local.get(keys, (items) => {
    const readFailed = !!chrome.runtime.lastError;
    const stored = readFailed ? {} : items;
    for (const mode of modes) {
      const key = LAYOUT_KEYS[mode];
      if (layouts[mode] === undefined && key in stored) layouts[mode] = parseStoredRect(stored[key]);
    }
    legacy = parseStoredRect(stored[LEGACY_KEY]);
    if (!legacy && layouts.video === undefined && layouts.window === undefined) {
      legacy = readLegacyRect();
      if (legacy && !readFailed) chrome.storage.local.set({ [LEGACY_KEY]: legacy });
    }
    appearance ??= parseAppearanceSettings(stored[APPEARANCE_STORAGE_KEY]);
    ready = true;
    setVisible(visible);
  });

  return {
    toggle(): void {
      // 页面切换或播放器滚出视口后，一次点击即可重新定位。
      if (mask && !mask.isVisible()) {
        mask.destroy();
        mask = undefined;
        visible = false;
      }
      setVisible(!visible);
    },
  };
}

// 在 Chrome 的隔离环境中同步登记，存储尚未返回时也不会建立第二个实例。
window.__captionMaskController__ ??= createController();
window.__captionMaskController__.toggle();
