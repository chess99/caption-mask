import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";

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
  const store = new URL("../docs/store/", import.meta.url);
  const art = await readFile(new URL("art.svg", store), "utf8");
  for (const [width, height] of [[440, 280], [1400, 560], [128, 128]]) {
    const icon = width === 128;
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>body{margin:${icon ? 16 : 0}px}svg{width:100%;height:100%;display:block}</style>${icon ? svg : art}`);
    await page.screenshot({
      path: fileURLToPath(new URL(icon ? "icon128.png" : `promo-${width}.png`, store)),
      omitBackground: icon,
    });
  }
} finally {
  await browser.close();
}
