# 🎄 Christmas Gift · 圣诞礼物网页制作器

填写祝福、上传照片和音乐，一键生成专属圣诞礼物网页：
金色粒子圣诞树、拍立得回忆、礼物盒终章，手机和电脑都能打开。

---

## 🖥 运行要求

- 电脑需要安装 [Node.js](https://nodejs.org/)（建议 18 或更高版本，官网下载 LTS 安装包一路下一步即可）
- 安装后打开终端（Windows 按 `Win + R` 输入 `cmd`），检查是否安装成功：

```bash
node -v
npm -v
```

两条命令都能显示版本号就说明没问题。

## 🚀 三步运行

### 第一步：下载项目

- 打开 GitHub 仓库页面 → 绿色 **Code** 按钮 → **Download ZIP**，解压到任意文件夹；
- 或者电脑装了 Git 的话，用命令下载：

```bash
git clone https://github.com/FNNlucky/Christmas-gift.git
cd Christmas-gift
```

### 第二步：配置环境变量

1. 把项目根目录的 `.env.example` **复制一份**，改名为 `.env`；
2. 用记事本打开 `.env`，填入你在 Supabase 后台（**Project Settings → API** 页面）复制的两个值：

```
VITE_SUPABASE_URL=自己的Supabase Project URL
VITE_SUPABASE_ANON_KEY=自己的Supabase Publishable Key
```

> 💡 如果是全新的 Supabase 项目，还需要先建表：
> 打开 Supabase 左侧的 **SQL Editor** → 新建查询 → 把项目根目录 `supabase-setup.sql` 的全部内容粘贴进去 → **Run**（一键完成建表、存储桶和权限配置）。

### 第三步：启动

在项目文件夹里打开终端，依次运行：

```bash
npm install
npm run dev
```

然后根据终端显示的地址打开网页，例如：

```
http://localhost:5173/
```

> 如果提示 5173 被占用，Vite 会自动改用 5174、5175 等端口——**以终端实际显示的地址为准**。

打开 http://localhost:5173/#/create 就能开始制作礼物了 🎁

---

## ❓ 常见问题

| 问题 | 解决办法 |
| --- | --- |
| **`npm 不是内部或外部命令`** | Node.js 没有安装，或安装后没重开终端。去 nodejs.org 下载 LTS 安装包重装，装完**关闭终端重新打开**再试 `npm -v` |
| **网页打不开 / 白屏** | ① 确认 `npm run dev` 还在运行（终端没报错、没关闭）；② 地址以终端显示为准；③ 按 `Ctrl + Shift + R` 强制刷新 |
| **提示 5173 端口被占用** | 不用管它，Vite 会自动换 5174/5175 端口，打开终端显示的那个地址即可；也可以重启电脑释放端口 |
| **打开礼物链接显示「礼物服务尚未配置」** | `.env` 没有创建或没填 Supabase 地址。检查根目录是否有 `.env` 文件、里面两个值是否都填了，填好后**重启 `npm run dev`** |
| **提示 Supabase 环境变量未填写** | 同上；部署到 Vercel 时则要去 Vercel 项目的 Settings → Environment Variables 里填写，填完需要 Redeploy |
| **图片无法上传** | ① 确认在 Supabase SQL Editor 执行过 `supabase-setup.sql`（会创建 gifts 存储桶和上传权限）；② 确认 Storage 里有 `gifts` 这个桶且为 Public；③ 看页面底部的提示文字，会说明具体原因 |

---

## ✨ 功能一览

- **制作器**（`#/create`）：收礼人、祝福文字、3–5 张照片、背景音乐（默认 Jingle Bells 或上传自己的歌曲）、音量调节
- **礼物展示**（`#/gift/:id`）：雪夜开场 → 金色粒子圣诞树点灯 → 拍立得回忆 → 礼物盒终章，右上角音乐按钮随时暂停/恢复
- **云端链接**（Vercel + Supabase）：礼物保存到云端，生成专属链接，任何设备长期可访问
- **单文件导出**：也可以下载一个 HTML 文件，双击即可离线打开

## 🎁 两种交付方式

| 方式 | 操作 | 适合 |
| --- | --- | --- |
| **🔗 生成礼物链接**（推荐） | 数据和照片存到 Supabase 云端，得到专属网址 | 发给别人长期访问 |
| **⬇ 下载单文件礼物** | 得到一个 HTML 文件，双击即可离线打开 | 本地保存、U 盘拷贝 |

详细说明见下方「云端部署」章节。

---

## ☁️ 云端部署（Vercel + Supabase，可选）

想让生成的礼物链接在**任何网络环境**下都能访问，需要完成云端配置：

**第一步：Supabase 建项目**
打开 [supabase.com](https://supabase.com) → 注册并 New project → 左侧 **SQL Editor** 粘贴执行根目录的 `supabase-setup.sql` → 在 **Project Settings → API** 复制 `Project URL` 和 `anon public key`。

**第二步：Vercel 部署**
代码推送到 GitHub 后，在 [vercel.com](https://vercel.com) → Add New → Project → 选择该仓库（自动识别 Vite）→ Deploy。

**第三步：填环境变量**
Vercel 项目 → Settings → Environment Variables → 添加 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY` → **Redeploy** 一次生效。

**第四步：验证**
设备 A 生成礼物链接 → 发给设备 B（用流量、不连同一 WiFi）→ 能正常打开礼物；设备 A 关机后链接依然有效。

> 💡 大陆网络访问 `*.vercel.app` 域名可能超时（域名被阻断，与项目代码无关）。解决办法：在 Vercel → Settings → Domains 绑定一个自己的域名（阿里云/腾讯云购买，CNAME 指向 `cname.vercel-dns.com`），大陆直连即可正常访问，生成链接也会自动使用新域名。

---

## 📁 项目结构

```
├── index.html                 # 入口
├── supabase-setup.sql         # Supabase 一键初始化脚本
├── public/photos/             # 占位照片
├── src/
│   ├── main.js                # 入口与路由注册
│   ├── config/christmas.config.js  # 默认演示配置
│   ├── core/                  # 场景管理 / Supabase / 音频 / 粒子 / 草稿存储
│   ├── scenes/                # opening / tree / finale / create / gift
│   ├── export/                # 单文件礼物导出模板
│   └── styles/                # 各场景样式
└── docs/legacy-birthday/      # 旧项目文档归档
```

## 📄 许可

本项目基于 MIT License 使用的开源组件构建，详见源码头部说明。
