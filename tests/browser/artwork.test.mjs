import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { chromium } from "playwright-core";

test("store artwork has a padded CC icon and no repeated sky at the bottom of either tile", async (t) => {
  const browser = await chromium.launch({ channel: "chromium" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const [file, width, height] of [
    ["icon128.png", 128, 128], ["promo-440.png", 440, 280], ["promo-1400.png", 1400, 560],
  ]) {
    const png = await readFile(new URL("../../docs/store/" + file, import.meta.url));
    assert.equal(png[25], width === 128 ? 6 : 2, file);
    const result = await page.evaluate(async (base64) => {
      const img = new Image();
      img.src = "data:image/png;base64," + base64;
      await img.decode();
      const { width, height } = img;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const sample = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
      const center = width / 2;
      const bottom = sample(center, height - 1);
      const mark = width === 128
        ? [sample(center, 15)[3], sample(center, 16)[3], sample(center, 90), sample(center, 111)[3], bottom[3]]
        : bottom;
      return { width, height, mark };
    }, png.toString("base64"));
    assert.equal(result.width, width);
    assert.equal(result.height, height);
    if (width === 128) assert.deepEqual(result.mark, [0, 255, [255, 207, 102, 255], 255, 0]);
    else assert.ok(result.mark[1] < 65 && result.mark[2] < 85, file + " should end in dark water");
  }
});
