import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'
import { getToken } from '../utils/auth-token'
import appConfig from '../utils/env'

/**
 * 路由表
 * - 一级路由对应底部 5 个 Tab
 * - meta.title 用于设置浏览器标签标题
 * - meta.hideTabBar 为 true 时隐藏底部导航（比如记账编辑页，需要全屏专注）
 */
const routes = [
  {
    path: '/',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: { title: '首页' },
  },
  {
    path: '/bill',
    name: 'bill',
    component: () => import('../views/BillListView.vue'),
    meta: { title: '账单' },
  },
  {
    // 新增记账。放在 /bill 后面，但它是独立的完整路径，不依赖顺序。
    // meta.hideTabBar: true 让底部导航消失，表单页更专注
    path: '/bill/add',
    name: 'bill-add',
    component: () => import('../views/BillEditView.vue'),
    meta: { title: '记一笔', hideTabBar: true },
  },
  {
    // 账单详情：路由传参 + 详情页渲染（考核「详情交互」要求）
    // 放在 /bill/add 之后、/:id/edit 之前，三者路径段数/结尾不同，不会互相吃掉
    path: '/bill/:id',
    name: 'bill-detail',
    component: () => import('../views/BillDetailView.vue'),
    meta: { title: '账单详情', hideTabBar: true },
  },
  {
    // 编辑记账。:id 是动态参数，组件里用 route.params.id 取
    // 注意路径里 /bill/add 和 /bill/:id/edit 不会打架：
    // 前者只有两段且第二段是写死的 add，后者有三段且以 edit 结尾
    path: '/bill/:id/edit',
    name: 'bill-edit',
    component: () => import('../views/BillEditView.vue'),
    meta: { title: '编辑账单', hideTabBar: true },
  },
  {
    path: '/todo',
    name: 'todo',
    component: () => import('../views/TodoView.vue'),
    meta: { title: '待办' },
  },
  {
    path: '/stats',
    name: 'stats',
    component: () => import('../views/StatsView.vue'),
    meta: { title: '统计' },
  },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('../views/ProfileView.vue'),
    meta: { title: '我的' },
  },
  {
    // 登录 / 注册：唯一的公开路由，同时隐藏底部导航
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: '登录', hideTabBar: true, public: true },
  },
  {
    // 通配路由必须放最后，否则会吃掉上面所有路径
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../views/NotFoundView.vue'),
    meta: { title: '页面不存在', hideTabBar: true },
  },
]

/**
 * 打 APK 时（VITE_APK=1）改用 hash 模式。
 *
 * 原因：Android WebView 是用 file:///android_asset/dist/index.html 打开本地文件的，
 * 没有服务器帮忙把 /bill 这种路径重写回 index.html。
 * history 模式一跳页就会被当成真实文件路径去找，必然白屏。
 * hash 模式把路由放在 # 后面（.../index.html#/bill），
 * 浏览器不会为新路由发起文件请求，本地文件也能正常跳页。
 * 网页版不受影响，仍然用干净的 history 路径。
 */
const history = import.meta.env.VITE_APK === '1'
  ? createWebHashHistory()
  : createWebHistory(import.meta.env.BASE_URL)

const router = createRouter({
  history,
  routes,
  /**
   * 注意：这里不写 scrollBehavior。
   * 因为本项目的滚动容器是 .app-main 这个 div，不是 window。
   * Vue Router 的 scrollBehavior 只管 window 和 hash，管不到内部容器。
   * 所以「切页面回到顶部」这件事在 App.vue 里用 watch 手动处理。
   * ——这是一个很典型的坑，很多人照抄文档后发现自己页面不回到顶部。
   */
})

/**
 * 全局前置守卫：未登录拦截（考核要求「导航守卫（未登录拦截）」）
 *
 * 为什么读 utils/auth-token.js 而不是读 Pinia？
 * 因为守卫在 app.use(router) 之后、但可能在任何组件 setup 之前执行，
 * 直接读 store 要依赖 pinia 已激活；读纯工具模块最稳，也避免和 request.js 循环依赖。
 *
 * redirect 参数：从 /bill 被拦到登录页时，把原地址带上，
 * 登录成功后能回到用户本来想去的那一页，而不是一律丢回首页。
 * 返回路由对象（而不是 next('/login')）是 Vue Router 4 推荐的写法。
 */
router.beforeEach((to) => {
  if (to.meta.public) return true
  if (getToken()) return true
  return {
    name: 'login',
    query: to.fullPath === '/' ? {} : { redirect: to.fullPath },
  }
})

/**
 * 全局后置守卫：只负责改浏览器标题，不拦截导航。
 * 用 afterEach 而不是 beforeEach，因为它不参与「是否放行」的判断，
 * 放在 afterEach 更符合语义，也不会拖慢导航。
 */
router.afterEach((to) => {
  // 标题后缀来自 .env：开发版会显示「LifeFlow (开发版)」，一眼能看出环境变量生效
  document.title = to.meta.title ? `${to.meta.title} · ${appConfig.appTitle}` : appConfig.appTitle
})

export default router
