# Caption Mask 隐私政策 / Privacy Policy

最后更新：2026-12-12

## 中文

Caption Mask 不收集、记录、上传、共享或出售任何个人数据、网页内容或浏览记录。

当用户主动点击扩展图标或按下快捷键时，扩展会在当前标签页运行随扩展打包的代码。为摆放遮罩，扩展在本机测量当前文档中视频元素的位置、尺寸和可见性，遮罩打开期间随滚动、窗口变化和全屏切换调整位置。关闭后停止跟随。扩展不读取音视频内容、字幕文本或媒体地址，不记录网站标识，不向服务器发送任何内容。

扩展使用 `chrome.storage.local` 在设备上分别保存网页视频、全屏和普通窗口的遮罩位置与尺寸，以及通用颜色和不透明度。升级旧版本时，扩展可能读取当前网站本地存储中名为 `caption-mask-sizing` 的旧设置并迁移到扩展本地存储。它不会读取其他键。保存的数据不会离开用户设备，卸载扩展后可由 Chrome 清除。

Caption Mask 不使用分析服务、广告、追踪器或远程托管代码。源代码公开在 <https://github.com/chess99/caption-mask>。如有隐私问题，请通过 <https://github.com/chess99/caption-mask/issues> 联系维护者。

## English

Caption Mask does not collect, log, upload, share, or sell personal data, page content, or browsing history.

When you invoke the extension action or shortcut, bundled code runs in the active tab. It measures the position, size and visibility of video elements in the current document on your device. The mask follows scrolling, resizing and fullscreen changes until you close it. The extension does not read audio, video frames, subtitles or media URLs, record site identifiers or send anything to a server.

The extension uses `chrome.storage.local` for mask positions and sizes in video, fullscreen and window layouts, plus the shared color and opacity settings. When upgrading from an older version, it may read the legacy `caption-mask-sizing` setting from the current site's local storage and migrate it to extension storage. It reads no other keys from the site. Stored settings never leave the device and may be removed by Chrome when the extension is uninstalled.

Caption Mask uses no analytics, advertising, trackers, or remotely hosted code. Its source code is available at <https://github.com/chess99/caption-mask>. Privacy questions may be submitted at <https://github.com/chess99/caption-mask/issues>.
