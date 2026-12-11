# 一个小站，两种样子

早先的主页是一张从头滚到底的长页。先打声招呼，再看技能、联系方式和服务卡片，右下角还藏着一个音乐按钮。后来想让页面多一点变化，就借着 imsyy/home 重新搭了一版。左右两栏、会动的壁纸、跟着歌走的歌词，都是在这个时候添上的。

两版都留在这里。想改几行就上线，可以从旧版开始。想折腾播放器和动态背景，可以直接翻新版。

## 两版怎么选

| 目录 | 用什么写的 | 打开后能看到什么 |
| --- | --- | --- |
| [`legacy/`](legacy/) | HTML、CSS 和原生 JavaScript | 深色长页、个人简介、技能标签、服务卡片和悬浮播放器 |
| [`modern/`](modern/) | Vue 3、Vite、Pinia | 双栏主页、视频壁纸、天气时钟、播放列表、环形频谱和双语歌词 |

公开版放了两段自己生成的合成音轨、抽象壁纸和示例配置。点播放器就能看频谱，拖进度条也能试歌词跳转。示例里的邮箱和网站地址用的是 `example.com` 等演示域名。

## 跑起来

### 旧版

旧版没有构建步骤。装有 Python 3 时，从仓库根目录运行下面的命令，再打开 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。

```bash
cd legacy
python -m http.server 8080 --bind 127.0.0.1
```

直接打开 `legacy/index.html` 也能看页面。通过 HTTP 访问时，播放器还可以读取随曲目提供的频谱数据。

### 新版

使用 Node.js 18 或更高版本和 pnpm 8。开发地址默认是 [http://127.0.0.1:3000/](http://127.0.0.1:3000/)。

```bash
cd modern
pnpm install --frozen-lockfile
pnpm dev
```

要运行构建后的版本，在同一目录执行：

```bash
pnpm build
pnpm start
```

`pnpm start` 会用 Node 读取 `dist/`，默认监听本机 3000 端口。需要换端口时可设置 `KK_HOMEPAGE_PORT`。两版执行 `Ctrl+C` 即可停止服务。

## 换成自己的内容

| 想改什么 | 新版的位置 |
| --- | --- |
| 网页标题、站点名称、头像、备案号 | [`modern/.env`](modern/.env) |
| 简介、技能、联系方式 | [`src/assets/`](modern/src/assets/) 中的 `bio.txt`、`skills.json`、`socialLinks.json` |
| 网站列表、友情链接 | `src/assets/siteLinks.json`、`src/assets/friendLinks.json` |
| 时钟旁边的句子 | [`src/components/Hitokoto.vue`](modern/src/components/Hitokoto.vue) |
| 壁纸和切换选项 | [`src/utils/wallpapers.js`](modern/src/utils/wallpapers.js) 和 `public/media/wallpapers/` |
| 赞助图 | 把图片放进 `public/media/`，在本地配置 `VITE_SPONSOR_IMAGE=/media/文件名` |
| 站内视频 | [`src/App.vue`](modern/src/App.vue) 中弹窗的媒体路径。网站列表里 `link` 为 `null` 的卡片会打开这个弹窗 |

旧版的简介、标签、卡片和赞助区直接在 [`legacy/index.html`](legacy/index.html) 里改。播放器的曲目列表在 [`legacy/assets/music-player.v2.js`](legacy/assets/music-player.v2.js) 开头。

### 歌曲、封面和歌词

在 [`modern/src/assets/tracks.json`](modern/src/assets/tracks.json) 里给每首歌一个唯一的 `id`，再把音频放到 `modern/public/media/music/<id>.mp3`。封面用同名 `.webp`，并在曲目里设 `"cover": true`。本地歌词的读取顺序如下。

1. `modern/src/assets/lyrics/<id>.lrc` 放带时间戳的原词。
2. `modern/src/assets/lyrics/<id>.zh.lrc` 放中文译文。每句的时间戳与原词对齐。
3. 曲目可以配置 `lrclibId`，或者让播放器按歌名、歌手和时长去 LRCLIB 匹配。外文缺译时会尝试浏览器翻译，再尝试在线翻译。设 `"localLyricsOnly": true` 可以将曲目限定为本地歌词。

如果手头有明确匹配的酷狗 KRC 条目，可以在曲目里设置 `"kugouLyrics": true`，并新增 `modern/kugou-lyrics.local.json`。用曲目的 `id` 作键，每项填写 `keyword`（查询词）、`duration`（毫秒）和 `id`（酷狗候选条目 ID 字符串）。这一项需要 Vite 或 Node 服务，酷狗可返回内置译文。

有些浏览器要先点一下页面才允许出声。页脚在外文原词下显示中文，暂停时回到版权栏。

### 高德天气

时钟开箱即用。要显示实时天气，在[高德开放平台](https://console.amap.com/)申请 Web 端 JS API Key，从 [`modern/.env.local.example`](modern/.env.local.example) 复制一份 `modern/.env.local`。

- `VITE_AMAP_JS_KEY` 填 JS API Key。
- `VITE_WEATHER_ADCODE` 填六位城市行政区划代码。
- `AMAP_WEATHER_KEY` 填同一个 JS API Key，`AMAP_WEATHER_SECRET` 填对应的安全密钥。安全密钥由服务端读取。

改好后重启开发服务。用生产模式时重新构建再启动。纯静态主机可以托管页面、壁纸、播放器和本地歌词。JS API 天气和酷狗歌词需要同源代理。高德文档说明了 [JS API 安全密钥的服务端配置](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode)。

## 鸣谢

新版从 [imsyy/home v4.1.4](https://github.com/imsyy/home/tree/v4.1.4) 修改而来，保留原项目的 [MIT 许可](modern/LICENSE) 和页脚署名。Pacifico 字体的许可见 [SIL Open Font License](modern/public/font/OFL-Pacifico.txt)。
