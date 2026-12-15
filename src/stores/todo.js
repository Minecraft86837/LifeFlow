import { defineStore } from 'pinia'
import dayjs from 'dayjs'
import { createId } from '../utils/format'
import { inBackground } from '../utils/request'
import { buildSeedTasks } from '../api/mock/seed'
import {
  fetchTasks,
  createTask as createTaskOnServer,
  updateTask as updateTaskOnServer,
  deleteTask as deleteTaskOnServer,
  clearCompletedTasks,
} from '../api/todo'

export const useTodoStore = defineStore('todo', {
  state: () => ({
    tasks: buildSeedTasks(),
    loaded: false,
    loading: false,
  }),

  getters: {
    /** 未完成 */
    pending: (state) => state.tasks.filter((task) => !task.done),

    /** 已完成 */
    completed: (state) => state.tasks.filter((task) => task.done),

    /** 今天及以前到期的未完成任务 —— 首页「今日待办」用这个 */
    todayPending: (state) => {
      const today = dayjs().format('YYYY-MM-DD')
      return state.tasks.filter((task) => !task.done && task.dueDate <= today)
    },

    /** 完成率，0-100 的整数 */
    completionRate: (state) => {
      if (state.tasks.length === 0) return 0
      const done = state.tasks.filter((task) => task.done).length
      return Math.round((done / state.tasks.length) * 100)
    },
  },

  actions: {
    /** 从接口层拉一次待办列表（写法与 bill store 的 loadBills 一致） */
    async loadTasks(force = false) {
      if (this.loaded && !force) return
      this.loading = true
      try {
        const list = await fetchTasks()
        if (this.loaded && !force) return
        this.tasks = list
        this.loaded = true
      } catch (error) {
        if (import.meta.env.DEV) console.warn('[todo] 加载失败，沿用本地数据：', error.message)
      } finally {
        this.loading = false
      }
    },

    /**
     * 切换完成状态
     * 参数兼容两种写法：传 task 对象（组件里 emit 上来的就是这个）或传 id。
     * 为什么要「先 find 再改」而不是直接改传进来的对象？
     * 因为传进来的可能是普通对象副本，直接改它不会触发 store 的响应式更新。
     * 通过 id 在 state 里找到真正的那个，改它才有效。
     */
    toggleTask(taskOrId) {
      const id = typeof taskOrId === 'string' ? taskOrId : taskOrId?.id
      const target = this.tasks.find((task) => task.id === id)
      if (!target) return
      target.done = !target.done
      this.loaded = true
      inBackground(updateTaskOnServer(id, { done: target.done }))
    },

    /**
     * 新增一条待办
     * @param {{ title: string, dueDate?: string }} payload
     * @returns {object} 新建好的那条任务
     *
     * 为什么用 unshift（插到数组最前）而不是 push？
     * 列表是「新的在上面」的阅读习惯，而且不用每次渲染都重新排序。
     * 注意 state 里的数组必须用 unshift/push/splice 这类数组方法改，
     * 或者整体赋值；直接 this.tasks = [...] 也可以，
     * 但绝不能 this.tasks = this.tasks.concat(x) 之后就丢掉了原引用赋值 ——
     * 那也能触发更新，只是很多人在这一步写成局部变量就白改了。
     */
    addTask(payload) {
      const title = String(payload?.title || '').trim()
      if (!title) return null

      const task = {
        id: createId('t'),
        title,
        done: false,
        dueDate: payload?.dueDate || dayjs().format('YYYY-MM-DD'),
        createdAt: new Date().toISOString(),
      }

      this.tasks.unshift(task)
      this.loaded = true
      inBackground(createTaskOnServer(task))
      return task
    },

    /**
     * 修改一条待办
     * @param {string} id
     * @param {{ title?: string, dueDate?: string }} payload
     *
     * 关键点：先 find 拿到 state 里那个「原对象」再改它的属性。
     * find 返回的是引用，改引用上的属性 Pinia 能追踪到；
     * 如果改的是外面传进来的副本，页面不会有任何反应。
     */
    updateTask(id, payload) {
      const target = this.tasks.find((task) => task.id === id)
      if (!target) return false

      const patch = {}
      if (payload?.title !== undefined) {
        const title = String(payload.title).trim()
        if (!title) return false
        patch.title = title
      }
      if (payload?.dueDate) patch.dueDate = payload.dueDate

      Object.assign(target, patch)
      this.loaded = true
      inBackground(updateTaskOnServer(id, patch))
      return true
    },

    /** 删除一条待办。splice 会就地修改数组，触发响应式更新 */
    removeTask(id) {
      const index = this.tasks.findIndex((task) => task.id === id)
      if (index === -1) return false
      this.tasks.splice(index, 1)
      this.loaded = true
      inBackground(deleteTaskOnServer(id))
      return true
    },

    /** 用接口返回的列表整体替换本地数据（个人中心的数据操作会用到） */
    applyTasks(list) {
      this.tasks = Array.isArray(list) ? list : []
      this.loaded = true
    },

    /** 一键清空已完成的待办 —— 列表长了之后很实用 */
    clearCompleted() {
      this.tasks = this.tasks.filter((task) => !task.done)
      this.loaded = true
      inBackground(clearCompletedTasks())
    },
  },

  persist: {
    key: 'lifeflow:todo',
  },
})
