# Caption Mask

[字幕遮挡助手](https://chromewebstore.google.com/detail/caption-mask/epdjagabjcjgohepebikdkcdpfoennec) 可以只挡住双语字幕中的一行，也能完全遮住压进画面的硬字幕。听不清时把鼠标移到遮罩上，核对后移开，播放不会中断。

| 专心听 | 移入鼠标核对 |
| --- | --- |
| ![模糊中文字幕，保留英文](docs/screenshots/zh_CN/01-blur.jpg) | ![悬停时字幕和操作按钮可见](docs/screenshots/zh_CN/02-hover.jpg) |

## 使用

1. 打开视频，点击工具栏图标或按 `Alt+M`。遮罩会对齐当前页可见面积较大的视频下方。找不到合适的视频时，遮罩出现在窗口下方。
2. 拖动遮罩移动，拖动任意边或角缩放。鼠标移入时可以核对字幕，右上方会出现重新对齐、外观设置和隐藏按钮。
3. 再次点击图标或按 `Alt+M` 隐藏。刷新网页后默认隐藏。

用 `Tab` 聚焦遮罩后，可以用方向键移动、`Shift` 加方向键缩放，按住空格核对，松开遮回，`Esc` 隐藏。扩展不会在打开时抢走播放器的焦点。快捷键冲突时，可到 `chrome://extensions/shortcuts` 修改。

### 布局与外观

- 位置和尺寸按网站保存在本机。同一网站的网页视频、全屏、无视频窗口分别记忆，设置页可一次清除所有网站单独保存的布局。滚动或临时缩小窗口不会覆盖已保存的布局。
- 自动对齐会选择当前页面中可见面积最大的合适视频，跟随其滚动和缩放。多个播放器切换时可再点一次“重新对齐”，重置当前布局。
- 旧版手动调整过的像素位置沿用至下次调整。旧版自动写入的左上角默认矩形改用自动对齐。
- 在遮罩工具栏中选择“外观设置”，或右键扩展图标选择“选项”。默认使用不透明纯色。换成毛玻璃后，可调整模糊强度。两种模式都可以设置颜色和悬停不透明度。拖动时可实时预览，松开后自动保存，已打开的遮罩同步更新。

[全屏遮挡](docs/screenshots/zh_CN/03-fullscreen.jpg) · [外观设置](docs/screenshots/zh_CN/04-settings.jpg) · [English screenshots](docs/screenshots/en/)

### 适用范围

扩展不识别字幕文字。画面内字幕位置较特殊时，手动微调即可。跨域嵌入播放器和封闭组件内的视频可能需要手动放置。浏览器原生视频全屏的顶层遮罩需要 Chrome 114 及以上版本，此时可以拖动、缩放、悬停和使用快捷键，浮动工具栏请在退出全屏后使用。跨域 iframe 全屏时，浏览器可能只把鼠标事件交给内嵌页面。

Chrome 内部页面、Chrome 应用商店和其他扩展页面禁止注入。独立画中画窗口不在网页遮罩范围内。

## 权限与隐私

- `activeTab` 仅在用户点击扩展图标或使用快捷键后临时访问当前标签页。
- `scripting` 将扩展自带的遮罩程序注入当前文档。
- `storage` 在本机按主机名保存调整过的布局，外观设置通用。

无需常驻网站权限。只在本地测量播放器的位置、大小与可见性，不读取字幕、音视频内容或媒体地址，不上传数据。详见[隐私政策](docs/PRIVACY.md)。

## 本地开发

需要 Node.js 20+ 和 pnpm。

```bash
pnpm install
pnpm verify
pnpm exec playwright-core install chromium --no-shell
pnpm test:browser
```

`pnpm verify` 依次执行类型检查、单元测试和打包。浏览器测试使用临时配置、本地模拟网页与真实的 Chromium 扩展动作。首次安装 Chromium 后即可离线运行。修改 [图标源文件](src/icons/mark.svg) 后用 `pnpm icons` 重新生成各尺寸的 PNG，常规构建直接打包已生成的文件。

在 `chrome://extensions` 打开开发者模式，选择“加载已解压的扩展程序”并选中 [dist](dist) 目录。本地开发使用 `pnpm build` 更新该目录，然后在扩展管理页重新加载。商店包由 `pnpm build:pack` 写入 `dist-pack/`。

## 设计与发布

[产品取舍与技术设计](docs/DESIGN.md) · [更新记录](CHANGELOG.md) · [商店发布说明](docs/STORE_RELEASE.md) · [MIT](LICENSE)
