import assert from "node:assert/strict";
import path from "node:path";
import { chromium } from "playwright-core";

// 使用临时用户目录和本地拦截的测试页面，直接调用浏览器的扩展动作。
// 不给测试版增加网站权限，也不绕过 service worker 调用 content.js。
export async function openExtension(t, body = "") {
  const dist = path.resolve("dist");
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    viewport: { width: 1280, height: 800 },
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--enable-unsafe-extension-debugging"],
  });
  t.after(() => context.close());
  const browser = await context.browser().newBrowserCDPSession();
  const { id } = await browser.send("Extensions.loadUnpacked", { path: dist });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
  const page = context.pages()[0];
  page.setDefaultTimeout(5000);
  await page.route("https://mask.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8">${body}` }),
  );
  await page.goto("https://mask.test/watch");
  const { targetInfos } = await browser.send("Target.getTargets", { filter: [{ type: "tab" }] });
  const { targetId } = targetInfos.find((target) => target.url === page.url());
  assert.equal(await worker.evaluate(() => chrome.action.onClicked.hasListeners()), true);

  const click = () => browser.send("Extensions.triggerAction", { id, targetId });
  const host = page.locator("#caption-mask-extension-root");
  return { context, page, worker, id, click, host, browser };
}
