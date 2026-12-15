import request from '../utils/request'

/**
 * 认证接口
 * 和账单/待办接口一样，页面只调这里的语义函数，不自己拼地址。
 * 这四个请求都会完整走一遍「请求拦截器 → adapter → 响应拦截器」，
 * 但 login / register 发生在有 token 之前，所以请求头里没有 Authorization。
 */
export const login = (payload) => request.post('/auth/login', payload)
export const register = (payload) => request.post('/auth/register', payload)
export const fetchMe = () => request.get('/auth/me')
export const logout = () => request.post('/auth/logout')
