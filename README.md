# Merry Christmas · 互动圣诞礼物网页

一个手机优先的互动圣诞祝福网页：飘雪开场 → 点亮圣诞树 → 收集回忆照片 → 拆开最终惊喜，全程配背景音乐。

原 Birthday-web 仓库只有说明文档、没有源代码（见 `docs/legacy-birthday/`），因此本项目为全新实现；生日相关文档已原样归档备查。

## 本地运行

```bash
npm install
npm run dev        # 开发预览  http://localhost:5173/
npm run build      # 生产构建 → dist/
npm run preview    # 预览生产构建  http://localhost:4173/
```

手机联调：`npm run dev` 后用手机访问同一局域网地址（启动时会打印 Network URL）。

## 体验流程

1. **Opening** — 深蓝雪夜、缓慢飘雪、金色衬线标题、收礼人名字；点击 “Open your Christmas” 开始（同时启动背景音乐，规避浏览器自动播放限制）
2. **Christmas Tree** — 中央一棵 **WebGL 金色粒子圣诞树**（移植自 [starlit-christmas-main](https://github.com/) 项目，MIT License），约 3 万粒子实时旋转；5 个装饰物（树顶星 / 铃铛 / 绯红圣诞球 / 糖果杖 / 鎏金圣诞球）每点亮一个，**一组螺旋灯带**随之渐亮；全部点亮后树顶星增辉、星光绽放，树下浮现礼物盒
3. **Memories** — 部分装饰物会弹出 Christmas Polaroid 拍立得卡片（照片 + 手写短句），关闭后回到圣诞树
4. **Final Surprise** — 5/5 全亮后树顶星爆发金光、树下浮现礼物盒；点击开盒，展示最终照片与祝福语，星光粒子迸发
5. **Music** — 右下角悬浮按钮：首次点击开始播放，之后可静音 / 取消静音（状态记忆在 localStorage）

## 制作器（不用改代码）

首页底部有「✎ 制作我的圣诞礼物」入口，或直接打开 **`#/create`**（如 `http://localhost:5173/#/create`）进入 Christmas Creator：

- **填写**：收礼人名字、开场副标题、最终祝福标题/正文/署名
- **上传照片**：3–5 张（浏览器本地自动缩图至最长边 1600px），每张写一句回忆文字，点 ✦ 指定一张作为最终礼物照片
- **背景音乐**：默认内置音乐盒《Jingle Bells》；也可上传自己的音乐（MP3/M4A/WAV/OGG，建议 10MB 以内），支持试听、更换、删除与音量调节（默认 45%）
- 草稿**自动保存**在本机浏览器 IndexedDB（数据库 `xm-creator`），刷新不丢失；**照片与音乐不上传任何服务器**

### 🎁 生成我的礼物（主按钮）

一键导出**单文件 HTML**（如 `送给我亲爱的老公的圣诞礼物.html`）：

- 收礼人**双击文件即可打开**，无需安装软件、无需联网、无需导入任何文件；
- HTML/CSS/JS/照片（Base64）/文字/**自定义音乐（Base64）**全部内嵌在同一个文件里；
- 音乐按制作器选择播放：自定义歌曲（`new Audio(Data URL)` 循环）或内置音乐盒《Jingle Bells》；音量跟随制作器设置；
- 右上角有**永久音乐按钮**：播放中音符旋转呼吸，点击暂停/恢复，贯穿整个礼物流程；
- 文件名根据收礼人名字自动生成，Windows 非法字符已自动清理；
- 打开时先出现「✨ 点击开启礼物」封面——这一次点击同时满足浏览器的声音自动播放限制；
- 自动适配手机与电脑浏览器。

### 💾 保存项目 / 📂 导入项目

- **保存项目**下载 `gift.json`（文字 + 照片 Base64 + 全部配置），用于备份与继续编辑；
- **导入项目**选择 `gift.json` 即可恢复所有内容；
- gift.json 也可用于网页部署（可选）：把它放进 `public/gift/` 目录，运行 `npm run build` 后部署 `dist/`，打开网页即自动展示该礼物；删除 `public/gift/` 重新 build 即恢复默认演示。

### 👁 预览礼物

在浏览器里立即以成品视角播放（左下角出现「✎ 返回制作」）。未上传照片时会用默认占位图补齐，方便先看效果。

## 🔗 云端礼物链接（MVP：Vercel + Supabase）

制作页主按钮「🔗 生成礼物链接」：照片/音乐上传到 Supabase Storage、礼物数据写入 gifts 表，生成
`https://你的域名/#/gift/<uuid>` 专属链接——任何设备、任何网络、与制作者是否开机无关，长期可访问。

收礼人打开链接后自动加载该礼物，复用整套现有展示（开场 → 粒子圣诞树 → 拍立得 → 终章），右上角音乐按钮可暂停/恢复。
异常状态均有人性化提示：加载中动画 / 「这个生日礼物不存在或已经失效。」/ 网络失败 + 重新加载按钮。

### 新手部署六步走

**第一步：Supabase 要做什么**

1. 打开 [supabase.com](https://supabase.com) → Sign up / Login → New project（起个名字、设置数据库密码、选区域）→ 等待创建完成；
2. 左侧 **SQL Editor** → New query → 把项目根目录 `supabase-setup.sql` 的全部内容粘贴进去 → Run（成功后 gifts 表与存储策略即建好）；
3. 左侧 **Storage** → 确认出现 `gifts` 公开桶（SQL 已自动创建）；
4. **Project Settings → API**：复制 `Project URL` 和 `anon public` 两个值。

**第二步：本地 `.env` 填什么**

复制 `.env.example` 为 `.env`，填入：

```
VITE_SUPABASE_URL=刚才复制的 Project URL
VITE_SUPABASE_ANON_KEY=刚才复制的 anon public key
```

`.env` 已在 `.gitignore` 中，不会被提交。

**第三步：本地如何测试**

```bash
npm install
npm run dev
```

打开 http://localhost:5173/#/create → 填写内容、上传照片、选音乐 → 点「🔗 生成礼物链接」→ 复制链接，在本机其他浏览器打开验证。

**第四步：Vercel 如何部署**

1. 把项目推到 GitHub；
2. 打开 [vercel.com](https://vercel.com) → Add New → Project → 选择该仓库 → Framework Preset 会自动识别为 **Vite**（Build Command `npm run build`、Output Directory `dist`，保持默认即可）→ Deploy。
   也可以不连 GitHub：`npm run build` 后在 Vercel 终端运行 `npx vercel deploy --prod` 直接上传。

**第五步：Vercel 中环境变量在哪里填写**

Project → Settings → Environment Variables → 添加两条（Production / Preview 都勾选）：

```
VITE_SUPABASE_URL = 你的 Project URL
VITE_SUPABASE_ANON_KEY = 你的 anon public key
```

添加后必须 **Redeploy** 一次才会生效（环境变量在构建时注入）。

**第六步：部署后如何测试**

设备 A（手机或电脑）打开 `https://你的域名/#/create` → 制作并点「🔗 生成礼物链接」→ 复制链接 → 发给设备 B。
测试标准：设备 B 用**流量（不连同一 WiFi）**打开链接能看到礼物；设备 A 关机后链接依然可以打开（数据和照片都在 Supabase 云端）。

### 已知限制（MVP 如实说明）

- `#/gift/:id` 的 id 是 UUIDv4（随机、不可枚举），拿到链接即可查看——这是产品本意；但 RLS 的 SELECT 策略无法在纯前端下区分「按 id 查一条」与「列出全部」，理论上有人调用 API 可枚举列表（不过拿不到就打不开，且 UUID 不可猜）。若需要更强隔离，后续可换成安全视图或 Edge Function 签名链接；
- 匿名创建无登录门槛，存在被恶意刷数据元的可能（MVP 接受，后续可加人机验证）；
- 收礼人在礼物播放中途刷新页面会回到该礼物开场（数据在云端，随时可重看）。

## 定制你的礼物

**只改一个文件**：[src/config/christmas.config.js](src/config/christmas.config.js)

| 字段 | 说明 |
| --- | --- |
| `recipient` | 收礼人名字（开场中央展示） |
| `introMessage` | 开场标题 / 副标题 / 按钮文案 |
| `photos` | 照片库。把图片放进 `public/photos/`，改 `src` 指向即可（支持 jpg/png/webp/gif/svg） |
| `ornaments` | 树上 5 个装饰物：坐标（相对树包围盒的百分比 `x`/`y`）、点击短句 `memoryLine`、关联照片 `photoId`、对应灯组 `lightGroup` |
| `finalMessage` | 最终祝福标题 / 正文 / 署名 / 最终照片 |
| `music` | 背景音乐。`url` 填 `music/xxx.mp3`（放 `public/music/`）即播放真实音频；留空则用内置 WebAudio 音乐盒（零素材） |

无需碰任何组件代码。部署到子目录也可行（资源路径基于 `import.meta.env.BASE_URL` 解析）。

## 技术实现

- **Vite + 原生 ES Modules**，无框架、无重型运行时依赖（生产构建 gzip 约 10KB JS + 4KB CSS）
- **粒子圣诞树** `src/core/particle-tree.js`：移植自《星愿 · Starlit Christmas》（starlit-christmas-main，MIT License）的 WebGL 1.0 粒子树，改造点——螺旋灯带 6200 粒子按 `i%5` 分成 5 组（`uLit[5]` uniform 对应 5 个装饰物）、`uProgress` 随点亮进度提亮树身、`uComplete` 全亮增辉、复用原作 `uBurst` 星光绽放作全亮礼花、透明背景叠加夜空；装饰物按钮按树的 3D 投影包围盒实时贴树定位。WebGL 不可用时自动回退为静态 SVG 树（含同分组灯串）
- **场景管理** `src/core/scene-manager.js`：hash 路由（`#opening` / `#tree` / `#finale`）+ 过场动画，支持浏览器前进后退与深链
- **跨场景数据** `src/core/store.js`：点亮进度、一次性路由参数
- **粒子引擎** `src/core/fx.js`：单个 canvas 跑常驻飘雪与星光迸发，数量随屏幕面积自适应，尊重 `prefers-reduced-motion`
- **音乐** `src/core/audio.js`：WebAudio 合成音乐盒版《Jingle Bells》（公版旋律，无需素材文件），也可配置 mp3；首次手势后创建 AudioContext
- **视觉**：深蓝雪夜 × 暖金灯光 × 少量绯红；CSS 绘制礼物盒 / 拍立得

## 目录结构

```
├── index.html                  # 入口：飘雪画布 / 场景 / 弹层 / 音乐按钮
├── public/
│   ├── favicon.svg
│   └── photos/                 # 占位照片（换成真实照片即可）
├── src/
│   ├── main.js                 # 初始化与路由注册
│   ├── config/christmas.config.js  # ★ 所有内容数据都在这里
│   ├── core/                   # 场景管理 / 状态 / 音频 / 粒子
│   ├── scenes/                 # opening / tree / finale
│   ├── components/             # polaroid / gift / music-toggle
│   └── styles/                 # base / opening / tree / finale / components
└── docs/legacy-birthday/       # 原生日项目文档归档（可删除）
```
