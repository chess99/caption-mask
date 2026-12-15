import assert from "node:assert/strict";
import test from "node:test";
import { openExtension } from "./extension.mjs";

const scene = `
  <style>
    body { margin: 0; height: 2000px; }
    #player { margin: 50px auto; width: 960px; height: 540px; }
    video { background: #587783; width: 100%; height: 100%; }
    #noise { position: fixed; top: 0; width: 270px; height: 152px; }
  </style>
  <video id="noise"></video>
  <video style="display:none"></video>
  <div id="player"><video></video></div>
`;

async function drag(page, x, y, dx, dy) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}

async function expectBox(host, expected) {
  await host.page().waitForFunction((box) => {
    const node = document.getElementById("caption-mask-extension-root");
    if (!node) return false;
    const actual = node.getBoundingClientRect();
    return Object.entries(box).every(([key, value]) => actual[key] === value);
  }, expected);
  assert.deepEqual(await host.boundingBox(), expected);
}

test("anchor to the largest visible player, follow scroll and resize, and restore after reset", async (t) => {
  const { page, host, click } = await openExtension(t, scene);
  await click();
  const initial = { x: 237, y: 485, width: 806, height: 68 };
  await expectBox(host, initial);
  await page.evaluate(() => scrollTo(0, 90));
  await expectBox(host, { ...initial, y: 395 });
  await page.evaluate(() => scrollTo(0, 700));
  await host.waitFor({ state: "hidden" });
  await page.evaluate(() => scrollTo(0, 0));
  await expectBox(host, initial);

  await drag(page, 600, 510, 40, -20);
  await expectBox(host, { ...initial, x: 277, y: 465 });
  await drag(page, 1075, 526, -80, 20);
  await expectBox(host, { x: 277, y: 465, width: 726, height: 88 });
  await page.locator("#player").evaluate((player) => {
    player.style.width = "480px";
    player.style.height = "270px";
  });
  await expectBox(host, { x: 458, y: 257, width: 363, height: 44 });
  await click();
  await host.waitFor({ state: "detached" });
  await click();
  await expectBox(host, { x: 458, y: 257, width: 363, height: 44 });
  await host.hover();
  await host.locator("button").first().click();
  await expectBox(host, { x: 438, y: 263, width: 403, height: 38 });
});

// 检查已合成的屏幕像素。原生视频全屏时，DOM 尺寸正确也可能被视频盖住。
async function pixel(page, x, y) {
  const png = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.drawImage(img, 0, 0);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data);
  }, png.toString("base64"));
}

test("container and native fullscreen paint above the video and share a separate layout", async (t) => {
  const { page, host, worker, click } = await openExtension(t, scene);
  await click();
  const normal = { x: 237, y: 485, width: 806, height: 68 };
  await expectBox(host, normal);
  await page.locator("#player").evaluate((player) => player.requestFullscreen());
  const fullscreen = { x: 102, y: 644, width: 1075, height: 100 };
  await expectBox(host, fullscreen);
  assert.deepEqual(await pixel(page, 500, 680), [20, 24, 32, 255]);
  await drag(page, 620, 690, -40, -40);
  const moved = { ...fullscreen, x: 62, y: 604 };
  await expectBox(host, moved);
  await page.evaluate(() => document.exitFullscreen());
  await expectBox(host, normal);

  await page.locator("#player video").evaluate((video) => video.requestFullscreen());
  await expectBox(host, moved);
  assert.deepEqual(await pixel(page, 500, 620), [20, 24, 32, 255]);
  await page.mouse.move(625, 655);
  await host.locator(".peeking").waitFor({ state: "attached" });
  await drag(page, 625, 655, 30, -10);
  await expectBox(host, { ...moved, x: 92, y: 594 });
  await click();
  await host.waitFor({ state: "detached" });
  await click();
  await expectBox(host, { ...moved, x: 92, y: 594 });
  await drag(page, 95, 597, 22, 10);
  await expectBox(host, { x: 114, y: 604, width: 1053, height: 90 });
  await page.evaluate(() => document.exitFullscreen());
  await expectBox(host, normal);
  assert.deepEqual(await worker.evaluate(async () => Object.keys(await chrome.storage.local.get(null))),
    ["captionMask.site.fullscreen.mask.test"]);
});

test("a small window never overwrites the original saved dimensions", async (t) => {
  const { page, worker, click, host } = await openExtension(t);
  const legacy = { left: 150, top: 630, width: 680, height: 57 };
  await worker.evaluate((rect) => chrome.storage.local.set({ "captionMask.rect.v1": rect }), legacy);
  await page.setViewportSize({ width: 310, height: 180 });
  await click();
  await expectBox(host, { x: 0, y: 123, width: 310, height: 57 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expectBox(host, { x: 150, y: 630, width: 680, height: 57 });
  assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get(null)),
    { "captionMask.rect.v1": legacy });
});

test("all eight resize directions work and leave the opposite edges in place", async (t) => {
  const { page, click, host } = await openExtension(t);
  await click();
  await host.waitFor();
  for (const edge of ["nw", "ne", "sw", "se", "n", "e", "s", "w"]) {
    const { x, y, width, height } = await host.boundingBox();
    const west = edge.includes("w"), east = edge.includes("e");
    const north = edge.includes("n"), south = edge.includes("s");
    const px = x + (west ? 3 : east ? width - 3 : width / 2);
    const py = y + (north ? 3 : south ? height - 3 : height / 2);
    await drag(page, px, py, 8, 6);
    await expectBox(host, {
      x: west ? x + 8 : x, y: north ? y + 6 : y,
      width: width + (west ? -8 : east ? 8 : 0),
      height: height + (north ? -6 : south ? 6 : 0),
    });
  }
});

test("site adjustments are isolated and fall back to the previous global layout", async (t) => {
  const { page, click, host, worker } = await openExtension(t);
  await worker.evaluate(() => chrome.storage.local.set({
    "captionMask.layout.window.v1": { top: 0.5, left: 0.25, width: 0.5, height: 0.1 },
  }));
  const initial = { x: 320, y: 400, width: 640, height: 80 };
  await click();
  await expectBox(host, initial);
  await drag(page, 500, 440, -40, 30);
  await page.route("https://other.test/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto("https://other.test/watch");
  await click();
  await expectBox(host, initial);
  await drag(page, 500, 440, 50, -20);
  await page.goto("https://mask.test/another?video=2");
  await click();
  await expectBox(host, { ...initial, x: 280, y: 430 });
  await host.hover();
  await host.locator("button").first().click();
  await page.reload();
  await click();
  await expectBox(host, { x: 240, y: 688, width: 800, height: 56 });
});

test("reading a legacy page rectangle never creates a site record or moves the mask on another site", async (t) => {
  const { page, worker, click, host } = await openExtension(t);
  await page.evaluate(() => localStorage.setItem("caption-mask-sizing",
    JSON.stringify({ left: 150, top: 630, width: 680, height: 57 })));
  await click();
  await expectBox(host, { x: 150, y: 630, width: 680, height: 57 });
  assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get(null)), {});
  await page.route("https://elsewhere.test/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto("https://elsewhere.test/");
  await click();
  await expectBox(host, { x: 240, y: 688, width: 800, height: 56 });
});
