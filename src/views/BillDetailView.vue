<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showConfirmDialog } from 'vant'
import 'vant/es/toast/style/index'
import 'vant/es/dialog/style/index'
import dayjs from 'dayjs'

import { useBillStore } from '../stores/bill'
import { formatSignedMoney, friendlyDate } from '../utils/format'
import { findCategory } from '../utils/constants'
import PageHeader from '../components/PageHeader.vue'
import EmptyState from '../components/EmptyState.vue'

/**
 * 账单详情页
 * ------------------------------------------------------------------
 * 对应考核要求「详情交互：路由传参跳转，详情页数据渲染，基础交互」。
 *
 * 数据流向：
 *   /bill/:id → useRoute().params.id → store.getBillById(id) → computed 派生出要显示的内容
 *   点星标 → store.toggleStar(id) 改 state → 页面立刻变（乐观更新）
 *          → inBackground 把 starred 同步给 Mock 接口，不等网络
 *
 * 易错点：route.params.id 可能是 string 也可能是 undefined（通配路由 / 手输错地址），
 * 所以统一 String(... || '')，绝不能直接塞进查找函数里比对。
 */
const route = useRoute()
const router = useRouter()
const billStore = useBillStore()

const billId = computed(() => String(route.params.id || ''))
const bill = computed(() => billStore.getBillById(billId.value))
const category = computed(() =>
  bill.value ? findCategory(bill.value.type, bill.value.category) : null,
)
const isIncome = computed(() => bill.value?.type === 'income')
const starred = computed(() => !!bill.value?.starred)

function goBack() {
  if (window.history.state && window.history.state.back) router.back()
  else router.replace('/bill')
}

function goEdit() {
  router.push(`/bill/${billId.value}/edit`)
}

function toggleStar() {
  const on = billStore.toggleStar(billId.value)
  showToast(on ? '已标记为重点' : '已取消标记')
}

async function handleDelete() {
  try {
    await showConfirmDialog({
      title: '删除这笔账单？',
      message: '删除后无法恢复。',
      confirmButtonText: '删除',
      confirmButtonColor: '#f04e3e',
    })
  } catch {
    return
  }
  billStore.removeBill(billId.value)
  showToast('已删除')
  // 用 replace：详情页已经指向一条不存在的数据，不该留在历史里
  router.replace('/bill')
}
</script>

<template>
  <div>
    <PageHeader title="账单详情" show-back @back="goBack" />

    <div class="page">
      <EmptyState
        v-if="!bill"
        title="找不到这笔账单"
        description="它可能已经被删除了"
        action-text="返回账单列表"
        @action="router.replace('/bill')"
      />

      <template v-else>
        <!-- 金额主卡：收入绿、支出红，颜色走语义变量而不是写死 -->
        <div class="card amount-card" :class="isIncome ? 'is-income' : 'is-expense'">
          <p class="amount-card__label">{{ isIncome ? '收入' : '支出' }}</p>
          <p class="amount-card__value num">{{ formatSignedMoney(bill.amount, bill.type) }}</p>
          <div class="amount-card__tag" :style="{ background: category.color }">
            {{ category.label }}
          </div>
        </div>

        <div class="card info-card">
          <div class="info-row">
            <span class="info-row__label">日期</span>
            <span class="info-row__value">{{ bill.date }} · {{ friendlyDate(bill.date) }}</span>
          </div>
          <div class="info-row">
            <span class="info-row__label">分类</span>
            <span class="info-row__value">{{ category.label }}</span>
          </div>
          <div class="info-row">
            <span class="info-row__label">备注</span>
            <span class="info-row__value">{{ bill.note || '（未填写）' }}</span>
          </div>
          <div v-if="bill.createdAt" class="info-row">
            <span class="info-row__label">录入时间</span>
            <span class="info-row__value">{{ dayjs(bill.createdAt).format('YYYY-MM-DD HH:mm') }}</span>
          </div>
        </div>

        <!-- 基础交互：状态即时切换，不跳转、不等接口 -->
        <button
          class="btn star-btn"
          :class="starred ? 'star-btn--on' : 'star-btn--off'"
          type="button"
          :aria-pressed="starred"
          @click="toggleStar"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" :fill="starred ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z" />
          </svg>
          {{ starred ? '已标记为重点' : '标记为重点' }}
        </button>

        <div class="actions">
          <button class="btn btn--primary" type="button" @click="goEdit">编辑这笔</button>
          <button class="btn btn--ghost btn--danger-text" type="button" @click="handleDelete">删除</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.amount-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-6) var(--sp-4);
  margin-bottom: var(--sp-4);
  transform: rotate(-1deg);
}

.amount-card__label {
  font-size: var(--fs-sm);
  color: var(--text-muted);
}

.amount-card__value {
  font-size: 34px;
  font-weight: var(--fw-title);
  color: var(--expense);
}

.amount-card.is-income .amount-card__value {
  color: var(--income);
}

.amount-card__tag {
  padding: 4px 12px;
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: #fff;
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  box-shadow: var(--sh-1);
}

.info-card {
  padding: 0 var(--sp-4);
  margin-bottom: var(--sp-4);
}

.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  padding: var(--sp-3) 0;
}

.info-row + .info-row {
  border-top: 1px dashed var(--border-strong);
}

.info-row__label {
  font-size: var(--fs-sm);
  color: var(--text-muted);
  flex-shrink: 0;
}

.info-row__value {
  font-size: var(--fs-sm);
  font-weight: var(--fw-body);
  text-align: right;
  word-break: break-all;
}

/* 星标按钮：选中态用亮黄贴纸，未选中是白底墨边，和整套 2.5D 语言一致 */
.star-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-bottom: var(--sp-4);
}

.star-btn--on {
  color: var(--ink);
  background: var(--accent);
}

.star-btn--off {
  color: var(--text-2);
  background: var(--surface);
}

.btn--danger-text {
  color: var(--expense);
}

.actions {
  display: flex;
  gap: var(--sp-3);
}

.actions .btn {
  flex: 1;
}
</style>
