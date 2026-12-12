import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const src = new URL("../src/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", src), "utf8"));
const svg = await readFile(new URL("icons/mark.svg", src), "utf8");
const sizes = { ...manifest.icons, ...manifest.action.default_icon };
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage();
  for (const [size, file] of Object.entries(sizes)) {
    const data = await page.evaluate(async ({ width, svg }) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = width;
      canvas.getContext("2d").drawImage(image, 0, 0, width, width);
      return canvas.toDataURL().split(",")[1];
    }, { width: Number(size), svg });
    await writeFile(new URL(file, src), Buffer.from(data, "base64"));
  }
} finally {
  await browser.close();
}
