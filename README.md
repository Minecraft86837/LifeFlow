# LifeFlow

LifeFlow 是一个基于 **Vue 3 + Vite + Capacitor** 的移动端个人生活管理应用，同时兼容桌面浏览器。项目把日常记账、待办事项、数据统计和个人设置整合在一个清爽的移动端界面中，并可通过 Capacitor 打包为 Android APK。

项目采用纯前端运行方式，不依赖后端服务：接口层使用 Axios 自定义 adapter 模拟，数据保存在浏览器 `localStorage` 中，刷新页面不会丢失。

> 当前版本：**v1.0.1**（Android `versionCode` 2）  
> 版本记录见 [VERSION_HISTORY.md](./VERSION_HISTORY.md)。

---

## 项目目标

- 为大学生和轻量个人用户提供开箱即用的记账、待办与统计工具。
- 使用 Vue 3 组合式 API 构建结构清晰、可维护的前端工程。
- 通过统一的请求封装、状态管理与本地 Mock 数据层，模拟真实前后端分离的完整数据流。
- 借助 Capacitor 将同一套 Web 代码打包为 Android 应用，保持 Web 与 App 体验一致。
- 保持简洁、有辨识度的 2.5D Doodle 视觉风格，并兼顾移动端适配与无障碍体验。

---

## 功能介绍

| 模块 | 能力 |
| --- | --- |
| 登录与注册 | 演示账号一键填入、注册新账号、Token 存储与 Pinia 同步、路由守卫未登录拦截、退出登录 |
| 首页概览 | 本月收入 / 支出 / 结余汇总、今日待办、最近账单与快捷入口 |
| 账单管理 | 新增、编辑、删除账单；收入 / 支出分类、金额与备注校验；按日期分组展示；按月份、类型、日期、关键词筛选与分页；账单详情页与「标记为重点」 |
| 待办事项 | 新增、编辑、删除、勾选完成；未完成 / 已完成分区与进度展示；完成过渡动画 |
| 数据统计 | ECharts 收支趋势折线图与分类支出占比环形图；切换月份自动重绘；点击图表查看明细 |
| 个人中心 | 头像与昵称设置、清空数据、恢复演示数据、退出登录 |
| 交互体验 | Loading 骨架屏、空状态、Toast 提示、删除二次确认、路由过渡、`prefers-reduced-motion` 适配 |
| Android 应用 | Capacitor 7 接入，具备生成 Android Debug APK 的能力 |

演示账号：`student` / `123456`（登录页可直接点击「填入演示账号」）。该账号与登录逻辑仅用于本地演示，不是真实认证系统。

---

## 技术栈

| 技术 | 版本 | 用途 |
| --- | --- | --- |
| Vue | 3.5 | 视图框架，全项目使用 `<script setup>` 组合式 API |
| Vite | 8.4 | 构建工具与开发服务器 |
| Vue Router | 4.6 | 页面路由；Web 默认 History 模式，`VITE_APK=1` 时切换为 Hash 模式 |
| Pinia | 4.1 | 全局状态管理 |
| pinia-plugin-persistedstate | 4.7 | 将 store 持久化到 `localStorage` |
| Vant | 4.10 | 移动端 UI 组件库（按需自动引入） |
| ECharts | 6.1 | 数据可视化（按需注册） |
| Axios | 1.22 | 请求封装（配合自定义 adapter 模拟接口） |
| Day.js | 1.11 | 日期处理 |
| Capacitor | 7.6.11 | 将 Web 应用打包为 Android 应用 |
| Android Gradle Plugin / Gradle | 8.7.2 / 8.11.1 | Android 工程构建 |
| TypeScript | 5.9.3 | 仅用于加载 `capacitor.config.ts` |

Android 工程参数：`applicationId` 为 `com.lifeflow.app`，`minSdkVersion` 23，`compileSdkVersion` / `targetSdkVersion` 35。

---

## 架构与数据流

```text
视图层（src/views、src/components）
        ↓
路由层（src/router）
        ↓
状态层（src/stores：Pinia + 持久化）
        ↓
接口层（src/api + src/utils/request.js：Axios 双拦截器）
        ↓
Mock 服务层（src/api/mock/adapter.js + db.js）
        ↓
浏览器 localStorage（lifeflow:mockdb）
```

核心设计说明：

- **乐观更新**：写操作先更新 Pinia 状态让页面立即响应，再异步同步到 Mock 数据库。
- **store 与 mockdb 分离**：store 是页面缓存，mockdb 相当于「服务端」，两者通过接口层同步。
- **登录态单一来源**：Token 由 `src/utils/auth-token.js` 统一读写，并通过自定义事件通知其它模块，避免循环依赖。
- **请求拦截器**：统一附加请求 ID 与 `Bearer Token`，维护全局 loading 计数；响应拦截器负责拆包、错误统一处理，并在 401 时清理 Token。
- **路由模式**：Web 使用 History 模式；构建时设置 `VITE_APK=1` 可切换为 Hash 模式，便于在本地文件或特殊 WebView 场景加载。

---

## 项目目录结构

```text
LifeFlow/
├── android/                     # Capacitor 生成的 Android 工程（Gradle 配置与 app 模块源码）
├── public/
│   └── favicon.svg              # 站点图标
├── src/
│   ├── main.js                  # 应用入口：挂载 Pinia / Router / 全局样式
│   ├── App.vue                  # 根组件：布局骨架、页面过渡与滚动复位
│   ├── api/                     # 接口语义函数与 mock/（adapter、db、seed）
│   ├── assets/styles/           # variables.css 设计令牌、global.css 全局样式
│   ├── components/              # 可复用业务组件（TabBar、Header、Item、Chart 等）
│   ├── router/index.js          # 路由表与登录守卫
│   ├── stores/                  # Pinia：user / bill / todo
│   ├── utils/                   # request、auth-token、echarts、format、constants、env
│   └── views/                   # 页面：登录、首页、账单、待办、统计、我的、404 等
├── capacitor.config.ts          # Capacitor 配置（appId / appName / webDir）
├── index.html                   # HTML 入口
├── package.json                 # 依赖与脚本
├── package-lock.json            # 依赖锁定文件
├── vite.config.js               # Vite 配置（Vue 插件 + Vant 按需引入）
├── VERSION_HISTORY.md           # Android 版本历史与版本号规则
├── start.bat                    # Windows 一键启动开发服务器
├── LICENSE                      # MIT 许可证
├── .gitignore                   # Git 忽略规则
└── README.md
```

> `release/` 为本地 APK 归档目录，不纳入 Git 源码管理；`node_modules/`、`dist/`、Gradle 缓存、`local.properties` 与签名文件同样不会提交。

---

## 环境要求

### Web 开发

- **Node.js**：`^20.19.0 || >=22.12.0`（Vite 8 要求；本项目已在 Node.js 26 下验证）
- **npm**：随 Node.js 安装
- 现代浏览器（Chrome / Edge 等）

### Android 构建（可选）

- **JDK 21**（Gradle 8.11.1 支持以 JVM 8–23 运行，请勿使用 Java 24 及以上版本运行 Gradle；已验证 Temurin 21）
- **Android SDK**：Platform 35、Build-Tools 35.0.0
- 设置 `ANDROID_HOME` / `ANDROID_SDK_ROOT`，或在 `android/local.properties` 中写入 `sdk.dir`（该文件已被忽略，不要提交）

---

## 本地开发环境配置

### 0. 获取源码

```bash
git clone https://github.com/Minecraft86837/LifeFlow.git
cd LifeFlow
```

### 1. 安装 npm 依赖

在项目根目录执行：

```bash
npm install
```

Windows PowerShell 若因脚本执行策略无法直接调用 `npm`，可改用 `npm.cmd install`。

### 2. 启动 Vue Web 项目

```bash
npm run dev
```

终端出现 `Local: http://127.0.0.1:5173/` 后，在浏览器打开 <http://127.0.0.1:5173>。  
Windows 用户也可以直接双击项目根目录的 `start.bat`，脚本会自动检查依赖并启动开发服务器。

首次进入会跳转到登录页，点击「填入演示账号」再点击「登录」即可体验。

### 3. 构建 Vue 项目

```bash
npm run build
```

构建产物输出到 `dist/` 目录。可以用下面的命令本地预览生产构建：

```bash
npm run preview
```

> `dist/index.html` 不能直接双击打开：Vite 产物默认使用根路径资源，需通过静态服务器或 `npm run preview` 访问。

---

## 数据持久化

三个 Pinia store 均开启持久化，数据保存在浏览器 `localStorage`：

| 存储键 | 内容 |
| --- | --- |
| `lifeflow:user` | 用户资料（昵称、头像、设置等） |
| `lifeflow:bill` | 账单数据 |
| `lifeflow:todo` | 待办数据 |
| `lifeflow:token` / `lifeflow:account` | 登录态 |
| `lifeflow:mockdb` | Mock 接口层的本地「数据库」 |

恢复初始演示数据：进入「我的」页面点击「恢复演示数据」，或清理浏览器 Local Storage 后刷新页面。

---

## Capacitor Android 工程说明

- 配置文件：`capacitor.config.ts`
  - `appId`：`com.lifeflow.app`
  - `appName`：`LifeFlow`
  - `webDir`：`dist`
  - 未配置远程 `server.url`，应用直接加载打包进 APK 的本地前端资源。
- Android 工程位于 `android/`，包含 Gradle Wrapper、`app` 模块、`AndroidManifest.xml`、`MainActivity` 与 Capacitor 插件依赖。
- Android 原生包名与 `appId` 一致：`com.lifeflow.app`。
- 每次修改前端代码后，需要重新执行 Web 构建并同步资源到 Android 工程：

```bash
npm run build
npx cap sync android
```

---

## Android APK 编译方法

以下命令以 Windows PowerShell 为例：

```powershell
# 1. 安装依赖并构建前端
npm install
npm run build

# 2. 同步前端资源到 Android 工程
npx cap sync android

# 3. 仅在当前终端临时使用 JDK 21
$env:JAVA_HOME = "C:\path\to\jdk-21"
$env:PATH = "$env:JAVA_HOME\bin;" + $env:PATH
$env:ANDROID_HOME = "C:\path\to\android-sdk"

# 4. 进入 Android 工程编译 Debug APK
cd android
.\gradlew.bat assembleDebug --no-daemon
```

macOS / Linux 下将第 4 步替换为：

```bash
./gradlew assembleDebug --no-daemon
```

构建成功后 APK 位于：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

说明：

- 以上流程生成的是 **Debug APK**，由 Android Debug 证书签名，仅用于本地测试。
- 不要将 Gradle 缓存、`android/local.properties`、签名密钥或 APK 提交到 Git。
- 项目不包含 Release 签名密钥；如需正式发布，请自行配置签名并从 GitHub Releases 分发。

---

## 版本管理与 APK 发布

- Android 版本号在实际生效的 `android/app/build.gradle` 中维护：`defaultConfig.versionCode` 与 `defaultConfig.versionName`。
- 版本号遵循三段式语义化版本 `MAJOR.MINOR.PATCH`，`versionCode` 严格递增；详细规则与历史记录见 [VERSION_HISTORY.md](./VERSION_HISTORY.md)。
- APK 文件命名格式：`LifeFlow-vX.Y.Z-Debug.apk`，本地归档于 `release/`，**不会提交到 Git 仓库**。
- 正式 APK 下载位置为 GitHub Releases 页面；仓库暂未发布 Release 时，可按上方步骤自行构建。

### 更新记录

| 版本 | versionCode | 日期 | 说明 |
| --- | --- | --- | --- |
| v1.0.1 | 2 | 2026-12-15 | Patch：规范化 Android 版本信息为 `1.0.1` / `versionCode 2`，统一三段式版本号 |
| v1.0.0 | 1 | 2026-12-15 | 基线：Capacitor Android 接入；底部导航栏改为纯文字标签；「关于 LifeFlow」新增个人署名与更新记录区域 |

---

## 项目当前状态

- **Web 端**：功能完整，`npm run build` 构建通过。
- **Android 端**：Capacitor 7 工程完整，v1.0.1 Debug APK（`versionCode` 2）已构建完成并通过 `aapt` / `apksigner` 静态校验。
- **未验证项**：当前版本尚未在真实 Android 设备上安装验证；未配置 Release 签名与上架流程。
- **自动化测试**：项目暂未配置自动化测试脚本，主要通过构建与浏览器手动测试验证。

---

## 已知限制

- **纯前端 + 本地 Mock**：没有真实后端与数据库，登录、注册、Token 均为本地演示逻辑，不具备生产级安全性。
- **数据仅存本机**：账单、待办与设置保存在当前浏览器的 `localStorage`，不会跨设备同步；清理浏览器数据后会回到初始状态。
- **Android 为 WebView 封装**：APK 使用 Capacitor 将 Web 资源封装运行，不是 Java / Kotlin 原生界面重写。
- **仅 Debug 构建**：仓库未提供 Release 签名配置，正式分发前需要自行配置签名密钥。
- **未做真机验证**：当前版本未连接真机测试，安装前请先备份数据。
- **无独立日程模块**：当前功能聚焦记账、待办、统计与个人设置。

---

## 常见问题

**安装依赖很慢或失败？**  
可以临时切换国内镜像：`npm config set registry https://registry.npmmirror.com`，删除 `node_modules` 后重新 `npm install`。

**端口 5173 被占用？**  
关闭旧的开发服务器进程；本项目启用了 `strictPort`，端口冲突时会直接提示，不会静默切换端口。

**页面空白或控制台报组件无法解析？**  
确认 `vite.config.js` 中的 Vant 自动引入配置完整，然后删除 `node_modules/.vite` 缓存并重新启动。

**双击 `dist/index.html` 为什么是空白？**  
`dist/` 需要通过静态服务器访问，请使用 `npm run preview` 或部署到静态托管平台。

**刷新后数据为什么恢复初始状态？**  
浏览器缓存被清理或手动清空了 `localStorage`；可在「我的」页面点击「恢复演示数据」。

---

## 贡献与反馈

欢迎通过 GitHub Issues 反馈问题，或提交 Pull Request 改进项目。参与贡献时请：

1. 先从 `main` 分支创建独立分支，保持改动聚焦，不混入无关重构。
2. 不要提交 `node_modules/`、`dist/`、`release/*.apk`、Gradle 缓存、`local.properties`、签名密钥或其他敏感配置。
3. 修改后至少执行 `npm run build` 验证构建通过；涉及 Android 的改动请执行 `npx cap sync android` 并确认 Gradle Debug 构建成功。
4. 在提交说明中清晰描述改动内容与验证方式。

---

## 开源许可证

本项目采用 [MIT License](./LICENSE) 开源，Copyright (c) 2026 Minecraft86837。

你可以在遵守许可证条款的前提下自由使用、复制、修改、合并、发布、分发、再许可及销售本软件的副本，但需在副本或重要部分中保留上述版权声明与许可声明。本软件按「现状」提供，不附带任何明示或暗示的担保。
