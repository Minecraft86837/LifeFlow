/**
 * Token 的唯一读写口
 * ------------------------------------------------------------------
 * 为什么不把 token 直接放进 Pinia、让 request.js 去 import store？
 * 因为会形成循环依赖：
 *   request.js → stores/user.js → api/user.js → request.js
 * ES Module 遇到循环时，后加载的那一方可能拿到 undefined，
 * 表现是「请求拦截器里读 store.token 偶尔是空的」，非常难查。
 *
 * 所以拆出一个不依赖 Vue、不依赖 axios 的纯工具模块：
 *   - request.js 读它（加 Authorization 请求头）
 *   - user store 读它（把登录态同步进 Pinia）
 *   - 路由守卫读它（判断要不要放行）
 * 三方共用一个来源，不会出现「两处 token 不一致」。
 *
 * 数据流向：登录成功 → setToken() → 发 auth-change 事件
 *          → main.js 收到事件 → 拉数据 + store.hydrateAuth()
 */

const TOKEN_KEY = 'lifeflow:token'
const ACCOUNT_KEY = 'lifeflow:account'

/** localStorage 不可用（隐私模式 / 配额满）时退回内存，保证本次会话还能用 */
let memoryToken = ''
let memoryAccount = ''

export const AUTH_CHANGE_EVENT = 'lifeflow:auth-change'

function read(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}

function write(key, value) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {
    // 写不进去也不影响本次会话，内存里还有
  }
}

export function getToken() {
  return read(TOKEN_KEY, memoryToken)
}

export function getAccount() {
  return read(ACCOUNT_KEY, memoryAccount)
}

export function setAuth(token, account) {
  memoryToken = String(token || '')
  memoryAccount = String(account || '')
  write(TOKEN_KEY, memoryToken)
  write(ACCOUNT_KEY, memoryAccount)
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT))
}

export function clearToken() {
  memoryToken = ''
  memoryAccount = ''
  write(TOKEN_KEY, '')
  write(ACCOUNT_KEY, '')
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT))
}
