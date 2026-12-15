import { buildSeedBills, buildSeedTasks, buildSeedProfile, buildSeedUsers } from './seed'

/**
 * Mock 数据库
 * ------------------------------------------------------------------
 * 这是「假后端」的数据层：一个存在 localStorage 里的对象，结构模仿真实数据库的三张表。
 *
 * 为什么单独用一个 key（lifeflow:mockdb），不和 store 的持久化 key 共用？
 * 因为 pinia-plugin-persistedstate 会订阅 store 的变化、自动把 state 写进
 * lifeflow:bill / lifeflow:todo / lifeflow:user。如果接口层也往同一个 key 写，
 * 就变成「两个地方同时写一份数据」，顺序一乱就可能互相覆盖。
 * 分成两份：store 是页面用的缓存，mockdb 是服务端的数据，各管各的，
 * 通过 API 同步 —— 这正是真实前后端分离项目的关系。
 */
const DB_KEY = 'lifeflow:mockdb'

function read() {
  try {
    const raw = localStorage.getItem(DB_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    // localStorage 里被塞了脏数据时不能让整个应用崩掉，直接当空库重建
    return null
  }
}

function write(data) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(data))
  } catch {
    // 隐私模式 / 存储配额满：内存里照样能跑，只是刷新后会回到种子数据
  }
}

/** 内存中的「数据库」。启动时读一次，之后所有请求都改它再落盘 */
let state = read()
if (!state || !Array.isArray(state.bills) || !Array.isArray(state.tasks)) {
  state = {
    bills: buildSeedBills(),
    tasks: buildSeedTasks(),
    profile: buildSeedProfile(),
    users: buildSeedUsers(),
    tokens: {},
  }
  write(state)
}
// 老版本库可能缺后面的表，逐项补默认值，避免读到 undefined。
// 这一步相当于「数据库迁移」：不加的话，升级前用过的人打开就白屏。
let migrated = false
if (!state.profile) { state.profile = buildSeedProfile(); migrated = true }
if (!Array.isArray(state.users)) { state.users = buildSeedUsers(); migrated = true }
if (!state.tokens || typeof state.tokens !== 'object') { state.tokens = {}; migrated = true }
if (migrated) write(state)

/** 返回副本：调用方拿到的是普通对象，改它不会意外改到「数据库」 */
const clone = (value) => JSON.parse(JSON.stringify(value))

export const db = {
  /* ---------------- 账单 ---------------- */
  listBills() {
    return clone(state.bills)
  },
  createBill(bill) {
    state.bills.unshift(clone(bill))
    write(state)
    return clone(bill)
  },
  updateBill(id, patch) {
    const target = state.bills.find((item) => item.id === id)
    if (!target) return null
    Object.assign(target, clone(patch))
    write(state)
    return clone(target)
  },
  deleteBill(id) {
    const before = state.bills.length
    state.bills = state.bills.filter((item) => item.id !== id)
    write(state)
    return state.bills.length < before
  },
  replaceBills(list) {
    state.bills = clone(list)
    write(state)
    return clone(state.bills)
  },

  /* ---------------- 待办 ---------------- */
  listTasks() {
    return clone(state.tasks)
  },
  createTask(task) {
    state.tasks.unshift(clone(task))
    write(state)
    return clone(task)
  },
  updateTask(id, patch) {
    const target = state.tasks.find((item) => item.id === id)
    if (!target) return null
    Object.assign(target, clone(patch))
    write(state)
    return clone(target)
  },
  deleteTask(id) {
    const before = state.tasks.length
    state.tasks = state.tasks.filter((item) => item.id !== id)
    write(state)
    return state.tasks.length < before
  },
  replaceTasks(list) {
    state.tasks = clone(list)
    write(state)
    return clone(state.tasks)
  },

  /* ---------------- 认证：用户表 + 会话表 ----------------
     tokens 是「哪张 token 属于哪个账号」的映射，
     对应真实后端里的 session / Redis 里存的登录态。
     不把 token 直接等于账号名，是为了让 /auth/me 真的有一次「校验」动作，
     答辩时能演示「清掉 token 后请求立刻 401」。 */
  findUser(account) {
    const found = state.users.find((item) => item.account === account)
    return found ? clone(found) : null
  },
  createUser({ account, password, nickname }) {
    if (state.users.some((item) => item.account === account)) return null
    const user = { account, password, nickname, avatarKey: 'a1' }
    state.users.push(clone(user))
    write(state)
    return clone(user)
  },
  issueToken(account) {
    const token = `lf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
    state.tokens[token] = account
    write(state)
    return token
  },
  accountOfToken(token) {
    return state.tokens[token] || null
  },
  revokeToken(token) {
    delete state.tokens[token]
    write(state)
  },

  /* ---------------- 个人资料 ---------------- */
  getProfile() {
    return clone(state.profile)
  },
  updateProfile(patch) {
    Object.assign(state.profile, clone(patch))
    write(state)
    return clone(state.profile)
  },
}

/** 给答辩演示用：把 mock 数据库恢复成初始种子 */
export function resetDatabase() {
  state = {
    bills: buildSeedBills(),
    tasks: buildSeedTasks(),
    profile: buildSeedProfile(),
    users: buildSeedUsers(),
    tokens: {},
  }
  write(state)
}
