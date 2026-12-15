import {
  DEFAULT_APPEARANCE,
  SITE_LAYOUT_PREFIX,
  applyAppearance,
  loadAppearanceSettings,
  saveAppearanceSettings,
  type AppearanceSettings,
} from "../settings";

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing options element: ${id}`);
  return node as T;
}

const message = chrome.i18n.getMessage;
document.documentElement.lang = chrome.i18n.getUILanguage();
document.title = message("appearance") + " · Caption Mask";
document.querySelectorAll<HTMLElement>("[data-text], [data-title], [data-label]").forEach((node) => {
  const { text, title, label } = node.dataset;
  if (text) node.textContent = message(text);
  if (title) node.title = message(title);
  if (label) node.setAttribute("aria-label", message(label));
});

let mode: AppearanceSettings["mode"] = "solid";
const strength = element<HTMLInputElement>("blur-strength");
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
    mode,
    blur: Number(strength.value),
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
  element("blur-setting").hidden = mode !== "blur";
  element("solid-setting").hidden = mode !== "solid";
  element("blur").setAttribute("aria-pressed", String(mode === "blur"));
  element("solid").setAttribute("aria-pressed", String(mode === "solid"));
  for (const slider of [opacity, hover, strength]) {
    const displayValue = slider.value + (slider === strength ? " px" : "%");
    const fraction = (Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
    slider.style.setProperty("--fill", `${fraction * 100}%`);
    slider.setAttribute("aria-valuetext", displayValue);
    element<HTMLOutputElement>(`${slider.id}-value`).value = displayValue;
  }

  element<HTMLOutputElement>("color-value").value = settings.color.toUpperCase();
  for (const swatch of swatches) {
    swatch.setAttribute("aria-pressed", String(swatch.dataset.color === settings.color));
  }
  picker.classList.toggle("custom", !swatches.some((button) => button.dataset.color === settings.color));
  picker.style.setProperty("--chosen", settings.color);
  applyAppearance(preview, settings);
}

function populate(settings: AppearanceSettings): void {
  mode = settings.mode;
  strength.value = String(settings.blur);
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
  status.textContent = message("saving");
  retry.hidden = true;
  while (pending) {
    const next = pending;
    pending = undefined;
    try {
      await saveAppearanceSettings(next);
      status.textContent = message("saved");
      retry.hidden = true;
    } catch {
      status.textContent = message("failed");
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
for (const style of ["blur", "solid"] as const) {
  element(style).addEventListener("click", () => {
    mode = style;
    selectPreview(false);
    render();
    void save();
  });
}

element("forget").addEventListener("click", async () => {
  if (!confirm(message("confirmForget"))) return;
  const result = element("forget-status");
  try {
    const keys = Object.keys(await chrome.storage.local.get(null));
    await chrome.storage.local.remove(keys.filter((key) => key.startsWith(SITE_LAYOUT_PREFIX)));
    result.textContent = message("forgot");
  } catch {
    result.textContent = message("forgetFailed");
  }
});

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
    shortcutButton.setAttribute("aria-label", [message("shortcutTitle"), shortcut].join(" ").trim());
    element("shortcut-label").textContent = message(shortcut ? "shortcut" : "setShortcut");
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
