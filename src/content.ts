import { parseStoredRect, type LayoutMode, type Layouts, type MaskRect } from "./geometry";
import { mountMask, removeStaleMasks, type MountedMask } from "./mask";
import { SITE_LAYOUT_PREFIX, APPEARANCE_STORAGE_KEY, parseAppearanceSettings, type AppearanceSettings } from "./settings";

const LEGACY_KEY = "captionMask.rect.v1";
const OLD_KEYS = {
  window: "captionMask.layout.window.v1",
  video: "captionMask.layout.video.v1",
  fullscreen: "captionMask.layout.fullscreen.v1",
};
const modes = Object.keys(OLD_KEYS) as LayoutMode[];
// 仅在用户调整时写入主机名，不保存路径、参数或访问时间。隐身窗口只在当前文档记忆。
const site = location.hostname || location.protocol;
const privateTab = chrome.extension.inIncognitoContext;
function layoutKey(mode: LayoutMode): string {
  return `${SITE_LAYOUT_PREFIX}${mode}.${site}`;
}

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
  const defaults: Layouts = { ...layouts };
  let legacy: MaskRect | null = null;
  let appearance: AppearanceSettings | undefined;
  let ready = false;

  function saveLayout(mode: LayoutMode, relative: MaskRect | null): void {
    layouts[mode] = relative;
    if (!privateTab) chrome.storage.local.set({ [layoutKey(mode)]: relative });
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
      const change = changes[layoutKey(mode)];
      if (change && !privateTab) {
        layouts[mode] = change.newValue === undefined ? defaults[mode] : parseStoredRect(change.newValue);
      }
    }
    if (changes[APPEARANCE_STORAGE_KEY]) {
      appearance = parseAppearanceSettings(changes[APPEARANCE_STORAGE_KEY].newValue);
      mask?.setAppearance(appearance);
    }
  });
  const keys = [LEGACY_KEY, APPEARANCE_STORAGE_KEY, ...Object.values(OLD_KEYS), ...modes.map(layoutKey)];
  chrome.storage.local.get(keys, (items) => {
    const readFailed = !!chrome.runtime.lastError;
    const stored = readFailed ? {} : items;
    for (const mode of modes) {
      const old = OLD_KEYS[mode];
      const key = layoutKey(mode);
      if (old in stored) defaults[mode] = parseStoredRect(stored[old]);
      if (layouts[mode] === undefined) {
        layouts[mode] = key in stored ? parseStoredRect(stored[key]) : defaults[mode];
      }
    }
    legacy = parseStoredRect(stored[LEGACY_KEY]);
    if (!legacy && layouts.video === undefined && layouts.window === undefined) {
      // 旧页面的像素设置只作为本页回退值，不据此创建网站记录。
      legacy = readLegacyRect();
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
