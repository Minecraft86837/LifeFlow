<script setup>
import { ref, computed } from 'vue'
import { showToast, showConfirmDialog } from 'vant'
import 'vant/es/toast/style/index'
import 'vant/es/dialog/style/index'

import { useUserStore } from '../stores/user'
import { useBillStore } from '../stores/bill'
import { useTodoStore } from '../stores/todo'
import { AVATARS } from '../utils/constants'
import { restoreDemoData, clearAllData } from '../api/user'
import PageHeader from '../components/PageHeader.vue'

const userStore = useUserStore()
const billStore = useBillStore()
const todoStore = useTodoStore()

const showAvatarPicker = ref(false)
const showAbout = ref(false)
const showNickname = ref(false)
const nicknameInput = ref('')
const nicknameError = ref('')
/** 数据操作进行中：把按钮禁用掉，避免 620ms 的请求期间被连点两次 */
const busy = ref(false)
const NICKNAME_MAX = 10

const currentAvatar = computed(
  () => AVATARS.find((item) => item.key === userStore.avatarKey) || AVATARS[0],
)

const avatarStyle = computed(() => ({
  background: `linear-gradient(135deg, ${currentAvatar.value.from}, ${currentAvatar.value.to})`,
}))

const stats = computed(() => [
  { label: '记账', value: billStore.totalCount, unit: '笔' },
  { label: '待办', value: todoStore.tasks.length, unit: '项' },
  { label: '使用', value: userStore.usedDays, unit: '天' },
])

/**
 * 选中头像后调用 store 的 action，再关弹层。
 * 注意顺序：先改数据再关弹层，用户能看到选中态的变化。
 * 反过来先关层再改数据，会有一瞬间的视觉跳变。
 */
function pickAvatar(key) {
  userStore.updateAvatar(key)
  showAvatarPicker.value = false
}

/**
 * 可写 computed：把 store 里 settings.toastEnabled 包装成 v-model 能用的形式。
 * 直接写 v-model="userStore.settings.toastEnabled" 也能跑，
 * 但那样是模板里直接改 state，绕过了 action，以后要加「同步到接口」就得回来改模板。
 * get/set 分开之后，写入统一走 updateSetting 这个 action。
 */
const toastEnabled = computed({
  get: () => !!userStore.settings.toastEnabled,
  set: (value) => userStore.updateSetting('toastEnabled', value),
})

/** 打开弹窗时先填入当前昵称，别让用户对着空框重新想一个 */
function openNickname() {
  nicknameInput.value = userStore.nickname
  nicknameError.value = ''
  showNickname.value = true
}

function submitNickname() {
  const value = String(nicknameInput.value || '').trim()
  if (!value) {
    nicknameError.value = '昵称不能为空'
    return
  }
  if (value.length > NICKNAME_MAX) {
    nicknameError.value = `昵称不超过 ${NICKNAME_MAX} 个字`
    return
  }
  nicknameError.value = ''
  userStore.updateNickname(value)
  showNickname.value = false
  showToast('昵称已更新')
}

/**
 * 系统级数据操作统一走接口层，不用 store 里的同步 reset 方法。
 * 原因：store 是「页面缓存」，mockdb 才是「服务端数据」。
 * 只改 store 的话，下次刷新 loadBills() 会把旧数据又拉回来，看起来像没清干净。
 * 所以顺序必须是：先请求接口 → 拿到返回的新数据 → 再 apply 到本地 state。
 */
async function handleClearData() {
  if (busy.value) return
  try {
    await showConfirmDialog({
      title: '清空所有数据？',
      message: '账单和待办都会被清空，个人资料保留。此操作无法撤销。',
      confirmButtonText: '清空',
      confirmButtonColor: '#f04e3e',
    })
  } catch {
    return // 点「取消」时 showConfirmDialog 是 reject，不是返回 false
  }

  busy.value = true
  try {
    const data = await clearAllData()
    billStore.applyBills(data?.bills ?? [])
    todoStore.applyTasks(data?.tasks ?? [])
    showToast('已清空所有数据')
  } catch (error) {
    showToast(error?.message || '清空失败，请重试')
  } finally {
    busy.value = false
  }
}

async function handleRestoreData() {
  if (busy.value) return
  try {
    await showConfirmDialog({
      title: '恢复演示数据？',
      message: '会用一套新的演示账单和待办替换当前数据，个人资料保留。',
      confirmButtonText: '恢复',
    })
  } catch {
    return
  }

  busy.value = true
  try {
    const data = await restoreDemoData()
    billStore.applyBills(data?.bills ?? [])
    todoStore.applyTasks(data?.tasks ?? [])
    showToast('已恢复演示数据')
  } catch (error) {
    showToast(error?.message || '恢复失败，请重试')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="profile-page">
    <PageHeader title="我的" />

    <div class="page page--flush">
      <!-- 资料卡 -->
      <section class="profile-card">
        <div class="profile-card__avatar" :style="avatarStyle">
          {{ userStore.avatarLabel }}
        </div>
        <div class="profile-card__info">
          <p class="profile-card__name">{{ userStore.nickname }}</p>
          <p class="profile-card__sub">已使用 {{ userStore.usedDays }} 天</p>
        </div>
      </section>

      <!-- 数据概览 -->
      <div class="card stats">
        <div v-for="item in stats" :key="item.label" class="stats__cell">
          <p class="stats__value num">
            {{ item.value }}<span class="stats__unit">{{ item.unit }}</span>
          </p>
          <p class="stats__label">{{ item.label }}</p>
        </div>
      </div>

      <!-- 设置列表 -->
      <div class="section-head">
        <h2 class="section-title">设置</h2>
      </div>

      <div class="card menu">
        <button class="menu__item" type="button" @click="showAvatarPicker = true">
          <span class="menu__label">更换头像</span>
          <span class="menu__right">
            <span class="menu__value">{{ currentAvatar.label }}</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </button>

        <button class="menu__item" type="button" @click="openNickname">
          <span class="menu__label">修改昵称</span>
          <span class="menu__right">
            <span class="menu__value">{{ userStore.nickname }}</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </button>

        <div class="menu__item menu__item--switch">
          <span class="menu__label">记账后提示</span>
          <van-switch v-model="toastEnabled" size="22px" />
        </div>

        <button class="menu__item" type="button" :disabled="busy" @click="handleRestoreData">
          <span class="menu__label">恢复演示数据</span>
          <span class="menu__right">
            <span class="menu__value">{{ busy ? '处理中…' : '重新载入种子数据' }}</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </button>

        <button class="menu__item menu__item--danger" type="button" :disabled="busy" @click="handleClearData">
          <span class="menu__label">清空所有数据</span>
          <span class="menu__right">
            <span class="menu__value">不可恢复</span>
          </span>
        </button>

        <button class="menu__item" type="button" @click="userStore.logout()">
          <span class="menu__label">退出登录</span>
          <span class="menu__right">
            <span class="menu__value">{{ userStore.account || '当前账号' }}</span>
          </span>
        </button>

        <button class="menu__item" type="button" @click="showAbout = true">
          <span class="menu__label">关于 LifeFlow</span>
          <span class="menu__right">
            <span class="menu__value">v1.0.0</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </button>
      </div>

      <p class="hint">数据保存在本机浏览器，换设备不会同步</p>

      <!--
        页面底部的落款：一张手绘小画 + 一句话。
        为什么要放：个人中心下半屏原本是一大片空白，
        信息密度骤降到零，滚动到底会以为「页面没加载完」。
        但也不能塞卡片凑数 —— 那样会破坏「下面没有更多内容了」的信号。
        放一个纯情绪的手绘落款，既填了空，又明确告诉用户「到底了」。

        整页只有这一处装饰是「不服务于功能」的，所以做得克制：
        单色线条 + 一个填色的纸飞机，没有背景块、没有边框。
      -->
      <div class="signature" aria-hidden="true">
        <svg viewBox="0 0 120 64" width="120" height="64" fill="none">
          <!-- 虚线轨迹：纸飞机飞过的路径 -->
          <path
            d="M6 52c14-10 22-22 34-26 10-3 16 5 10 11-5 5-13 2-10-5 4-9 20-13 34-14"
            stroke="var(--ink-3)"
            stroke-width="2"
            stroke-linecap="round"
            stroke-dasharray="1 7"
          />
          <!-- 纸飞机：机身 + 一条折痕 -->
          <path
            d="M82 13l30-7-10 30-9-12-11-1 7-8z"
            fill="var(--accent)"
            stroke="var(--ink-2)"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <path d="M82 13l21 11" stroke="var(--ink-2)" stroke-width="1.6" stroke-linecap="round" />
          <!-- 两颗小星星 -->
          <path
            d="M64 8l1.6 4.2L70 14l-4.4 1.8L64 20l-1.6-4.2L58 14l4.4-1.8z"
            fill="var(--accent-soft)"
            stroke="var(--ink-3)"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
          <path
            d="M100 44l1.2 3.2L104.5 49l-3.3 1.4L100 53.8l-1.2-3.4L95.5 49l3.3-1.8z"
            fill="var(--accent-soft)"
            stroke="var(--ink-3)"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
        </svg>
        <p class="signature__text">慢慢来，攒出点小日子</p>
      </div>
    </div>

    <!-- 头像选择：这里用 Vant 的 Popup，顺便验证组件库按需引入是否正常 -->
    <van-popup
      v-model:show="showAvatarPicker"
      position="bottom"
      round
      :style="{ padding: '20px 16px 28px' }"
    >
      <p class="picker__title">选择头像</p>
      <div class="picker__grid">
        <button
          v-for="avatar in AVATARS"
          :key="avatar.key"
          type="button"
          class="picker__item"
          :class="{ 'is-active': avatar.key === userStore.avatarKey }"
          :style="{ background: `linear-gradient(135deg, ${avatar.from}, ${avatar.to})` }"
          @click="pickAvatar(avatar.key)"
        >
          {{ avatar.label }}
        </button>
      </div>
    </van-popup>

    <!-- 昵称弹窗：校验非空 + ≤10 字，命中 F6-2 -->
    <van-popup v-model:show="showNickname" round :style="{ padding: '24px 20px', width: '80%' }">
      <p class="about__title">修改昵称</p>
      <input
        v-model="nicknameInput"
        class="nickname-input"
        type="text"
        maxlength="20"
        placeholder="输入新昵称"
        aria-label="新昵称"
        @keyup.enter="submitNickname"
      />
      <p v-if="nicknameError" class="nickname-error">{{ nicknameError }}</p>
      <p v-else class="nickname-hint">最多 {{ NICKNAME_MAX }} 个字</p>
      <div class="popup-actions">
        <button class="btn btn--ghost" type="button" @click="showNickname = false">取消</button>
        <button class="btn btn--primary" type="button" @click="submitNickname">保存</button>
      </div>
    </van-popup>

    <van-popup v-model:show="showAbout" round :style="{ padding: '24px 20px', width: '78%' }">
      <p class="about__title">LifeFlow · 生活流</p>
      <p class="about__text">
        一个面向大学生的个人生活管理工具，用来记账、管待办、看统计。
      </p>
      <p class="about__text">技术栈：Vue 3 + Vite + Vue Router + Pinia + Vant + ECharts</p>
      <section class="about__changelog" aria-label="更新记录">
        <p class="about__changelog-title">更新记录</p>
        <div class="about__changelog-item">
          <p class="about__changelog-date">2026-12-15</p>
          <ul class="about__changelog-list">
            <li>移除底部导航栏图标，改为纯文字导航。</li>
            <li>关于页面新增个人署名，采用浅蓝色显示。</li>
          </ul>
        </div>
      </section>
      <button class="btn btn--primary btn--block about__btn" type="button" @click="showAbout = false">
        知道了
      </button>
      <p class="about__credit">© Mincraft86837@Gmail.com</p>
    </van-popup>
  </div>
</template>

<style scoped>
/* ==========================================================
   让落款沉到页面底部
   ==========================================================
   这个页内容少，如果按默认的文档流排，落款会吊在半空中，
   下面留一大块空白，看起来像「没加载完」。
   做法：外层撑满高度做纵向 flex，内层 .page--flush 也设为 flex 列容器，
   落款用 margin-top: auto 把它推到最底 —— 中间的空白变成「呼吸区」，
   而不是「缺失的内容」。

   注意 .page--flush 上的 padding 是全局类给的，这里只补 flex 布局，
   不要重复写 padding，否则全局改了这里不跟着变。
   ========================================================== */
.profile-page {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.profile-page > .page--flush {
  display: flex;
  flex-direction: column;
  flex: 1;
}

/* ----------------------------------------------------------
   资料卡：整页最大的那张贴纸
   ----------------------------------------------------------
   和 .card 同一套描边 + 硬阴影，但单独写而不是直接套 .card，
   是因为它需要不同的内边距（上下更松，人物信息要有呼吸感）
   和左对齐的头像布局。直接套 .card 再用 scoped 覆盖 padding
   会和全局规则打特异性官司，反而更难维护。
   ---------------------------------------------------------- */
.profile-card {
  display: flex;
  align-items: center;
  gap: var(--sp-4);
  margin: 0 var(--sp-4) var(--sp-3);
  padding: var(--sp-5) var(--sp-4);
  background: var(--surface);
  border: var(--line-w) solid var(--ink);
  border-radius: var(--radius-lg);
  box-shadow: var(--sh-2);
}

/* 头像：渐变圆 + 墨描边。渐变本身保留 ——
   它是头像的「内容」（代表不同的人），不是装饰，
   换成纯色就分不清六个头像了。 */
.profile-card__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  color: #fff;
  font-size: var(--fs-xl);
  font-weight: var(--fw-title);
  border: var(--line-w) solid var(--ink);
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: var(--sh-1);
  transform: rotate(-3deg);
}

.profile-card__name {
  font-size: var(--fs-lg);
  font-weight: var(--fw-title);
}

.profile-card__sub {
  margin-top: 3px;
  font-size: var(--fs-sm);
  color: var(--text-muted);
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin: 0 var(--sp-4);
  padding: var(--sp-4) var(--sp-2);
}

.stats__cell {
  text-align: center;
  border-right: 1px dashed var(--border-strong);
}

.stats__cell:last-child {
  border-right: none;
}

.stats__value {
  font-size: var(--fs-lg);
  font-weight: var(--fw-title);
}

.stats__unit {
  margin-left: 1px;
  font-size: var(--fs-xs);
  font-weight: var(--fw-body);
  color: var(--text-3);
}

.stats__label {
  margin-top: 3px;
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.section-head {
  padding: 0 var(--sp-4);
}

.menu {
  margin: 0 var(--sp-4);
  padding: 0 var(--sp-4);
}

.menu__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: var(--sp-4) var(--sp-1);
  margin: 0 calc(var(--sp-1) * -1);
  text-align: left;
  border-radius: var(--radius-sm);
  transition: background var(--dur) ease, padding-left var(--dur) var(--ease-out);
}

.menu__item + .menu__item {
  border-top: 1px dashed var(--border-strong);
}

/* 悬停时往右挪一点 + 淡黄底，像「这一行被推到眼前」 */
@media (hover: hover) {
  .menu__item:hover {
    background: var(--accent-soft);
    padding-left: var(--sp-2);
  }
}

.menu__item:active {
  background: var(--accent-soft);
}

.menu__label {
  font-size: var(--fs-base);
  font-weight: var(--fw-body);
}

.menu__right {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-3);
}

.menu__value {
  font-size: var(--fs-sm);
}

.hint {
  margin: var(--sp-6) var(--sp-4) 0;
  font-size: var(--fs-xs);
  color: var(--text-3);
  text-align: center;
}

/* 落款：手绘小画 + 一句话，贴在页面底部 */
.signature {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  /* 吃掉剩余高度，把落款压到底部 */
  margin-top: auto;
  padding-bottom: var(--sp-4);
}

.signature__text {
  font-size: var(--fs-xs);
  color: var(--text-3);
  letter-spacing: 0.6px;
}

.picker__title {
  margin-bottom: var(--sp-4);
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
  text-align: center;
}

.picker__grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: var(--sp-3);
  justify-items: center;
}

.picker__item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: #fff;
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: 50%;
  transition: transform var(--dur) var(--ease-bounce), box-shadow var(--dur) ease;
}

@media (hover: hover) {
  .picker__item:hover {
    transform: translateY(-3px);
  }
}

/* 选中头像：不是加一圈光环，而是「按下去 + 加厚边」——
   和按钮按下的视觉逻辑一致，整套界面只教用户一种「选中」语言 */
.picker__item.is-active {
  border-width: 3px;
  box-shadow: 0 3px 0 var(--ink);
  transform: translateY(-2px) scale(0.97);
}

.about__title {
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
  text-align: center;
}

.about__text {
  margin-top: var(--sp-3);
  font-size: var(--fs-sm);
  color: var(--text-2);
  line-height: 1.7;
}

/* 外观来自全局 .btn，这里只留上边距 */
.about__btn {
  margin-top: var(--sp-5);
}

/* 更新记录：轻量信息区，只用一条虚线分隔，不做卡片、不加阴影 */
.about__changelog {
  margin-top: var(--sp-4);
  padding-top: var(--sp-3);
  border-top: 1px dashed var(--border-strong);
}

.about__changelog-title {
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: var(--text-2);
  line-height: 1.4;
}

.about__changelog-item {
  margin-top: var(--sp-2);
}

/* 日期单独一行，用更浅的辅助色和更小字号拉开层级 */
.about__changelog-date {
  font-size: var(--fs-xs);
  font-weight: 400;
  color: var(--text-muted);
  line-height: 1.4;
}

.about__changelog-list {
  margin: var(--sp-1) 0 0;
  padding-left: 14px;
  list-style: disc;
}

.about__changelog-list li {
  font-size: var(--fs-xs);
  font-weight: 400;
  color: var(--text-2);
  line-height: 1.7;
  /* 每条尽量单行，窄屏放不下时自然换行，不溢出弹层 */
  overflow-wrap: anywhere;
}

/* 两条之间留一点行距 */
.about__changelog-list li + li {
  margin-top: 2px;
}

/* 个人署名：只在关于弹层底部出现，浅蓝色仅用于这一行，不影响页面主题色 */
.about__credit {
  margin-top: var(--sp-4);
  font-size: var(--fs-sm); /* 12px */
  font-weight: 400;
  color: #8ABCEB;
  text-align: center;
  line-height: 1.4;
  /* 允许窄屏自然换行，确保完整显示、不被截断 */
  overflow-wrap: anywhere;
}

/* ----------------------------------------------------------
   设置项补充：开关行、危险操作、昵称弹窗
   ----------------------------------------------------------
   Vant 的组件是子组件，scoped 样式默认打不到它内部的 .van-switch--on，
   必须用 :deep() 穿透。这是 Vue scoped CSS 最常见的坑之一：
   父组件的 data-v 属性只加在子组件根元素上，不加在它内部的 class 上。
   ---------------------------------------------------------- */
.menu__item--switch {
  cursor: default;
}

.menu__item--switch :deep(.van-switch--on) {
  background: var(--brand);
}

@media (hover: hover) {
  .menu__item--switch:hover {
    background: transparent;
    padding-left: var(--sp-1);
  }
}

.menu__item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.menu__item--danger .menu__label {
  color: var(--expense);
}

.nickname-input {
  width: 100%;
  margin-top: var(--sp-5);
  padding: 10px 12px;
  font-size: var(--fs-base);
  font-weight: var(--fw-body);
  color: var(--text-1);
  background: var(--surface-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-sm);
  outline: none;
}

.nickname-input:focus {
  box-shadow: var(--sh-1);
}

.nickname-error,
.nickname-hint {
  margin-top: 6px;
  font-size: var(--fs-xs);
}

.nickname-error {
  color: var(--expense);
}

.nickname-hint {
  color: var(--text-muted);
}

.popup-actions {
  display: flex;
  gap: var(--sp-3);
  margin-top: var(--sp-5);
}

.popup-actions .btn {
  flex: 1;
}
</style>
