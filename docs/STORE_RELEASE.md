# Chrome Web Store 重新上架说明

## 旧条目为什么显示 “This item is not available”

公开页面只给出通用的“不可用”提示，**仅凭这个页面无法确定具体下架原因**。准确原因只能在原开发者账号的 Chrome Web Store Developer Dashboard、Google 发出的下架邮件或申诉记录中确认。

2019 年实际发布的清单使用 Manifest V2。2024 年源码中的清单改成了 V3，仓库里没有记录表明这个版本曾上传到商店。Google 已在 2025 年 7 月的 Chrome 138 禁用 V2，官方时间线也提到剩余 V2 条目会从商店移除。排查旧条目时可优先核实最后一次上架版本和迁移通知。

参考：

- [Manifest V2 support timeline](https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline)
- [Chrome Web Store Program Policies](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [Additional Requirements for Manifest V3](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)
- [Listing Requirements](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements)

## 这次重写如何降低审核风险

- 使用 Manifest V3 service worker。
- 单一用途明确：只在用户要求时显示字幕遮罩。
- 删除 `<all_urls>` 和 `host_permissions`，不再常驻访问所有网站。
- 删除未使用的弹窗、React、Ant Design、字体和公开资源。
- 所有运行代码随 zip 提交，不使用远程代码、`eval` 或外部脚本。
- 只在本机测量视频元素边界并保存布局、颜色和不透明度，不读取或传输字幕和音视频内容。
- 商店上传包的根目录直接包含 `manifest.json`。

## 商店文案草案

### 名称

Caption Mask

### 一句话说明

用可拖动、可缩放的遮罩挡住视频字幕，专注进行无字幕听力练习。

### 详细说明

Caption Mask 为网页视频添加一块简单的字幕遮罩，帮助语言学习者进行无字幕听力练习。

使用方法：

1. 打开播放视频的网页。
2. 点击 Caption Mask 图标，或按 `Alt+M`，显示遮罩。
3. 拖动遮罩调整位置，拖动右下角调整大小。
4. 鼠标移入遮罩时，遮罩会暂时变透明，便于核对字幕。
5. 再次点击图标或按 `Alt+M` 隐藏遮罩。
6. 使用遮罩右上方的工具栏，重新对齐、调整外观或隐藏遮罩。

扩展会自动对齐可见的视频元素，并在本机分别记住视频、普通窗口和全屏布局。用 Tab 聚焦遮罩后，可用方向键移动、Shift 加方向键缩放，按住空格核对字幕。扩展不收集或上传网页内容及浏览数据。

### 类别建议

Education

## Dashboard 隐私与权限填写建议

### Single purpose

在当前网页上显示一块可移动、可缩放的遮罩，用于挡住视频字幕并进行听力练习。

### Permission justifications

- `activeTab`：用户点击扩展图标或按快捷键后，临时允许扩展在当前标签页显示字幕遮罩；扩展不请求任何网站的常驻访问权限。
- `scripting`：将扩展包内的 `content.js` 注入用户主动选择的当前标签页，以创建、移动、缩放或移除字幕遮罩。
- `storage`：只在本机保存遮罩的位置、尺寸、颜色和透明度，以便下次恢复用户设置。

### Remote code

No. 扩展的全部 JavaScript 都包含在提交的安装包中，不下载或执行远程代码。

### Data use

建议按实际行为声明“不收集用户数据”。扩展只在设备本地保存 UI 设置，不传输网页内容、浏览历史或个人信息。隐私政策 URL 可使用仓库公开后的：

`https://github.com/chess99/caption-mask/blob/master/docs/PRIVACY.md`

## 发布前检查清单

1. 登录原开发者账号，先查看旧条目 `epdjagabjcjgohepebikdkcdpfoennec` 的状态和历史通知。
2. 如果 Dashboard 允许提交更新，优先复用旧条目，以保留原 ID 和历史用户；如果显示永久移除且不允许更新，再创建新条目。
3. 运行 `pnpm verify` 和 `pnpm test:browser`，上传 `dist-pack/caption-mask-<version>.zip`。
4. 从 [1280×800 实机截图](screenshots/) 选择商店素材。建议依次使用 [遮挡](screenshots/covered.jpg)、[核对](screenshots/revealed.jpg) 和 [外观设置](screenshots/options-light.jpg)。截图来自加载安装包的 Chromium，测试视频由本地示例画面叠加字幕生成。
5. 商店详情使用 [128 像素图标](store/icon128.png)，有效图形为 96×96，四边各留 16 像素透明边距。推荐位使用 [440×280 小图](store/promo-440.png) 和 [1400×560 横图](store/promo-1400.png)。修改矢量源文件后运行 `pnpm icons`，再按[商店图片规范](https://developer.chrome.com/docs/webstore/images)核对尺寸。宣传图只用于商店，不随扩展安装。
6. 填写上面的单一用途、权限理由、远程代码和数据使用说明。
7. 填写公开隐私政策 URL，确认文案、Dashboard 隐私字段和扩展实际行为完全一致。
8. 在全新 Chrome 配置中加载 `dist`，至少检查普通网页、一个视频站点、网页全屏、刷新后恢复位置、`Alt+M` 和卸载重装。
9. 注意 `chrome://`、Chrome Web Store 和其他扩展页面禁止注入，不要把它们当作故障截图提交。

代码包已经可生成，但真正提交商店仍需要原开发者账号、商店素材和 Dashboard 中的人工确认。
