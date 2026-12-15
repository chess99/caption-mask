import assert from "node:assert/strict";
import test from "node:test";
import { openExtension } from "./extension.mjs";

async function openOptions(t) {
  const extension = await openExtension(t);
  const { context, page, host, click, id } = extension;
  await click();
  await host.hover();
  const [options] = await Promise.all([
    context.waitForEvent("page", { timeout: 5000 }),
    host.getByRole("button", { name: /外观设置|Mask appearance/ }).click(),
  ]);
  options.setDefaultTimeout(5000);
  await options.waitForURL(`chrome-extension://${id}/options.html`);
  await options.locator("#appearance-form:enabled").waitFor();
  await page.mouse.move(10, 10);
  return { ...extension, options };
}

function saved(options, expected) {
  return options.waitForFunction(async (settings) => {
    const key = "captionMask.appearance.v1";
    const actual = (await chrome.storage.local.get(key))[key];
    return actual && Object.entries(settings).every(([name, value]) => actual[name] === value);
  }, expected);
}

test("a change previews the relevant state, saves, and updates the existing mask", async (t) => {
  const { options, page, host, click } = await openOptions(t);
  const preview = options.locator("#mask-preview");
  await options.locator("#preview-reveal").click();
  assert.equal(await preview.getAttribute("data-state"), "reveal");
  await options.locator('[data-color="#29645e"]').click();
  assert.equal(await preview.getAttribute("data-state"), "cover");
  await options.locator("#mask-opacity").press("ArrowLeft");
  await options.locator("#hover-opacity").press("ArrowRight");
  assert.equal(await preview.getAttribute("data-state"), "reveal");
  assert.equal(await options.locator("#hover-opacity-value").textContent(), "11%");
  await saved(options, { color: "#29645e", opacity: 0.99, hoverOpacity: 0.11 });
  await options.reload();
  await options.locator("#appearance-form:enabled").waitFor();
  assert.equal(await options.locator("#mask-color").inputValue(), "#29645e");
  assert.equal(await options.locator("#mask-opacity").inputValue(), "99");
  await page.bringToFront();
  assert.equal(await host.locator(".mask").evaluate((mask) => getComputedStyle(mask).backgroundColor),
    "rgba(41, 100, 94, 0.99)");
  await click();
  await host.waitFor({ state: "detached" });
  await options.bringToFront();
  await options.locator("#reset-button").click();
  await saved(options, { color: "#141820", opacity: 1, hoverOpacity: 0.1 });
  await page.bringToFront();
  await click();
  await host.waitFor();
  assert.equal(await host.locator(".mask").evaluate((mask) => getComputedStyle(mask).backgroundColor),
    "rgb(20, 24, 32)");
});

test("failed saves can be retried and a slow write never wins over a newer edit", async (t) => {
  const { options } = await openOptions(t);
  await options.evaluate(() => {
    window.write = chrome.storage.local.set.bind(chrome.storage.local);
    chrome.storage.local.set = () => { throw new Error("Test failure"); };
  });
  await options.locator("#mask-color").fill("#c0601e");
  await options.locator("#retry").waitFor();
  assert.match(await options.locator("#save-status").textContent(), /保存失败|Could not save/);
  await options.evaluate(() => {
    chrome.storage.local.set = (...args) => {
      chrome.storage.local.set = window.write;
      window.resume = () => window.write(...args);
    };
  });
  await options.locator("#retry").click();
  await options.locator("#mask-opacity").press("ArrowLeft");
  await options.locator("#hover-opacity").press("Home");
  await options.evaluate(() => window.resume());
  await saved(options, { color: "#c0601e", opacity: 0.99, hoverOpacity: 0 });
  await options.getByText(/^(已保存|Saved)$/).waitFor();
  assert.equal(await options.locator("#retry").isVisible(), false);
});

test("local preview, readable narrow layouts and a working shortcut link", async (t) => {
  const { options, context } = await openOptions(t);
  await options.locator("#mask-preview img").evaluate((img) => img.decode());
  await options.locator("#keys kbd").first().waitFor();
  assert.match((await options.locator("#keys kbd").allTextContents()).join(""), /^(Alt|⌥)M$/);
  for (const width of [320, 375, 768, 1024, 1440]) {
    await options.setViewportSize({ width, height: 800 });
    await options.emulateMedia({ colorScheme: width < 768 ? "dark" : "light" });
    const ui = await options.evaluate(() => ({
      fits: document.documentElement.scrollWidth <= innerWidth,
      readable: parseFloat(getComputedStyle(document.querySelector("label")).fontSize) >= 14,
      captionFits: document.querySelector(".subtitle").scrollWidth <= document.querySelector(".subtitle").clientWidth,
    }));
    assert.deepEqual(ui, { fits: true, readable: true, captionFits: true }, `width ${width}`);
  }
  // Playwright 默认让每个标签页始终保持焦点。这里需要真实的失焦和返回。
  const client = await context.newCDPSession(options);
  await client.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  const [shortcuts] = await Promise.all([
    context.waitForEvent("page", { timeout: 5000 }),
    options.locator("#shortcut").click(),
  ]);
  await shortcuts.waitForURL("chrome://extensions/shortcuts", { timeout: 5000 });
  await options.evaluate(() => {
    chrome.commands.getAll = (callback) => callback([{ name: "_execute_action", shortcut: "Ctrl+K" }]);
  });
  await options.bringToFront();
  await options.getByText("Ctrl", { exact: true }).waitFor();
  assert.deepEqual(await options.locator("#keys kbd").allTextContents(), ["Ctrl", "K"]);
  await shortcuts.bringToFront();
  await options.evaluate(() => {
    chrome.commands.getAll = (callback) => callback([{ name: "_execute_action", shortcut: "" }]);
  });
  await options.bringToFront();
  await options.getByText(/^(设置快捷键|Set shortcut)$/).waitFor();
  assert.equal(await options.locator("#keys kbd").count(), 0);
});

test("blur is live, clears on hover and survives a reload", async (t) => {
  const { page, options, host } = await openOptions(t);
  await options.locator("#blur").click();
  await options.locator("#blur-strength").press("ArrowRight");
  await saved(options, { mode: "blur", blur: 11 });
  const filter = (locator) => locator.evaluate((el) => getComputedStyle(el).backdropFilter);
  assert.equal(await filter(options.locator(".preview-mask")), "blur(11px)");
  await options.reload();
  await options.locator("#appearance-form:enabled").waitFor();
  assert.equal(await options.locator("#blur-strength").inputValue(), "11");
  await page.bringToFront();
  const mask = host.locator(".mask");
  assert.equal(await filter(mask), "blur(11px)");
  await host.hover();
  assert.equal(await filter(mask), "none");
  await page.mouse.move(10, 10);
  assert.equal(await filter(mask), "blur(11px)");
  await options.bringToFront();
  await options.locator("#solid").click();
  await saved(options, { mode: "solid", opacity: 1 });
  assert.equal(await filter(mask), "none");
});

test("clearing per-site layouts preserves appearance", async (t) => {
  const { options, worker } = await openOptions(t);
  await worker.evaluate(() => chrome.storage.local.set({
    "captionMask.site.window.mask.test": null,
    "captionMask.site.video.other.test": null,
    "captionMask.appearance.v1": { mode: "blur" },
  }));
  options.once("dialog", (dialog) => dialog.accept());
  await options.locator("#forget").click();
  await options.locator("#forget-status").waitFor();
  assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get(null)),
    { "captionMask.appearance.v1": { mode: "blur" } });
});
