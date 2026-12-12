import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { openExtension } from "./extension.mjs";

const rect = { left: 150, top: 630, width: 680, height: 57 };
const appearance = { color: "#153466", opacity: 1, hoverOpacity: 0.19 };

test("the first frame of every reveal uses the saved position and appearance", async (t) => {
  const { page, worker, click, host } = await openExtension(t);
  await worker.evaluate((settings) => chrome.storage.local.set(settings), {
    "captionMask.rect.v1": rect,
    "captionMask.appearance.v1": appearance,
  });
  await page.evaluate(() => {
    window.mounts = [];
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.id !== "caption-mask-extension-root") continue;
          const { top, left, width, height } = node.getBoundingClientRect();
          const mask = node.shadowRoot.querySelector(".mask");
          window.mounts.push({ top, left, width, height, color: getComputedStyle(mask).backgroundColor });
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  });
  for (let i = 0; i < 3; i++) {
    await click();
    await host.waitFor({ state: "visible" });
    await click();
    await host.waitFor({ state: "detached" });
  }
  assert.deepEqual(
    await page.evaluate(() => window.mounts),
    Array(3).fill({ ...rect, color: "rgb(21, 52, 102)" }),
  );
});

async function trackInjections(worker) {
  // 等待每次实际注入完成，避免把点击前本来就符合的状态当作测试结果。
  await worker.evaluate(() => {
    self.injections = 0;
    const inject = chrome.scripting.executeScript.bind(chrome.scripting);
    chrome.scripting.executeScript = async (...args) => {
      const result = await inject(...args);
      self.injections++;
      return result;
    };
  });
  return (expected) => worker.evaluate(async (count) => {
    const deadline = Date.now() + 5000;
    while (self.injections < count && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (self.injections !== count) throw new Error(`Expected ${count}, got ${self.injections}`);
  }, expected);
}

function paint(page) {
  return page.evaluate(() => new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  ));
}

test("rapid toolbar actions settle by parity with at most one mask", async (t) => {
  const { page, worker, click, host } = await openExtension(t);
  const injected = await trackInjections(worker);
  let total = 0;
  for (const count of [2, 5, 14, 20, 29, 33, 6, 16, 8, 39, 20, 31, 20]) {
    await Promise.all(Array.from({ length: count }, click));
    total += count;
    await injected(total);
    await paint(page);
    assert.equal(await host.count(), total % 2, `after ${total} clicks`);
  }
});

test("a late storage response cannot reopen a mask cancelled during initialization", async (t) => {
  const { page, worker, click, host } = await openExtension(t);
  await click();
  await host.waitFor();
  await page.reload();
  // 保留同源 activeTab 授权，在新文档的隔离环境中暂缓第一次存储响应。
  await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const get = chrome.storage.local.get.bind(chrome.storage.local);
        chrome.storage.local.get = (...args) => {
          document.addEventListener("release-storage", () => get(...args), { once: true });
        };
      },
    });
  });
  const injected = await trackInjections(worker);
  await click();
  await injected(1);
  await paint(page);
  assert.equal(await host.count(), 0);
  await click();
  await injected(2);
  await page.evaluate(() => document.dispatchEvent(new Event("release-storage")));
  await paint(page);
  assert.equal(await host.count(), 0);
  await click();
  await host.waitFor();
  await host.evaluate((node) => node.remove());
  await click();
  await host.waitFor();
  assert.equal(await host.count(), 1);
});

test("the first click after extension replacement hides the old mask instead of stacking a second one", async (t) => {
  const { context, browser, id, click, host, page } = await openExtension(t, "<div id='player'></div>");
  await click();
  await host.waitFor();
  // 在专用空白配置里替换测试扩展，页面和遗留宿主都保留。
  await browser.send("Extensions.uninstall", { id });
  const loaded = context.waitForEvent("serviceworker");
  await browser.send("Extensions.loadUnpacked", { path: path.resolve("dist") });
  const replacement = await loaded;
  assert.equal(await replacement.evaluate(() => chrome.action.onClicked.hasListeners()), true);
  assert.equal(await host.count(), 1);
  await click();
  await host.waitFor({ state: "detached" });
  await click();
  await host.waitFor();
  await page.locator("#player").evaluate((el) => el.requestFullscreen());
  await paint(page);
  assert.equal(await host.count(), 1);
});

test("clean up multiple legacy masks without touching a page element with the same id", async (t) => {
  const { page, click, host } = await openExtension(t);
  await page.evaluate(() => {
    for (const version of ["page", "1.0", "1.1"]) {
      const node = document.createElement("div");
      node.id = "caption-mask-extension-root";
      node.setAttribute("role", "presentation");
      node.dataset.version = version;
      node.style.cssText = "position:fixed;top:500px;left:30px;width:600px;height:45px";
      const mask = document.createElement("div");
      mask.className = "mask";
      const handle = document.createElement("div");
      handle.className = "resize-handle";
      if (version !== "page") handle.setAttribute("aria-label", "调整字幕遮罩大小");
      mask.append(handle);
      if (version === "1.1") {
        const settings = document.createElement("button");
        settings.className = "settings-button";
        mask.prepend(settings);
      }
      node.attachShadow({ mode: "open" }).append(mask);
      document.documentElement.append(node);
    }
  });
  await click();
  await page.locator('[data-version="1.0"], [data-version="1.1"]').first().waitFor({ state: "detached" });
  await paint(page);
  assert.deepEqual(await host.evaluateAll((list) => list.map((node) => node.dataset.version)), ["page"]);
  await click();
  await page.locator("[data-caption-mask]").waitFor();
  assert.equal(await host.count(), 2);
});

test("an even burst before paint leaves the original mask untouched", async (t) => {
  const { page, host, worker, click } = await openExtension(t);
  await click();
  await host.waitFor();
  const original = await host.elementHandle();
  // 冻结扩展隔离环境的一帧，网页本身和 Chrome 的动作调度照常运行。
  await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const request = window.requestAnimationFrame;
        const callbacks = [];
        window.requestAnimationFrame = (callback) => callbacks.push(callback);
        document.addEventListener("release-frame", () => {
          window.requestAnimationFrame = request;
          for (const callback of callbacks) requestAnimationFrame(callback);
        }, { once: true });
      },
    });
  });
  const injected = await trackInjections(worker);
  await Promise.all(Array.from({ length: 12 }, click));
  await injected(12);
  await page.evaluate(() => document.dispatchEvent(new Event("release-frame")));
  await paint(page);
  assert.equal(await original.evaluate((node) => node.isConnected), true);
  assert.equal(await host.count(), 1);
});

test("visibility is per document and survives a service worker restart", { timeout: 15000 }, async (t) => {
  const { context, page, host, click, browser, id } = await openExtension(t);
  await click();
  await host.waitFor();
  const second = await context.newPage();
  second.setDefaultTimeout(5000);
  await second.route("https://other.test/**", (route) => route.fulfill({
    contentType: "text/html",
    body: "<!doctype html><style>html>div{display:none!important;opacity:0!important}</style>",
  }));
  await second.goto("https://other.test/watch");
  const { targetInfos } = await browser.send("Target.getTargets", { filter: [{ type: "tab" }] });
  const { targetId } = targetInfos.find((target) => target.url === second.url());
  const secondHost = second.locator("[data-caption-mask]");
  assert.equal(await secondHost.count(), 0);
  await browser.send("Extensions.triggerAction", { id, targetId });
  await secondHost.waitFor();
  assert.equal(await secondHost.evaluate((el) => getComputedStyle(el).opacity), "1");
  await page.bringToFront();
  const client = await context.newCDPSession(page);
  await client.send("ServiceWorker.enable");
  const stopped = new Promise((resolve) => {
    client.on("ServiceWorker.workerVersionUpdated", ({ versions }) => {
      if (versions.some((v) => v.runningStatus === "stopped")) resolve();
    });
  });
  await client.send("ServiceWorker.stopAllWorkers");
  await stopped;
  await click();
  await host.waitFor({ state: "detached" });
  assert.equal(await secondHost.count(), 1);
});
