import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { VantResolver } from '@vant/auto-import-resolver'

/**
 * Vite 配置
 *
 * 这里只做三件事：
 * 1. vue() 让 Vite 认识 .vue 文件
 * 2. Components() 做「组件自动按需引入」
 * 3. 起一个固定端口，方便调试
 *
 * 关于第 2 点（对应需求 R06）：
 * 如果不用这个插件，想在模板里写 <van-popup> 就必须手动
 *   import { Popup } from 'vant'
 *   import 'vant/es/popup/style/index'
 * 每用一个组件写两行，很啰嗦，而且容易漏样式。
 * 有了 VantResolver，插件在编译时会扫描模板里用到的 <van-xxx>，
 * 自动补上组件和样式的 import —— 所以代码里一个 van 组件的 import 都看不到，
 * 但能正常工作，就是这个插件在背后补的。
 */
/**
 * 部署基础路径：
 * - 默认 '/'，本地开发与 Capacitor Android 构建行为不变；
 * - GitHub Pages 部署时由工作流注入 VITE_BASE_PATH=/LifeFlow/，保证静态资源子路径正确。
 */
const rawBase = process.env.VITE_BASE_PATH || '/'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

export default defineConfig({
  base,
  plugins: [
    vue(),
    Components({
      resolvers: [VantResolver()],
      // dts: false 表示不生成 components.d.ts（那是给 TypeScript 用的，本项目是 JS）
      dts: false,
    }),
  ],
  build: {
    /**
     * 打包体积告警阈值，默认 500KB。
     *
     * 为什么要调高：ECharts 内核按需引入后仍然有 ~530KB（gzip 182KB），
     * 这已经是只装「折线图 + 饼图 + 直角坐标系 + 提示框」的最小组合了。
     * 它被打进 StatsView 的 chunk 里，而 StatsView 是路由懒加载的
     * —— 只有真的点进「统计」页才会下载，首屏 index chunk 只有 46KB(gzip)。
     *
     * 所以这条告警对本项目来说不是问题。调成 700 让它闭嘴，
     * 否则每次 build 都刷一段红字，答辩前看到容易自己吓自己。
     */
    chunkSizeWarningLimit: 700,
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
    /**
     * strictPort: true —— 端口被占用时直接报错，而不是自动跳到 5174。
     *
     * 为什么要这个？
     * Vite 默认行为是「5173 被占就换 5174」，但终端提示很不起眼。
     * 结果你浏览器里还开着 http://127.0.0.1:5173，看到的就是「网页加载失败」
     * （ERR_CONNECTION_REFUSED / 无法访问此网站），
     * 而服务器其实在 5174 上好好跑着。
     * 这个坑我刚踩过：dev 进程被系统结束后，重新启动就出现同样的报错。
     *
     * 打开这个选项后，端口冲突会明确告诉你「Port 5173 is already in use」，
     * 一眼就知道要关掉旧进程，不会再静默换端口糊弄你。
     */
    strictPort: true,
  },
})
