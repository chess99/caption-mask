export const SITE_LAYOUT_PREFIX = "captionMask.site.";
export interface AppearanceSettings {
  mode: "solid" | "blur";
  blur: number;
  color: string;
  opacity: number;
  hoverOpacity: number;
}

export const APPEARANCE_STORAGE_KEY = "captionMask.appearance.v1";

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  mode: "solid",
  blur: 10,
  color: "#141820",
  opacity: 1,
  hoverOpacity: 0.1,
};

function normalizedOpacity(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

export function parseAppearanceSettings(value: unknown): AppearanceSettings {
  if (typeof value !== "object" || value === null) return { ...DEFAULT_APPEARANCE };
  const candidate = value as Partial<Record<keyof AppearanceSettings, unknown>>;
  const color =
    typeof candidate.color === "string" && /^#[0-9a-f]{6}$/i.test(candidate.color)
      ? candidate.color.toLowerCase()
      : DEFAULT_APPEARANCE.color;

  return {
    mode: candidate.mode === "blur" ? "blur" : "solid",
    blur: typeof candidate.blur === "number" && Number.isFinite(candidate.blur)
      ? Math.min(32, Math.max(2, Math.round(candidate.blur))) : DEFAULT_APPEARANCE.blur,
    color,
    opacity: normalizedOpacity(candidate.opacity, DEFAULT_APPEARANCE.opacity),
    hoverOpacity: normalizedOpacity(
      candidate.hoverOpacity,
      DEFAULT_APPEARANCE.hoverOpacity,
    ),
  };
}

export function colorWithOpacity(color: string, opacity: number): string {
  const normalized = parseAppearanceSettings({ color, opacity, hoverOpacity: opacity });
  const red = Number.parseInt(normalized.color.slice(1, 3), 16);
  const green = Number.parseInt(normalized.color.slice(3, 5), 16);
  const blue = Number.parseInt(normalized.color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${normalized.opacity})`;
}

// 预览和播放器共用相同的遮挡效果。毛玻璃保留轻微底色，悬停时完全移除模糊。
export function applyAppearance(element: HTMLElement, settings: AppearanceSettings): void {
  const blur = settings.mode === "blur";
  element.style.setProperty("--cm-filter", blur ? `blur(${settings.blur}px)` : "none");
  element.style.setProperty("--cm-background", colorWithOpacity(settings.color, blur ? 0.12 : settings.opacity));
  element.style.setProperty("--cm-reveal", colorWithOpacity(settings.color, settings.hoverOpacity));
}

export function loadAppearanceSettings(): Promise<AppearanceSettings> {
  return new Promise((resolve) => {
    chrome.storage.local.get(APPEARANCE_STORAGE_KEY, (items) => {
      if (chrome.runtime.lastError) {
        resolve({ ...DEFAULT_APPEARANCE });
        return;
      }
      resolve(parseAppearanceSettings(items[APPEARANCE_STORAGE_KEY]));
    });
  });
}

export function saveAppearanceSettings(settings: AppearanceSettings): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(
      { [APPEARANCE_STORAGE_KEY]: parseAppearanceSettings(settings) },
      () => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve();
      },
    );
  });
}
