# Chrome 应用商店发布

更新[现有条目](https://chromewebstore.google.com/detail/caption-mask/epdjagabjcjgohepebikdkcdpfoennec)，保留扩展 ID 和已有用户。类别为教育。上传包内的 `_locales` 提供本地化名称和简介，详情和截图按语言在开发者后台分别填写。

## 简体中文

**字幕遮挡助手 - Caption Mask**

遮挡视频中的中文字幕，专心练英语听力。支持硬字幕、全屏播放和毛玻璃模糊，鼠标移入即可查看字幕。

### 详细说明

看双语视频时，总是先看到中文？把遮罩拖到中文字幕上，保留英文。想完全靠听力练习，也可以把两行一起遮住。即使字幕已经压进画面、播放器没有关闭字幕的选项，也能使用。

1. 打开视频，点击 Caption Mask 图标或按 Alt+M（Mac 上为 Option+M）。遮罩会对齐播放器下方。
2. 拖动遮罩移动位置，拖动任意边或角调整大小。每个网站都会单独记住你调整过的布局，普通播放和全屏互不影响。
3. 听不清时，把鼠标移到遮罩上查看字幕，移开后继续听。再次点击图标或按快捷键即可隐藏遮罩。

默认用纯色完全遮挡。想保留画面色彩，可以在遮罩工具栏的“外观设置”里选择毛玻璃，调整模糊强度。两种模式都能自定义颜色和悬停不透明度。

也可以按 Tab 聚焦遮罩，用方向键移动，Shift 加方向键缩放，按住空格查看字幕，按 Esc 隐藏。

扩展只在你主动启用时运行。布局按网站主机名保存在本机，可在设置中清除。扩展不读取字幕文字或音视频内容，不上传任何数据。

## English

**Caption Mask – Subtitle Blocker for Language Learning**

Hide or blur burned-in subtitles while listening. Hover to reveal them instantly, then move away to keep practicing.

### Description

Keep reading the translation before you hear the words? Cover one line of bilingual subtitles and leave the other visible, or hide both for listening practice. Caption Mask works even when the subtitles are part of the video and the player has no subtitle switch.

1. Open a video and click the Caption Mask icon or press Alt+M (Option+M on Mac). The mask appears near the bottom of the player.
2. Drag the mask into place. Pull any edge or corner to resize it. Each site remembers your adjustments separately for regular and fullscreen playback.
3. Hover to check a line without pausing. Move away to cover it again. Click the icon or use the shortcut to hide the mask.

Use the default solid bar for complete coverage, or choose Blur in Mask appearance to soften the text while keeping the colors of the scene. Adjust the blur strength, mask color and hover opacity in the live preview.

Prefer the keyboard? Tab to the mask, move it with the arrow keys, resize with Shift + arrows, hold Space to reveal subtitles and press Esc to hide the mask.

The extension runs only when you activate it. Site layouts are saved by hostname on your device and can be cleared in settings. It does not read subtitles, audio or video content, or send data to a server.

## 权限与隐私

- `activeTab` 仅在点击图标或按下快捷键时临时访问当前标签页。
- `scripting` 注入随扩展打包的本地遮罩程序。
- `storage` 在设备上保存外观设置和用户调整过的网站布局，以主机名区分不同网站。

发布前同步更新[隐私政策](https://github.com/chess99/caption-mask/blob/master/docs/PRIVACY.md)，核对网站布局的本地存储说明及后台隐私声明。扩展不加载远程代码。

## 素材与验收

1. 安装依赖及 Chromium 后执行 `pnpm icons`、`pnpm screenshots`、`pnpm verify` 和 `pnpm test:browser`。上传 `dist-pack/caption-mask-1.2.0.zip`，根目录必须包含 manifest.json。
2. [简体中文](screenshots/zh_CN/)和[英语](screenshots/en/)各有四张 1280×800 JPEG。替换全部旧图，按序上传单行模糊、悬停核对、全屏纯色和设置预览。
3. 上传[商店图标](store/icon128.png)、[小型宣传图](store/promo-440.png)和[横幅](store/promo-1400.png)。商店素材不打入扩展包。
4. 检查两种语言的详情页和隐私政策链接。在实际视频网站上检查全屏进出、双语字幕对齐、悬停和快捷键。确认旧版本升级时布局保留，跨网站调整互不影响。
