// 从本地视频海报和实际加载的扩展生成商店图。不依赖外站或个人浏览器配置。
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { openExtension } from "../tests/browser/extension.mjs";

async function capture(lang) {
  const zh = lang === "zh_CN";
  const output = path.resolve("docs/screenshots", lang);
  await mkdir(output, { recursive: true });
  // macOS 的扩展语言由系统决定。临时副本只保留本次所需的翻译。
  const dist = await mkdtemp(path.join(tmpdir(), "caption-mask-"));
  let close;
  try {
    await cp("dist", dist, { recursive: true });
    const manifest = JSON.parse(await readFile(path.join(dist, "manifest.json"), "utf8"));
    manifest.default_locale = lang;
    await writeFile(path.join(dist, "manifest.json"), JSON.stringify(manifest));
    await rm(path.join(dist, "_locales", zh ? "en" : "zh_CN"), { recursive: true });
    const icon = (await readFile("src/icons/icon128.png")).toString("base64");
    const html = `
      <style>
        body { margin:0; background:#082c30; font:600 28px system-ui; color:white }
        header { background:#082c30; display:flex; align-items:center; padding:0 40px; height:80px; gap:14px }
        strong { font-size:36px; letter-spacing:-.02em }
        img { margin-left:auto; border-radius:12px }
        video { display:block; width:1280px; height:720px; object-fit:cover }
        #pointer { position:fixed; z-index:2147483647; left:873px; top:667px;
          filter:drop-shadow(0 3px 3px #0008); pointer-events:none }
      </style>
      <main><header><strong></strong><img width="44" src="data:image/png;base64,${icon}">Caption Mask</header>
      <video></video></main>
      <div id="pointer" hidden><svg width="44" height="54" viewBox="0 0 44 54">
        <path fill="#152026" stroke="white" stroke-width="3" stroke-linejoin="round"
          d="M4 3L5 43 16 33 24 51 33 47 24 29 40 28Z"/>
      </svg></div>`;
    const { page, click, worker, host, context, id } = await openExtension({ after: fn => close = fn }, html, dist);
    const shot = (name, tab = page) => tab.screenshot({
      path: path.join(output, name + ".jpg"), quality: 95, animations: "disabled",
    });
    // 先将两行字幕绘入视频海报，再用扩展实际遮挡其中一行。
    async function scene(file, heading, first, last) {
      const image = (await readFile(file)).toString("base64");
      await page.evaluate(async ({ image, heading, first, last }) => {
        document.querySelector("strong").textContent = heading;
        const photo = new Image();
        photo.src = "data:image/webp;base64," + image;
        await photo.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(photo, 0, 0, 1280, 720);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 6;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#082126";
        function caption(text, y, color) {
          ctx.font = "bold 48px Arial, PingFang SC, sans-serif";
          if (y === 584 && ctx.measureText(text).width > 640) throw new Error("Caption exceeds mask");
          ctx.fillStyle = color;
          ctx.strokeText(text, 640, y);
          ctx.fillText(text, 640, y);
        }
        caption(first, 584, "#fff");
        caption(last, 664, "#ffdc70");
        const video = document.querySelector("video");
        video.poster = canvas.toDataURL();
        photo.src = video.poster;
        await photo.decode();
      }, { image, heading, first, last });
    }
    const appearance = (mode) => worker.evaluate((mode) => chrome.storage.local.set({
      "captionMask.appearance.v1": { mode, blur: 8 },
    }), mode);
    async function position(y) {
      const box = await host.boundingBox();
      await page.mouse.move(box.x + box.width - 3, box.y + box.height - 3);
      await page.mouse.down();
      await page.mouse.move(box.x + 677, box.y + 69);
      await page.mouse.up();
      const resized = await host.boundingBox();
      await page.mouse.move(resized.x + 200, resized.y + 30);
      await page.mouse.down();
      await page.mouse.move(500, y + 30);
      await page.mouse.up();
      await page.mouse.move(20, 20);
      assert.deepEqual(await host.boundingBox(), { x: 300, y, width: 680, height: 72 });
    }
    await scene("src/options/preview.webp", zh ? "遮住中文，保留英文" : "Blur one subtitle line. Keep the other.",
      await worker.evaluate(() => chrome.i18n.getMessage("sample")), "Look at the seeds fly!");
    await appearance("blur");
    await click();
    await host.waitFor();
    await position(628);
    await shot("01-blur");
    await page.locator("strong").evaluate((node, title) => node.textContent = title,
      zh ? "鼠标移入看中文，移开继续听" : "Hover to read. Move away to hide.");
    await page.mouse.move(873, 667);
    await host.locator(".peeking").waitFor();
    await page.locator("#pointer").evaluate(node => node.hidden = false);
    await shot("02-hover");
    await page.mouse.move(20, 20);
    await page.locator("#pointer").evaluate(node => node.hidden = true);
    await appearance("solid");
    await scene("docs/store/train.webp", zh ? "全屏也能遮住硬字幕" : "Cover burned-in subtitles in fullscreen",
      zh ? "我们还能赶上末班车吗？" : "¿Llegamos a tiempo?", zh ? "Can we catch the last train?" : "Will we make it in time?");
    await page.locator("main").evaluate(player => player.requestFullscreen());
    await page.locator("main [data-caption-mask]").waitFor();
    await position(628);
    await shot("03-fullscreen");
    const options = await context.newPage();
    await options.goto(`chrome-extension://${id}/options.html`);
    await options.locator("#appearance-form:enabled").waitFor();
    await options.locator("#mask-preview img").evaluate(img => img.decode());
    await options.emulateMedia({ colorScheme: "light" });
    await shot("04-settings", options);
  } finally {
    await close?.();
    await rm(dist, { recursive: true, force: true });
  }
}

for (const lang of ["zh_CN", "en"]) await capture(lang);
