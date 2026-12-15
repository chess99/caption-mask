# Caption Mask 隐私政策 / Privacy Policy

最后更新：2026-12-15

## 中文

Caption Mask 的设置保存在本机，不向开发者或第三方传输数据。

当用户主动点击扩展图标或按下快捷键时，扩展会在当前标签页运行随扩展打包的代码。为摆放遮罩，扩展在本机测量当前文档中视频元素的位置、尺寸和可见性，遮罩打开期间随滚动、窗口变化和全屏切换调整位置。关闭后停止跟随。扩展不读取音视频内容、字幕文本或媒体地址，不向服务器发送任何内容。

扩展使用 `chrome.storage.local` 在设备上保存颜色、透明度、遮挡方式和模糊强度。手动调整或重新对齐后，扩展会按网站主机名分别保存网页视频、全屏和普通窗口的布局，不保存完整网址、查询参数或访问时间。可在设置页选择“清除网站布局”删除这些记录。隐身窗口不会写入网站布局。升级旧版本时，扩展可能读取当前网站本地存储中名为 `caption-mask-sizing` 的旧设置。它不会读取其他键。保存的数据不会离开用户设备，卸载扩展后可由 Chrome 清除。

Caption Mask 不使用分析服务、广告、追踪器或远程托管代码。源代码公开在 <https://github.com/chess99/caption-mask>。如有隐私问题，请通过 <https://github.com/chess99/caption-mask/issues> 联系维护者。

## English

Caption Mask keeps your settings on this device. No data is sent to the developer or third parties.

When you invoke the extension action or shortcut, bundled code runs in the active tab. It measures the position, size and visibility of video elements in the current document on your device. The mask follows scrolling, resizing and fullscreen changes until you close it. The extension does not read audio, video frames, subtitles or media URLs or send anything to a server.

The extension uses `chrome.storage.local` for color, opacity, mask style and blur strength. When you adjust or realign the mask, it saves separate video, fullscreen and window layouts by hostname. It does not store full URLs, query parameters or visit times. Choose “Clear site layouts” in settings to delete these records. Incognito windows do not write site layouts. When upgrading, the extension may read the legacy `caption-mask-sizing` setting from the current site's local storage. It reads no other keys from the site. Stored settings never leave the device and may be removed by Chrome when the extension is uninstalled.

Caption Mask uses no analytics, advertising, trackers, or remotely hosted code. Its source code is available at <https://github.com/chess99/caption-mask>. Privacy questions may be submitted at <https://github.com/chess99/caption-mask/issues>.
