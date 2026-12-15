/**
 * 通用工具函数
 * 这里只放「和业务无关、纯计算」的函数，方便在任何地方复用。
 */

/**
 * 千分位格式化
 * 原理：正则 \B 匹配「非单词边界」，(?=(\d{3})+(?!\d)) 断言「后面正好是 3 的倍数个数字」，
 * 两个条件都满足的位置插入逗号。
 * 1234567.89 → "1,234,567.89"
 */
export function thousands(value) {
  const str = String(value)
  const [intPart, decPart] = str.split('.')
  const withComma = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decPart ? `${withComma}.${decPart}` : withComma
}

/**
 * 金额格式化：保留两位小数 + 千分位
 * 注意：入参可能是字符串（表单里拿到的），所以先 Number() 转换
 */
export function formatMoney(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '0.00'
  return thousands(Math.abs(num).toFixed(2))
}

/**
 * 带符号金额：支出前面加 "-"，收入加 "+"
 * @param {number|string} value 金额（正数）
 * @param {'income'|'expense'} type 类型
 */
export function formatSignedMoney(value, type) {
  const sign = type === 'income' ? '+' : '-'
  return `${sign}${formatMoney(value)}`
}

/**
 * 根据当前时间给问候语
 * 这是首页顶部的一个小细节，但能让 App 显得「活」起来
 */
export function getGreeting(date = new Date()) {
  const h = date.getHours()
  if (h < 6) return '凌晨好'
  if (h < 9) return '早上好'
  if (h < 12) return '上午好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  if (h < 23) return '晚上好'
  return '夜深了'
}

/**
 * 生成 'YYYY-MM' 形式的月份 key，用于按月份筛选
 * 手写而不是引第三方库：月份补零的逻辑就是 padStart(2, '0')
 */
export function toMonthKey(date = new Date()) {
  const d = new Date(date)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/**
 * 把 'YYYY-MM-DD' 转成「今天 / 昨天 / 12月10日」这种人类可读的日期
 */
export function friendlyDate(dateStr) {
  if (!dateStr) return ''
  const target = new Date(dateStr)
  target.setHours(0, 0, 0, 0)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const diffDays = Math.round((today - target) / 86400000)
  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '昨天'
  if (diffDays === 2) return '前天'
  // 未来方向：待办面板里选「明天」时，标题旁边该写「明天」而不是「12月15日」。
  // 注意 diffDays 是「今天 - 目标」，未来日期算出来是负数，所以判断写 -1、-2。
  if (diffDays === -1) return '明天'
  if (diffDays === -2) return '后天'

  const m = target.getMonth() + 1
  const d = target.getDate()
  return `${m}月${d}日`
}

/**
 * 月份显示：'2026-12' → '2026年12月'
 */
export function formatMonthLabel(monthKey) {
  if (!monthKey) return ''
  const [y, m] = monthKey.split('-')
  return `${y}年${Number(m)}月`
}

/**
 * 防抖：搜索框输入时不要每敲一个字就查一次
 * 原理：每次调用先清掉上一个定时器，只有「停下来 300ms」才真正执行
 */
export function debounce(fn, delay = 300) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      fn.apply(this, args)
    }, delay)
  }
}

/**
 * 生成唯一 id
 * 用时间戳 + 随机数拼接，够用了（真实项目会用 uuid 库）
 */
export function createId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}
