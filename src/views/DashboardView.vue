<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'

import { useBillStore } from '../stores/bill'
import { useTodoStore } from '../stores/todo'
import { useUserStore } from '../stores/user'
import { formatMoney, getGreeting } from '../utils/format'
import { AVATARS } from '../utils/constants'

import BillItem from '../components/BillItem.vue'
import TodoItem from '../components/TodoItem.vue'
import EmptyState from '../components/EmptyState.vue'

const router = useRouter()

/**
 * 三个 store 分别管三块数据。
 * 注意：这里用 billStore.xxx 这种形式访问，而不是解构。
 * 原因：解构 const { monthSummary } = useBillStore() 会「断开」响应式连接，
 * 数据变了页面不会更新。这是 Pinia 新手最容易踩的坑之一。
 * 如果确实想解构，要用 storeToRefs()，那是另一套写法。
 */
const billStore = useBillStore()
const todoStore = useTodoStore()
const userStore = useUserStore()

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const greeting = getGreeting()

/**
 * 勾掉一条待办时，先把它的真实高度量出来交给 CSS。
 * 详细原因见 TodoView.vue 里同名函数上方的注释：
 * max-height 没法从 auto 过渡，必须由 JS 给出一个具体像素值。
 */
function rememberHeight(el) {
  el.style.setProperty('--leave-h', `${el.offsetHeight}px`)
}

const dateText = computed(() => {
  const d = dayjs()
  return `${d.month() + 1}月${d.date()}日 ${WEEK[d.day()]}`
})

const summary = computed(() => billStore.monthSummary)

const avatarStyle = computed(() => {
  const avatar = AVATARS.find((item) => item.key === userStore.avatarKey) || AVATARS[0]
  return { background: `linear-gradient(135deg, ${avatar.from}, ${avatar.to})` }
})

/** 快捷入口：图标复用 TabBar 里那套 path，保持视觉一致 */
const quickActions = [
  {
    label: '记一笔',
    // 注意这里是 /bill/add 而不是 /bill：
    // /bill 是「列表页」，点进去只能看，不能记。
    // 之前写成 /bill 的表现就是「点了跳账单页，没法输入金额」。
    to: '/bill/add',
    icon: 'M12 5v14M5 12h14',
  },
  {
    label: '待办',
    to: '/todo',
    icon: 'M5.5 6A2.5 2.5 0 0 1 8 3.5h8A2.5 2.5 0 0 1 18.5 6v12a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 18V6zM8.8 12.3l2.2 2.2 4.3-4.6',
  },
  {
    label: '统计',
    to: '/stats',
    icon: 'M4 20h16M7.5 20v-6M12 20V7M16.5 20v-9',
  },
  {
    label: '我的',
    to: '/profile',
    icon: 'M12 4.2a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8zM4.8 20.2c0-3.7 3.2-6 7.2-6s7.2 2.3 7.2 6',
  },
]

/**
 * 生活数据概览
 * 这一组是「派生数据」：不是单独存的，全是从各个 store 算出来的。
 * 好处是永远不会和原始数据对不上。
 */
const overview = computed(() => [
  { label: '记账笔数', value: billStore.totalCount, unit: '笔' },
  { label: '待办完成率', value: todoStore.completionRate, unit: '%' },
  { label: '使用天数', value: userStore.usedDays, unit: '天' },
])
</script>

<template>
  <div class="dashboard">
    <header class="hero">
      <div class="hero__top">
        <div>
          <p class="hero__greet">{{ greeting }}，{{ userStore.nickname }}</p>
          <p class="hero__date">{{ dateText }}</p>
        </div>
        <button class="hero__avatar" type="button" :style="avatarStyle" @click="router.push('/profile')">
          {{ userStore.avatarLabel }}
        </button>
      </div>

      <section class="balance-card">
        <p class="balance-card__label">本月结余</p>
        <p class="balance-card__amount num">
          <span class="balance-card__symbol">¥</span>{{ formatMoney(summary.balance) }}
        </p>

        <div class="balance-card__split">
          <div class="balance-card__cell">
            <span class="balance-card__dot balance-card__dot--income"></span>
            <span class="balance-card__cell-label">收入</span>
            <span class="balance-card__cell-value num">{{ formatMoney(summary.income) }}</span>
          </div>
          <div class="balance-card__cell">
            <span class="balance-card__dot balance-card__dot--expense"></span>
            <span class="balance-card__cell-label">支出</span>
            <span class="balance-card__cell-value num">{{ formatMoney(summary.expense) }}</span>
          </div>
        </div>
      </section>
    </header>

    <div class="page">
      <nav class="quick-grid stagger">
        <RouterLink v-for="item in quickActions" :key="item.label" :to="item.to" class="quick-item">
          <span class="quick-item__icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="item.icon" />
            </svg>
          </span>
          <span class="quick-item__label">{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="section-head">
        <h2 class="section-title">今日待办</h2>
        <RouterLink to="/todo" class="section-more">查看全部</RouterLink>
      </div>

      <div class="card">
        <!--
          首页这边同样用 TransitionGroup，让「勾掉一条」的手感和待办页一致：
          这边只是紧凑预览，一样会有停留、划线、收起。
          用 TransitionGroup 和不用的区别见 TodoView.vue 里的注释。
        -->
        <TransitionGroup
          v-if="todoStore.todayPending.length"
          name="task"
          tag="div"
          @before-leave="rememberHeight"
        >
          <TodoItem
            v-for="task in todoStore.todayPending"
            :key="task.id"
            :task="task"
            compact
            @toggle="todoStore.toggleTask"
          />
        </TransitionGroup>
        <EmptyState v-else title="今天没有待办了" description="给自己留点空档也挺好" />
      </div>

      <div class="section-head">
        <h2 class="section-title">最近账单</h2>
        <RouterLink to="/bill" class="section-more">查看全部</RouterLink>
      </div>

      <!-- stagger：最近账单逐条上浮出现。
           不加在「今日待办」那张卡上 —— 那里用的是 TransitionGroup，
           两种动画同时控制同一个元素的 transform 会打架。 -->
      <div class="card stagger">
        <template v-if="billStore.recentBills.length">
          <BillItem v-for="bill in billStore.recentBills" :key="bill.id" :bill="bill" />
        </template>
        <EmptyState v-else title="还没有账单" description="记下第一笔，慢慢就有数据了" />
      </div>

      <div class="section-head">
        <h2 class="section-title">生活概览</h2>
      </div>

      <div class="card overview">
        <div v-for="item in overview" :key="item.label" class="overview__cell">
          <p class="overview__value num">
            {{ item.value }}<span class="overview__unit">{{ item.unit }}</span>
          </p>
          <p class="overview__label">{{ item.label }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ==========================================================
   今日待办条目收起时的过渡
   ==========================================================
   和 TodoView 里那套是同一份逻辑（那边注释更详细）。
   为什么这里要重写一遍而不是抽成公共样式：
   这些 class 挂在 TodoItem 的根元素上，而根元素同时带着
   TodoItem 自己的 scoped 样式（.todo-item 的 padding）。
   如果抽到 global.css 里，全局选择器的特异性是 (0,1,0)，
   会被 scoped 的 .todo-item[data-v-xxx] (0,2,0) 压住 ——
   高度收得起来，但 padding 收不掉，留下一块空白。
   写在各自的 scoped 里，前面多带一层 .card，特异性就够了。
   ========================================================== */
.card .task-move {
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.card .task-leave-active {
  overflow: hidden;
  max-height: var(--leave-h, 60px);
  transition: max-height 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.16s ease, transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/*
 * 选择器写成「.task-leave-active.task-leave-to」两个类连写，
 * 是为了把特异性提到 (0,4,0)，稳稳压过 TodoItem 里的
 * .todo-item.is-compact[data-v-xxx]（(0,3,0)）。
 * 只写 .task-leave-to 的话两者打成平手，谁赢取决于样式表加载顺序 ——
 * 现在能跑，以后加个 import 就可能突然失效，这种 bug 极难查。
 * 过渡期间 leave-active 和 leave-to 是同时存在的，所以连写能命中。
 */
.card .task-leave-active.task-leave-to {
  max-height: 0;
  padding-top: 0;
  padding-bottom: 0;
  opacity: 0;
  transform: translateX(12px);
}

.card .task-enter-active {
  transition: opacity 0.22s ease 0.05s, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) 0.05s;
}

.card .task-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

.hero {
  padding: calc(var(--sp-4) + env(safe-area-inset-top)) var(--sp-4) var(--sp-2);
}

.hero__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--sp-1) 0 var(--sp-4);
}

.hero__greet {
  font-size: var(--fs-lg);
  font-weight: var(--fw-title);
  letter-spacing: -0.3px;
}

.hero__date {
  margin-top: 3px;
  font-size: var(--fs-sm);
  color: var(--text-muted);
}

/* ---------- 头像：墨描边圆贴纸 ---------- */
.hero__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  color: #fff;
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
  border: var(--line-w) solid var(--ink);
  border-radius: 50%;
  box-shadow: var(--sh-1);
  transition: transform var(--dur) var(--ease-bounce), box-shadow var(--dur) var(--ease-out);
}

@media (hover: hover) {
  .hero__avatar:hover {
    transform: translateY(-2px) rotate(-6deg);
    box-shadow: 0 3px 0 var(--ink);
  }
}

.hero__avatar:active {
  transform: translateY(1px) scale(0.94);
  box-shadow: 0 0 0 var(--ink);
}

/* ==========================================================
   主金额卡：整块「贴」在页面上的深色板
   ==========================================================
   原来它只是一块圆角深色，靠颜色和浅灰底拉开层次。
   现在加墨描边 + 5px 硬阴影，它变成一个有厚度、能拿起来的实物。
   右上角那颗歪着的黄色小圆点是唯一的「无用装饰」——
   整套设计里只允许出现几处这种纯情绪元素，多了就变成花哨。
   ========================================================== */
.balance-card {
  position: relative;
  padding: var(--sp-5);
  color: #fff;
  background: var(--brand);
  border: var(--line-w) solid var(--ink);
  border-radius: var(--radius-xl);
  box-shadow: var(--sh-3);
  overflow: hidden;
}

/* 右上角一大片淡淡的白色圆：给深色块一点「光从左上打过来」的透气感。
   只用白色低透明度，不引渐变 —— 渐变会和硬阴影的「单一光源」打架。 */
.balance-card::before {
  content: '';
  position: absolute;
  right: -46px;
  top: -56px;
  width: 150px;
  height: 150px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 50%;
}

/* 黄色小圆贴纸，形状故意画得不圆（四个角半径不同） */
.balance-card::after {
  content: '';
  position: absolute;
  right: 18px;
  top: 18px;
  width: 26px;
  height: 26px;
  background: var(--accent);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: 50% 42% 58% 46%;
  transform: rotate(-10deg);
}

.balance-card__label {
  position: relative;
  font-size: var(--fs-sm);
  color: rgba(255, 255, 255, 0.78);
}

.balance-card__amount {
  position: relative;
  margin-top: var(--sp-2);
  font-size: 32px;
  font-weight: var(--fw-title);
  letter-spacing: -0.6px;
  line-height: 1.15;
}

.balance-card__symbol {
  margin-right: 3px;
  font-size: var(--fs-lg);
  opacity: 0.8;
}

.balance-card__split {
  position: relative;
  display: flex;
  gap: var(--sp-5);
  margin-top: var(--sp-4);
  padding-top: var(--sp-3);
  border-top: 1px dashed rgba(255, 255, 255, 0.28);
}

.balance-card__cell {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-sm);
}

/* 收/支的小圆点也加描边，和整页的「实心带边」保持一致 */
.balance-card__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.9);
}

.balance-card__dot--income {
  background: #7fe0c4;
}

.balance-card__dot--expense {
  background: #ffa48f;
}

.balance-card__cell-label {
  color: rgba(255, 255, 255, 0.7);
}

.balance-card__cell-value {
  margin-left: 2px;
  font-weight: var(--fw-title);
}

/* ==========================================================
   快捷入口：四张贴纸
   ==========================================================
   四个入口用四种颜色，而不是统一浅蓝。
   统一配色在这个位置是「正确但无趣」的：
   四个功能本身完全对等，颜色一样就分不出谁是谁；
   给每个一个色，手指形成肌肉记忆之后闭着眼也能点到。

   颜色的顺序是按「冷—暖—冷—暖」交替排的，
   相邻两个不撞色，扫过去有节奏感。
   ========================================================== */
.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--sp-2);
  margin-top: var(--sp-4);
}

.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: var(--sp-3) 0 var(--sp-2);
  transition: transform var(--dur) var(--ease-bounce);
}

.quick-item:active {
  transform: scale(0.94);
}

@media (hover: hover) {
  .quick-item:hover {
    transform: translateY(-3px);
  }

  .quick-item:hover .quick-item__icon {
    transform: rotate(-7deg);
  }
}

.quick-item__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: var(--ink);
  background: var(--surface);
  border: var(--line-w) solid var(--ink);
  border-radius: 15px;
  box-shadow: var(--sh-1);
  transform: rotate(-3deg);
  transition: transform var(--dur) var(--ease-bounce), box-shadow var(--dur) ease;
}

.quick-item:nth-child(1) .quick-item__icon {
  background: var(--accent);
}

.quick-item:nth-child(2) .quick-item__icon {
  background: var(--income-soft);
}

.quick-item:nth-child(3) .quick-item__icon {
  background: var(--brand-soft-2);
}

.quick-item:nth-child(4) .quick-item__icon {
  background: var(--pop-soft);
}

.quick-item__icon svg {
  width: 21px;
  height: 21px;
}

.quick-item__label {
  font-size: var(--fs-xs);
  font-weight: var(--fw-strong);
  color: var(--text-2);
}

/* 生活概览 */
.overview {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: var(--sp-4) var(--sp-2);
}

.overview__cell {
  text-align: center;
  border-right: 1px dashed var(--border-strong);
}

.overview__cell:last-child {
  border-right: none;
}

.overview__value {
  font-size: var(--fs-xl);
  font-weight: var(--fw-title);
  letter-spacing: -0.3px;
}

.overview__unit {
  margin-left: 2px;
  font-size: var(--fs-xs);
  font-weight: var(--fw-body);
  color: var(--text-3);
}

.overview__label {
  margin-top: 4px;
  font-size: var(--fs-xs);
  color: var(--text-muted);
}
</style>
