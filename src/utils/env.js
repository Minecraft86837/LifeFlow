/**
 * 环境变量统一出口
 * ------------------------------------------------------------------
 * Vite 里只有 VITE_ 开头的变量才会被打进前端代码（import.meta.env），
 * 其余变量只在构建脚本里可见 —— 这是防止把数据库密码之类误打进包里的保护。
 *
 * 这里集中读一次，其它文件不散着写 import.meta.env：
 *   1. 改名 / 加变量只动这一个文件
 *   2. 都能给默认值，.env 文件丢了也不会白屏
 *   3. 登录页底部显示当前环境，答辩时一眼能证明「.env 区分开发与生产」
 */
const env = import.meta.env

export const appConfig = {
  /** 'development' / 'production'，Vite 内置，不需要自己写在 .env 里 */
  mode: env.MODE,
  isDev: env.DEV,
  appTitle: env.VITE_APP_TITLE || 'LifeFlow',
  apiBase: env.VITE_API_BASE_URL || '/api',
  mockDelay: Number(env.VITE_MOCK_DELAY || 620),
  demoAccount: env.VITE_DEMO_ACCOUNT || 'student',
  demoPassword: env.VITE_DEMO_PASSWORD || '123456',
}

export default appConfig
