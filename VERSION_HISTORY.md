# LifeFlow 版本历史（VERSION_HISTORY）

> 本文件由《LifeFlow Android APK 版本管理规范》约束，只追加、不覆盖历史记录。
> 版本配置的实际生效位置：`android/app/build.gradle` 的 `defaultConfig.versionCode` / `defaultConfig.versionName`。
> 每次生成新的正式交付 APK 前：先核对本文件与 `android/app/build.gradle`，再按修改级别递增并备份。

## 版本号规则速查

| 变更类型 | 规则 | 示例 |
|---|---|---|
| Bug 修复 / 小幅 UI 优化 / 兼容性修复 | PATCH +1 | 1.0.0 → 1.0.1 |
| 新增功能 / 较大 UI 更新 / 功能模块扩展 | MINOR +1，PATCH 归 0 | 1.0.1 → 1.1.0 |
| 重大架构调整 / 重大版本升级 | MAJOR +1，MINOR/PATCH 归 0 | 1.1.0 → 2.0.0 |

- `versionName`（三段式）与 `versionCode`（严格递增整数）必须同步更新。
- 只有准备生成新的正式交付 APK 时才递增；不随每次构建变动。
- APK 文件名格式：`LifeFlow-v<versionName>-Debug.apk`，放在 `release/` 目录。
- 历史 APK 不删除、不覆盖。

---

## v1.0.1 — 2026-12-15

- **versionName**：1.0.1
- **versionCode**：2
- **更新日期**：2026-12-15
- **本次更新类型**：Patch（补丁版本）
- **修复的问题**：
  - 规范化 Android 安装包版本信息：上一版交付 APK 内部 versionName 为两段式 `1.0`，本次正式递增并统一为三段式 `1.0.1`、`versionCode 2`，系统应用信息显示为 1.0.1。
  - 据实说明：本次发布前项目工作区内未发现新增的业务源码 Bug 修复变更（最近源码改动时间为 2026-12-15 12:31，已包含在 v1.0.0 基线 APK 中）；此处不编造修复条目。
- **新增的功能**：无
- **UI 优化内容**：无新增 UI 改动（沿用 v1.0.0 的底部导航栏纯文字标签、关于弹层个人署名 `#8ABCEB` 与「更新记录」区域）
- **APK 文件大小**：4,453,870 字节（4.25 MB）
- **APK 完整路径**：`D:\My-Development\Practice\WorkBuddy\LifeFlow\release\LifeFlow-v1.0.1-Debug.apk`（原始构建产物保留于 `android\app\build\outputs\apk\debug\app-debug.apk`）
- **SHA-256**：`4E871D05DF0033D5B4D036F6B2694BCECB89ECFFAC0F267CBECF29D54047EACD`
- **包名 / 应用名**：`com.lifeflow.app` / `LifeFlow`
- **签名**：Debug 签名（Android Debug 证书，v1 + v2，apksigner 验证通过）
- **构建是否成功**：是（Gradle 8.11.1 / AGP 8.7.2 / JDK 21.0.13.1 / `BUILD SUCCESSFUL`，退出码 0）
- **设备安装验证**：未连接测试设备，未执行

---

## v1.0.0 — 2026-12-15（基线）

- **versionName**：1.0.0
- **versionCode**：1
- **更新日期**：2026-12-15
- **本次更新类型**：基线版本（历史交付归档，非递增）
- **修复的问题**：无
- **新增的功能**：Capacitor Android 接入（Vue 3 + Vite 项目具备生成 Android APK 能力）
- **UI 优化内容**：
  - 底部导航栏移除五个图标，改为纯文字导航（首页 / 账单 / 待办 / 统计 / 我的）
  - 「我的 → 关于 LifeFlow」新增个人署名 `© Mincraft86837@Gmail.com`（#8ABCEB）
  - 「关于 LifeFlow」新增「更新记录」区域（日期 2026-12-15，两条记录）
- **APK 文件大小**：4,672,103 字节（4.46 MB）
- **APK 完整路径**：
  - `D:\My-Development\Practice\WorkBuddy\LifeFlow\release\LifeFlow-v1.0.0-Debug.apk`（版本化归档，SHA-256 `ED427D5E213AC1616AC6679E0F21B7CB57A7D1D2D57F62CF2AE530AA0929192A`）
  - `D:\My-Development\Practice\WorkBuddy\LifeFlow\release\LifeFlow-Android-Debug.apk`（原交付文件，保留未删）
- **包名 / 应用名**：`com.lifeflow.app` / `LifeFlow`
- **签名**：Debug 签名（Android Debug 证书，v1 + v2，apksigner 验证通过）
- **构建是否成功**：是（Gradle 8.11.1 / AGP 8.7.2 / JDK 21.0.13.1 / `BUILD SUCCESSFUL`，退出码 0）

> 基线说明：
> 1. 该 APK 构建于 2026-12-15 12:34，彼时 `versionName` 为两段式 `1.0`、`versionCode` 为 `1`，APK 内部记录的 versionName 仍是 `1.0`。
> 2. 规范落地后，`android/app/build.gradle` 的 `versionName` 已规范化为 `1.0.0`（`versionCode` 保持 `1`，未重新构建、未递增）。
> 3. **下一版 APK 的 versionCode 必须从 2 开始**，不得重复使用 versionCode 1。

---

## 下一版本预判（尚未构建）

基于当前最新 v1.0.1（versionCode 2）：
- 若下一次仅为 Bug 修复 / 小幅 UI 优化 / 兼容性修复 → `v1.0.2`，`versionCode 3`
- 若下一次为新增功能 / 较大 UI 更新 → `v1.1.0`，`versionCode 3`
- 若下一次为重大架构调整 → `v2.0.0`，`versionCode 3`

---

## 新版本记录模板（追加时复制到本节上方）

```
## vX.Y.Z — YYYY-MM-DD

- **versionName**：X.Y.Z
- **versionCode**：N
- **更新日期**：YYYY-MM-DD
- **本次更新类型**：Bug 修复 / 小幅 UI 优化 / 新增功能 / 重大架构调整
- **修复的问题**：...
- **新增的功能**：...
- **UI 优化内容**：...
- **APK 文件大小**：... 字节（... MB）
- **APK 完整路径**：`D:\My-Development\Practice\WorkBuddy\LifeFlow\release\LifeFlow-vX.Y.Z-Debug.apk`
- **SHA-256**：...
- **构建是否成功**：是 / 否（失败不记入成功版本）
```
