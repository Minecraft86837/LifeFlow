import axios from 'axios'
import { ref } from 'vue'
import mockAdapter from '../api/mock/adapter'
import { createId } from './format'
import appConfig from './env'
import { getToken, clearToken } from './auth-token'

/**
 * Axios 统一请求封装（R05 / R14）
 * ------------------------------------------------------------------
 * 为什么不直接用 axios.get()？
 * 1. create() 建的是独立实例，baseURL / timeout / adapter 只影响本项目，
 *    不会污染全局 axios 对象（以后接别的库也不打架）。
 * 2. 拦截器是「请求出门前 / 响应进门后」的钩子，
 *    加载计数、请求头、错误提示、数据拆包都只需要写一次。
 *
 * 一次请求的完整链路（答辩可照着讲）：
 *   页面 → api/bill.js 的语义函数 → request 实例
 *        → 请求拦截器（计数 +1、加请求头、记录开始时间）
 *        → mockAdapter（假延迟 → 路由 → 读写 mock db）
 *        → 响应拦截器（计数 -1、拆掉 code/message 外壳、统一错误）
 *        → 调用方 .then 拿到的直接就是业务数据
 */
const request = axios.create({
  // 从 .env 读：开发 /api，生产也是 /api（换真后端时只改 .env.production 即可）
  baseURL: appConfig.apiBase,
  timeout: 10000,
  // 关键一行：把真正的网络请求替换成本地 Mock
  adapter: mockAdapter,
})

/**
 * 全局「还有几个请求没回来」。
 * 用 ref 包一层，是为了让 App.vue 的模板能直接响应它（顶部进度条）。
 * 拦截器里统一加减，任何页面发请求都会自动被算进去，不用每处手写 loading。
 */
export const pendingCount = ref(0)

request.interceptors.request.use((config) => {
  pendingCount.value += 1
  // config.headers 在 axios 里是 AxiosHeaders 实例，仍然可以像对象一样赋值
  config.headers = config.headers || {}
  config.headers['X-Request-Id'] = createId('req')
  config.headers['X-Client'] = 'lifeflow-web'
  // Token 统一在请求拦截器里加，任何页面都不用手写请求头。
  // 登录/注册发生在拿到 token 之前，getToken() 返回空，这里自然跳过。
  const token = getToken()
  if (token) config.headers['Authorization'] = `Bearer ${token}`
  // metadata 不是 axios 的官方字段，是我们自己挂的，用来算耗时
  config.metadata = { startAt: Date.now() }
  return config
})

request.interceptors.response.use(
  (response) => {
    pendingCount.value = Math.max(0, pendingCount.value - 1)
    const body = response.data
    // 业务码不为 0 时，即使 HTTP 200 也按失败处理，交给下面的错误分支统一收口
    if (body && body.code !== 0) {
      return Promise.reject(new Error(body.message || '接口返回异常'))
    }
    const cost = Date.now() - (response.config.metadata?.startAt || Date.now())
    if (import.meta.env.DEV) {
      console.debug(`[mock] ${response.config.method?.toUpperCase()} ${response.config.url} → ${cost}ms`)
    }
    // 拆包：调用方拿到的就是 data，不用每次写 res.data.data
    return body?.data
  },
  (error) => {
    pendingCount.value = Math.max(0, pendingCount.value - 1)
    // 拼错误信息：优先用后端 message，其次 axios 自带信息
    const message =
      error?.response?.data?.message || error?.message || '请求失败，请稍后再试'
    const wrapped = new Error(message)
    wrapped.status = error?.response?.status
    // 401 统一收口：清掉本地 token，再由 auth-token.js 发 auth-change 事件，
    // main.js 收到后把 Pinia 登录态清掉并跳回登录页。
    // 这里不直接 import router —— 那会形成 router → views → stores → request → router 的循环依赖。
    if (error?.response?.status === 401) clearToken()
    // 不在这里弹 Toast：后台同步类的请求失败不该打断用户操作，
    // 由具体调用方决定要不要提示，这就是「统一处理」和「统一弹窗」的区别。
    return Promise.reject(wrapped)
  },
)

/**
 * 后台同步（乐观更新用）
 * 页面里的写操作先把 state 改掉、UI 立刻响应，再调用这个函数把变更发给接口层。
 * 不 await 是有意的：网络慢的时候不该让按钮卡住；失败也只记日志，
 * 不弹错误打断用户。答辩时这叫「乐观更新 + 后台同步」。
 */
export function inBackground(promise) {
  Promise.resolve(promise).catch((error) => {
    if (import.meta.env.DEV) {
      console.warn('[mock] 后台同步失败：', error?.message || error)
    }
  })
}

export default request
