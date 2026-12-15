import { defineStore } from 'pinia'
import { AVATARS } from '../utils/constants'
import { inBackground } from '../utils/request'
import { updateProfile } from '../api/user'
import { getToken, getAccount, setAuth, clearToken } from '../utils/auth-token'
import {
  login as loginRequest,
  register as registerRequest,
  logout as logoutRequest,
  fetchMe,
} from '../api/auth'

/**
 * 用户 store
 * 这是本项目三个 store 里最简单的一个，先用它验证「Pinia + 持久化」整条链路通不通。
 *
 * 写法说明：这里用 Options 风格（state / getters / actions），
 * 而不是 Setup 风格（用 ref + 函数）。原因是 Options 风格结构固定，
 * 初学者一眼能看出「数据在哪、计算在哪、方法在哪」。
 */
export const useUserStore = defineStore('user', {
  state: () => ({
    nickname: '同学',
    // 头像不存图片文件，只存一个预设头像的编号（对应 D1 决策）
    avatarKey: 'a1',
    // 加入时间：只在第一次创建时写入，之后被持久化保存下来
    joinedAt: new Date().toISOString(),
    // 登录态：Token 存及全局状态同步（考核要求）。
    // 真正的持久化由 utils/auth-token.js 管，这里只是给页面读的响应式副本。
    token: '',
    account: '',
    settings: {
      // 记账后是否弹提示
      toastEnabled: true,
    },
  }),

  getters: {
    /**
     * 已使用的天数：从加入日期到今天
     * getter 的本质就是「基于 state 算出来的值」，state 一变它自动重算
     */
    usedDays: (state) => {
      const start = new Date(state.joinedAt)
      const days = Math.ceil((Date.now() - start.getTime()) / 86400000)
      return days < 1 ? 1 : days
    },
    /**
     * 头像上显示的字
     *
     * 这里踩过一个坑：avatarKey 是 'a1'、'a2' 这种编号，
     * 一开始我写 avatarKey.slice(0, 1).toUpperCase()，以为能拿到 'A'、'B'，
     * 结果所有头像都显示成 'A' —— 因为编号的首字母永远是 a。
     * 正确做法是回到配置表里查这一项真正的 label。
     */
    avatarLabel: (state) => {
      const found = AVATARS.find((item) => item.key === state.avatarKey)
      return found ? found.label : 'A'
    },
  },

  actions: {
    /**
     * 登录：调接口 → 拿 token → 写进唯一存储口 → 同步进 Pinia。
     * setAuth 内部会发 auth-change 事件，main.js 收到后去拉账单/待办数据，
     * 所以这里不用（也不该）自己 import 其它 store —— 事件解耦更干净。
     */
    async login(payload) {
      const data = await loginRequest(payload)
      setAuth(data.token, data.account)
      this.token = data.token
      this.account = data.account
      if (data.nickname) this.nickname = data.nickname
      return data
    },

    async register(payload) {
      const data = await registerRequest(payload)
      setAuth(data.token, data.account)
      this.token = data.token
      this.account = data.account
      if (data.nickname) this.nickname = data.nickname
      return data
    },

    async logout() {
      try {
        await logoutRequest() // 让「服务端」把 token 作废
      } catch {
        // 接口失败也要能退出，本地登录态必须清掉
      }
      clearToken()
      this.clearAuthState()
    },

    /**
     * 刷新页面后把登录态同步回 Pinia，并顺便用 /auth/me 验一次 token 真伪。
     * 这一步对应「Token 存储及全局状态（Pinia）同步」：
     * localStorage 里的 token 是持久的，Pinia 里的 state 是内存里的，两者要对齐。
     */
    async hydrateAuth() {
      const token = getToken()
      if (!token) {
        this.clearAuthState()
        return false
      }
      try {
        const me = await fetchMe()
        this.token = token
        this.account = me.account || getAccount()
        return true
      } catch {
        // 401 时响应拦截器已经 clearToken() 并派发事件，这里只同步 state
        this.clearAuthState()
        return false
      }
    },

    /** 只同步 state，不重复清 localStorage（给 401 事件用） */
    clearAuthState() {
      this.token = ''
      this.account = ''
    },

    updateNickname(name) {
      const trimmed = String(name || '').trim()
      if (!trimmed) return false
      this.nickname = trimmed
      inBackground(updateProfile({ nickname: trimmed }))
      return true
    },

    updateAvatar(key) {
      this.avatarKey = key
      inBackground(updateProfile({ avatarKey: key }))
    },

    /** 系统设置：只改 settings 里的一个键，其余保持原样 */
    updateSetting(key, value) {
      this.settings = { ...this.settings, [key]: value }
      inBackground(updateProfile({ settings: this.settings }))
    },
  },

  /**
   * 开启持久化：插件会把整个 state 序列化后写进 localStorage
   * 刷新页面时再读回来，所以「刷新不丢数据」这一条要求就靠它
   */
  persist: {
    key: 'lifeflow:user',
    /**
     * v4 插件的字段白名单叫 pick（老教程里的 paths 已失效）。
     * 故意排除 token / account：登录态只由 utils/auth-token.js 一个地方持久化，
     * 否则会出现「localStorage 里两份 token，清了一份另一份还在」的幽灵登录。
     * 刷新后由 main.js 调 hydrateAuth() 把 token 同步回这个 state。
     */
    pick: ['nickname', 'avatarKey', 'joinedAt', 'settings'],
  },
})
