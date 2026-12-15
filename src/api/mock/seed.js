import dayjs from 'dayjs'

/**
 * 演示种子数据
 * ------------------------------------------------------------------
 * 单独抽成一个文件，是因为「接口层」和「store」两边都要用同一份初始数据：
 *   - store 首次渲染需要立刻有东西可显示（不能等接口返回）
 *   - Mock 数据库第一次启动时也要拿它初始化
 * 如果各写一份，改了这边忘那边，就会出现「刷新前后数据不一样」的怪现象。
 *
 * 日期用 dayjs 相对「今天」生成，不写死 '2026-12-01'。
 * 好处：不管哪天打开项目，本月/上月/上上月都有数据，统计页永远能演示。
 */
export function buildSeedBills() {
  const thisMonth = (day) => dayjs().date(day).format('YYYY-MM-DD')
  const lastMonth = (day) => dayjs().subtract(1, 'month').date(day).format('YYYY-MM-DD')
  const beforeLast = (day) => dayjs().subtract(2, 'month').date(day).format('YYYY-MM-DD')

  const n = dayjs().date()
  const safe = (d) => Math.min(d, n)

  return [
    { id: 'b01', type: 'income', amount: 2000, category: 'allowance', date: thisMonth(1), note: '家里打的生活费' },
    { id: 'b02', type: 'expense', amount: 32.5, category: 'food', date: thisMonth(safe(3)), note: '食堂午饭' },
    { id: 'b03', type: 'expense', amount: 89, category: 'study', date: thisMonth(safe(5)), note: '专业课教材' },
    { id: 'b04', type: 'expense', amount: 199, category: 'shopping', date: thisMonth(safe(8)), note: '换了双运动鞋' },
    { id: 'b05', type: 'income', amount: 300, category: 'parttime', date: thisMonth(safe(10)), note: '帮人做的排版' },
    { id: 'b06', type: 'expense', amount: 45, category: 'entertain', date: thisMonth(safe(12)), note: '电影票' },
    { id: 'b07', type: 'expense', amount: 18, category: 'food', date: thisMonth(safe(13)), note: '奶茶' },
    { id: 'b08', type: 'expense', amount: 6, category: 'transport', date: thisMonth(safe(13)), note: '地铁' },

    { id: 'b09', type: 'income', amount: 2000, category: 'allowance', date: lastMonth(1), note: '生活费' },
    { id: 'b10', type: 'expense', amount: 420, category: 'food', date: lastMonth(6), note: '这个月吃饭' },
    { id: 'b11', type: 'expense', amount: 168, category: 'shopping', date: lastMonth(14), note: '宿舍用品' },
    { id: 'b12', type: 'expense', amount: 120, category: 'entertain', date: lastMonth(20), note: '和朋友出去玩' },
    { id: 'b13', type: 'income', amount: 500, category: 'scholarship', date: lastMonth(23), note: '院级奖学金' },

    { id: 'b14', type: 'income', amount: 2000, category: 'allowance', date: beforeLast(2), note: '生活费' },
    { id: 'b15', type: 'expense', amount: 386, category: 'food', date: beforeLast(9), note: '吃饭' },
    { id: 'b16', type: 'expense', amount: 260, category: 'study', date: beforeLast(15), note: '考证书报名费' },
    { id: 'b17', type: 'expense', amount: 88, category: 'medical', date: beforeLast(21), note: '感冒买药' },
  ]
}

export function buildSeedTasks() {
  const today = dayjs().format('YYYY-MM-DD')
  const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD')
  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD')

  return [
    { id: 't1', title: '交数据结构作业', done: false, dueDate: today, createdAt: dayjs().subtract(1, 'day').toISOString() },
    { id: 't2', title: '复习 Vue 组件通信', done: false, dueDate: today, createdAt: dayjs().toISOString() },
    { id: 't3', title: '把 LifeFlow 的记账页写完', done: false, dueDate: tomorrow, createdAt: dayjs().toISOString() },
    { id: 't4', title: '买牙膏', done: true, dueDate: yesterday, createdAt: dayjs().subtract(2, 'day').toISOString() },
    { id: 't5', title: '跑步 3 公里', done: true, dueDate: yesterday, createdAt: dayjs().subtract(2, 'day').toISOString() },
  ]
}

/**
 * 演示账号表（Mock 版「用户表」）
 * 真项目里密码必须哈希后存服务端，这里只是本地演示用的假后端，
 * 明文存在 localStorage 里，答辩时要主动说明「这是 Mock，不是真实认证」。
 */
export function buildSeedUsers() {
  return [
    { account: 'student', password: '123456', nickname: '同学', avatarKey: 'a1' },
  ]
}

export function buildSeedProfile() {
  return {
    nickname: '同学',
    avatarKey: 'a1',
    joinedAt: new Date().toISOString(),
    settings: { toastEnabled: true },
  }
}
