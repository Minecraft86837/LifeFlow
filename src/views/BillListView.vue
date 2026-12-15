<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'

import { useBillStore } from '../stores/bill'
import { formatMoney, formatMonthLabel, friendlyDate, debounce } from '../utils/format'
import { findCategory } from '../utils/constants'

import PageHeader from '../components/PageHeader.vue'
import BillItem from '../components/BillItem.vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingSkeleton from '../components/LoadingSkeleton.vue'

const billStore = useBillStore()

/**
 * 用 useRouter() 拿到路由实例，而不是在模板里写 $router。
 * 两个都能跑，但 $router 是全局属性，从代码里看不出这个组件依赖路由；
 * 显式 import + 调用，依赖关系一眼可见，也方便以后做单元测试。
 */
const router = useRouter()

/** 当前查看的月份，默认本月 */
const monthKey = ref(dayjs().format('YYYY-MM'))

/** 类型筛选：all / income / expense */
const typeFilter = ref('all')

const filterTabs = [
  { key: 'all', label: '全部' },
  { key: 'income', label: '收入' },
  { key: 'expense', label: '支出' },
]

/** 搜索框里正在输入的文字 */
const searchInput = ref('')
/** 真正参与筛选的关键词：比 searchInput 晚 300ms，避免每敲一个字就重算一遍列表 */
const keyword = ref('')
/** 指定日期筛选，'' 表示看整月 */
const dateFilter = ref('')

/** 分页：每页笔数、当前页。分页作用在「筛选后的结果」上，不是作用在原始 bills 上 */
/** 每页 6 笔：本月种子数据有 8 笔，默认就能出现第 2 页，答辩现场可直接演示分页 */
const PAGE_SIZE = 6
const page = ref(1)

/**
 * 防抖（F3-4）：debounce 返回的是「被包了一层的新函数」，
 * 每次调用先清掉上一个定时器，只有停下来 300ms 才真正执行。
 * 注意必须把 debounce(...) 的返回值存成常量再用，
 * 如果写成 watch(searchInput, debounce(fn)) 是没问题的，
 * 但写成 watch 里每次都 debounce(fn)(v) 就会每次都新建定时器，等于没防抖。
 */
const applyKeyword = debounce((value) => {
  keyword.value = String(value || '').trim()
}, 300)

watch(searchInput, applyKeyword)

/** 当前是否加了任何筛选条件（用于空状态文案和「清除筛选」按钮） */
const hasFilter = computed(
  () => typeFilter.value !== 'all' || !!keyword.value || !!dateFilter.value,
)

/**
 * computed 的链式组合：
 * monthBills 按月 → dateBills 按日期 → filtered 按类型 + 关键词 → groups 按日期分组。
 * 每一步只依赖上一步，改哪个 ref，只有受影响的步骤会重算。
 * 这就是「派生状态」比「手动维护多个数组」可靠的原因。
 */
const monthBills = computed(() =>
  billStore.bills.filter((bill) => bill.date.startsWith(monthKey.value)),
)

const dateBills = computed(() =>
  dateFilter.value
    ? monthBills.value.filter((bill) => bill.date === dateFilter.value)
    : monthBills.value,
)

const filtered = computed(() => {
  const list =
    typeFilter.value === 'all'
      ? dateBills.value
      : dateBills.value.filter((bill) => bill.type === typeFilter.value)

  if (!keyword.value) return list
  const kw = keyword.value.toLowerCase()
  return list.filter((bill) => {
    // 备注 + 分类中文名都能搜：只搜备注的话，想找「所有餐饮」就得一条条翻
    const label = findCategory(bill.type, bill.category).label
    return String(bill.note || '').toLowerCase().includes(kw) || label.includes(keyword.value)
  })
})

/** 当前筛选结果的合计 */
const totals = computed(() => {
  let income = 0
  let expense = 0
  for (const bill of filtered.value) {
    if (bill.type === 'income') income += bill.amount
    else expense += bill.amount
  }
  return { income, expense }
})

/** 总页数：没有数据时也给 1 页，避免模板里出现「第 1 / 0 页」 */
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))

/**
 * 当前页的账单。
 * slice 不改动原数组，符合 computed「只派生、不修改」的原则。
 * 分页放在分组之前：先切出这一页的 8 笔，再把这 8 笔按日期归组，
 * 这样组头不会跨页重复，也不会出现「某一天被拆到两页还各有一个组头」的错乱。
 */
const paged = computed(() =>
  filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
)

/** 筛选条件一变就回第 1 页，否则会出现「切到上个月还停在第 3 页、列表空白」 */
watch([monthKey, typeFilter, keyword, dateFilter], () => {
  page.value = 1
})

/** 按日期分组：Map 保序，再按日期倒序排 */
const groups = computed(() => {
  const map = new Map()

  for (const bill of paged.value) {
    if (!map.has(bill.date)) map.set(bill.date, [])
    map.get(bill.date).push(bill)
  }

  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, list]) => {
      const dayExpense = list
        .filter((bill) => bill.type === 'expense')
        .reduce((sum, bill) => sum + bill.amount, 0)
      return { date, label: friendlyDate(date), list, dayExpense }
    })
})

const canGoNext = computed(() => monthKey.value < dayjs().format('YYYY-MM'))

function shiftMonth(step) {
  if (step > 0 && !canGoNext.value) return
  monthKey.value = dayjs(`${monthKey.value}-01`)
    .add(step, 'month')
    .format('YYYY-MM')
}

const isEmpty = computed(() => filtered.value.length === 0)

/** 一键把所有筛选恢复默认（月份不算筛选条件，保留用户当前看的月份） */
function resetFilters() {
  typeFilter.value = 'all'
  dateFilter.value = ''
  searchInput.value = ''
  keyword.value = ''
  page.value = 1
}

/** 翻页：把边界判断收在这里，模板只管调 goPage(-1 / 1) */
function goPage(step) {
  const next = page.value + step
  if (next < 1 || next > pageCount.value) return
  page.value = next
}

/** 空状态按钮：有筛选就清筛选，没筛选就带用户去记一笔 */
function handleEmptyAction() {
  if (hasFilter.value) resetFilters()
  else router.push('/bill/add')
}

/** 点某条账单 → 先进详情页。id 拼进 URL，详情页用 route.params.id 取出来 */
function openBill(bill) {
  router.push(`/bill/${bill.id}`)
}
</script>

<template>
  <div>
    <PageHeader title="账单" :subtitle="`${filtered.length} 笔记录`">
      <!--
        这里不再写自己的按钮外观，而是叠加全局的 .btn .btn--primary .btn--sm。
        全局类负责「长什么样」（描边、厚度、按压），
        scoped 里的 .add-btn 只负责「放在哪」（不被标题挤掉）。
        这就是「优先复用公共样式」的具体做法：
        以后想让全站按钮变厚，只改 global.css 一处，这个按钮自动跟着变。
      -->
      <button class="btn btn--primary btn--sm add-btn" type="button" @click="router.push('/bill/add')">
        + 记一笔
      </button>
    </PageHeader>

    <div class="page page--flush">
      <!-- 月份切换 -->
      <div class="month-bar">
        <button class="month-bar__btn" type="button" aria-label="上个月" @click="shiftMonth(-1)">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>

        <div class="month-bar__label">
          <span class="month-bar__text">{{ formatMonthLabel(monthKey) }}</span>
          <span class="month-bar__summary num">
            收 {{ formatMoney(totals.income) }} · 支 {{ formatMoney(totals.expense) }}
          </span>
        </div>

        <button
          class="month-bar__btn"
          type="button"
          aria-label="下个月"
          :disabled="!canGoNext"
          @click="shiftMonth(1)"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <!-- 类型筛选 -->
      <div class="filter-tabs" role="tablist">
        <button
          v-for="tab in filterTabs"
          :key="tab.key"
          class="filter-tabs__item"
          :class="{ 'is-active': typeFilter === tab.key }"
          type="button"
          role="tab"
          :aria-selected="typeFilter === tab.key"
          @click="typeFilter = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- 关键词搜索 + 指定日期 -->
      <div class="search-row">
        <div class="search-box">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.6-3.6" />
          </svg>
          <input
            v-model="searchInput"
            class="search-box__input"
            type="search"
            placeholder="搜备注或分类"
            aria-label="搜索账单"
          />
          <button v-if="searchInput" class="search-box__clear" type="button" aria-label="清空搜索" @click="searchInput = ''">
            ×
          </button>
        </div>

        <!--
          透明原生日期框盖在胶囊上：点胶囊任意位置都能唤起日期选择，
          又不用自己写一套日历组件。TodoView 的「其他日期」用的是同一个技巧。
        -->
        <div class="date-pick" :class="{ 'is-active': dateFilter }">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
          <span>{{ dateFilter ? friendlyDate(dateFilter) : '选日期' }}</span>
          <input v-model="dateFilter" class="date-pick__native" type="date" aria-label="按日期筛选" />
        </div>
      </div>

      <div v-if="hasFilter" class="filter-foot">
        <span class="filter-foot__label">已筛选 {{ filtered.length }} 笔</span>
        <button class="filter-foot__reset" type="button" @click="resetFilters">清除筛选</button>
      </div>

      <!--
        分页放在列表上方而不是底部：底部会被 60px 的 TabBar 压住，
        答辩时还要先滚到底才能演示。放这里一进页面就能点。
        只对筛选后的结果分页，切月份/筛选会自动回到第 1 页。
      -->
      <div v-if="!isEmpty && pageCount > 1" class="pager">
        <button class="pager__btn" type="button" :disabled="page <= 1" @click="goPage(-1)">
          上一页
        </button>
        <span class="pager__info">第 {{ page }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 笔</span>
        <button class="pager__btn" type="button" :disabled="page >= pageCount" @click="goPage(1)">
          下一页
        </button>
      </div>

      <!-- Loading 骨架屏：接口还在飞的时候先占位，回来后内容填进同样的坑 -->
      <div v-if="billStore.loading" class="card skeleton-card">
        <LoadingSkeleton :rows="4" />
      </div>

      <EmptyState
        v-else-if="isEmpty"
        :title="hasFilter ? '没有符合条件的账单' : '这个月还没有账单'"
        :description="hasFilter ? '换个关键词或清除筛选试试' : '换个月份看看，或者去记一笔'"
        :action-text="hasFilter ? '清除筛选' : '去记一笔'"
        @action="handleEmptyAction"
      />

      <!-- stagger：每个日期分组依次浮现。按分组而不是按单条做，
           是因为一天可能有好几笔，逐条播反而看不清分组结构。 -->
      <div v-else class="groups stagger">
        <section v-for="group in groups" :key="group.date" class="group">
          <div class="group__head">
            <span class="group__date">{{ group.label }}</span>
            <span v-if="group.dayExpense" class="group__total num">
              支出 {{ formatMoney(group.dayExpense) }}
            </span>
          </div>
          <div class="card group__body">
            <BillItem
              v-for="bill in group.list"
              :key="bill.id"
              :bill="bill"
              :show-date="false"
              @click="openBill"
            />
          </div>
        </section>
      </div>

    </div>
  </div>
</template>

<style scoped>
/* 外观全交给全局 .btn，这里只管「不被标题挤掉」 */
.add-btn {
  flex-shrink: 0;
}

/* ----------------------------------------------------------
   月份切换条：一张小卡片
   ----------------------------------------------------------
   加墨描边的理由：它夹在标题和筛选胶囊之间，
   上下都是「有边界的形状」，只有它没边，会显得飘。
   ---------------------------------------------------------- */
.month-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 var(--sp-4) var(--sp-4);
  padding: var(--sp-2) var(--sp-2);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-lg);
  box-shadow: var(--sh-1);
}

/* 左右箭头做成小圆钮 */
.month-bar__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: var(--ink);
  background: var(--surface-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur) ease;
}

.month-bar__btn:active:not(:disabled) {
  transform: scale(0.88);
  background: var(--accent);
}

.month-bar__btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

@media (hover: hover) {
  .month-bar__btn:not(:disabled):hover {
    background: var(--accent);
  }
}

.month-bar__label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.month-bar__text {
  font-size: var(--fs-md);
  font-weight: var(--fw-title);
}

.month-bar__summary {
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

/* ----------------------------------------------------------
   类型筛选：三颗胶囊
   ----------------------------------------------------------
   未激活：白底 + 墨描边（有形状、没重量）
   激活：黄底 + 墨描边 + 底部 2px 厚度（浮起来）
   用「有没有厚度」区分选中，比只换颜色更清楚 ——
   在低对比度屏幕上，浅色底和白色的差别几乎看不出来，
   但有没有那条阴影线是一眼可辨的。
   ---------------------------------------------------------- */
.filter-tabs {
  display: flex;
  gap: var(--sp-2);
  margin: 0 var(--sp-4) var(--sp-4);
}

.filter-tabs__item {
  flex: 1;
  padding: 8px 0;
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: var(--text-2);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  box-shadow: 0 0 0 transparent;
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur) ease,
    box-shadow var(--dur-fast) var(--ease-out), color var(--dur) ease;
}

@media (hover: hover) {
  .filter-tabs__item:hover {
    background: var(--accent-soft);
  }
}

.filter-tabs__item:active {
  transform: translateY(1px) scale(0.98);
}

.filter-tabs__item.is-active {
  color: var(--ink);
  background: var(--accent);
  box-shadow: 0 2px 0 var(--ink);
}

/* ----------------------------------------------------------
   关键词搜索 + 指定日期（F3-4）
   和上面的胶囊用同一套「墨描边 + 2px 厚度 + pill 圆角」，
   这样筛选项看起来是一组，而不是临时拼上去的控件。
   ---------------------------------------------------------- */
.search-row {
  display: flex;
  gap: var(--sp-2);
  margin: 0 var(--sp-4) var(--sp-3);
}

.search-box,
.date-pick {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  height: 38px;
  padding: 0 var(--sp-3);
  color: var(--text-2);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-pill);
  box-shadow: 0 2px 0 var(--ink);
}

.search-box {
  flex: 1;
  min-width: 0;
}

.search-box__input {
  flex: 1;
  min-width: 0;
  font-size: var(--fs-sm);
  color: var(--text-1);
  background: none;
}

.search-box__input::placeholder {
  color: var(--text-3);
}

/* 浏览器自带的搜索清除叉样式不统一，隐藏掉用自己画的 */
.search-box__input::-webkit-search-cancel-button {
  display: none;
}

.search-box__clear {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  line-height: 16px;
  color: var(--text-2);
  background: var(--bg-2);
  border-radius: 50%;
}

.date-pick {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
}

.date-pick.is-active {
  color: var(--ink);
  background: var(--accent);
}

.date-pick__native {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.filter-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 var(--sp-4) var(--sp-3);
  font-size: var(--fs-xs);
}

.filter-foot__label {
  color: var(--text-3);
}

.filter-foot__reset {
  color: var(--brand);
  font-weight: var(--fw-strong);
  border-bottom: 1px dashed currentColor;
}

.skeleton-card {
  margin: 0 var(--sp-4) var(--sp-5);
  padding: var(--sp-2) var(--sp-4);
}

.groups {
  padding: 0 var(--sp-4) var(--sp-6);
}

.group + .group {
  margin-top: var(--sp-5);
}

.group__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--sp-1) var(--sp-2);
}

.group__date {
  font-size: var(--fs-sm);
  font-weight: var(--fw-title);
  color: var(--text-2);
}

.group__total {
  font-size: var(--fs-xs);
  color: var(--text-muted);
}

.group__body {
  padding: var(--sp-1) var(--sp-4);
}

/* ----------------------------------------------------------
   底部留白：修「最后一条被导航盖住」
   ----------------------------------------------------------
   全局 .page--flush 为了去掉左右内边距写了 padding: 0，
   把 .page 的 padding-bottom 也一起清掉了。结果列表滚到底时，
   最后一张卡片正好压在 60px 高的 TabBar 底下，点不到也看不全。
   这里只补下内边距（scoped 特异性更高），左右和上边仍交给全局。
   ---------------------------------------------------------- */
.page--flush {
  padding-bottom: calc(var(--tabbar-height) + var(--sp-4));
}

/* 分页条：和月份切换条同一套描边 + 硬阴影语言，不另起一套视觉 */
.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  margin: var(--sp-4) var(--sp-4) 0;
  padding: var(--sp-2);
  background: var(--surface);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-lg);
  box-shadow: var(--sh-1);
}

.pager__btn {
  padding: 6px 10px;
  font-size: var(--fs-sm);
  font-weight: var(--fw-strong);
  color: var(--ink);
  background: var(--surface-2);
  border: var(--line-w-sm) solid var(--ink);
  border-radius: var(--radius-sm);
  flex-shrink: 0;
  transition: transform var(--dur-fast) var(--ease-out), background var(--dur) ease;
}

@media (hover: hover) {
  .pager__btn:not(:disabled):hover {
    background: var(--accent);
  }
}

.pager__btn:active:not(:disabled) {
  transform: translateY(2px);
}

.pager__btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.pager__info {
  font-size: var(--fs-xs);
  color: var(--text-muted);
  text-align: center;
}
</style>
