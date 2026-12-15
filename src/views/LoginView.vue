<script setup>
import { ref, reactive, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast } from 'vant'
import 'vant/es/toast/style/index'

import { useUserStore } from '../stores/user'
import appConfig from '../utils/env'

/**
 * 登录 / 注册页
 * ------------------------------------------------------------------
 * 数据流向（答辩可照着讲）：
 *   表单 → userStore.login() → api/auth.js → request.js 请求拦截器
 *        → mockAdapter 的 /auth/login → 返回 token
 *        → setAuth() 写 localStorage 并发 auth-change 事件
 *        → main.js 收到事件拉数据 → router.replace 回到原页面
 *
 * 注意 router.replace 而不是 push：登录页不该留在浏览器历史里，
 * 否则登录成功后按「返回」又会退回登录页，这是个很常见的体验 bug。
 */
const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const mode = ref('login') // 'login' | 'register'
const form = reactive({ account: '', password: '', nickname: '' })
const errors = reactive({ account: '', password: '', nickname: '' })
const busy = ref(false)

const isLogin = computed(() => mode.value === 'login')

function clearErrors() {
  errors.account = ''
  errors.password = ''
  errors.nickname = ''
}

function switchMode(next) {
  mode.value = next
  clearErrors()
}

/** 手写校验：和记账页一样的套路，先全部算完再判断，不用 && 短路 */
function validate() {
  clearErrors()
  let ok = true
  const account = String(form.account).trim()
  const password = String(form.password)

  if (account.length < 2 || account.length > 20) {
    errors.account = '账号需 2-20 个字符'
    ok = false
  }
  if (password.length < 6) {
    errors.password = '密码至少 6 位'
    ok = false
  }
  if (!isLogin.value && String(form.nickname).trim().length > 10) {
    errors.nickname = '昵称不超过 10 个字'
    ok = false
  }
  return ok
}

async function handleSubmit() {
  if (!validate()) {
    showToast('请检查标红的地方')
    return
  }
  busy.value = true
  try {
    const payload = { account: form.account.trim(), password: form.password }
    if (isLogin.value) {
      await userStore.login(payload)
      showToast('登录成功')
    } else {
      await userStore.register({ ...payload, nickname: form.nickname.trim() || '同学' })
      showToast('注册成功，已自动登录')
    }
    // 被守卫拦下来时会带上 redirect，登录后回到原本要去的那一页
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    router.replace(redirect)
  } catch (error) {
    showToast(error?.message || '操作失败，请重试')
  } finally {
    busy.value = false
  }
}

/** 演示账号一键填入，避免答辩现场还要手打账号密码 */
function fillDemo() {
  mode.value = 'login'
  form.account = appConfig.demoAccount
  form.password = appConfig.demoPassword
  clearErrors()
}
</script>

<template>
  <div class="login-page">
    <!-- 顶部标识：一张歪一点的贴纸 -->
    <div class="brand">
      <div class="brand__badge" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="44" height="44" fill="none">
          <path d="M8 26c6-12 12 4 18-6s10 2 14-4" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round" />
          <circle cx="24" cy="24" r="20" stroke="var(--ink)" stroke-width="2.2" />
        </svg>
      </div>
      <h1 class="brand__title">LifeFlow</h1>
      <p class="brand__sub">大学生个人生活管理系统</p>
    </div>

    <div class="card login-card">
      <div class="mode-tabs" role="tablist" aria-label="登录或注册">
        <button
          type="button"
          class="mode-tabs__item"
          :class="{ 'is-active': isLogin }"
          role="tab"
          :aria-selected="isLogin"
          @click="switchMode('login')"
        >
          登录
        </button>
        <button
          type="button"
          class="mode-tabs__item"
          :class="{ 'is-active': !isLogin }"
          role="tab"
          :aria-selected="!isLogin"
          @click="switchMode('register')"
        >
          注册
        </button>
      </div>

      <form class="form" @submit.prevent="handleSubmit">
        <label class="field">
          <span class="field__label">账号</span>
          <input
            v-model="form.account"
            class="field__input"
            type="text"
            autocomplete="username"
            placeholder="2-20 个字符"
            @input="errors.account = ''"
          />
          <span v-if="errors.account" class="field__error">{{ errors.account }}</span>
        </label>

        <label class="field">
          <span class="field__label">密码</span>
          <input
            v-model="form.password"
            class="field__input"
            type="password"
            :autocomplete="isLogin ? 'current-password' : 'new-password'"
            placeholder="至少 6 位"
            @input="errors.password = ''"
          />
          <span v-if="errors.password" class="field__error">{{ errors.password }}</span>
        </label>

        <label v-if="!isLogin" class="field">
          <span class="field__label">昵称（选填）</span>
          <input
            v-model="form.nickname"
            class="field__input"
            type="text"
            placeholder="最多 10 个字"
            @input="errors.nickname = ''"
          />
          <span v-if="errors.nickname" class="field__error">{{ errors.nickname }}</span>
        </label>

        <button class="btn btn--primary btn--block form__submit" type="submit" :disabled="busy">
          {{ busy ? '处理中…' : isLogin ? '登录' : '注册并登录' }}
        </button>
      </form>

      <button class="demo-btn" type="button" @click="fillDemo">填入演示账号</button>
    </div>

    <!-- 环境信息：直接证明 .env 区分开发/生产，答辩时可以指给老师看 -->
    <p class="env-line">
      当前环境：{{ appConfig.mode === 'production' ? '生产' : '开发' }} · 接口 {{ appConfig.apiBase }} · 延迟 {{ appConfig.mockDelay }}ms
    </p>
    <p class="env-line env-line--muted">数据为本地 Mock，账号密码不会上传到任何服务器</p>
  </div>
</template>

<style scoped>
/* 登录页没有底部导航，整页垂直居中；用 min-height:100% 而不是 100vh，
   避免手机浏览器地址栏收起时布局跳动（需求文档风险表里记过这个坑）。 */
.login-page {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100%;
  padding: var(--sp-8) var(--sp-5) var(--sp-6);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: var(--sp-6);
}

.brand__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  background: var(--accent);
  border: var(--line-w) solid var(--ink);
  border-radius: var(--radius-lg);
  box-shadow: var(--sh-2);
  transform: rotate(-4deg);
}

.brand__title {
  margin-top: var(--sp-4);
  font-size: var(--fs-2xl);
  font-weight: var(--fw-title);
  letter-spacing: 0.5px;
}

.brand__sub {
  margin-top: 4px;
  font-size: var(--fs-sm);
  color: var(--text-muted);
}

.login-card {
  padding: var(--sp-5) var(--sp-4);
}

.mode-tabs {
  display: flex;
  gap: var(--sp-2);
  padding: 4px;
  margin-bottom: var(--sp-5);
  background: var(--surface-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
}

.mode-tabs__item {
  flex: 1;
  padding: 8px 0;
  font-size: var(--fs-base);
  font-weight: var(--fw-strong);
  color: var(--text-2);
  border-radius: var(--radius-pill);
  transition: background var(--dur) ease, color var(--dur) ease;
}

.mode-tabs__item.is-active {
  color: #fff;
  background: var(--brand);
  box-shadow: var(--sh-1);
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field__label {
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
}

.field__input {
  width: 100%;
  padding: 10px 12px;
  font-size: var(--fs-base);
  font-weight: var(--fw-body);
  color: var(--text-1);
  background: var(--surface-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-sm);
  outline: none;
}

.field__input:focus {
  box-shadow: var(--sh-1);
}

.field__error {
  font-size: var(--fs-xs);
  color: var(--expense);
}

.form__submit {
  margin-top: var(--sp-2);
}

.demo-btn {
  display: block;
  margin: var(--sp-4) auto 0;
  font-size: var(--fs-sm);
  color: var(--brand);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.env-line {
  margin-top: var(--sp-4);
  font-size: var(--fs-xs);
  color: var(--text-muted);
  text-align: center;
}

.env-line--muted {
  margin-top: 4px;
  color: var(--text-3);
}
</style>
