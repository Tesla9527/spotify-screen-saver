# Spotify Screen Saver

Windows 屏保程序，从 Spotify 拉取专辑封面，以漂浮动画的方式展示在黑色背景上。

## 效果

- 专辑封面从屏幕边缘缓缓漂入，大小随机，带轻微旋转角度
- 封面淡入 → 漂浮 → 淡出，循环替换，最多同时显示 14 张
- 小封面在后、大封面在前，形成伪景深层次感
- 纯黑背景，自动适配多显示器

## 环境要求

- Windows 10 / 11
- Node.js 18+（仅开发构建时需要）
- Spotify Developer 账号（免费注册）

---

## 安装使用

### 第一步：配置 Spotify 凭据

**获取 Client ID 和 Client Secret：**
1. 前往 [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard)
2. 登录后点击 **Create App**，填写应用名称，Redirect URI 填 `http://localhost`
3. 创建完成后复制 **Client ID** 和 **Client Secret**

**获取歌单 ID（可选）：**

打开 Spotify，找到任意公开歌单，从分享链接中复制 ID：
```
https://open.spotify.com/playlist/37i9dQZF1DX1vSJnMeoy3V
                                    ↑ 这一串即为歌单 ID
```
支持填写多个歌单，封面会合并去重。若不填，默认使用 Spotify 全球新发行专辑。

### 第二步：安装屏保

1. 解压 `SpotifyScreensaver-1.0.0-win.zip` 到一个**固定目录**，例如：
   ```
   C:\Program Files\SpotifyScreensaver\
   ```
   > ⚠️ 安装后不要移动这个文件夹，否则屏保会找不到依赖文件。

2. 编辑文件夹内 `resources/config.js`，填入你的凭据：
   ```js
   module.exports = {
     clientId: '你的 Client ID',
     clientSecret: '你的 Client Secret',
     proxy: 'http://127.0.0.1:7890',
     offlineMode: false,
     playlists: [
       { id: '37i9dQZF1DX1vSJnMeoy3V', maxOffset: 1000 },
     ],
   };
   ```

3. 将文件夹内的 `SpotifyScreensaver.exe` 重命名为 `SpotifyScreensaver.scr`

4. 右键 `SpotifyScreensaver.scr` → **安装**

5. 打开「屏幕保护程序设置」，选择 `SpotifyScreensaver`，点击确定

### 修改配置

直接编辑 `resources/config.js`，保存后下次屏保启动时生效，无需重新安装。

---

## config.js 字段说明

| 字段 | 必填 | 说明 |
|------|------|------|
| `clientId` | ✅ | Spotify 应用的 Client ID |
| `clientSecret` | ✅ | Spotify 应用的 Client Secret |
| `proxy` | ❌ | HTTP 代理地址，无需代理则删除此字段 |
| `offlineMode` | ❌ | `true` 仅读本地缓存，不请求 Spotify API；默认 `false` |
| `playlists` | ❌ | 歌单列表，每项为 `{ id, maxOffset }`；为空数组 `[]` 时使用全球新发行 |
| `playlists[].id` | — | 歌单 ID |
| `playlists[].maxOffset` | — | 随机拉取的最大偏移量，歌单越大可设越高（每 100 为一档） |

---

## 开发

```bash
git clone <repo>
cd spotify-screen-saver
npm install
```

> **Electron 下载说明**：`npm install` 需要下载 Electron（约 130MB）。
> 若网络受限，可手动下载后解压：
> ```bash
> curl -L https://github.com/electron/electron/releases/download/v28.3.3/electron-v28.3.3-win32-x64.zip -o electron.zip
> node -e "require('./node_modules/extract-zip')('./electron.zip', {dir: './node_modules/electron/dist'}).then(() => require('fs').writeFileSync('./node_modules/electron/path.txt','electron.exe'))"
> del electron.zip
> ```

```bash
# 开发模式运行
npm start

# 构建（生成 dist/SpotifyScreensaver-1.0.0-win.zip）
npm run build
```

---

## 文件结构

```
spotify-screen-saver/
├── config.js            # 凭据与歌单配置
├── package.json
├── assets/
│   ├── icon.ico
│   └── placeholder.png
└── src/
    ├── main.js          # 主进程：窗口管理、IPC、代理设置
    ├── preload.js       # 渲染进程桥接
    ├── config.js        # 配置路径解析（开发/生产自动切换）
    ├── spotify.js       # Spotify API：Token 获取、封面拉取
    └── screensaver/
        ├── index.html
        ├── styles.css
        └── renderer.js  # 动画引擎
```

## 技术栈

- **Electron 28** — 主进程 + 渲染进程
- **HTML5 Canvas 2D** — 动画渲染，预渲染离屏 canvas 消除缩放抖动
- **Electron `net` 模块** — 网络请求（自动走代理）
- **Spotify Web API** — Client Credentials 授权，无需用户登录

---

## 常见问题

**封面加载不出来**
检查 `config.js` 中的 `clientId` 和 `clientSecret` 是否正确。若网络受限，配置 `proxy` 字段。

**屏保安装后黑屏无图片**
确认 `resources/config.js` 中的 `clientId` 和 `clientSecret` 已正确填写。

**提示找不到 ffmpeg.dll 或其他 dll**
说明 .scr 文件与依赖文件不在同一目录。请确认解压后没有单独移动 `SpotifyScreensaver.scr`，整个文件夹必须保持完整。

**多显示器只有一个屏幕有效果**
程序会自动检测所有显示器并分别创建全屏窗口，若某台显示器无效果，检查显示器驱动是否正常。

**想不联网，只用已下载的封面**
屏保运行一段时间后本地会积累足够多的封面缓存。在 `config.js` 中设置 `"offlineMode": true`，屏保将直接读取本地 `covers/` 目录，完全跳过 Spotify API 请求。
