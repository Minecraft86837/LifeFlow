import type { CapacitorConfig } from '@capacitor/cli'

// Capacitor 配置：把当前 Vue 3 + Vite 项目打包成 Android App。
// appId   —— Android 包名（唯一标识，上架后不要随意改）
// appName —— App 显示名称
// webDir  —— Vite 构建产物目录（本项目 build 默认输出到 dist）
// 不配置 server.url，表示使用本地打包的 dist 资源，而非远程网页。
const config: CapacitorConfig = {
  appId: 'com.lifeflow.app',
  appName: 'LifeFlow',
  webDir: 'dist',
}

export default config
