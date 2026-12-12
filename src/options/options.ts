import {
  DEFAULT_APPEARANCE,
  colorWithOpacity,
  loadAppearanceSettings,
  saveAppearanceSettings,
  type AppearanceSettings,
} from "../settings";

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing options element: ${id}`);
  return node as T;
}

const controls = element<HTMLFieldSetElement>("appearance-form");
const color = element<HTMLInputElement>("mask-color");
const opacity = element<HTMLInputElement>("mask-opacity");
const hover = element<HTMLInputElement>("hover-opacity");
const swatches = Array.from(controls.querySelectorAll<HTMLButtonElement>("[data-color]"));
const picker = color.parentElement!;
const preview = element("mask-preview");
const coverButton = element("preview-cover");
const revealButton = element("preview-reveal");
const reset = element<HTMLButtonElement>("reset-button");
const status = element("save-status");
const retry = element("retry");

function settingsFromForm(): AppearanceSettings {
  return {
    color: color.value,
    opacity: Number(opacity.value) / 100,
    hoverOpacity: Number(hover.value) / 100,
  };
}

let showHover = false;

function previewState(reveal: boolean): void {
  preview.dataset.state = reveal ? "reveal" : "cover";
  coverButton.setAttribute("aria-pressed", String(!reveal));
  revealButton.setAttribute("aria-pressed", String(reveal));
}

function selectPreview(reveal: boolean): void {
  showHover = reveal;
  previewState(reveal);
}

function render(): void {
  const settings = settingsFromForm();
  for (const slider of [opacity, hover]) {
    const percent = `${slider.value}%`;
    const fraction = (Number(slider.value) - Number(slider.min)) / (100 - Number(slider.min));
    slider.style.setProperty("--fill", `${fraction * 100}%`);
    slider.setAttribute("aria-valuetext", percent);
    element<HTMLOutputElement>(`${slider.id}-value`).value = percent;
  }

  element<HTMLOutputElement>("color-value").value = settings.color.toUpperCase();
  for (const swatch of swatches) {
    swatch.setAttribute("aria-pressed", String(swatch.dataset.color === settings.color));
  }
  picker.classList.toggle("custom", !swatches.some((button) => button.dataset.color === settings.color));
  picker.style.setProperty("--chosen", settings.color);
  preview.style.setProperty("--cover", colorWithOpacity(settings.color, settings.opacity));
  preview.style.setProperty("--reveal", colorWithOpacity(settings.color, settings.hoverOpacity));
}

function populate(settings: AppearanceSettings): void {
  color.value = settings.color;
  opacity.value = String(Math.round(settings.opacity * 100));
  hover.value = String(Math.round(settings.hoverOpacity * 100));
  selectPreview(false);
  render();
}

// 拖动时只重绘预览，松开后持久化。连续修改时保留最后一次输入。
let pending: AppearanceSettings | undefined;
let saving = false;
async function save(): Promise<void> {
  pending = settingsFromForm();
  if (saving) return;
  saving = true;
  status.textContent = "保存中…";
  retry.hidden = true;
  while (pending) {
    const next = pending;
    pending = undefined;
    try {
      await saveAppearanceSettings(next);
      status.textContent = "已保存";
      retry.hidden = true;
    } catch {
      status.textContent = "保存失败";
      retry.hidden = false;
    }
  }
  saving = false;
}

for (const swatch of swatches) {
  const value = swatch.dataset.color!;
  swatch.style.backgroundColor = value;
  swatch.title = swatch.getAttribute("aria-label")!;
  swatch.addEventListener("click", () => {
    color.value = value;
    selectPreview(false);
    render();
    void save();
  });
}
controls.addEventListener("input", (event) => {
  selectPreview(event.target === hover);
  render();
});
controls.addEventListener("change", () => void save());
coverButton.addEventListener("click", () => selectPreview(false));
revealButton.addEventListener("click", () => selectPreview(true));
const subtitle = preview.querySelector(".subtitle")!;
subtitle.addEventListener("pointerenter", () => previewState(true));
subtitle.addEventListener("pointerleave", () => previewState(showHover));
reset.addEventListener("click", () => {
  populate(DEFAULT_APPEARANCE);
  void save();
});
retry.addEventListener("click", () => void save());

void loadAppearanceSettings().then((settings) => {
  populate(settings);
  controls.disabled = false;
  reset.disabled = false;
});

const shortcutButton = element("shortcut");
function refreshShortcut(): void {
  chrome.commands.getAll((commands) => {
    const shortcut = commands.find((command) => command.name === "_execute_action")?.shortcut;
    shortcutButton.classList.toggle("bound", !!shortcut);
    shortcutButton.setAttribute("aria-label", shortcut
      ? `修改显示或隐藏遮罩的快捷键，当前为 ${shortcut}`
      : "设置显示或隐藏遮罩的快捷键");
    element("shortcut-label").textContent = shortcut ? "快捷键" : "设置快捷键";
    const keys = element("keys");
    keys.replaceChildren();
    if (!shortcut) return;
    for (const key of shortcut.split("+")) {
      const badge = document.createElement("kbd");
      badge.textContent = key;
      keys.append(badge);
    }
  });
}
refreshShortcut();
window.addEventListener("focus", refreshShortcut);
shortcutButton.addEventListener("click", () => {
  void chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
});
