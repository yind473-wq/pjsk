# 星奏派对 · StarParty v1.3.0

在首页点「曲库」选择音乐和难度，也可以访问站点的 `/#music`。本仓库以 StarParty-Full v1.2.0 网页发布包为基础，把运行所需的资源和首页放在同一分支。

## 立即游玩

| 曲目 | 时长 | BPM | 谱面 |
| --- | --- | --- | --- |
| FREELY TOMORROW · Mitchie M feat. 初音ミク | 3:59 | 129 | 轻松 382、标准 556、困难 735 个音符 |
| HYAK · RHYTHM · DURU-AI | 2:40 | 180 | 轻松 355、标准 518、困难 687 个音符 |
| 25時の情熱 | 4:04 | 86 | 保留原发布包的三档谱面和音频选择功能 |

点「试听」可试听新曲片段。点「开始演出」后，根据提示点按、长按或上下滑动。电脑四轨按键为 D、F、J、K，滑动使用 ↑ 或 ↓，Esc 暂停。

## CloudTune 导入

1. 将网易云单曲分享文本、单曲链接、数字 ID 或有使用权限的 HTTPS 音频地址粘贴到「曲库 → CloudTune 导入」，点「识别」。带有书名号的同名分享可直接选择本站版本。
2. 可直接选择本地音乐文件。在线音频需确认使用权限，且提供方须允许浏览器跨域读取。网易云外链可能受地区限制、无法使用或只提供试听。程序不会使用账号 Cookie，也不代理或解密音乐。
3. 选择「自动制谱」和难度，或将同一剪辑的音频配对 USC v2 谱面。点「保存并演出」，之后可在「我的曲目」继续编辑、删除或导出。音乐文件上限 60 MB，时长上限 15 分钟。建议定期导出曲包备份。

短链优先请求同站的 `/api/resolve`，如不可用则尝试 CloudTune 的公开服务。纯静态站点和离线单文件没有本地解析后端，外部服务受网络和 CORS 影响，建议优先用完整单曲链接或 ID。解析请求只发送短链代码。选取的本地音乐和谱面在浏览器内处理，不上传。

USC v2 按分段 BPM 计算时间，偏移校准为毫秒，正值让音符变晚。四轨适配将移动滑条转为起始轨长按，左右滑分别映射为下滑和上滑。视觉变速、滑尾方向等不会保留。越界或超出可用轨道的音符可能被略去。自动制谱为本地估算，可在创造模式中校正。

## 运行与维护

本仓库为可直接部署的静态成品，包含打包的旧版引擎和新增模块。将仓库根目录作为静态站点根目录，保留 `assets/` 和 `index.html` 的相对位置。使用本地 HTTP 服务或 HTTPS 站点打开。仅下载仓库内的 index.html 无法运行。Cloudflare Pages 可同时使用 `functions/api/resolve.js`。

- `assets/cloudtune.js` 和 `functions/api/resolve.js` 来自 [CloudTune](https://github.com/yind473-wq/cloudtune)。
- `assets/hub.js`、`assets/hub.css` 提供曲库和导入界面，`assets/usc.js` 转换谱面，`assets/setlist.js` 为新增歌曲编排四轨谱面。
- 修改脚本、样式或音乐后，需要同步更新引用它们的 SHA-384 完整性值。Git 检出时应保留资源原始字节和换行。

## 来源与署名

《FREELY TOMORROW》由 Mitchie M 作曲，ЯIRE、Mitchie M 作词，初音ミク演唱。使用 [Wikimedia Commons 的完整音频和 MP3 转码](https://commons.wikimedia.org/wiki/File:Freely_Tomorrow.ogg)，许可为 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。[DURU-AI 的电子乐](https://github.com/uncle-sheepsky/duru-ai-cc0-bgm)为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。两首新增歌曲均配有本站自制谱面。

本项目是非官方同人作品。音乐许可仅适用于相应录音。原包素材及第三方许可详见 [LICENSES.txt](LICENSES.txt)。
