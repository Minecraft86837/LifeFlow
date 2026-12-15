import request from '../utils/request'

/**
 * 账单接口
 * 页面不直接写 request.get('/bills')，而是调用这里的语义函数。
 * 好处：地址集中管理，以后换后端只改这一个文件；
 * 答辩问「接口在哪」也能一指就找到。
 */
export const fetchBills = () => request.get('/bills')
export const createBill = (bill) => request.post('/bills', bill)
export const updateBill = (id, patch) => request.put(`/bills/${id}`, patch)
export const deleteBill = (id) => request.delete(`/bills/${id}`)
export const resetBills = () => request.post('/bills/reset')
