import { createApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

import App from './App.vue'
import router from './router'
import { useBillStore } from './stores/bill'
import { useTodoStore } from './stores/todo'
import { useUserStore } from './stores/user'
import { getToken, AUTH_CHANGE_EVENT } from './utils/auth-token'

import './assets/styles/variables.css'
import './assets/styles/global.css'

const app = createApp(App)

/**
 * Pinia 的注册分两步：
 * 1. createPinia() 创建一个 store 实例容器
 * 2. pinia.use(插件) 往容器里挂插件
 * 顺序不能反 —— 插件必须在 app.use(pinia) 之前装上
 */
const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(router)

/**
 * 等路由就绪再挂载，而不是直接 app.mount('#app')。
 *
 * 原因：路由表里每个页面都是 () => import(...) 的异步组件。
 * 如果立刻挂载，第一次渲染时路由还停在初始位置 '/'，页面是空的，
 * 底部导航也会先把「首页」高亮出来；等异步组件加载完，
 * 才跳到真正的页面、真正的高亮 tab —— 刷新 /bill 时会看到
 * 「首页闪一下 + 页面淡入」的双重闪烁。
 * router.isReady() 在首次导航（包括异步组件解析）完成后才 resolve，
 * 等它再挂载，第一帧就是正确的页面，没有中间态。
 */
/**
 * 登录态变化后的统一同步入口。
 *
 * 数据流向（答辩照着讲）：
 *   LoginView 登录成功 → setAuth() 写 token + 发 auth-change 事件
 *        → main.js 收到事件 → loadBills / loadTasks 拉数据
 *        → userStore.hydrateAuth() 调 /auth/me 验 token 并同步 Pinia
 *   反过来 401 → 响应拦截器 clearToken() → 同一个事件 → 清 state + 跳登录页。
 *
 * 好处：request.js、LoginView、main.js 三方互不 import，靠一个自定义事件解耦，
 * 不会出现「router → views → stores → request → router」的循环依赖。
 */
function syncAuthState() {
  const user = useUserStore(pinia)

  if (!getToken()) {
    user.clearAuthState()
    if (router.currentRoute.value.name !== 'login') {
      router.push({ name: 'login' })
    }
    return
  }

  /**
   * 挂载完成后才发首次数据请求。
   * 顺序有讲究：store 里的种子/持久化数据先渲染出完整页面，
   * 接口请求在后台跑（Mock 有假延迟），回来后再校准一次 state。
   * 用户看到的是「先有内容、再悄悄同步」，不是白屏转圈等接口 —— 缓存优先策略。
   * store 内有 loaded 去重，事件重复触发也不会反复发请求。
   */
  useBillStore(pinia).loadBills()
  useTodoStore(pinia).loadTasks()
  user.hydrateAuth()
}

router.isReady().then(() => {
  app.mount('#app')
  window.addEventListener(AUTH_CHANGE_EVENT, syncAuthState)
  // 主动跑一次：覆盖「刷新页面时 localStorage 里已有 token」的情况
  syncAuthState()
})
