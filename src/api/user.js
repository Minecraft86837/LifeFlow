import request from '../utils/request'

/**
 * 个人资料接口
 * 系统级操作也走同一条请求链路，保证「所有请求都经过统一封装」。
 */
export const fetchProfile = () => request.get('/profile')
export const updateProfile = (patch) => request.put('/profile', patch)
/** 恢复演示数据（种子账单 + 种子待办） */
export const restoreDemoData = () => request.post('/system/reset')
/** 清空所有业务数据，页面进入空状态 */
export const clearAllData = () => request.post('/system/clear')
