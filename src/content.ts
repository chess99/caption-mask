import { DEFAULT_RECT, parseStoredRect, type MaskRect } from "./geometry";
import { mountMask, type MountedMask } from "./mask";
import { APPEARANCE_STORAGE_KEY, parseAppearanceSettings, type AppearanceSettings } from "./settings";

const RECT_KEY = "captionMask.rect.v1";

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
  let visible = false;
  let framePending = false;
  let mask: MountedMask | undefined;
  let rect: MaskRect | undefined;
  let appearance: AppearanceSettings | undefined;

  function saveRect(next: MaskRect): void {
    rect = next;
    chrome.storage.local.set({ [RECT_KEY]: next });
  }

  // 点击同步改变意图。等首屏数据齐备后，每帧只提交一次最终状态。
  function render(): void {
    framePending = false;
    if (!visible) {
      mask?.destroy();
      mask = undefined;
    } else if (rect && appearance && !mask) {
      mask = mountMask(rect, appearance, saveRect);
    }
  }

  function scheduleRender(): void {
    if (framePending || !rect || !appearance) return;
    framePending = true;
    requestAnimationFrame(render);
  }

  // 每个文档只读一次。其他标签页的布局在下次显示时生效，外观立即同步。
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[RECT_KEY]) {
      rect = parseStoredRect(changes[RECT_KEY].newValue) ?? DEFAULT_RECT;
    }
    if (changes[APPEARANCE_STORAGE_KEY]) {
      appearance = parseAppearanceSettings(changes[APPEARANCE_STORAGE_KEY].newValue);
      mask?.setAppearance(appearance);
    }
  });
  chrome.storage.local.get([RECT_KEY, APPEARANCE_STORAGE_KEY], (items) => {
    const readFailed = !!chrome.runtime.lastError;
    const stored = readFailed ? {} : items;
    rect ??= parseStoredRect(stored[RECT_KEY]) ?? undefined;
    if (!rect) {
      const legacy = readLegacyRect();
      rect = legacy ?? DEFAULT_RECT;
      if (legacy && !readFailed) saveRect(legacy);
    }
    appearance ??= parseAppearanceSettings(stored[APPEARANCE_STORAGE_KEY]);
    scheduleRender();
  });

  return {
    toggle(): void {
      // 页面框架可能在导航时移除了宿主节点，此时一次点击即可重新打开。
      if (mask && !mask.host.isConnected) {
        mask.destroy();
        mask = undefined;
        visible = false;
      }
      visible = !visible;
      scheduleRender();
    },
  };
}

// 在 Chrome 的隔离环境中同步登记，存储尚未返回时也不会建立第二个实例。
window.__captionMaskController__ ??= createController();
window.__captionMaskController__.toggle();
