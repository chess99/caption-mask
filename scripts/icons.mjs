import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const src = new URL("../src/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", src), "utf8"));
const svg = await readFile(new URL("icons/mark.svg", src), "utf8");
const sizes = { ...manifest.icons, ...manifest.action.default_icon };
const store = new URL("../docs/store/", import.meta.url);
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage();
  async function renderIcon(url, width, padding = 0) {
    const data = await page.evaluate(async ({ width, padding, svg }) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = width;
      const size = width - 2 * padding;
      canvas.getContext("2d").drawImage(image, padding, padding, size, size);
      return canvas.toDataURL().split(",")[1];
    }, { width, padding, svg });
    await writeFile(url, Buffer.from(data, "base64"));
  }
  for (const [size, file] of Object.entries(sizes)) {
    await renderIcon(new URL(file, src), Number(size));
  }
  await renderIcon(new URL("icon128.png", store), 128, 16);

  // 独立视口导出不透明的 24 位宣传图，避免调整同一视口后截到重复的画面。
  const art = await readFile(new URL("art.svg", store), "utf8");
  for (const [width, height] of [[440, 280], [1400, 560]]) {
    const tile = await browser.newPage({ viewport: { width, height } });
    await tile.setContent(`<!doctype html><style>body{margin:0}svg{width:100vw;height:100vh;display:block}</style>${art}`);
    const png = await tile.screenshot();
    await tile.close();
    await writeFile(new URL(`promo-${width}.png`, store), png);
  }
} finally {
  await browser.close();
}
