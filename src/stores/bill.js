import { defineStore } from 'pinia'
import { toMonthKey, createId } from '../utils/format'
import { inBackground } from '../utils/request'
import { buildSeedBills } from '../api/mock/seed'
import {
  fetchBills,
  createBill as createBillOnServer,
  updateBill as updateBillOnServer,
  deleteBill as deleteBillOnServer,
  resetBills as resetBillsOnServer,
} from '../api/bill'

export const useBillStore = defineStore('bill', {
  state: () => ({
    bills: buildSeedBills(),
    // 首次加载是否已经从「接口」拉过数据；用户一旦本地改过数据也置 true，
    // 避免迟到的接口响应把用户刚做的操作覆盖掉
    loaded: false,
    // 接口请求中：页面据此显示骨架屏（R16 的 Loading 态）
    loading: false,
  }),

  getters: {
    /**
     * 本月账单
     * startsWith 比较 '2026-12' 这样的前缀，比 new Date 比较更快也更省事
     */
    thisMonthBills: (state) => {
      const key = toMonthKey()
      return state.bills.filter((bill) => bill.date.startsWith(key))
    },

    /**
     * 本月汇总：收入、支出、结余
     * 注意这里用的是普通函数写法而不是箭头函数，
     * 因为要拿 this 去访问上面那个 getter（箭头函数的 this 是 undefined）
     */
    monthSummary() {
      let income = 0
      let expense = 0
      for (const bill of this.thisMonthBills) {
        if (bill.type === 'income') income += bill.amount
        else expense += bill.amount
      }
      return {
        income: Number(income.toFixed(2)),
        expense: Number(expense.toFixed(2)),
        balance: Number((income - expense).toFixed(2)),
      }
    },

    /** 最近 5 条账单：先复制再排序，不直接改 state 里的原数组 */
    recentBills: (state) =>
      [...state.bills]
        .sort((a, b) => {
          // 先按日期倒序
          if (a.date !== b.date) return a.date < b.date ? 1 : -1
          // 同一天内，后录入的排前面（种子数据没有 createdAt，会退回 0 保持原序）
          return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
        })
        .slice(0, 5),

    /** 累计记账笔数 */
    totalCount: (state) => state.bills.length,
  },

  actions: {
    /**
     * 从接口层拉一次账单列表。
     *
     * 为什么要用 async action？需求文档知识点表里有「为什么异步请求要写在 action 里」：
     * 页面只管调用和读 state，不关心数据从哪来；请求、loading、错误处理都收在 store 里。
     * 这也是把 Mock 换成真后端时唯一需要改的地方。
     *
     * force = true 用于「重新加载数据」按钮，让答辩能反复演示 Loading → 数据。
     */
    async loadBills(force = false) {
      if (this.loaded && !force) return
      this.loading = true
      try {
        const list = await fetchBills()
        // 请求飞了 620ms，期间用户可能已经新增/删过一条。
        // 这时本地数据更新，不能拿旧响应覆盖它。
        if (this.loaded && !force) return
        this.bills = list
        this.loaded = true
      } catch (error) {
        // 接口挂了也不能白屏：state 里还有种子数据或持久化数据，照常显示
        if (import.meta.env.DEV) console.warn('[bill] 加载失败，沿用本地数据：', error.message)
      } finally {
        this.loading = false
      }
    },

    /**
     * 新增一笔账单
     *
     * 为什么参数要「重新组装一个对象」而不是直接把 payload push 进去？
     * 1. 页面传上来的 amount 是字符串（input 的值永远是字符串），
     *    如果直接存进 state，后面 reduce 求和会变成字符串拼接：
     *    '100' + '20' = '10020'，金额会越算越大。所以必须 Number() 转一次。
     * 2. 只保留需要的字段，避免页面把无关属性（比如表单的 dirty 标记）带进数据里。
     */
    addBill(payload) {
      const bill = {
        id: createId('bill'),
        type: payload.type,
        amount: Number(payload.amount),
        category: payload.category,
        date: payload.date,
        note: String(payload.note || '').trim(),
        createdAt: new Date().toISOString(),
      }
      // unshift 而不是 push：新账单插到最前面，
      // 这样即使日期相同，列表里也是「刚记的在上」
      this.bills.unshift(bill)
      // 乐观更新：先改本地 state 让 UI 立刻响应，再把同样的变更异步发给接口层。
      // 不 await，所以这个 action 依然是同步返回 bill 对象，页面代码不用改。
      this.loaded = true
      inBackground(createBillOnServer(bill))
      return bill
    },

    /**
     * 修改一笔账单
     * 同样用「先 find 再改」的方式：只有改到 state 里那个真正的对象，才会触发响应式更新
     */
    updateBill(id, payload) {
      const target = this.bills.find((bill) => bill.id === id)
      if (!target) return false

      const patch = {
        type: payload.type,
        amount: Number(payload.amount),
        category: payload.category,
        date: payload.date,
        note: String(payload.note || '').trim(),
      }
      Object.assign(target, patch)
      this.loaded = true
      inBackground(updateBillOnServer(id, patch))
      return true
    },

    /** 删除一笔账单：filter 会返回新数组，整体赋值给 state.bills */
    removeBill(id) {
      const before = this.bills.length
      this.bills = this.bills.filter((bill) => bill.id !== id)
      const changed = this.bills.length < before
      if (changed) {
        this.loaded = true
        inBackground(deleteBillOnServer(id))
      }
      return changed
    },

    /**
     * 详情页的「标记为重点」即时切换（对应考核里的「基础交互：状态即时切换」）。
     * 和 toggleTask 是同一套写法：先 find 拿 state 里真正的对象再改属性，
     * 改完顺手把这一项同步给接口层（后台同步，不 await，UI 不等网络）。
     */
    toggleStar(id) {
      const target = this.bills.find((bill) => bill.id === id)
      if (!target) return false
      target.starred = !target.starred
      this.loaded = true
      inBackground(updateBillOnServer(id, { starred: target.starred }))
      return target.starred
    },

    /** 按 id 取单条，编辑页用它回填表单。找不到返回 null，页面据此判断是新增还是编辑 */
    getBillById(id) {
      return this.bills.find((bill) => bill.id === id) || null
    },

    /**
     * 用接口返回的数据整体替换本地列表。
     * 个人中心的「恢复演示数据 / 清空所有数据」会调它。
     * 注意不发后台同步：服务端自己就是这份数据的来源，再发回去是死循环。
     */
    applyBills(list) {
      this.bills = Array.isArray(list) ? list : []
      this.loaded = true
    },

    /** 恢复演示数据（个人中心里「重置数据」会用到） */
    resetBills() {
      this.bills = buildSeedBills()
      this.loaded = true
      inBackground(resetBillsOnServer())
    },
  },

  persist: {
    key: 'lifeflow:bill',
  },
})
