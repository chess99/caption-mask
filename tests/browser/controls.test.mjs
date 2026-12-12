import assert from "node:assert/strict";
import test from "node:test";
import { openExtension } from "./extension.mjs";

async function expectColor(page, color) {
  await page.waitForFunction((target) => {
    const mask = document.querySelector("#caption-mask-extension-root")?.shadowRoot.querySelector(".mask");
    return mask && getComputedStyle(mask).backgroundColor === target;
  }, color);
}

test("a parked pointer does not reveal captions after a toggle, but real hover does", async (t) => {
  const { page, host, click } = await openExtension(t);
  await page.mouse.move(650, 712);
  await click();
  await host.waitFor();
  const covered = "rgb(20, 24, 32)";
  const revealed = "rgba(20, 24, 32, 0.1)";
  await expectColor(page, covered);
  await page.mouse.move(625, 712);
  await expectColor(page, revealed);
  await click();
  await host.waitFor({ state: "detached" });
  await click();
  await host.waitFor();
  await expectColor(page, covered);
  assert.equal(await host.locator(".peeking").count(), 0);
  await page.mouse.move(630, 710);
  await expectColor(page, revealed);
  // 从中部斜向右上方的按钮移动，会短暂离开遮罩和工具栏。
  await page.mouse.move(1021, 663, { steps: 10 });
  await page.mouse.click(1021, 663);
  await host.waitFor({ state: "detached" });
  await click();
  await host.waitFor();
  assert.equal(await host.count(), 1);
});

test("keyboard operations stay within mask focus and return playback keys to the page", async (t) => {
  const { page, host, click } = await openExtension(t, `
    <button id="player">Play</button>
    <script>window.keys = []; window.addEventListener("keydown", (e) => keys.push(e.key))</script>
  `);
  await page.locator("#player").focus();
  await click();
  await host.waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.id), "player");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Tab");
  assert.equal(await host.locator(".mask").evaluate((node) => node.matches(":focus-visible")), true);
  const before = await host.boundingBox();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  assert.deepEqual(await host.boundingBox(), {
    ...before, x: before.x - 4, height: before.height - 4,
  });
  await page.keyboard.down("Space");
  await expectColor(page, "rgba(20, 24, 32, 0.1)");
  await page.keyboard.up("Space");
  await expectColor(page, "rgb(20, 24, 32)");
  await page.keyboard.press("Escape");
  await host.waitFor({ state: "detached" });
  await page.keyboard.press("Space");
  assert.deepEqual(await page.evaluate(() => window.keys), ["ArrowUp", "Tab", "Shift", " "]);
});

test("a cancelled drag and an ordinary click do not save or leak events into the player", async (t) => {
  const { page, host, worker, click } = await openExtension(t, `
    <script>window.clicks = 0; document.addEventListener("click", () => ++window.clicks)</script>
  `);
  await click();
  await host.waitFor();
  const start = await host.boundingBox();
  await host.click();
  await page.mouse.down();
  await page.mouse.move(490, 620, { steps: 4 });
  assert.notDeepEqual(await host.boundingBox(), start);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.mouse.up();
  assert.deepEqual(await host.boundingBox(), start);
  assert.equal(await page.evaluate(() => window.clicks), 0);
  assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get(null)), {});
});
