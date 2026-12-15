import { db } from './db'
import { buildSeedBills, buildSeedTasks } from './seed'
import appConfig from '../../utils/env'

/**
 * Axios 自定义 adapter —— 本项目的「假后端」
 * ------------------------------------------------------------------
 * adapter 是 axios 最底层的可替换部件：默认实现发 XHR / HTTP 请求，
 * 我们换成这个函数，请求就不出浏览器了，但仍然完整地走一遍
 *   axios.create → 请求拦截器 → adapter → 响应拦截器 → .then/.catch
 * 所以 R05「Axios 统一处理请求」不是摆设，答辩时可以把这条链路讲清楚。
 * 换成真后端时，只要把 request.js 里的 adapter 配置删掉即可，业务代码不用动。
 *
 * adapter 的契约（axios 官方约定）：
 *   入参 config，返回 Promise<response 或 AxiosError>
 *   response 至少要有 { data, status, statusText, headers, config }
 */

/** 假延迟从 .env 读：开发 620ms（演示 Loading 骨架屏），生产 240ms（操作不粘手） */
export const MOCK_DELAY = appConfig.mockDelay

function parseBody(data) {
  if (!data) return {}
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch {
      return {}
    }
  }
  return data
}

/** 造一个「像 axios 错误」的对象，响应拦截器能按统一格式读到 message */
function httpError(status, message, config) {
  const error = new Error(message)
  error.config = config
  error.response = {
    status,
    statusText: message,
    data: { code: status, message, data: null },
    headers: {},
    config,
  }
  return error
}

/**
 * 从请求头读出 Bearer token。
 * config.headers 是 axios 的 AxiosHeaders 实例，既能当对象取属性，也有 .get() 方法；
 * 两种都试一遍，才不会因为axios版本差异拿到 undefined。
 */
function headerToken(config) {
  const headers = config.headers || {}
  const raw =
    headers.Authorization ||
    headers.authorization ||
    (typeof headers.get === 'function' ? headers.get('Authorization') : '')
  return String(raw || '').replace(/^Bearer\s+/i, '').trim()
}

/**
 * 路由表：把 (method, url) 映射到数据库操作。
 * 用正则匹配 /bills/:id 这种带参数的地址，等价于后端框架的路由。
 */
function dispatch(config) {
  const method = String(config.method || 'get').toLowerCase()
  const url = String(config.url || '')
  const body = parseBody(config.data)
  const match = url.match(/^\/([a-z-]+)(?:\/([^/]+))?\/?$/)
  const resource = match?.[1]
  const id = match?.[2] ? decodeURIComponent(match[2]) : null

  // 只有登录 / 注册是公开接口，其余全部要求有效 token。
  // 这一层是「服务端」的 Token 校验：前端请求拦截器加请求头只是其中一半，
  // 两边都做，答辩时才能把「请求是怎么走一圈的」讲完整。
  const isPublic = resource === 'auth' && (id === 'login' || id === 'register')
  let account = null
  if (!isPublic) {
    const token = headerToken(config)
    account = token ? db.accountOfToken(token) : null
    if (!account) throw httpError(401, '登录已过期，请重新登录', config)
    config.authAccount = account
  }

  if (resource === 'auth') {
    if (id === 'login' && method === 'post') {
      const name = String(body.account || '').trim()
      const user = db.findUser(name)
      if (!user || user.password !== String(body.password || '')) {
        throw httpError(401, '账号或密码不正确', config)
      }
      return { token: db.issueToken(user.account), account: user.account, nickname: user.nickname }
    }

    if (id === 'register' && method === 'post') {
      const name = String(body.account || '').trim()
      const pwd = String(body.password || '')
      const nickname = String(body.nickname || '').trim() || '同学'
      if (name.length < 2 || name.length > 20) throw httpError(400, '账号需 2-20 个字符', config)
      if (pwd.length < 6) throw httpError(400, '密码至少 6 位', config)
      if (!db.createUser({ account: name, password: pwd, nickname })) {
        throw httpError(409, '这个账号已经注册过了', config)
      }
      return { token: db.issueToken(name), account: name, nickname }
    }

    if (id === 'me' && method === 'get') {
      return { account, nickname: db.findUser(account)?.nickname || '' }
    }

    if (id === 'logout' && method === 'post') {
      const token = headerToken(config)
      if (token) db.revokeToken(token)
      return { ok: true }
    }
  }

  if (resource === 'bills') {
    if (method === 'get' && !id) return db.listBills()
    if (method === 'post' && !id) return db.createBill(body)
    if (method === 'put' && id) {
      const result = db.updateBill(id, body)
      if (!result) throw httpError(404, '找不到这笔账单', config)
      return result
    }
    if (method === 'delete' && id) {
      if (!db.deleteBill(id)) throw httpError(404, '找不到这笔账单', config)
      return { id }
    }
    if (method === 'post' && id === 'reset') {
      return db.replaceBills(buildSeedBills())
    }
  }

  if (resource === 'tasks') {
    if (method === 'get' && !id) return db.listTasks()
    if (method === 'post' && !id) return db.createTask(body)
    if (method === 'post' && id === 'clear-completed') {
      return db.replaceTasks(db.listTasks().filter((task) => !task.done))
    }
    if (method === 'put' && id) {
      const result = db.updateTask(id, body)
      if (!result) throw httpError(404, '找不到这条待办', config)
      return result
    }
    if (method === 'delete' && id) {
      if (!db.deleteTask(id)) throw httpError(404, '找不到这条待办', config)
      return { id }
    }
  }

  if (resource === 'profile') {
    if (method === 'get') return db.getProfile()
    if (method === 'put') return db.updateProfile(body)
  }

  // 恢复演示数据：只重写业务表，个人资料（昵称/头像）保留不动
  if (resource === 'system' && id === 'reset' && method === 'post') {
    const bills = buildSeedBills()
    const tasks = buildSeedTasks()
    db.replaceBills(bills)
    db.replaceTasks(tasks)
    return { bills, tasks }
  }

  // 清空所有业务数据：两张表置空，页面会显示空状态（F6-4）
  if (resource === 'system' && id === 'clear' && method === 'post') {
    db.replaceBills([])
    db.replaceTasks([])
    return { bills: [], tasks: [] }
  }

  throw httpError(404, `没有匹配的接口：${method.toUpperCase()} ${url}`, config)
}

export default function mockAdapter(config) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        const data = dispatch(config)
        resolve({
          // 统一响应包：code / message / data，和真实后端约定一致
          data: { code: 0, message: 'ok', data },
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/json' },
          config,
          request: { mock: true },
        })
      } catch (error) {
        reject(error)
      }
    }, MOCK_DELAY)
  })
}
